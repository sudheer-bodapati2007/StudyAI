const assert = require("assert");
const {
  filterTasks,
  sortTasks,
  createTaskIdGenerator,
  taskStats,
  formatTaskForDisplay,
  createTaskLogger,
} = require("./taskUtils");

// ============================================================================
// Test Fixtures & Minimal Test Runner
// ============================================================================
const sampleTasks = [
  {
    id: "task-001",
    title: "Review JavaScript closures",
    subject: "JavaScript",
    status: "completed",
    priority: "high",
    dueDate: "2026-12-03",
  },
  {
    id: "task-002",
    title: "build React form components",
    subject: "React",
    status: "pending",
    priority: "low",
    dueDate: "2026-12-10",
  },
  {
    id: "task-003",
    title: "Async error handling practice",
    subject: "JavaScript",
    status: "in-progress",
    priority: "medium",
    dueDate: "2026-12-05",
  },
  {
    id: "task-004",
    title: "Express routing setup",
    subject: "Node.js",
    status: "pending",
    priority: "high",
    dueDate: "2026-12-08",
  },
];

let passedCount = 0;
let failedCount = 0;

/**
 * Runs a named test case, tracking and logging pass/fail results.
 * @param {string} name - Descriptive name of the test case.
 * @param {Function} testFn - Synchronous test function containing assertions.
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
 * Helper to verify via try/catch that `fn` throws an Error matching `expectedFragment`.
 * @param {Function} fn - Function expected to throw.
 * @param {string} expectedFragment - Substring expected in the thrown error message.
 */
const assertThrowsWithMessage = (fn, expectedFragment) => {
  let didThrow = false;
  try {
    fn();
  } catch (err) {
    didThrow = true;
    assert.ok(err instanceof Error, "Thrown value should be an Error instance");
    assert.ok(
      err.message.includes(expectedFragment),
      `Expected error message "${err.message}" to include "${expectedFragment}"`
    );
  }
  assert.strictEqual(didThrow, true, `Expected function to throw error containing "${expectedFragment}"`);
};

console.log("=== Running Day 2 taskUtils Tests ===\n");

// ============================================================================
// 1. createTaskIdGenerator() Tests
// ============================================================================
runTest("createTaskIdGenerator generates sequential zero-padded IDs", () => {
  const nextId = createTaskIdGenerator();
  assert.strictEqual(nextId(), "task-001");
  assert.strictEqual(nextId(), "task-002");
  assert.strictEqual(nextId(), "task-003");
});

runTest("createTaskIdGenerator maintains independent closure instances and custom prefix/start", () => {
  const genA = createTaskIdGenerator("task", 1);
  const genB = createTaskIdGenerator("study", 10);

  assert.strictEqual(genA(), "task-001");
  assert.strictEqual(genB(), "study-010");
  assert.strictEqual(genA(), "task-002");
  assert.strictEqual(genB(), "study-011");
});

// ============================================================================
// 2. filterTasks() Tests
// ============================================================================
runTest("filterTasks filters with custom arrow predicate and preserves original array", () => {
  const snapshot = sampleTasks.map((t) => ({ ...t }));
  const highPriority = filterTasks(sampleTasks, (t) => t.priority === "high");

  assert.strictEqual(highPriority.length, 2);
  assert.deepStrictEqual(
    highPriority.map((t) => t.id),
    ["task-001", "task-004"]
  );
  assert.notStrictEqual(highPriority, sampleTasks);
  assert.deepStrictEqual(sampleTasks, snapshot);
});

runTest("filterTasks supports default parameters", () => {
  assert.deepStrictEqual(filterTasks(), []);
  assert.strictEqual(filterTasks(sampleTasks).length, sampleTasks.length);
});

// ============================================================================
// 3. sortTasks() Tests
// ============================================================================
runTest("sortTasks sorts by priority asc and desc without mutating original array", () => {
  const originalIds = sampleTasks.map((t) => t.id);

  const asc = sortTasks(sampleTasks, "priority", "asc");
  assert.deepStrictEqual(
    asc.map((t) => t.priority),
    ["low", "medium", "high", "high"]
  );

  const desc = sortTasks(sampleTasks, "priority", "desc");
  assert.deepStrictEqual(
    desc.map((t) => t.priority),
    ["high", "high", "medium", "low"]
  );

  // Immutability verification
  assert.deepStrictEqual(
    sampleTasks.map((t) => t.id),
    originalIds
  );
});

runTest("sortTasks sorts by dueDate asc and desc", () => {
  const asc = sortTasks(sampleTasks, "dueDate", "asc");
  assert.deepStrictEqual(
    asc.map((t) => t.dueDate),
    ["2026-12-03", "2026-12-05", "2026-12-08", "2026-12-10"]
  );

  const desc = sortTasks(sampleTasks, "dueDate", "desc");
  assert.deepStrictEqual(
    desc.map((t) => t.dueDate),
    ["2026-12-10", "2026-12-08", "2026-12-05", "2026-12-03"]
  );
});

