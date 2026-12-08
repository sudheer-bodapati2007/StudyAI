"use strict";

const assert = require("assert");
const { createDatabase } = require("../data/database");
const { student: seedStudent } = require("../data/sampleData");
const defaultService = require("./taskService");

const { createTaskService, fetchWithTimeout } = defaultService;

let passedCount = 0;
let failedCount = 0;

/**
 * Runs an async test case and records pass/fail output.
 * @param {string} name - Descriptive test name.
 * @param {Function} testFn - Async test callback.
 */
const runAsyncTest = async (name, testFn) => {
  try {
    await testFn();
    passedCount += 1;
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failedCount += 1;
    console.error(`[FAIL] ${name}`);
    console.error(`       ${error.message}`);
  }
};

/**
 * Helper to assert an async function rejects immediately (under `maxMs`) with
 * an Error message containing `expectedFragment`.
 *
 * @param {Function} asyncFn - Async callback expected to reject.
 * @param {string} expectedFragment - Substring expected in error message.
 * @param {number} [maxMs=50] - Maximum allowed elapsed time in ms.
 */
const assertRejectsFast = async (asyncFn, expectedFragment, maxMs = 50) => {
  const start = Date.now();
  let didThrow = false;

  try {
    await asyncFn();
  } catch (error) {
    didThrow = true;
    const elapsed = Date.now() - start;
    assert.ok(error instanceof Error);
    assert.ok(
      error.message.includes(expectedFragment),
      `Expected "${error.message}" to include "${expectedFragment}"`
    );
    assert.ok(
      elapsed < maxMs,
      `Expected pre-async validation rejection under ${maxMs}ms, took ${elapsed}ms`
    );
  }

  assert.strictEqual(
    didThrow,
    true,
    `Expected async call to reject with "${expectedFragment}"`
  );
};

