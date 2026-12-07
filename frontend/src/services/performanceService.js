import * as mockPerformanceService from "./mockPerformanceService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getPerformance(userId) {
  if (!useMocks) {
    throw new Error(
      "Real performance API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo performance data.",
    );
  }

  return mockPerformanceService.getPerformance(userId);
}
