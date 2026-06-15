import React, { useEffect } from 'react';
import { DefaultTheme, ThemeProvider } from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';
import { Provider } from 'react-redux';
import { store } from '../store/store';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { AuthProvider } from '../components/AuthProvider';
import { LogBox, Appearance } from 'react-native';
import pushNotificationService from '../services/pushNotificationService';
import { CustomAlertProvider } from '../components/CustomAlertContext';
import 'react-native-reanimated';

// Force light theme globally
Appearance.setColorScheme('light');

// Disable specific warnings and errors in development
LogBox.ignoreLogs([
  'Unauthorized: Please login again',
  'Login failed:',
  'Invalid credentials',
]);

// In development, you can also ignore all logs (not recommended for debugging)
// LogBox.ignoreAllLogs(true);

export const unstable_settings = {
  initialRouteName: 'login',
};

export default function RootLayout() {
  // Setup push notifications
  useEffect(() => {
    // Setup notification listeners
    const { foregroundSubscription, responseSubscription } = pushNotificationService.setupNotificationListeners();

    // Cleanup on unmount
    return () => {
      foregroundSubscription.remove();
      responseSubscription.remove();
    };
  }, []);

  return (
    <Provider store={store}>
      <ErrorBoundary>
        <SafeAreaProvider >
          <ThemeProvider value={DefaultTheme}>
            <AuthProvider>
              <CustomAlertProvider>
                <Stack>
                  <Stack.Screen name="login" options={{ headerShown: false }} />
                  <Stack.Screen name="register" options={{ headerShown: false }} />
                  <Stack.Screen name="notification" options={{ headerShown: false }} />
                  <Stack.Screen name="createTrip" options={{ headerShown: false }} />
                  <Stack.Screen name="tripDetails" options={{ headerShown: false }} />
                  <Stack.Screen name="tripInfo" options={{ headerShown: false }} />
                  <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
                </Stack>
              </CustomAlertProvider>
            </AuthProvider>
            <StatusBar style="dark" />
            <Toast />
          </ThemeProvider>
        </SafeAreaProvider>
      </ErrorBoundary>
    </Provider>
  );
}
