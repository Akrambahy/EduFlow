import {
  demoCourses,
  demoEnrollments,
  demoModules,
} from "../data/courses.js";

export async function getCourseCatalog() {
  return {
    courses: demoCourses,
    enrollments: demoEnrollments,
  };
}

export async function getCourseDetail(courseId, studentId) {
  const course =
    demoCourses.find((item) => item.id === courseId) || demoCourses[0];

  return {
    course,
    modules: demoModules[course.id] || null,
    enrollment: demoEnrollments.find(
      (item) => item.courseId === course.id && item.studentId === studentId,
    ),
  };
}

export async function updateLessonProgress() {
  return null;
}
