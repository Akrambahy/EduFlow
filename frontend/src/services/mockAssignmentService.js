import {
  demoAssignments,
  demoQuizQuestions,
  demoQuizzes,
  demoSubmissions,
} from "../data/assessments.js";

export async function getAssignmentData() {
  return {
    assignments: demoAssignments,
    submissions: demoSubmissions,
    quizzes: demoQuizzes,
    quizQuestions: demoQuizQuestions,
  };
}
