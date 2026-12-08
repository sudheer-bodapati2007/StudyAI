// ============================================================================
// Task Utility Functions (CommonJS)
// ============================================================================
// Pure helpers, higher-order functions (HOFs), closures, and validated
// utilities for managing StudyAI tasks.

const VALID_SORT_KEYS = ["priority", "dueDate", "title"];
const VALID_SORT_ORDERS = ["asc", "desc"];
const PRIORITY_WEIGHTS = {
  high: 3,
  medium: 2,
  low: 1,
};
const REQUIRED_TASK_FIELDS = [
  "id",
  "title",
  "subject",
  "status",
  "priority",
  "dueDate",
];
const VALID_LOG_ACTIONS = ["added", "updated", "deleted"];

/**
 * Higher-Order Function (HOF) & Pure Function:
 * Filters tasks using a caller-supplied predicate function without mutating
 * the original `tasks` array.
 *
 * @param {Array<Object>} [tasks=[]] - Array of task objects to filter.
 * @param {Function} [criteria=() => true] - Predicate function `(task) => boolean`.
 * @returns {Array<Object>} A new array containing tasks that satisfy `criteria`.
 * @throws {Error} When `tasks` is not an array or `criteria` is not a function.
 */
const filterTasks = (tasks = [], criteria = () => true) => {
  // Error handling: validate arguments before iterating.
  if (!Array.isArray(tasks)) {
    throw new Error("Invalid input: 'tasks' must be an array.");
  }
  if (typeof criteria !== "function") {
    throw new Error("Invalid input: 'criteria' must be a function.");
  }

  // Purity: Array.prototype.filter returns a brand-new array without mutating input.
  return tasks.filter(criteria);
};

/**
 * Pure Function:
 * Returns a new sorted copy of `tasks` ordered by `key` ("priority", "dueDate",
 * or "title") in either "asc" or "desc" order.
 *
 * @param {Array<Object>} [tasks=[]] - Array of task objects to sort.
 * @param {string} [key="dueDate"] - Field to sort by ("priority" | "dueDate" | "title").
 * @param {string} [order="asc"] - Sort direction ("asc" | "desc").
 * @returns {Array<Object>} A new sorted array of task objects.
 * @throws {Error} When `tasks`, `key`, `order`, or compared task fields are invalid.
 */
const sortTasks = (tasks = [], key = "dueDate", order = "asc") => {
  // Error handling: validate array, supported sort key, and sort direction.
  if (!Array.isArray(tasks)) {
    throw new Error("Invalid input: 'tasks' must be an array.");
  }
  if (!VALID_SORT_KEYS.includes(key)) {
    throw new Error(
      `Unsupported sort key '${key}'. Expected one of: ${VALID_SORT_KEYS.join(", ")}.`
    );
  }
  if (!VALID_SORT_ORDERS.includes(order)) {
    throw new Error(
      `Invalid sort order '${order}'. Expected 'asc' or 'desc'.`
    );
  }

  // Validate task elements up front so comparator stays deterministic.
  for (const task of tasks) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      throw new Error("Invalid task item: each element in 'tasks' must be an object.");
    }
    if (key === "priority" && !(task.priority in PRIORITY_WEIGHTS)) {
      throw new Error(
        `Invalid priority '${task.priority}' on task id '${task.id}'. Expected high, medium, or low.`
      );
    }
    if (key === "dueDate" && Number.isNaN(Date.parse(task.dueDate))) {
      throw new Error(
        `Invalid dueDate '${task.dueDate}' on task id '${task.id}'. Expected a valid date string.`
      );
    }
    if (key === "title" && typeof task.title !== "string") {
      throw new Error(
        `Invalid title on task id '${task.id}'. Expected a string.`
      );
    }
  }

  // Purity: clone with spread syntax before calling Array.prototype.sort (which mutates in place).
  const clonedTasks = [...tasks];
  const direction = order === "asc" ? 1 : -1;

  return clonedTasks.sort((a, b) => {
    if (key === "priority") {
      return (PRIORITY_WEIGHTS[a.priority] - PRIORITY_WEIGHTS[b.priority]) * direction;
    }

    if (key === "dueDate") {
      const timeA = new Date(a.dueDate).getTime();
      const timeB = new Date(b.dueDate).getTime();
      return (timeA - timeB) * direction;
    }

    // key === "title": case-insensitive locale comparison.
    return a.title.localeCompare(b.title, undefined, { sensitivity: "base" }) * direction;
  });
};

/**
 * Closure & Factory Function:
 * Creates an independent sequential ID generator whose private `counter` state
 * is enclosed inside the outer function scope and cannot be accessed directly.
 *
 * @param {string} [prefix="task"] - Non-empty string prefix for generated IDs.
 * @param {number} [start=1] - Non-negative integer starting counter value.
 * @returns {Function} Arrow function returning zero-padded IDs (e.g., "task-001").
 * @throws {Error} When `prefix` is invalid or `start` is not a non-negative integer.
 */
