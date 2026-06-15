import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import {
  NOTIFICATION_QUEUE,
  EmailJobData,
  PushNotificationJobData,
  NotificationJobType,
} from '../queues/notification.queue';

@Injectable()
export class NotificationQueueService {
  constructor(
    @InjectQueue(NOTIFICATION_QUEUE)
    private notificationQueue: Queue,
  ) {}

  async sendEmailJob(emailData: EmailJobData): Promise<void> {
    await this.notificationQueue.add(
      NotificationJobType.SEND_EMAIL,
      emailData,
      {
        priority: 2,
      },
    );
  }

  async sendPushNotificationJob(
    pushData: PushNotificationJobData,
  ): Promise<void> {
    await this.notificationQueue.add(NotificationJobType.SEND_PUSH, pushData, {
      priority: 1, // Higher priority for push notifications
    });
  }
}
