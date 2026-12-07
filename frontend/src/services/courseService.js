import * as mockCourseService from "./mockCourseService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

function ensureMockMode() {
  if (!useMocks) {
    throw new Error(
      "Real course API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo course data.",
    );
  }
}

export async function getCourseCatalog() {
  ensureMockMode();
  return mockCourseService.getCourseCatalog();
}

export async function getCourseDetail(courseId, studentId) {
  ensureMockMode();
  return mockCourseService.getCourseDetail(courseId, studentId);
}