const createTaskIdGenerator = (prefix = "task", start = 1) => {
  // Error handling: validate factory configuration once at creation time.
  if (typeof prefix !== "string" || prefix.trim() === "") {
    throw new Error("Invalid input: 'prefix' must be a non-empty string.");
  }
  if (!Number.isInteger(start) || start < 0) {
    throw new Error("Invalid input: 'start' must be a non-negative integer.");
  }

  // Private mutable state captured by the returned arrow function (closure).
  let counter = start;

  return () => {
    const formattedNumber = String(counter).padStart(3, "0");
    counter += 1;
    return `${prefix}-${formattedNumber}`;
  };
};

/**
 * Pure Function:
 * Aggregates task counts dynamically by `status` and `priority`.
 *
 * @param {Array<Object>} [tasks=[]] - Array of task objects.
 * @returns {{ byStatus: Object<string, number>, byPriority: Object<string, number> }}
 * @throws {Error} When `tasks` is not an array or any task lacks valid status/priority.
 */
const taskStats = (tasks = []) => {
  if (!Array.isArray(tasks)) {
    throw new Error("Invalid input: 'tasks' must be an array.");
  }

  const byStatus = {};
  const byPriority = {};

  for (const task of tasks) {
    if (!task || typeof task !== "object" || Array.isArray(task)) {
      throw new Error("Invalid task item: each element in 'tasks' must be an object.");
    }
    if (typeof task.status !== "string" || task.status.trim() === "") {
      throw new Error("Invalid task item: 'status' must be a non-empty string.");
    }
    if (typeof task.priority !== "string" || task.priority.trim() === "") {
      throw new Error("Invalid task item: 'priority' must be a non-empty string.");
    }

    byStatus[task.status] = (byStatus[task.status] || 0) + 1;
    byPriority[task.priority] = (byPriority[task.priority] || 0) + 1;
  }

  return { byStatus, byPriority };
};

/**
 * Pure Function:
 * Validates that `task` contains all required properties and formats it as a
 * single readable string using template literals.
 *
 * @param {Object} task - Task object containing id, title, subject, status, priority, dueDate.
 * @returns {string} Formatted task summary string for console output.
 * @throws {Error} When `task` is not an object or is missing any required field.
 */
const formatTaskForDisplay = (task) => {
  if (!task || typeof task !== "object" || Array.isArray(task)) {
    throw new Error("Invalid input: 'task' must be a non-null object.");
  }

  const missingFields = REQUIRED_TASK_FIELDS.filter((field) => {
    const value = task[field];
    return value === undefined || value === null || (typeof value === "string" && value.trim() === "");
  });

  if (missingFields.length > 0) {
    throw new Error(
      `Invalid task object: missing required field(s): ${missingFields.join(", ")}.`
    );
  }

  return `[${task.id}] ${task.title} | Subject: ${task.subject} | Status: ${task.status} | Priority: ${task.priority} | Due: ${task.dueDate}`;
};

/**
 * Closure & Encapsulation:
 * Creates a task activity logger with a private `logs` array accessible only
 * through `log` and `getHistory`.
 *
 * @returns {{ log: Function, getHistory: Function }} Logger interface.
 */
const createTaskLogger = () => {
  // Private array protected by closure; external callers cannot mutate it directly.
  const logs = [];

  /**
   * Records a validated task action with an ISO timestamp.
   * @param {string} action - One of "added", "updated", "deleted".
   * @param {Object} taskDetails - Task object or metadata describing the task.
   * @returns {Object} The recorded log entry.
   */
  const log = (action, taskDetails) => {
    if (typeof action !== "string" || !VALID_LOG_ACTIONS.includes(action)) {
      throw new Error(
        `Invalid log action '${action}'. Expected one of: ${VALID_LOG_ACTIONS.join(", ")}.`
      );
    }
    if (!taskDetails || typeof taskDetails !== "object" || Array.isArray(taskDetails)) {
      throw new Error("Invalid input: 'taskDetails' must be a non-null object.");
    }

    const entry = {
      action,
      task: { ...taskDetails },
      timestamp: new Date().toISOString(),
    };

    logs.push(entry);
    return { ...entry };
  };

  /**
   * Returns a shallow copy of the private `logs` array so external mutations
   * (e.g., `.push()`, `.pop()`) cannot corrupt internal logger state.
   * @returns {Array<Object>} Shallow copy of recorded log entries.
   */
  const getHistory = () => {
    return [...logs];
  };

  return { log, getHistory };
};

module.exports = {
  filterTasks,
  sortTasks,
  createTaskIdGenerator,
  taskStats,
  formatTaskForDisplay,
  createTaskLogger,
};
