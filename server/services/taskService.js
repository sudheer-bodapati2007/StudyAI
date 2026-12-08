// ============================================================================
// Asynchronous Task Service Layer (CommonJS)
// ============================================================================
// Provides async/await CRUD, parallel dashboard loading, and timeout control
// over the in-memory database with pre-async input validation and simulated
// network/storage latency (200ms–500ms).

const { createDatabase } = require("../data/database");
const { student: seedStudent, tasks: seedTasks } = require("../data/sampleData");

const VALID_STATUSES = ["pending", "in-progress", "completed"];
const VALID_PRIORITIES = ["high", "medium", "low"];

/**
 * Low-level async delay helper (the sole `new Promise` in this module).
 * Optionally passes the timer handle to `onTimerCreated` so callers can cancel it.
 *
 * @param {number} ms - Duration in milliseconds.
 * @param {Function} [onTimerCreated] - Optional callback receiving the timer ID.
 * @returns {Promise<void>}
 */
const delay = (ms, onTimerCreated) =>
  new Promise((resolve) => {
    const timerId = setTimeout(resolve, ms);
    if (typeof onTimerCreated === "function") {
      onTimerCreated(timerId);
    }
  });

/**
 * Returns a randomized simulated latency between 200ms and 500ms inclusive.
 * @returns {number}
 */
const getSimulatedDelay = () => Math.floor(Math.random() * 301) + 200;

/**
 * Validates that a value is a non-empty string.
 * @param {*} value
 * @param {string} fieldName
 */
const assertNonEmptyString = (value, fieldName) => {
  if (typeof value !== "string" || value.trim() === "") {
    throw new Error(`Invalid input: '${fieldName}' must be a non-empty string.`);
  }
};

/**
 * Validates that a student ID is a non-empty string or valid number.
 * @param {*} studentId
 */
const assertValidStudentId = (studentId) => {
  const isValidString = typeof studentId === "string" && studentId.trim() !== "";
  const isValidNumber = typeof studentId === "number" && Number.isFinite(studentId);
  if (!isValidString && !isValidNumber) {
    throw new Error(
      "Invalid input: 'studentId' must be a non-empty string or valid number."
    );
  }
};

/**
 * Validates that a value is a non-null plain object.
 * @param {*} value
 * @param {string} fieldName
 */
const assertPlainObject = (value, fieldName) => {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(`Invalid input: '${fieldName}' must be a plain object.`);
  }
};

// Default database instance seeded from sampleData.
const defaultDb = createDatabase({ tasks: seedTasks, student: seedStudent });

/**
 * Factory creating an async task service bound to a given database instance.
 *
 * @param {Object} [db=defaultDb] - Database instance created by `createDatabase`.
 * @returns {Object} Async service methods.
 */
