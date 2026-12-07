import * as mockSessionService from "./mockSessionService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getSessions() {
  if (!useMocks) {
    throw new Error(
      "Real session API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo sessions.",
    );
  }

  return mockSessionService.getSessions();
}