runTest("sortTasks sorts by title case-insensitively in asc and desc order", () => {
  const asc = sortTasks(sampleTasks, "title", "asc");
  assert.deepStrictEqual(
    asc.map((t) => t.title),
    [
      "Async error handling practice",
      "build React form components",
      "Express routing setup",
      "Review JavaScript closures",
    ]
  );

  const desc = sortTasks(sampleTasks, "title", "desc");
  assert.deepStrictEqual(
    desc.map((t) => t.title),
    [
      "Review JavaScript closures",
      "Express routing setup",
      "build React form components",
      "Async error handling practice",
    ]
  );
});

// ============================================================================
// 4. taskStats() Tests
// ============================================================================
runTest("taskStats groups task counts by status and priority", () => {
  const stats = taskStats(sampleTasks);
  assert.deepStrictEqual(stats, {
    byStatus: {
      completed: 1,
      pending: 2,
      "in-progress": 1,
    },
    byPriority: {
      high: 2,
      low: 1,
      medium: 1,
    },
  });

  assert.deepStrictEqual(taskStats([]), { byStatus: {}, byPriority: {} });
});

// ============================================================================
// 5. formatTaskForDisplay() Tests
// ============================================================================
runTest("formatTaskForDisplay returns formatted task string", () => {
  const formatted = formatTaskForDisplay(sampleTasks[0]);
  assert.strictEqual(
    formatted,
    "[task-001] Review JavaScript closures | Subject: JavaScript | Status: completed | Priority: high | Due: 2026-12-03"
  );
});

// ============================================================================
// 6. Bonus createTaskLogger() Tests
// ============================================================================
runTest("createTaskLogger records added, updated, deleted logs and protects private state", () => {
  const logger = createTaskLogger();

  logger.log("added", { id: "task-005", title: "Study Node streams" });
  logger.log("updated", { id: "task-005", status: "in-progress" });
  logger.log("deleted", { id: "task-005" });

  const history = logger.getHistory();
  assert.strictEqual(history.length, 3);
  assert.strictEqual(history[0].action, "added");
  assert.strictEqual(history[1].action, "updated");
  assert.strictEqual(history[2].action, "deleted");

  for (const entry of history) {
    assert.ok(typeof entry.timestamp === "string" && !Number.isNaN(Date.parse(entry.timestamp)));
  }

  // External mutation on returned copy must not affect internal private logs
  history.push({ action: "tampered", task: {}, timestamp: "now" });
  assert.strictEqual(logger.getHistory().length, 3);
});

// ============================================================================
// 7. Error Handling Tests (try/catch verification)
// ============================================================================
runTest("filterTasks throws descriptive errors for invalid inputs", () => {
  assertThrowsWithMessage(() => filterTasks("not-an-array", () => true), "must be an array");
  assertThrowsWithMessage(() => filterTasks(sampleTasks, "not-a-fn"), "must be a function");
});

runTest("sortTasks throws descriptive errors for invalid inputs", () => {
  assertThrowsWithMessage(() => sortTasks(null, "dueDate", "asc"), "must be an array");
  assertThrowsWithMessage(() => sortTasks(sampleTasks, "subject", "asc"), "Unsupported sort key");
  assertThrowsWithMessage(() => sortTasks(sampleTasks, "title", "random"), "Invalid sort order");
  assertThrowsWithMessage(
    () => sortTasks([{ id: 1, priority: "urgent" }], "priority", "asc"),
    "Invalid priority"
  );
  assertThrowsWithMessage(
    () => sortTasks([{ id: 1, dueDate: "invalid-date" }], "dueDate", "asc"),
    "Invalid dueDate"
  );
});

runTest("createTaskIdGenerator throws descriptive errors for invalid inputs", () => {
  assertThrowsWithMessage(() => createTaskIdGenerator("", 1), "non-empty string");
  assertThrowsWithMessage(() => createTaskIdGenerator("task", -1), "non-negative integer");
  assertThrowsWithMessage(() => createTaskIdGenerator("task", 1.5), "non-negative integer");
});

runTest("taskStats throws descriptive errors for invalid inputs", () => {
  assertThrowsWithMessage(() => taskStats({}), "must be an array");
  assertThrowsWithMessage(() => taskStats([{ priority: "high" }]), "'status'");
  assertThrowsWithMessage(() => taskStats([{ status: "pending" }]), "'priority'");
});

runTest("formatTaskForDisplay throws descriptive errors for invalid inputs", () => {
  assertThrowsWithMessage(() => formatTaskForDisplay(null), "non-null object");
  assertThrowsWithMessage(() => formatTaskForDisplay(["not", "object"]), "non-null object");
  assertThrowsWithMessage(
    () => formatTaskForDisplay({ id: 1, title: "Incomplete" }),
    "missing required field(s)"
  );
});

runTest("createTaskLogger throws descriptive errors for invalid log actions or details", () => {
  const logger = createTaskLogger();
  assertThrowsWithMessage(
    () => logger.log("archived", { id: "task-001" }),
    "Invalid log action"
  );
  assertThrowsWithMessage(() => logger.log("added", null), "non-null object");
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
