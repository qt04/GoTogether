import apiClient from './api/apiClient';

export type NotificationType = 
  | 'TRIP_INVITATION' 
  | 'MEMBER_JOINED' 
  | 'TRIP_UPDATED'
  | 'TRIP_DELETED';

export interface Notification {
  notificationId: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  metadata?: {
    tripId?: string;
    tripName?: string;
    inviterId?: string;
    inviterName?: string;
    memberId?: string;
    memberName?: string;
  };
}

export interface UnreadCountResponse {
  unreadCount: number;
}

class NotificationService {
  // Get all notifications
  async getNotifications(): Promise<Notification[]> {
    try {
      console.log('Fetching notifications...');
      const response = await apiClient.get<{ data: Notification[] }>('/notifications');
      console.log('API Response:', response.data);
      console.log('Notifications count:', response.data.data?.length || 0);
      return response.data.data || [];
    } catch (error: any) {
      console.error('Error fetching notifications:', error);
      console.error('Error response:', error.response?.data);
      console.error('Error status:', error.response?.status);
      throw error;
    }
  }

  // Get unread count
  async getUnreadCount(): Promise<number> {
    try {
      const response = await apiClient.get<{ data: UnreadCountResponse }>('/notifications/unread-count');
      return response.data.data?.unreadCount || 0;
    } catch (error) {
      console.error('Error fetching unread count:', error);
      throw error;
    }
  }

  // Mark notifications as read
  async markAsRead(notificationIds: string[]): Promise<void> {
    try {
      await apiClient.patch('/notifications/mark-read', { notificationIds });
    } catch (error) {
      console.error('Error marking notifications as read:', error);
      throw error;
    }
  }

  // Mark all notifications as read
  async markAllAsRead(): Promise<void> {
    try {
      await apiClient.post('/notifications/mark-all-read');
    } catch (error) {
      console.error('Error marking all notifications as read:', error);
      throw error;
    }
  }
}

export default new NotificationService();
