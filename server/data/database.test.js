"use strict";

const assert = require("assert");
const { student, tasks: seedTasks } = require("./sampleData");
const { createDatabase } = require("./database");
const {
  formatTaskResponse,
  formatTaskListResponse,
  formatStudentProfileResponse,
  groupTasksBySubject,
  formatStatsResponse,
} = require("../utils/transforms");

let passedCount = 0;
let failedCount = 0;

/**
 * Runs a single synchronous test case and logs its status.
 * @param {string} name - Descriptive test name.
 * @param {Function} testFn - Assertions callback.
 */
const runTest = (name, testFn) => {
  try {
    testFn();
    passedCount += 1;
    console.log(`[PASS] ${name}`);
  } catch (error) {
    failedCount += 1;
    console.error(`[FAIL] ${name}`);
    console.error(`       ${error.message}`);
  }
};

/**
 * Verifies that `fn` throws an Error containing `expectedFragment`.
 * @param {Function} fn - Function expected to throw.
 * @param {string} expectedFragment - Substring expected in error message.
 */
const assertThrowsWithMessage = (fn, expectedFragment) => {
  let didThrow = false;
  try {
    fn();
  } catch (err) {
    didThrow = true;
    assert.ok(err instanceof Error);
    assert.ok(
      err.message.includes(expectedFragment),
      `Expected "${err.message}" to include "${expectedFragment}"`
    );
  }
  assert.strictEqual(didThrow, true, `Expected throw containing "${expectedFragment}"`);
};

console.log("=== Running Day 3 Database & Transforms Tests ===\n");

// ============================================================================
// 1. Object.freeze Immutability on Seed Data
// ============================================================================
runTest("sampleData exports deeply frozen student and tasks", () => {
  assert.strictEqual(Object.isFrozen(student), true);
  assert.strictEqual(Object.isFrozen(student.enrolledSubjects), true);
  assert.strictEqual(Object.isFrozen(seedTasks), true);
  assert.strictEqual(
    seedTasks.every((task) => Object.isFrozen(task)),
    true
  );

  // In strict mode, mutating frozen objects throws TypeError
  assert.throws(() => {
    student.name = "Mutated";
  }, TypeError);
  assert.throws(() => {
    student.enrolledSubjects.push("Rust");
  }, TypeError);
  assert.throws(() => {
    seedTasks[0].status = "pending";
  }, TypeError);
});

runTest("mutating a copy or attempting to mutate seed data does not affect db", () => {
  const localSeed = [
    {
      id: "task-001",
      title: "Initial Task",
      subject: "JavaScript",
      status: "pending",
      priority: "low",
      dueDate: "2026-12-10",
    },
  ];
  const db = createDatabase({ tasks: localSeed, student });

  // Mutate caller's localSeed array after db creation
  localSeed[0].status = "completed";
  localSeed.push({ id: "task-999", title: "Injected", subject: "Hack" });

  const dbTasks = db.getAllTasks();
  assert.strictEqual(dbTasks.length, 1);
  assert.strictEqual(dbTasks[0].status, "pending");
});

// ============================================================================
// 2. CRUD Operations & Immutability in database.js
// ============================================================================
runTest("addTask generates sequential IDs and stores immutable copies", () => {
  const db = createDatabase();

  const created1 = db.addTask({
    title: "Learn Promises",
    subject: "JavaScript",
    priority: "high",
    dueDate: "2026-12-05",
  });
  const created2 = db.addTask({
    title: "Build Hooks",
    subject: "React",
    status: "in-progress",
    priority: "medium",
    dueDate: "2026-12-12",
  });

  assert.strictEqual(created1.id, "task-001");
  assert.strictEqual(created1.status, "pending");
  assert.ok(typeof created1.createdAt === "string");
  assert.strictEqual(created2.id, "task-002");

  // Mutating returned object does not mutate db internal state
  created1.title = "Tampered Title";
  assert.strictEqual(db.getTask("task-001").title, "Learn Promises");
});

runTest("getTask supports both string ID and { id } object, returning null when missing", () => {
  const db = createDatabase();
  db.addTask({ title: "Express Middleware", subject: "Node.js" });

  const byString = db.getTask("task-001");
  const byObject = db.getTask({ id: "task-001" });
  const missing = db.getTask("task-999");

  assert.strictEqual(byString.id, "task-001");
  assert.strictEqual(byObject.id, "task-001");
  assert.strictEqual(missing, null);
});

