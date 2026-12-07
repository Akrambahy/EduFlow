import * as mockNotificationService from "./mockNotificationService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getNotifications() {
  if (!useMocks) {
    throw new Error(
      "Real notification API integration is not implemented yet. Enable VITE_USE_MOCKS to use demo notifications.",
    );
  }

  return mockNotificationService.getNotifications();
}
