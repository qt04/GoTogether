import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { apiClient } from './api/apiClient';

// Configure notification behavior
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function getFcmToken() {
  if (!Device.isDevice) {
    console.log('Not a physical device, Expo Push Token not available');
    return null;
  }

  const { status } = await Notifications.requestPermissionsAsync();
  if (status !== 'granted') {
    console.log('Notification permission not granted');
    return null;
  }

  // OLD: getDevicePushTokenAsync() returns native token (Firebase/APNs)
  // const token = (await Notifications.getDevicePushTokenAsync()).data;

  // NEW: getExpoPushTokenAsync() returns Expo Push Token (works with Expo Push Service)
  const token = (
    await Notifications.getExpoPushTokenAsync({
      projectId: 'dddf6071-5dc0-4d5e-b41a-000da28a7f42', // From app.json extra.eas.projectId
    })
  ).data;

  console.log('Expo Push Token:', token);
  return token;
}

class PushNotificationService {
  private fcmToken: string | null = null;

  // Register device and send FCM token to backend
  async registerDevice() {
    try {
      const token = await getFcmToken();
      
      if (!token) {
        console.log('No FCM token available');
        return;
      }

      this.fcmToken = token;

      // Send token to backend
      await apiClient.put('/auth/fcm-token', { fcmToken: token });
      console.log('FCM token registered successfully');
    } catch (error) {
      console.error('Failed to register FCM token:', error);
      throw error;
    }
  }

  // Unregister device (clear FCM token on backend)
  async unregisterDevice() {
    try {
      if (!this.fcmToken) {
        return;
      }

      // Send empty token to backend to unregister
      await apiClient.put('/auth/fcm-token', { fcmToken: '' });
      this.fcmToken = null;
      console.log('FCM token unregistered successfully');
    } catch (error) {
      console.error('Failed to unregister FCM token:', error);
      // Don't throw error during logout
    }
  }

  // Setup notification listeners
  setupNotificationListeners() {
    // Listen for notifications received while app is in foreground
    const foregroundSubscription = Notifications.addNotificationReceivedListener(notification => {
      console.log('Notification received in foreground:', notification);
    });

    // Listen for notification interactions (when user taps notification)
    const responseSubscription = Notifications.addNotificationResponseReceivedListener(response => {
      console.log('Notification tapped:', response);
      // Handle notification tap (navigate to specific screen, etc.)
    });

    return {
      foregroundSubscription,
      responseSubscription,
    };
  }

  // Get current FCM token
  getCurrentToken() {
    return this.fcmToken;
  }
}

export default new PushNotificationService();
