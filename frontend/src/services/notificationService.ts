import { NotificationItem, NotificationSummary } from '@/types';
import { apiRequest } from './api';

export const notificationService = {
  async getSummary(page?: string): Promise<NotificationSummary> {
    const query = page ? `?page=${encodeURIComponent(page)}` : '';
    return apiRequest<NotificationSummary>(`/notifications/summary/${query}`);
  },

  async markRead(id: number): Promise<NotificationItem> {
    return apiRequest<NotificationItem>(`/notifications/${id}/mark-read/`, {
      method: 'POST',
    });
  },

  async markPageRead(page: string): Promise<{ marked: number }> {
    return apiRequest<{ marked: number }>('/notifications/mark-page-read/', {
      method: 'POST',
      body: JSON.stringify({ page }),
    });
  },
};
