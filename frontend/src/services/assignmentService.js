import * as mockAssignmentService from "./mockAssignmentService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getAssignmentData() {
  if (!useMocks) {
    throw new Error(
      "Real assignment API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo assignment data.",
    );
  }

  return mockAssignmentService.getAssignmentData();
}
