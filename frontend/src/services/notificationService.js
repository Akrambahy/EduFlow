import api from "./api.js";
import * as mockNotificationService from "./mockNotificationService.js";

const useMocks = import.meta.env.VITE_USE_MOCKS !== "false";

export async function getNotifications() {
  if (useMocks) {
    return mockNotificationService.getNotifications();
  }

  const response = await api.get("/notifications?limit=20");
  if (Array.isArray(response)) return response;
  return response?.data || [];
}

export async function markNotificationRead(id) {
  if (useMocks) {
    return mockNotificationService.markNotificationRead?.(id) ?? null;
  }

  return api.patch(`/notifications/${encodeURIComponent(id)}/read`);
}

export async function markAllNotificationsRead() {
  if (useMocks) {
    return mockNotificationService.markAllNotificationsRead?.() ?? { updated: 0 };
  }

  return api.post("/notifications/read-all");
}