runTest("updateTask creates an updated copy without mutating original reference", () => {
  const db = createDatabase();
  const originalSnapshot = db.addTask({
    title: "Read TypeScript docs",
    subject: "JavaScript",
    status: "pending",
    priority: "medium",
    dueDate: "2026-12-06",
  });

  const updated = db.updateTask("task-001", {
    status: "completed",
    priority: "high",
    id: "attempted-overwrite",
  });

  // Original reference before update remains untouched
  assert.strictEqual(originalSnapshot.status, "pending");
  assert.strictEqual(originalSnapshot.priority, "medium");
  assert.strictEqual(originalSnapshot.updatedAt, undefined);

  // Updated object preserves ID and reflects changes
  assert.strictEqual(updated.id, "task-001");
  assert.strictEqual(updated.status, "completed");
  assert.strictEqual(updated.priority, "high");
  assert.ok(typeof updated.updatedAt === "string");
  assert.strictEqual(db.getTask("task-001").status, "completed");
});

runTest("deleteTask immutably removes a task and returns deletion payload", () => {
  const db = createDatabase();
  db.addTask({ title: "Task A", subject: "React" });
  db.addTask({ title: "Task B", subject: "Node.js" });

  const result = db.deleteTask("task-001");
  assert.strictEqual(result.deleted, true);
  assert.strictEqual(result.task.id, "task-001");
  assert.strictEqual(db.getTask("task-001"), null);
  assert.strictEqual(db.getAllTasks().length, 1);
});

// ============================================================================
// 3. Chained Filtering, Sorting & Limiting in getAllTasks()
// ============================================================================
runTest("getAllTasks chains status filter, priority sort, and limit", () => {
  const db = createDatabase();
  db.addTask({ title: "Low Priority", subject: "React", status: "pending", priority: "low" });
  db.addTask({ title: "High Priority", subject: "React", status: "pending", priority: "high" });
  db.addTask({ title: "Done Task", subject: "React", status: "completed", priority: "high" });
  db.addTask({ title: "Med Priority", subject: "Node.js", status: "pending", priority: "medium" });

  const ascLimited = db.getAllTasks({
    status: "pending",
    sortBy: "priority",
    order: "asc",
    limit: 2,
  });
  assert.strictEqual(ascLimited.length, 2);
  assert.deepStrictEqual(
    ascLimited.map((t) => t.priority),
    ["low", "medium"]
  );

  const descLimited = db.getAllTasks({
    status: "pending",
    sortBy: "priority",
    order: "desc",
    limit: 2,
  });
  assert.deepStrictEqual(
    descLimited.map((t) => t.priority),
    ["high", "medium"]
  );
});

runTest("getAllTasks supports subject, search, dueDate, and title filters/sorts", () => {
  const db = createDatabase({ tasks: seedTasks, student });

  const reactTasks = db.getAllTasks({ subject: "react", sortBy: "title", order: "asc" });
  assert.strictEqual(reactTasks.length, 2);
  assert.strictEqual(reactTasks[0].title, "Build reusable React form components");

  const searchResults = db.getAllTasks({ search: "express" });
  assert.strictEqual(searchResults.length, 1);
  assert.strictEqual(searchResults[0].subject, "Node.js");
});

// ============================================================================
// 4. Bonus getStats() Analytics
// ============================================================================
runTest("getStats computes single-pass reduce analytics accurately", () => {
  const db = createDatabase({ tasks: seedTasks, student });
  const stats = db.getStats();

  assert.strictEqual(stats.totalTasks, 5);
  assert.deepStrictEqual(stats.byStatus, {
    completed: 2,
    pending: 2,
    "in-progress": 1,
  });
  assert.deepStrictEqual(stats.byPriority, {
    high: 2,
    medium: 2,
    low: 1,
  });
  assert.strictEqual(stats.averageCompletionRate, 40);
  assert.ok(["JavaScript", "React"].includes(stats.mostActiveSubject));

  const emptyDb = createDatabase();
  assert.deepStrictEqual(emptyDb.getStats(), {
    totalTasks: 0,
    byStatus: {},
    byPriority: {},
    averageCompletionRate: 0,
    mostActiveSubject: null,
  });
});

