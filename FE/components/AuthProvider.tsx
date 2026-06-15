import React, { useEffect, useState } from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { router, useSegments } from 'expo-router';
import { AuthService } from '../services/authService';
import { useSelector } from 'react-redux';
import { RootState } from '../store/store';

interface AuthProviderProps {
  children: React.ReactNode;
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [isLoading, setIsLoading] = useState(true);
  const segments = useSegments();
  const isAuthenticated = useSelector((state: RootState) => state.auth.isAuthenticated);

  useEffect(() => {
    checkAuthState();
  }, []);

  useEffect(() => {
    if (!isLoading) {
      const inTabsGroup = segments[0] === '(tabs)';
      const inCreateTripGroup = segments[0] === 'createTrip';
      const isProtectedRoute = inTabsGroup || inCreateTripGroup;
      
      if (!isAuthenticated && isProtectedRoute) {
        // User is not authenticated but trying to access protected routes
        console.log('Redirecting to login - not authenticated');
        router.replace('/login');
      } else if (isAuthenticated && !isProtectedRoute && segments[0] !== 'notification') {
        // User is authenticated but on login/register screen
        const currentRoute = segments[0] || '';
        if (currentRoute === 'login' || currentRoute === 'register' || !currentRoute) {
          router.replace('/(tabs)');
        }
      }
    }
  }, [isAuthenticated, segments, isLoading]);

  const checkAuthState = async () => {
    try {
      setIsLoading(true);
      
      await AuthService.checkAuthState();
      
    } catch (error) {
      //console.error('Auth state check failed:', error);
    } finally {
      setIsLoading(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#F4C430" />
      </View>
    );
  }

  return <>{children}</>;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#fff',
  },
});