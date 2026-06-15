import { Injectable, OnModuleInit } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bull';
import { Queue } from 'bull';
import { NOTIFICATION_QUEUE } from '../queues/notification.queue';

@Injectable()
export class RedisHealthService implements OnModuleInit {
  constructor(
    @InjectQueue(NOTIFICATION_QUEUE)
    private notificationQueue: Queue,
  ) {}

  async onModuleInit() {
    try {
      const client = await this.notificationQueue.client;

      client.on('connect', () => {
        console.log('✅ Redis connected successfully');
      });

      client.on('error', (error) => {
        console.error('❌ Redis connection error:', error.message);
      });

      client.on('ready', () => {
        console.log('✅ Redis is ready to accept commands');
      });

      // Test connection
      await client.ping();
      console.log('✅ Redis ping successful');
    } catch (error) {
      console.error('❌ Failed to connect to Redis:', error.message);
      console.warn('⚠️  Notifications will not work without Redis');
    }
  }
}
