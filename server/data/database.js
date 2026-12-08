// ============================================================================
// In-Memory Immutable Database Layer (CommonJS)
// ============================================================================
// Encapsulates private `tasks` and `students` collections inside a closure,
// enforcing immutable updates via spread syntax, Object.freeze, destructuring,
// and optional chaining.

const { createTaskIdGenerator } = require("../utils/taskUtils");

const VALID_STATUSES = ["pending", "in-progress", "completed"];
const VALID_PRIORITIES = ["high", "medium", "low"];
const PRIORITY_WEIGHTS = {
  high: 3,
  medium: 2,
  low: 1,
};
const VALID_SORT_FIELDS = ["priority", "dueDate", "title", "createdAt"];
const VALID_SORT_ORDERS = ["asc", "desc"];

/**
 * Creates an isolated, immutable in-memory database instance.
 *
 * @param {Object} [initialData={}] - Seed data containing optional `tasks`, `students`, or `student`.
 * @returns {Object} Database API (`addTask`, `getTask`, `updateTask`, `deleteTask`, `getAllTasks`, `getStats`, `getStudents`).
 */
const createDatabase = ({
  tasks: initialTasks = [],
  students: initialStudents = [],
  student: initialStudent = null,
} = {}) => {
  // Freeze cloned seed arrays/items so external mutations cannot leak into db state.
  const seedTasks = Array.isArray(initialTasks) ? initialTasks : [];
  let tasks = seedTasks.map((task) => Object.freeze({ ...task }));

  const seedStudents = Array.isArray(initialStudents) && initialStudents.length > 0
    ? initialStudents
    : initialStudent
      ? [initialStudent]
      : [];

  let students = seedStudents.map((student) =>
    Object.freeze({
      ...student,
      enrolledSubjects: Array.isArray(student?.enrolledSubjects)
        ? Object.freeze([...student.enrolledSubjects])
        : Object.freeze([]),
    })
  );

  // Determine the next sequential task number so generated IDs never collide with seed tasks.
  const maxExistingTaskNum = tasks.reduce((max, task) => {
    const match = typeof task?.id === "string" ? task.id.match(/^task-(\d+)$/) : null;
    const num = match ? Number(match[1]) : 0;
    return num > max ? num : max;
  }, 0);

  const generateTaskId = createTaskIdGenerator("task", maxExistingTaskNum + 1);

  /**
   * Validates and creates a new immutable task object, appending it to internal state.
   *
   * @param {Object} [taskData={}] - Task fields.
   * @returns {Object} Shallow clone of the newly created task.
   */
  const addTask = ({
    title,
    subject,
    status = "pending",
    priority = "medium",
    dueDate = null,
    ...rest
  } = {}) => {
    if (typeof title !== "string" || title.trim() === "") {
      throw new Error("Invalid task data: 'title' must be a non-empty string.");
    }
    if (typeof subject !== "string" || subject.trim() === "") {
      throw new Error("Invalid task data: 'subject' must be a non-empty string.");
    }
    if (!VALID_STATUSES.includes(status)) {
      throw new Error(
        `Invalid status '${status}'. Expected one of: ${VALID_STATUSES.join(", ")}.`
      );
    }
    if (!VALID_PRIORITIES.includes(priority)) {
      throw new Error(
        `Invalid priority '${priority}'. Expected one of: ${VALID_PRIORITIES.join(", ")}.`
      );
    }

    const newTask = Object.freeze({
      ...rest,
      id: generateTaskId(),
      title: title.trim(),
      subject: subject.trim(),
      status,
      priority,
      dueDate,
      createdAt: new Date().toISOString(),
    });

    tasks = [...tasks, newTask];
    return { ...newTask };
  };

  /**
   * Finds a task by ID (accepts either a string ID or `{ id }`) and returns a cloned copy.
   *
   * @param {...*} args - Task ID string or `{ id }` object.
   * @returns {Object|null} Cloned task object or `null` if not found.
   */
  const getTask = (...args) => {
    const [firstArg] = args;
    const { id } =
      firstArg && typeof firstArg === "object" ? firstArg : { id: firstArg };

    if (id === undefined || id === null || id === "") {
      return null;
    }

    const found = tasks.find((task) => task?.id === id);
    return found ? { ...found } : null;
  };

  /**
   * Immutably updates an existing task by ID using spread syntax.
   * Preserves original task object reference untouched and sets `updatedAt`.
   *
   * @param {string|number} id - Target task ID.
   * @param {Object} [updates={}] - Fields to update.
   * @returns {Object} Shallow clone of the updated task.
   */
  const updateTask = (id, { ...updates } = {}) => {
    if (id === undefined || id === null || id === "") {
      throw new Error("Invalid input: task 'id' is required for update.");
    }

    const { ...sanitizedUpdates } = updates;
    if (Object.keys(sanitizedUpdates).length === 0) {
      throw new Error("Invalid input: 'updates' object cannot be empty.");
    }

    if (
      sanitizedUpdates?.status !== undefined &&
      !VALID_STATUSES.includes(sanitizedUpdates.status)
    ) {
      throw new Error(
        `Invalid status '${sanitizedUpdates.status}'. Expected one of: ${VALID_STATUSES.join(", ")}.`
      );
    }
    if (
      sanitizedUpdates?.priority !== undefined &&
      !VALID_PRIORITIES.includes(sanitizedUpdates.priority)
    ) {
      throw new Error(
        `Invalid priority '${sanitizedUpdates.priority}'. Expected one of: ${VALID_PRIORITIES.join(", ")}.`
      );
    }

    const existingTask = tasks.find((task) => task?.id === id);
    if (!existingTask) {
      throw new Error(`Task with id '${id}' not found.`);
    }

    const updatedTask = Object.freeze({
      ...existingTask,
      ...sanitizedUpdates,
      id: existingTask.id,
      createdAt: existingTask.createdAt,
      updatedAt: new Date().toISOString(),
    });

    tasks = tasks.map((task) => (task?.id === id ? updatedTask : task));
    return { ...updatedTask };
  };

  /**
   * Immutably deletes a task by ID (accepts string ID or `{ id }`).
   *
   * @param {...*} args - Task ID string or `{ id }` object.
   * @returns {{ deleted: boolean, task: Object }} Deletion confirmation and cloned removed task.
   */
  const deleteTask = (...args) => {
    const [firstArg] = args;
    const { id } =
      firstArg && typeof firstArg === "object" ? firstArg : { id: firstArg };

    if (id === undefined || id === null || id === "") {
      throw new Error("Invalid input: task 'id' is required for deletion.");
    }

    const deletedTask = tasks.find((task) => task?.id === id);
    if (!deletedTask) {
      throw new Error(`Task with id '${id}' not found.`);
    }

    tasks = tasks.filter((task) => task?.id !== id);
    return { deleted: true, task: { ...deletedTask } };
  };

  /**
   * Queries tasks with chained `.filter()`, `.sort()`, `.slice()`, and `.map()`.
   *
   * @param {Object} [options={}] - Optional filter, sort, and pagination controls.
   * @returns {Array<Object>} Cloned array of matching tasks.
   */
  const getAllTasks = ({
    status,
    priority,
    subject,
    search,
    sortBy,
    order = "asc",
    limit,
  } = {}) => {
    if (sortBy !== undefined && !VALID_SORT_FIELDS.includes(sortBy)) {
      throw new Error(
        `Unsupported sortBy '${sortBy}'. Expected one of: ${VALID_SORT_FIELDS.join(", ")}.`
      );
    }
    if (!VALID_SORT_ORDERS.includes(order)) {
      throw new Error(`Invalid order '${order}'. Expected 'asc' or 'desc'.`);
    }
    if (limit !== undefined && (!Number.isInteger(limit) || limit < 0)) {
      throw new Error("Invalid input: 'limit' must be a non-negative integer.");
    }

    const normalizedSearch = typeof search === "string" ? search.trim().toLowerCase() : null;
    const normalizedSubject = typeof subject === "string" ? subject.trim().toLowerCase() : null;
    const direction = order === "asc" ? 1 : -1;

    const filtered = tasks.filter((task) => {
      if (status !== undefined && task?.status !== status) {
        return false;
      }
      if (priority !== undefined && task?.priority !== priority) {
        return false;
      }
      if (
        normalizedSubject !== null &&
        task?.subject?.toLowerCase() !== normalizedSubject
      ) {
        return false;
      }
      if (normalizedSearch !== null && normalizedSearch !== "") {
        const titleMatch = task?.title?.toLowerCase()?.includes(normalizedSearch) ?? false;
        const subjectMatch = task?.subject?.toLowerCase()?.includes(normalizedSearch) ?? false;
        if (!titleMatch && !subjectMatch) {
          return false;
        }
      }
      return true;
    });

    const sorted = sortBy
      ? [...filtered].sort((a, b) => {
          if (sortBy === "priority") {
            return (
              ((PRIORITY_WEIGHTS?.[a?.priority] ?? 0) -
                (PRIORITY_WEIGHTS?.[b?.priority] ?? 0)) *
              direction
            );
          }
          if (sortBy === "dueDate") {
            const timeA = a?.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
            const timeB = b?.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER;
            return (timeA - timeB) * direction;
          }
          if (sortBy === "createdAt") {
            const createdA = a?.createdAt ? new Date(a.createdAt).getTime() : 0;
            const createdB = b?.createdAt ? new Date(b.createdAt).getTime() : 0;
            return (createdA - createdB) * direction;
          }
          // sortBy === "title"
          return (
            (a?.title ?? "").localeCompare(b?.title ?? "", undefined, {
              sensitivity: "base",
            }) * direction
          );
        })
      : filtered;

    const limited = limit !== undefined ? sorted.slice(0, limit) : sorted;
    return limited.map((task) => ({ ...task }));
  };

  /**
   * Computes database analytics in a single pass using `.reduce()`.
   *
   * @returns {{
   *   totalTasks: number,
   *   byStatus: Object<string, number>,
   *   byPriority: Object<string, number>,
   *   averageCompletionRate: number,
   *   mostActiveSubject: string|null
   * }}
   */
  const getStats = () => {
    if (tasks.length === 0) {
      return {
        totalTasks: 0,
        byStatus: {},
        byPriority: {},
        averageCompletionRate: 0,
        mostActiveSubject: null,
      };
    }

    const summary = tasks.reduce(
      (acc, task) => {
        const status = task?.status ?? "unknown";
        const priority = task?.priority ?? "unknown";
        const subject = task?.subject ?? "unknown";

        acc.totalTasks += 1;
        acc.byStatus[status] = (acc.byStatus?.[status] ?? 0) + 1;
        acc.byPriority[priority] = (acc.byPriority?.[priority] ?? 0) + 1;
        acc.bySubject[subject] = (acc.bySubject?.[subject] ?? 0) + 1;

        if (acc.bySubject[subject] > acc.topSubjectCount) {
          acc.topSubjectCount = acc.bySubject[subject];
          acc.mostActiveSubject = subject;
        }

        return acc;
      },
      {
        totalTasks: 0,
        byStatus: {},
        byPriority: {},
        bySubject: {},
        topSubjectCount: 0,
        mostActiveSubject: null,
      }
    );

    const completedCount = summary.byStatus?.completed ?? 0;
    const averageCompletionRate = Number(
      ((completedCount / summary.totalTasks) * 100).toFixed(2)
    );

    return {
      totalTasks: summary.totalTasks,
      byStatus: summary.byStatus,
      byPriority: summary.byPriority,
      averageCompletionRate,
      mostActiveSubject: summary.mostActiveSubject,
    };
  };

  /**
   * Finds a student by ID (accepts exact ID, stringified ID, or `"student-NNN"` format
   * matching numeric IDs, or `{ id }`) and returns an immutable clone.
   *
   * @param {...*} args - Student ID or `{ id }` object.
   * @returns {Object|null} Cloned student object or `null` if not found.
   */
  const getStudent = (...args) => {
    const [firstArg] = args;
    const { id } =
      firstArg && typeof firstArg === "object" ? firstArg : { id: firstArg };

    if (id === undefined || id === null || id === "") {
      return null;
    }

    const queryStr = String(id).trim();
    const prefixedMatch = queryStr.match(/^student-(\d+)$/i);
    const numericQuery = prefixedMatch ? Number(prefixedMatch[1]) : null;

    const found = students.find((student) => {
      if (student?.id === id || String(student?.id) === queryStr) {
        return true;
      }
      if (numericQuery !== null && Number(student?.id) === numericQuery) {
        return true;
      }
      return false;
    });

    return found
      ? {
          ...found,
          enrolledSubjects: [...(found?.enrolledSubjects ?? [])],
        }
      : null;
  };

  /**
   * Returns cloned copies of all enrolled students in the database.
   *
   * @returns {Array<Object>} Cloned student objects.
   */
  const getStudents = () =>
    students.map((student) => ({
      ...student,
      enrolledSubjects: [...(student?.enrolledSubjects ?? [])],
    }));

  return {
    addTask,
    getTask,
    updateTask,
    deleteTask,
    getAllTasks,
    getStats,
    getStudent,
    getStudents,
  };
};

module.exports = { createDatabase };
