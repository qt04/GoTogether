import { LoginRequest, LoginResponse, RegisterRequest, RegisterResponse } from '../types/login.type';
import { apiClient } from './api/apiClient';
import { TokenStorage } from './api/tokenStorage';
import { store } from '../store/store';
import { setUser, clearUser } from '../store/user';
import { setAuthenticated, setLoading } from '@/store/auth';
import pushNotificationService from './pushNotificationService';

export class AuthService {
  static async login(credentials: LoginRequest): Promise<LoginResponse> {
    try {
      const response = await apiClient.post<LoginResponse>('/auth/login', credentials);
      
      // BE trả về data với nested structure
      const responseData = response.data as LoginResponse;
      
      // Validate response structure
      if (!responseData || !responseData.data) {
        throw new Error('Invalid response structure from server');
      }
      
      if (!responseData.data.tokens || !responseData.data.tokens.accessToken) {
        throw new Error('No access token received from server');
      }
      
      if (!responseData.data.user) {
        throw new Error('No user data received from server');
      }
      
      // Store tokens
      await TokenStorage.setToken(responseData.data.tokens.accessToken);
      
      if (responseData.data.tokens.refreshToken) {
        await TokenStorage.setRefreshToken(responseData.data.tokens.refreshToken);
      }
      
      // Update Redux store
      store.dispatch(setUser(responseData.data.user));
      store.dispatch(setAuthenticated(true));
      
      // Register FCM token for push notifications
      pushNotificationService.registerDevice().catch(error => {
        console.log('Failed to register FCM token:', error);
        // Don't throw error, just log it - FCM registration failure shouldn't block login
      });
      
      return responseData;
    } catch (error) {
      //console.error('Login failed:', error);
      
      // Clear any partial state on error
      await TokenStorage.clearAllTokens();
      store.dispatch(clearUser());
      store.dispatch(setAuthenticated(false));
      
      throw error;
    }
  }

  static async register(userData: RegisterRequest): Promise<RegisterResponse> {
    try {
      const response = await apiClient.post<RegisterResponse>('/auth/register', userData);
      
      // BE trả về data với nested structure
      const responseData = response.data as RegisterResponse;
      
      if (responseData.data?.tokens?.accessToken) {
        await TokenStorage.setToken(responseData.data.tokens.accessToken);
        
        store.dispatch(setUser(responseData.data.user));
        store.dispatch(setAuthenticated(true));
        
        if (responseData.data.tokens.refreshToken) {
          await TokenStorage.setRefreshToken(responseData.data.tokens.refreshToken);
        }

        // Register FCM token for push notifications
        pushNotificationService.registerDevice().catch(error => {
          console.log('Failed to register FCM token:', error);
          // Don't throw error, just log it
        });
      }
      
      return responseData;
    } catch (error) {
      //console.error('Registration failed:', error);
      throw error;
    }
  }

  static async logout(): Promise<void> {
    try {
      // Call logout API to invalidate refresh token on server
      await apiClient.post('/auth/logout');
    } catch (error) {
      //console.error('Logout API call failed:', error);
      // Continue with local cleanup even if API call fails
    } finally {
      // Unregister FCM token
      await pushNotificationService.unregisterDevice();
      
      // Always clear local tokens and state
      await TokenStorage.clearAllTokens();
      // Clear user state in Redux
      store.dispatch(clearUser());
      store.dispatch(setAuthenticated(false));
      store.dispatch(setLoading(false));
    }
  }

  static async refreshToken(): Promise<string | null> {
    try {
      const refreshToken = await TokenStorage.getRefreshToken();
      if (!refreshToken) {
        throw new Error('No refresh token available');
      }

      const response = await apiClient.post<{data: {access_token: string}}>('/auth/refresh', {
        refreshToken: refreshToken,
      });

      if (response.data.data?.access_token) {
        await TokenStorage.setToken(response.data.data.access_token);
        return response.data.data.access_token;
      }

      return null;
    } catch (error) {
      //console.error('Token refresh failed:', error);
      await TokenStorage.clearAllTokens();
      return null;
    }
  }

  static async getCurrentUserFromAPI(): Promise<any> {
    try {
      const response = await apiClient.get<{data: any}>('/auth/me');
      return response.data.data;
    } catch (error) {
      //console.error('Get current user from API failed:', error);
      throw error;
    }
  }

  static async getCurrentUser(): Promise<any> {
    try {
      return store.getState().user.user;
    } catch (error) {
      //console.error('Get current user failed:', error);
      throw error;
    }
  }

