import { get, post } from "../client";
import type { AppNotification } from "../types";

/** Backend: routes/notifications.js */
export const notificationsApi = {
  notifications: () => get<{ notifications: AppNotification[]; unread: number }>("/api/notifications"),
  markNotificationRead: (id: number) => post<{ success: true }>(`/api/notifications/${id}/read`),
  markAllNotificationsRead: () => post<{ success: true }>("/api/notifications/read-all"),
};
