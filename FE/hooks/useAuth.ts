import { useEffect, useState } from 'react';
import { AuthService } from '../services/authService';

export interface AuthState {
  isAuthenticated: boolean;
  isLoading: boolean;
  user: any | null;
}

export const useAuth = () => {
  const [authState, setAuthState] = useState<AuthState>({
    isAuthenticated: false,
    isLoading: true,
    user: null,
  });

  useEffect(() => {
    checkAuthState();
  }, []);

  const checkAuthState = async () => {
    try {
      setAuthState(prev => ({ ...prev, isLoading: true }));
      
      const isAuthenticated = await AuthService.isAuthenticated();
      
      if (isAuthenticated) {
        try {
          const user = await AuthService.getCurrentUser();
          setAuthState({
            isAuthenticated: true,
            isLoading: false,
            user,
          });
        } catch (error) {
          await AuthService.logout();
          setAuthState({
            isAuthenticated: false,
            isLoading: false,
            user: null,
          });
        }
      } else {
        setAuthState({
          isAuthenticated: false,
          isLoading: false,
          user: null,
        });
      }
    } catch (error) {
      //console.error('Error checking auth state:', error);
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
      });
    }
  };

  const login = async (username: string, password: string) => {
    try {
      const response = await AuthService.login({ username, password });
      setAuthState({
        isAuthenticated: true,
        isLoading: false,
        user: response.data.user,
      });
      return response;
    } catch (error) {
      setAuthState(prev => ({ ...prev, isLoading: false }));
      throw error;
    }
  };

  const logout = async () => {
    try {
      await AuthService.logout();
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
      });
    } catch (error) {
      //console.error('Logout error:', error);
      // Even if logout fails, clear local state
      setAuthState({
        isAuthenticated: false,
        isLoading: false,
        user: null,
      });
    }
  };

  const refreshAuth = () => {
    checkAuthState();
  };

  return {
    ...authState,
    login,
    logout,
    refreshAuth,
  };
};