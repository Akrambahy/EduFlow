import api from "./api.js";
import * as mockCourseService from "./mockCourseService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

async function getAll(path) {
  const response = await api.get(path);
  if (Array.isArray(response)) return response;
  return response?.data || [];
}

export async function getCourseCatalog() {
  if (useMocks) {
    return mockCourseService.getCourseCatalog();
  }

  const [courses, enrollments] = await Promise.all([
    getAll("/courses?limit=100"),
    getAll("/enrollments?limit=100"),
  ]);

  return { courses, enrollments };
}

export async function getCourseDetail(courseId, studentId) {
  if (useMocks) {
    return mockCourseService.getCourseDetail(courseId, studentId);
  }

  const [course, modules, enrollments] = await Promise.all([
    api.get(`/courses/${encodeURIComponent(courseId)}`),
    api.get(`/courses/${encodeURIComponent(courseId)}/modules`),
    studentId
      ? getAll(`/enrollments?courseId=${encodeURIComponent(courseId)}&studentId=${encodeURIComponent(studentId)}&status=all&limit=20`)
      : Promise.resolve([]),
  ]);

  return {
    course,
    modules: modules || [],
    enrollment: (enrollments || []).find((item) => item.courseId === courseId && item.studentId === studentId) || null,
  };
}

export async function updateLessonProgress(lessonId, status) {
  if (useMocks) {
    return mockCourseService.updateLessonProgress?.(lessonId, status) ?? null;
  }

  return api.post(`/lessons/${encodeURIComponent(lessonId)}/progress`, { status });
}
