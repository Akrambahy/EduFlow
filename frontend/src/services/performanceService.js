import api from "./api.js";
import * as mockPerformanceService from "./mockPerformanceService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getPerformance(userId) {
  if (useMocks) {
    return mockPerformanceService.getPerformance(userId);
  }

  const [record, attendanceSummary] = await Promise.all([
    api.get(`/students/${encodeURIComponent(userId)}/grades`).catch(() => ({ courses: [], gpa: 0 })),
    api.get(`/students/${encodeURIComponent(userId)}/attendance/summary`).catch(() => ({ rate: 0 })),
  ]);

  if (!record?.courses?.length) {
    return mockPerformanceService.getPerformance(userId);
  }

  return { record, attendanceSummary };
}