  static async isAuthenticated(): Promise<boolean> {
    try {
      const token = await TokenStorage.getToken();
      if (!token) {
        return false;
      }

      // Check if user is in store (quick check)
      const user = store.getState().user.user;
      if (user) {
        return true;
      }

      // If no user in store, try to get from API
      try {
        const userData = await this.getCurrentUserFromAPI();
        if (userData) {
          store.dispatch(setUser(userData));
          store.dispatch(setAuthenticated(true));
          return true;
        }
        return false;
      } catch (error) {
        // Token might be expired, try to refresh
        const newToken = await this.refreshToken();
        if (newToken) {
          try {
            const userData = await this.getCurrentUserFromAPI();
            if (userData) {
              store.dispatch(setUser(userData));
              store.dispatch(setAuthenticated(true));
              return true;
            }
          } catch (refreshError) {
            //console.error('Failed to get user after token refresh:', refreshError);
          }
        }
        return false;
      }
    } catch (error) {
      //console.error('isAuthenticated check failed:', error);
      return false;
    }
  }

  static async checkAuthState(): Promise<boolean> {
    try {
      const token = await TokenStorage.getToken();
      
      if (!token) {
        return false;
      }

      // Try to get current user with existing token
      try {
        const user = await this.getCurrentUserFromAPI();
        
        // Update Redux store with user data
        store.dispatch(setUser(user));
        store.dispatch(setAuthenticated(true));
        
        return true;
      } catch (error) {
        // If token is invalid, try to refresh
        const newToken = await this.refreshToken();
        
        if (newToken) {
          // Try again with new token
          try {
            const user = await this.getCurrentUserFromAPI();
            
            store.dispatch(setUser(user));
            store.dispatch(setAuthenticated(true));
            
            return true;
          } catch (refreshError) {
            //console.error('Failed to get user after token refresh:', refreshError);
          }
        }
        
        // If refresh failed, clear everything
        await this.logout();
        return false;
      }
    } catch (error) {
      //console.error('Check auth state failed:', error);
      await this.logout();
      return false;
    }
  }

  static async updateProfile(updateData: {
    username?: string;
    email?: string;
    phone?: string;
    avatar?: any; // File object
  }): Promise<{data: any}> {
    try {
      // Check if avatar is provided to use FormData
      if (updateData.avatar) {
        const formData = new FormData();
        if (updateData.username) formData.append('username', updateData.username);
        if (updateData.email) formData.append('email', updateData.email);
        if (updateData.phone) formData.append('phone', updateData.phone);
        
        // Append avatar file
        formData.append('avatar', updateData.avatar);
        
        const response = await apiClient.put<{data: any}>('/auth/profile', formData);
        return response.data;
      } else {
        // No avatar, use regular JSON
        const response = await apiClient.put<{data: any}>('/auth/profile', updateData);
        return response.data;
      }
    } catch (error) {
      //console.error('Update profile failed:', error);
      throw error;
    }
  }

  static async changePassword(passwordData: {
    currentPassword: string;
    newPassword: string;
  }): Promise<{data: any}> {
    try {
      const response = await apiClient.put<{data: any}>('/auth/change-password', passwordData);
      return response.data;
    } catch (error) {
      //console.error('Change password failed:', error);
      throw error;
    }
  }

  // Update FCM token for push notifications
  static async updateFcmToken(fcmToken: string): Promise<void> {
    try {
      await apiClient.put('/auth/fcm-token', { fcmToken });
    } catch (error) {
      console.error('Update FCM token failed:', error);
      throw error;
    }
  }

  // Forgot password - send reset code to email
  static async forgotPassword(email: string): Promise<{data: any}> {
    try {
      const response = await apiClient.post<{data: any}>('/auth/forgot-password', { email });
      return response.data;
    } catch (error) {
      //console.error('Forgot password failed:', error);
      throw error;
    }
  }

  // Verify reset code
  static async verifyResetCode(email: string, code: string): Promise<{data: any}> {
    try {
      const response = await apiClient.post<{data: any}>('/auth/verify-reset-code', { email, code });
      return response.data;
    } catch (error) {
      //console.error('Verify reset code failed:', error);
      throw error;
    }
  }

  // Reset password with verified code
  static async resetPassword(email: string, code: string, newPassword: string): Promise<{data: any}> {
    try {
      const response = await apiClient.post<{data: any}>('/auth/reset-password', { 
        email, 
        code, 
        newPassword 
      });
      return response.data;
    } catch (error) {
      //console.error('Reset password failed:', error);
      throw error;
    }
  }
}