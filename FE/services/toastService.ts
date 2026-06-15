import Toast from 'react-native-toast-message';
import * as Haptics from 'expo-haptics';

export type ToastType = 'success' | 'error' | 'info';

interface ToastOptions {
  duration?: number;
  haptic?: boolean;
  position?: 'top' | 'bottom';
}

class ToastService {
  private static instance: ToastService;
  
  public static getInstance(): ToastService {
    if (!ToastService.instance) {
      ToastService.instance = new ToastService();
    }
    return ToastService.instance;
  }

  public success(text: string, options: ToastOptions = {}) {
    this.show('success', 'Success', text, options);
  }

  public error(text: string, options: ToastOptions = {}) {
    this.show('error', 'Error', text, options);
  }

  public info(text: string, options: ToastOptions = {}) {
    this.show('info', 'Info', text, options);
  }

  private show(type: ToastType, text1: string, text2: string, options: ToastOptions = {}) {
    const { duration = 3000, haptic = true, position = 'top' } = options;

    // Add haptic feedback
    if (haptic) {
      switch (type) {
        case 'success':
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          break;
        case 'error':
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
          break;
        default:
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      }
    }

    Toast.show({
      type,
      text1,
      text2,
      position,
      visibilityTime: duration,
      autoHide: true,
      topOffset: 60,
      bottomOffset: 100,
      text1Style: { fontSize: 16, fontWeight: 'bold' },
      text2Style: { fontSize: 14 },
    });
  }
}

// Create singleton instance
const toast = ToastService.getInstance();

export default toast;