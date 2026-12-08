// ============================================================================
// API Response Transformation Layer (CommonJS)
// ============================================================================
// Formats raw database records and analytics into clean, consistent API payloads
// using destructuring, spread syntax, optional chaining, and array method chains.

/**
 * Computes whether a task is overdue based on local calendar date comparison.
 *
 * @param {string|null|undefined} dueDate - Task due date (`YYYY-MM-DD`).
 * @param {string|undefined} status - Current task status.
 * @returns {boolean} True when non-completed and dueDate is strictly before today.
 */
const computeIsOverdue = ({ dueDate, status } = {}) => {
  if (!dueDate || status === "completed" || typeof dueDate !== "string") {
    return false;
  }

  const parts = dueDate.split("-").map(Number);
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n))) {
    return false;
  }

  const [year, month, day] = parts;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const taskDueDate = new Date(year, month - 1, day);

  return taskDueDate < today;
};

/**
 * Formats a single task record into a clean API response payload with computed flags.
 *
 * @param {Object} [task={}] - Task object.
 * @returns {Object} Formatted task response payload.
 */
const formatTaskResponse = ({
  id = null,
  title = "",
  subject = "",
  status = "pending",
  priority = "medium",
  dueDate = null,
  createdAt = null,
  updatedAt = null,
} = {}) => ({
  id,
  title,
  subject,
  status,
  priority,
  dueDate,
  isCompleted: status === "completed",
  isOverdue: computeIsOverdue({ dueDate, status }),
  createdAt,
  updatedAt,
});

/**
 * Formats an array of tasks into a standardized paginated API response envelope.
 *
 * @param {Array<Object>} [tasks=[]] - Array of task objects.
 * @param {Object} [pagination={}] - Pagination metadata.
 * @returns {{
 *   success: boolean,
 *   count: number,
 *   pagination: { page: number, limit: number, total: number },
 *   data: Array<Object>
 * }}
 */
const formatTaskListResponse = (
  tasks = [],
  { page = 1, limit = tasks?.length || 10, total = tasks?.length || 0 } = {}
) => {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const data = safeTasks.map((task) => formatTaskResponse(task));

  return {
    success: true,
    count: data.length,
    pagination: {
      page,
      limit,
      total,
    },
    data,
  };
};

/**
 * Shapes a student profile with per-subject task progress computed by chaining
 * `.map()` and `.filter()` across `enrolledSubjects` and `tasks`.
 *
 * @param {Object} [student={}] - Student object.
 * @param {Array<Object>} [tasks=[]] - Array of task objects.
 * @returns {Object} Formatted student profile with embedded `subjectProgress`.
 */
const formatStudentProfileResponse = (
  { id = null, name = "", email = "", enrolledSubjects = [], createdAt = null } = {},
  tasks = []
) => {
  const safeSubjects = Array.isArray(enrolledSubjects) ? [...enrolledSubjects] : [];
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  const subjectProgress = safeSubjects.map((subject) => {
    const subjectTasks = safeTasks.filter(
      (task) => task?.subject?.toLowerCase() === subject?.toLowerCase()
    );
    const total = subjectTasks.length;
    const completed = subjectTasks.filter(
      (task) => task?.status === "completed"
    ).length;
    const pending = subjectTasks.filter(
      (task) => task?.status === "pending"
    ).length;
    const inProgress = subjectTasks.filter(
      (task) => task?.status === "in-progress"
    ).length;
    const completionRate =
      total > 0 ? Number(((completed / total) * 100).toFixed(2)) : 0;

    return {
      subject,
      totalTasks: total,
      completed,
      pending,
      inProgress,
      completionRate,
    };
  });

  return {
    id,
    name,
    email,
    enrolledSubjects: safeSubjects,
    createdAt,
    totalTasks: safeTasks.length,
    subjectProgress,
  };
};

/**
 * Groups formatted task responses by `subject` using `.reduce()` and spread.
 *
 * @param {Array<Object>} [tasks=[]] - Array of task objects.
 * @returns {Object<string, Array<Object>>} Map of subject name to formatted task list.
 */
const groupTasksBySubject = (tasks = []) => {
  const safeTasks = Array.isArray(tasks) ? tasks : [];

  return safeTasks.reduce((grouped, task) => {
    const subjectKey = task?.subject ?? "Uncategorized";
    const existing = grouped?.[subjectKey] ?? [];

    return {
      ...grouped,
      [subjectKey]: [...existing, formatTaskResponse(task)],
    };
  }, {});
};

/**
 * Shapes `db.getStats()` output into a clean API analytics response payload.
 *
 * @param {Object} [stats={}] - Output from `db.getStats()`.
 * @returns {Object} Standardized analytics response object.
 */
const formatStatsResponse = ({
  totalTasks = 0,
  byStatus = {},
  byPriority = {},
  averageCompletionRate = 0,
  mostActiveSubject = null,
} = {}) => ({
  success: true,
  analytics: {
    totalTasks,
    averageCompletionRate,
    mostActiveSubject,
    breakdown: {
      byStatus: { ...byStatus },
      byPriority: { ...byPriority },
    },
  },
  generatedAt: new Date().toISOString(),
});

module.exports = {
  formatTaskResponse,
  formatTaskListResponse,
  formatStudentProfileResponse,
  groupTasksBySubject,
  formatStatsResponse,
};