const main = async () => {
  console.log("=== Running Day 4 taskService Tests ===\n");

  // 1. getTaskById returns expected task with simulated 200-500ms delay
  await runAsyncTest(
    'getTaskById("task-001") returns task with simulated ~200-500ms delay',
    async () => {
      const customDb = createDatabase({ student: seedStudent });
      customDb.addTask({
        title: "Study Async/Await",
        subject: "JavaScript",
        priority: "high",
        dueDate: "2026-12-10",
      });
      const service = createTaskService(customDb);

      const start = Date.now();
      const task = await service.getTaskById("task-001");
      const elapsed = Date.now() - start;

      assert.strictEqual(task.id, "task-001");
      assert.strictEqual(task.title, "Study Async/Await");
      assert.ok(elapsed >= 180, `Expected >= ~200ms simulated delay, got ${elapsed}ms`);
      assert.ok(elapsed <= 700, `Expected <= ~500ms (+jitter), got ${elapsed}ms`);
    }
  );

  // 2. getTaskById missing task vs immediate validation failure
  await runAsyncTest(
    'getTaskById("non-existent") rejects with "Task not found" and getTaskById("") rejects immediately (<50ms)',
    async () => {
      const service = createTaskService(createDatabase({ student: seedStudent }));

      let notFoundErr = null;
      try {
        await service.getTaskById("non-existent");
      } catch (err) {
        notFoundErr = err;
      }
      assert.ok(notFoundErr instanceof Error);
      assert.strictEqual(notFoundErr.message, "Task not found");

      await assertRejectsFast(() => service.getTaskById(""), "must be a non-empty string", 50);
      await assertRejectsFast(() => service.getTaskById(null), "must be a non-empty string", 50);
    }
  );

  // 3. createTask pre-async validation and creation
  await runAsyncTest(
    "createTask validates inputs before delay and returns newly created task",
    async () => {
      const service = createTaskService(createDatabase({ student: seedStudent }));

      await assertRejectsFast(() => service.createTask(null), "must be a plain object", 50);
      await assertRejectsFast(
        () => service.createTask({ title: "", subject: "React" }),
        "'title'",
        50
      );
      await assertRejectsFast(
        () => service.createTask({ title: "Hooks", subject: "" }),
        "'subject'",
        50
      );
      await assertRejectsFast(
        () => service.createTask({ title: "Hooks", subject: "React", priority: "urgent" }),
        "Invalid priority",
        50
      );

      const created = await service.createTask({
        title: "Practice Promise.all",
        subject: "JavaScript",
        priority: "high",
        dueDate: "2026-12-12",
      });

      assert.strictEqual(created.id, "task-001");
      assert.strictEqual(created.title, "Practice Promise.all");
      assert.strictEqual(created.subject, "JavaScript");
    }
  );

  // 4. updateTask, deleteTask, and getAllTasks CRUD & validation
  await runAsyncTest(
    "updateTask, deleteTask, and getAllTasks support async CRUD with pre-async validation",
    async () => {
      const service = createTaskService(createDatabase({ student: seedStudent }));
      await service.createTask({ title: "Build API", subject: "Node.js", status: "pending" });

      await assertRejectsFast(() => service.updateTask("", { status: "completed" }), "'id'", 50);
      await assertRejectsFast(() => service.updateTask("task-001", {}), "cannot be empty", 50);
      await assertRejectsFast(() => service.deleteTask(""), "'id'", 50);
      await assertRejectsFast(() => service.getAllTasks("invalid"), "plain object", 50);

      const updated = await service.updateTask("task-001", { status: "completed" });
      assert.strictEqual(updated.status, "completed");

      const completedList = await service.getAllTasks({ status: "completed" });
      assert.strictEqual(completedList.length, 1);

      const deleted = await service.deleteTask("task-001");
      assert.strictEqual(deleted.deleted, true);
      assert.strictEqual(deleted.task.id, "task-001");
    }
  );

  // 5. Default exported service + getStudentById ("student-001" and numeric 1)
  await runAsyncTest(
    'default taskService works out of the box and matches "student-001" and 1',
    async () => {
      const studentByPrefixedId = await defaultService.getStudentById("student-001");
      const studentByNumericId = await defaultService.getStudentById(1);

      assert.strictEqual(studentByPrefixedId.name, "Alice");
      assert.strictEqual(studentByNumericId.name, "Alice");
      await assertRejectsFast(() => defaultService.getStudentById(""), "'studentId'", 50);
    }
  );

  // 6. getDashboardData executes student, tasks, and stats in parallel via Promise.all
  await runAsyncTest(
    "getDashboardData fetches { student, tasks, stats } in parallel (<= 600ms)",
    async () => {
      await assertRejectsFast(() => defaultService.getDashboardData(""), "'studentId'", 50);

      const start = Date.now();
      const dashboard = await defaultService.getDashboardData("student-001");
      const elapsed = Date.now() - start;

      assert.strictEqual(dashboard.student.name, "Alice");
      assert.ok(Array.isArray(dashboard.tasks));
      assert.strictEqual(dashboard.tasks.length, 5);
      assert.strictEqual(dashboard.stats.totalTasks, 5);
      assert.ok(
        elapsed <= 600,
        `Expected parallel Promise.all execution <= 600ms, took ${elapsed}ms`
      );
    }
  );

  // 7. Bonus fetchWithTimeout resolves before timeout and rejects when exceeded
  await runAsyncTest(
    "fetchWithTimeout resolves fast promises and rejects timed-out promises cleanly",
    async () => {
      // Pre-async input validation
      await assertRejectsFast(() => fetchWithTimeout("not-a-promise", 100), "Promise or thenable", 50);
      await assertRejectsFast(
        () => fetchWithTimeout(Promise.resolve("ok"), 0),
        "positive number",
        50
      );

      // Fast operation resolves well before timeout (clearTimeout ensures clean exit)
      const fastPromise = new Promise((resolve) => {
        setTimeout(() => resolve("completed-in-time"), 30);
      });
      const resolvedValue = await fetchWithTimeout(fastPromise, 2000);
      assert.strictEqual(resolvedValue, "completed-in-time");

      // Slow operation triggers timeout error
      let slowTimerId = null;
      const slowPromise = new Promise((resolve) => {
        slowTimerId = setTimeout(() => resolve("too-late"), 1000);
      });

      let timeoutErr = null;
      try {
        await fetchWithTimeout(slowPromise, 50);
      } catch (err) {
        timeoutErr = err;
      } finally {
        if (slowTimerId !== null) {
          clearTimeout(slowTimerId);
        }
      }

      assert.ok(timeoutErr instanceof Error);
      assert.strictEqual(timeoutErr.message, "Operation timed out after 50ms");
    }
  );

  const total = passedCount + failedCount;
  console.log("\n=== Test Summary ===");
  console.log(`Total: ${total} | Passed: ${passedCount} | Failed: ${failedCount}`);

  if (failedCount > 0) {
    process.exitCode = 1;
  }
};

main();