const createTaskService = (db = defaultDb) => {
  if (!db || typeof db !== "object") {
    throw new Error("Invalid database instance provided to createTaskService.");
  }

  /**
   * Fetches a single task by ID after simulated latency.
   *
   * @param {string} id - Non-empty task ID string.
   * @returns {Promise<Object>}
   */
  const getTaskById = async (id) => {
    // Synchronous pre-async validation rejects immediately without waiting for delay.
    assertNonEmptyString(id, "id");

    try {
      await delay(getSimulatedDelay());
      const task = db.getTask(id.trim());
      if (!task) {
        throw new Error("Task not found");
      }
      return task;
    } catch (error) {
      throw error;
    }
  };

  /**
   * Creates a new task after validating required fields synchronously.
   *
   * @param {Object} taskData - Task creation payload (`title`, `subject`, etc.).
   * @returns {Promise<Object>}
   */
  const createTask = async (taskData) => {
    assertPlainObject(taskData, "taskData");
    assertNonEmptyString(taskData.title, "title");
    assertNonEmptyString(taskData.subject, "subject");

    if (
      taskData.status !== undefined &&
      !VALID_STATUSES.includes(taskData.status)
    ) {
      throw new Error(
        `Invalid status '${taskData.status}'. Expected one of: ${VALID_STATUSES.join(", ")}.`
      );
    }
    if (
      taskData.priority !== undefined &&
      !VALID_PRIORITIES.includes(taskData.priority)
    ) {
      throw new Error(
        `Invalid priority '${taskData.priority}'. Expected one of: ${VALID_PRIORITIES.join(", ")}.`
      );
    }

    try {
      await delay(getSimulatedDelay());
      return db.addTask(taskData);
    } catch (error) {
      throw error;
    }
  };

  /**
   * Updates an existing task by ID after synchronous input validation.
   *
   * @param {string} id - Non-empty task ID string.
   * @param {Object} updates - Non-empty object of fields to update.
   * @returns {Promise<Object>}
   */
  const updateTask = async (id, updates) => {
    assertNonEmptyString(id, "id");
    assertPlainObject(updates, "updates");

    if (Object.keys(updates).length === 0) {
      throw new Error("Invalid input: 'updates' object cannot be empty.");
    }
    if (
      updates.status !== undefined &&
      !VALID_STATUSES.includes(updates.status)
    ) {
      throw new Error(
        `Invalid status '${updates.status}'. Expected one of: ${VALID_STATUSES.join(", ")}.`
      );
    }
    if (
      updates.priority !== undefined &&
      !VALID_PRIORITIES.includes(updates.priority)
    ) {
      throw new Error(
        `Invalid priority '${updates.priority}'. Expected one of: ${VALID_PRIORITIES.join(", ")}.`
      );
    }

    try {
      await delay(getSimulatedDelay());
      return db.updateTask(id.trim(), updates);
    } catch (error) {
      throw error;
    }
  };

  /**
   * Deletes an existing task by ID after synchronous input validation.
   *
   * @param {string} id - Non-empty task ID string.
   * @returns {Promise<{ deleted: boolean, task: Object }>}
   */
  const deleteTask = async (id) => {
    assertNonEmptyString(id, "id");

    try {
      await delay(getSimulatedDelay());
      return db.deleteTask(id.trim());
    } catch (error) {
      throw error;
    }
  };

  /**
   * Retrieves tasks matching optional filter/sort/limit criteria.
   *
   * @param {Object} [filters={}] - Optional filter criteria object.
   * @returns {Promise<Array<Object>>}
   */
  const getAllTasks = async (filters = {}) => {
    assertPlainObject(filters, "filters");

    try {
      await delay(getSimulatedDelay());
      return db.getAllTasks(filters);
    } catch (error) {
      throw error;
    }
  };

  /**
   * Fetches a student record by ID after simulated latency.
   *
   * @param {string|number} studentId - Student identifier (e.g., `"student-001"` or `1`).
   * @returns {Promise<Object>}
   */
  const getStudentById = async (studentId) => {
    assertValidStudentId(studentId);

    try {
      await delay(getSimulatedDelay());
      const student = db.getStudent(studentId);
      if (!student) {
        throw new Error("Student not found");
      }
      return student;
    } catch (error) {
      throw error;
    }
  };

  /**
   * Fetches task statistics after simulated latency.
   *
   * @returns {Promise<Object>}
   */
  const getTaskStats = async () => {
    try {
      await delay(getSimulatedDelay());
      return db.getStats();
    } catch (error) {
      throw error;
    }
  };

  /**
   * Loads student profile, all tasks, and stats in parallel via `Promise.all`.
   *
   * @param {string|number} studentId - Student identifier.
   * @returns {Promise<{ student: Object, tasks: Array<Object>, stats: Object }>}
   */
  const getDashboardData = async (studentId) => {
    assertValidStudentId(studentId);

    try {
      const [student, tasks, stats] = await Promise.all([
        getStudentById(studentId),
        getAllTasks(),
        getTaskStats(),
      ]);

      return { student, tasks, stats };
    } catch (error) {
      throw error;
    }
  };

  /**
   * Races an operation promise against a timeout of `ms` milliseconds,
   * cleaning up the timer handle in `finally` to prevent open handles.
   *
   * @param {Promise<*>} promise - Pending promise to race.
   * @param {number} ms - Positive timeout duration in milliseconds.
   * @returns {Promise<*>}
   */
  const fetchWithTimeout = async (promise, ms) => {
    if (!promise || typeof promise.then !== "function") {
      throw new Error("Invalid input: 'promise' must be a Promise or thenable.");
    }
    if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) {
      throw new Error("Invalid input: 'ms' must be a positive number.");
    }

    let timerId = null;

    const timeoutPromise = (async () => {
      await delay(ms, (id) => {
        timerId = id;
      });
      throw new Error(`Operation timed out after ${ms}ms`);
    })();

    try {
      return await Promise.race([promise, timeoutPromise]);
    } catch (error) {
      throw error;
    } finally {
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    }
  };

  return {
    getTaskById,
    createTask,
    updateTask,
    deleteTask,
    getAllTasks,
    getStudentById,
    getTaskStats,
    getDashboardData,
    fetchWithTimeout,
  };
};

const defaultService = createTaskService(defaultDb);

module.exports = {
  ...defaultService,
  createTaskService,
};
