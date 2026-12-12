import { apiClient } from './client';
import type { NotificationItem, PageResponse } from '@/types';

export const notificationsApi = {
  list: (page = 0, size = 30) =>
    apiClient.get<PageResponse<NotificationItem>>('/notifications', { params: { page, size } }).then((r) => r.data),

  unreadCount: () =>
    apiClient.get<{ count: number }>('/notifications/unread-count').then((r) => r.data.count),

  markRead: (id: string) =>
    apiClient.patch<NotificationItem>(`/notifications/${id}/read`).then((r) => r.data),

  markAllRead: () =>
    apiClient.patch<{ updated: number }>('/notifications/read-all').then((r) => r.data),
};
