import api from "./api.js";
import * as mockPerformanceService from "./mockPerformanceService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

function normalizeGrades(payload) {
  const raw = payload && typeof payload === "object" ? payload : {};
  const courses = Array.isArray(raw.courses) ? raw.courses : [];
  let gpa = raw.gpa;
  if (gpa == null) {
    const scored = courses
      .map((course) => (typeof course?.overall === "number" ? course.overall : null))
      .filter((value) => value != null);
    gpa = scored.length ? Number((scored.reduce((sum, value) => sum + value, 0) / scored.length).toFixed(1)) : 0;
  }
  return {
    studentId: raw.studentId || raw.student_id || "",
    courses,
    gpa,
    standing: raw.standing || "good",
  };
}

function normalizeAttendance(payload) {
  const raw = payload && typeof payload === "object" ? payload : {};
  const rate = typeof raw.rate === "number" ? raw.rate : (typeof raw.attendanceRate === "number" ? raw.attendanceRate : 0);
  return { ...raw, rate };
}

export async function getPerformance(userId) {
  if (useMocks) {
    return mockPerformanceService.getPerformance(userId);
  }

  const [record, attendanceSummary] = await Promise.all([
    api.get(`/students/${encodeURIComponent(userId)}/grades`).catch(() => null),
    api.get(`/students/${encodeURIComponent(userId)}/attendance/summary`).catch(() => null),
  ]);

  return {
    record: normalizeGrades(record),
    attendanceSummary: normalizeAttendance(attendanceSummary),
  };
}
