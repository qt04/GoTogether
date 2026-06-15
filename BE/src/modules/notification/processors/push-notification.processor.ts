import { Processor, Process } from '@nestjs/bull';
import { Job } from 'bull';
// OLD: Firebase service (commented out, keeping for reference)
// import { FirebaseService } from '../services/firebase.service';
// NEW: Expo Push Notification Service
import { ExpoNotificationService } from '../services/expo-push.service';
import {
  NOTIFICATION_QUEUE,
  PushNotificationJobData,
  NotificationJobType,
} from '../queues/notification.queue';

@Processor(NOTIFICATION_QUEUE)
export class PushNotificationProcessor {
  constructor(
    // OLD: Firebase service (commented out)
    // private firebaseService: FirebaseService,
    // NEW: Expo service
    private expoNotificationService: ExpoNotificationService,
  ) {}

  @Process(NotificationJobType.SEND_PUSH)
  async handlePushNotification(job: Job<PushNotificationJobData>) {
    const { fcmToken, title, message, data } = job.data;

    try {
      // OLD: Firebase push notification (commented out)
      // await this.firebaseService.sendPushNotification(
      //   fcmToken,
      //   title,
      //   message,
      //   data,
      // );

      // NEW: Expo push notification
      await this.expoNotificationService.sendPushNotification(
        fcmToken,
        title,
        message,
        data,
      );

      console.log(`Push notification sent successfully to ${fcmToken}`);
    } catch (error) {
      console.error(`Failed to send push notification:`, error);
      throw error; // Bull will retry based on configuration
    }
  }
}
