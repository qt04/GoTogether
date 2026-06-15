import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository, In } from 'typeorm';
import { Notification } from './entities/notification.entity';
import { CreateNotificationDto } from './dto/create-notification.dto';
import { FirebaseService } from './services/firebase.service';
import { User } from '../user/entities/user.entity';
import { NotificationQueueService } from './services/notification-queue.service';

@Injectable()
export class NotificationService {
  constructor(
    @InjectRepository(Notification)
    private notificationRepository: Repository<Notification>,
    @InjectRepository(User)
    private userRepository: Repository<User>,
    private firebaseService: FirebaseService,
    private notificationQueueService: NotificationQueueService,
  ) {}

  async create(
    createNotificationDto: CreateNotificationDto,
  ): Promise<Notification> {
    const notification = this.notificationRepository.create(
      createNotificationDto,
    );
    const savedNotification =
      await this.notificationRepository.save(notification);

    // Queue push notification job (non-blocking)
    const user = await this.userRepository.findOne({
      where: { userId: createNotificationDto.userId },
      select: ['fcm_token'],
    });

    if (user?.fcm_token) {
      const metadata = createNotificationDto.metadata || {};
      const dataPayload: Record<string, string> = {
        notificationId: savedNotification.notificationId,
        type: createNotificationDto.type,
      };

      // Convert metadata to strings for FCM data payload
      Object.keys(metadata).forEach((key) => {
        dataPayload[key] = String(metadata[key]);
      });

      // Redis Queue Service - Enabled (using queue for push notifications)
      this.notificationQueueService
        .sendPushNotificationJob({
          fcmToken: user.fcm_token,
          title: createNotificationDto.title,
          message: createNotificationDto.message,
          data: dataPayload,
        })
        .catch((error) =>
          console.error('Failed to queue push notification:', error),
        );
    }

    return savedNotification;
  }

  async findUserNotifications(userId: string): Promise<Notification[]> {
    return await this.notificationRepository.find({
      where: { userId },
      order: { createdAt: 'DESC' },
    });
  }

  async getUnreadCount(userId: string): Promise<number> {
    return await this.notificationRepository.count({
      where: { userId, isRead: false },
    });
  }

  async markAsRead(notificationIds: string[], userId: string): Promise<void> {
    await this.notificationRepository.update(
      {
        notificationId: In(notificationIds),
        userId,
      },
      { isRead: true },
    );
  }

  async markAllAsRead(userId: string): Promise<void> {
    await this.notificationRepository.update({ userId }, { isRead: true });
  }
}
