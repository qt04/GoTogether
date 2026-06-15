import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { BullModule } from '@nestjs/bull';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { Notification } from './entities/notification.entity';
import { FirebaseService } from './services/firebase.service';
import { ExpoNotificationService } from './services/expo-push.service';
import { User } from '../user/entities/user.entity';
import { NOTIFICATION_QUEUE } from './queues/notification.queue';
import { EmailProcessor } from './processors/email.processor';
import { PushNotificationProcessor } from './processors/push-notification.processor';
import { UserModule } from '../user/user.module';
import { NotificationQueueService } from './services/notification-queue.service';
import { RedisHealthService } from './services/redis-health.service';

@Module({
  imports: [
    TypeOrmModule.forFeature([Notification, User]),
    // Redis/Bull Queue - Enabled
    BullModule.registerQueueAsync({
      name: NOTIFICATION_QUEUE,
      imports: [ConfigModule],
      useFactory: (configService: ConfigService) => {
        const redisHost = configService.get<string>('REDIS_HOST', {
          infer: true,
        });
        const redisPort = configService.get<number>('REDIS_PORT', {
          infer: true,
        });

        console.log(`🔄 Connecting to Redis at ${redisHost}:${redisPort}...`);

        return {
          redis: {
            host: redisHost,
            port: redisPort,
            password: configService.get<string>('REDIS_PASSWORD', {
              infer: true,
            }),
            retryStrategy: (times: number) => {
              const delay = Math.min(times * 50, 2000);
              console.log(`🔄 Redis retry attempt ${times}, delay: ${delay}ms`);
              return delay;
            },
          },
          defaultJobOptions: {
            attempts: 3,
            backoff: {
              type: 'exponential',
              delay: 2000,
            },
            removeOnComplete: true,
            removeOnFail: false,
          },
        };
      },
      inject: [ConfigService],
    }),
    UserModule,
  ],
  controllers: [NotificationController],
  providers: [
    NotificationService,
    FirebaseService,
    ExpoNotificationService,
    // Queue services - Enabled
    NotificationQueueService,
    RedisHealthService,
    EmailProcessor,
    PushNotificationProcessor,
  ],
  exports: [NotificationService, NotificationQueueService],
})
export class NotificationModule {}
