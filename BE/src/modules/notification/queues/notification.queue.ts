export const NOTIFICATION_QUEUE = 'notification-queue';

export interface EmailJobData {
  email: string;
  tripName: string;
  inviterName: string;
}

export interface PushNotificationJobData {
  fcmToken: string;
  title: string;
  message: string;
  data?: Record<string, string>;
}

export enum NotificationJobType {
  SEND_EMAIL = 'send-email',
  SEND_PUSH = 'send-push',
}
