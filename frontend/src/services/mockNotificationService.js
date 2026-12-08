import { demoNotifications } from "../data/assessments.js";

let notifications = demoNotifications.map((item) => ({ ...item }));

export async function getNotifications() {
  return notifications.map((item) => ({ ...item }));
}

export async function markNotificationRead(id) {
  notifications = notifications.map((item) =>
    item.id === id ? { ...item, read: true, readAt: item.readAt || new Date().toISOString() } : item,
  );
  return notifications.find((item) => item.id === id) || null;
}

export async function markAllNotificationsRead() {
  const unread = notifications.filter((item) => !item.read).length;
  notifications = notifications.map((item) => ({
    ...item,
    read: true,
    readAt: item.readAt || new Date().toISOString(),
  }));
  return { updated: unread };
}
