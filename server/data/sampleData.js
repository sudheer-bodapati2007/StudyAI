// ============================================================================
// Student Data Model
// ============================================================================
// Defines the sample student profile with enrolled subjects and metadata.
const student = {
  id: 1,
  name: "Alice",
  email: "alice@example.com",
  enrolledSubjects: ["JavaScript", "React", "Node.js"],
  createdAt: "2026-12-01T09:00:00.000Z",
};

// ============================================================================
// Tasks Data Model
// ============================================================================
// Defines 5 sample study tasks across different statuses, priorities, and due dates.
// Includes overdue non-completed tasks (dueDate before 2026-12-08) for testing.
const tasks = [
  {
    id: 1,
    title: "Review JavaScript closures and scope",
    subject: "JavaScript",
    status: "completed",
    priority: "high",
    dueDate: "2026-12-03",
  },
  {
    id: 2,
    title: "Build reusable React form components",
    subject: "React",
    status: "pending",
    priority: "high",
    dueDate: "2026-12-05",
  },
  {
    id: 3,
    title: "Practice async/await error handling",
    subject: "JavaScript",
    status: "in-progress",
    priority: "medium",
    dueDate: "2026-12-07",
  },
  {
    id: 4,
    title: "Set up Express routing in Node.js",
    subject: "Node.js",
    status: "pending",
    priority: "medium",
    dueDate: "2026-12-12",
  },
  {
    id: 5,
    title: "Complete React state management quiz",
    subject: "React",
    status: "completed",
    priority: "low",
    dueDate: "2026-12-04",
  },
];

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Filters and returns tasks matching the given status using strict equality.
 * @param {Array<Object>} taskList - Array of task objects.
 * @param {string} status - Target task status ("pending", "completed", or "in-progress").
 * @returns {Array<Object>} Filtered array of matching tasks.
 */
const getTasksByStatus = (taskList, status) => {
  return taskList.filter((task) => task.status === status);
};

/**
 * Builds a formatted multi-line summary string for a student and their tasks.
 * @param {Object} studentObj - Student profile object.
 * @param {Array<Object>} taskList - Array of task objects.
 * @returns {string} Multi-line summary of student details and task counts.
 */
const getStudentSummary = (studentObj, taskList) => {
  const pendingCount = getTasksByStatus(taskList, "pending").length;
  const completedCount = getTasksByStatus(taskList, "completed").length;
  const inProgressCount = getTasksByStatus(taskList, "in-progress").length;

  return `Student: ${studentObj.name} (${studentObj.email})
Enrolled in: ${studentObj.enrolledSubjects.join(", ")}
Total Tasks: ${taskList.length} | Pending: ${pendingCount} | Completed: ${completedCount} | In-Progress: ${inProgressCount}`;
};

/**
 * Returns all non-completed tasks whose dueDate is strictly before today.
 * Parses YYYY-MM-DD strings as local calendar dates for accurate comparison.
 * @param {Array<Object>} taskList - Array of task objects.
 * @returns {Array<Object>} Array of overdue, non-completed tasks.
 */
const getOverdueTasks = (taskList) => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  return taskList.filter((task) => {
    if (task.status === "completed") {
      return false;
    }

    const [year, month, day] = task.dueDate.split("-").map(Number);
    const taskDueDate = new Date(year, month - 1, day);

    return taskDueDate < today;
  });
};

// ============================================================================
// Immutability Protection & Exports
// ============================================================================
// Deep-freeze initial seed data so consumers cannot mutate exported objects.
const frozenStudent = Object.freeze({
  ...student,
  enrolledSubjects: Object.freeze([...student.enrolledSubjects]),
});

const frozenTasks = Object.freeze(
  tasks.map((task) => Object.freeze({ ...task }))
);

// ============================================================================
// Verification & Console Output Tests (Direct Execution Only)
// ============================================================================
if (require.main === module) {
  console.log("=== Student Summary ===");
  console.log(getStudentSummary(frozenStudent, frozenTasks));

  console.log("\n=== Pending Tasks ===");
  console.log(getTasksByStatus(frozenTasks, "pending"));

  console.log("\n=== Overdue Tasks ===");
  console.log(getOverdueTasks(frozenTasks));
}

module.exports = {
  student: frozenStudent,
  tasks: frozenTasks,
  getTasksByStatus,
  getStudentSummary,
  getOverdueTasks,
};
