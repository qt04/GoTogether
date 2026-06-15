import { Injectable } from '@nestjs/common';
import { Expo, ExpoPushMessage, ExpoPushTicket } from 'expo-server-sdk';

@Injectable()
export class ExpoNotificationService {
  private expo: Expo;

  constructor() {
    this.expo = new Expo();
  }

  /**
   * Send push notification to a single device
   * @param token - Expo push token (format: ExponentPushToken[xxx])
   * @param title - Notification title
   * @param body - Notification body
   * @param data - Additional data to send with notification
   */
  async sendPushNotification(
    token: string,
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<void> {
    // Check if token is valid Expo push token
    if (!Expo.isExpoPushToken(token)) {
      console.error(`Invalid Expo push token: ${token}`);
      return;
    }

    try {
      const message: ExpoPushMessage = {
        to: token,
        sound: 'default',
        title,
        body,
        data: data || {},
        priority: 'high',
      };

      const tickets = await this.expo.sendPushNotificationsAsync([message]);
      this.handleTickets(tickets);
    } catch (error) {
      console.error('Failed to send push notification:', error);
      throw error;
    }
  }

  /**
   * Send push notification to multiple devices
   * @param tokens - Array of Expo push tokens
   * @param title - Notification title
   * @param body - Notification body
   * @param data - Additional data to send with notification
   */
  async sendMulticastNotification(
    tokens: string[],
    title: string,
    body: string,
    data?: Record<string, any>,
  ): Promise<void> {
    if (tokens.length === 0) {
      return;
    }

    // Filter out invalid tokens
    const validTokens = tokens.filter((token) => Expo.isExpoPushToken(token));

    if (validTokens.length === 0) {
      console.warn('No valid Expo push tokens found');
      return;
    }

    try {
      // Expo recommends sending in chunks of 100
      const chunks = this.expo.chunkPushNotifications(
        validTokens.map((token) => ({
          to: token,
          sound: 'default',
          title,
          body,
          data: data || {},
          priority: 'high',
        })),
      );

      let successCount = 0;
      let failureCount = 0;

      for (const chunk of chunks) {
        try {
          const tickets = await this.expo.sendPushNotificationsAsync(chunk);
          const result = this.handleTickets(tickets);
          successCount += result.success;
          failureCount += result.failure;
        } catch (error) {
          console.error('Error sending chunk:', error);
          failureCount += chunk.length;
        }
      }

      console.log(
        `Push notifications sent: ${successCount} succeeded, ${failureCount} failed out of ${validTokens.length} total`,
      );
    } catch (error) {
      console.error('Failed to send multicast notification:', error);
      throw error;
    }
  }

  /**
   * Handle push notification tickets and check for errors
   */
  private handleTickets(tickets: ExpoPushTicket[]): {
    success: number;
    failure: number;
  } {
    let successCount = 0;
    let failureCount = 0;

    tickets.forEach((ticket) => {
      if (ticket.status === 'error') {
        failureCount++;
        console.error(
          `Error sending notification: ${ticket.message}`,
          ticket.details,
        );

        // Handle specific error types
        if (ticket.details?.error === 'DeviceNotRegistered') {
          console.warn('Device token is no longer valid, should be removed');
          // TODO: Remove invalid token from database
        }
      } else {
        successCount++;
      }
    });

    return { success: successCount, failure: failureCount };
  }

  /**
   * Validate if a token is a valid Expo push token
   */
  isValidExpoPushToken(token: string): boolean {
    return Expo.isExpoPushToken(token);
  }
}
