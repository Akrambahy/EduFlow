import api from "./api.js";
import * as mockAssignmentService from "./mockAssignmentService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

async function getAll(path) {
  const response = await api.get(path);
  return response?.data || [];
}

export async function getAssignmentData() {
  if (useMocks) {
    return mockAssignmentService.getAssignmentData();
  }

  const [assignments, submissions, quizzes] = await Promise.all([
    getAll("/assignments?limit=100"),
    getAll("/submissions?limit=100").catch(() => []),
    getAll("/quizzes?limit=100").catch(() => []),
  ]);

  if (!assignments.length && !quizzes.length) {
    return mockAssignmentService.getAssignmentData();
  }

  return {
    assignments,
    submissions,
    quizzes,
    quizQuestions: {},
  };
}