// ============================================================================
// 5. Error Handling in database.js
// ============================================================================
runTest("database methods throw descriptive errors for invalid inputs", () => {
  const db = createDatabase();

  assertThrowsWithMessage(() => db.addTask({ subject: "JS" }), "'title'");
  assertThrowsWithMessage(() => db.addTask({ title: "Test" }), "'subject'");
  assertThrowsWithMessage(() => db.updateTask("task-999", { status: "completed" }), "not found");
  assertThrowsWithMessage(() => db.updateTask("task-001", {}), "cannot be empty");
  assertThrowsWithMessage(() => db.deleteTask("task-999"), "not found");
  assertThrowsWithMessage(() => db.getAllTasks({ sortBy: "invalid" }), "Unsupported sortBy");
  assertThrowsWithMessage(() => db.getAllTasks({ order: "up" }), "Invalid order");
});

// ============================================================================
// 6. Data Transformation Helpers in transforms.js
// ============================================================================
runTest("formatTaskResponse shapes task with isCompleted and isOverdue flags", () => {
  const formattedOverdue = formatTaskResponse(seedTasks[1]); // pending, 2026-12-05
  assert.strictEqual(formattedOverdue.isCompleted, false);
  assert.strictEqual(formattedOverdue.isOverdue, true);

  const formattedCompleted = formatTaskResponse(seedTasks[0]); // completed, 2026-12-03
  assert.strictEqual(formattedCompleted.isCompleted, true);
  assert.strictEqual(formattedCompleted.isOverdue, false);
});

runTest("formatTaskListResponse returns standardized envelope with pagination", () => {
  const response = formatTaskListResponse(seedTasks.slice(0, 2), {
    page: 1,
    limit: 2,
    total: 5,
  });

  assert.strictEqual(response.success, true);
  assert.strictEqual(response.count, 2);
  assert.deepStrictEqual(response.pagination, { page: 1, limit: 2, total: 5 });
  assert.strictEqual(response.data.length, 2);
  assert.strictEqual(response.data[0].isCompleted, true);
});

runTest("formatStudentProfileResponse computes embedded subject progress", () => {
  const profile = formatStudentProfileResponse(student, seedTasks);

  assert.strictEqual(profile.name, "Alice");
  assert.strictEqual(profile.totalTasks, 5);
  assert.strictEqual(profile.subjectProgress.length, 3);

  const jsProgress = profile.subjectProgress.find((s) => s.subject === "JavaScript");
  assert.deepStrictEqual(jsProgress, {
    subject: "JavaScript",
    totalTasks: 2,
    completed: 1,
    pending: 0,
    inProgress: 1,
    completionRate: 50,
  });
});

runTest("groupTasksBySubject groups formatted tasks cleanly by subject", () => {
  const grouped = groupTasksBySubject(seedTasks);

  assert.strictEqual(Object.keys(grouped).length, 3);
  assert.strictEqual(grouped.JavaScript.length, 2);
  assert.strictEqual(grouped.React.length, 2);
  assert.strictEqual(grouped["Node.js"].length, 1);
  assert.strictEqual(grouped.React[0].isOverdue, true);
});

runTest("formatStatsResponse shapes db.getStats() into API analytics response", () => {
  const db = createDatabase({ tasks: seedTasks, student });
  const formatted = formatStatsResponse(db.getStats());

  assert.strictEqual(formatted.success, true);
  assert.strictEqual(formatted.analytics.totalTasks, 5);
  assert.strictEqual(formatted.analytics.averageCompletionRate, 40);
  assert.deepStrictEqual(formatted.analytics.breakdown.byStatus, {
    completed: 2,
    pending: 2,
    "in-progress": 1,
  });
  assert.ok(typeof formatted.generatedAt === "string");
});

// ============================================================================
// Summary Report
// ============================================================================
const total = passedCount + failedCount;
console.log("\n=== Test Summary ===");
console.log(`Total: ${total} | Passed: ${passedCount} | Failed: ${failedCount}`);

if (failedCount > 0) {
  process.exitCode = 1;
}
