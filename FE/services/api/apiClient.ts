import { TokenStorage } from '../api/tokenStorage';
import { router } from 'expo-router';

export interface ApiResponse<T = any> {
  data: T;
  message?: string;
  statusCode?: number;
}

class HttpClient {
  private baseURL: string;
  private isRefreshing: boolean = false;
  private refreshPromise: Promise<string | null> | null = null;
  private isRedirecting: boolean = false;

  constructor(baseURL: string) {
    this.baseURL = baseURL;
  }

  private async refreshTokenIfNeeded(): Promise<string | null> {
    // Prevent multiple concurrent refresh attempts
    if (this.isRefreshing) {
      return this.refreshPromise;
    }

    this.isRefreshing = true;
    this.refreshPromise = this.performTokenRefresh();

    try {
      const result = await this.refreshPromise;
      return result;
    } finally {
      this.isRefreshing = false;
      this.refreshPromise = null;
    }
  }

  private async performTokenRefresh(): Promise<string | null> {
    try {
      const refreshToken = await TokenStorage.getRefreshToken();
      if (!refreshToken) {
        console.log('🔄 No refresh token available');
        return null;
      }

      console.log('🔄 Attempting to refresh access token...');
      const response = await fetch(`${this.baseURL}/auth/refresh`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          refreshToken: refreshToken,
        }),
      });

      if (response.ok) {
        const data = await response.json();
        console.log('✅ Token refresh successful, response:', JSON.stringify(data).substring(0, 200));
        
        // Check different possible response structures
        const accessToken = data.data?.access_token || data.access_token || data.data?.accessToken;
        const newRefreshToken = data.data?.refresh_token || data.refresh_token || data.data?.refreshToken;
        
        if (accessToken) {
          console.log('💾 Saving new access token...');
          await TokenStorage.setToken(accessToken);
          // Also update refresh token if provided
          if (newRefreshToken) {
            console.log('💾 Saving new refresh token...');
            await TokenStorage.setRefreshToken(newRefreshToken);
          }
          console.log('✅ Tokens saved successfully');
          return accessToken;
        } else {
          console.log('❌ No access token in response:', data);
        }
      } else {
        const errorData = await response.json().catch(() => ({}));
        console.log('❌ Token refresh failed:', response.status, errorData);
      }

      return null;
    } catch (error) {
      console.error('❌ Token refresh error:', error);
      return null;
    }
  }

  private async getAuthHeaders(isFormData: boolean = false): Promise<Record<string, string>> {
    const token = await TokenStorage.getToken();
    const headers: Record<string, string> = {};

    // Don't set Content-Type for FormData - browser will set it with boundary
    if (!isFormData) {
      headers['Content-Type'] = 'application/json';
    }

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<ApiResponse<T>> {
    const url = `${this.baseURL}${endpoint}`;
    const isFormData = options.body instanceof FormData;
    const headers = await this.getAuthHeaders(isFormData);

    const config: RequestInit = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    };

    try {
      const response = await fetch(url, config);
      
      // Handle 401 Unauthorized
      if (response.status === 401) {
        console.log('⚠️ Got 401 Unauthorized for:', endpoint);
        
        // If already redirecting, don't process further
        if (this.isRedirecting) {
          throw new Error('Unauthorized: Please login again');
        }
        
        // Don't try to refresh for auth endpoints to avoid infinite loops
        if (endpoint.includes('/auth/login') || 
            endpoint.includes('/auth/refresh') || 
            endpoint.includes('/auth/logout')) {
          await TokenStorage.clearAllTokens();
          throw new Error('Unauthorized: Please login again');
        }

        console.log('🔄 Attempting token refresh...');
        // Try to refresh token once
        const newToken = await this.refreshTokenIfNeeded();
        if (newToken) {
          console.log('✅ Token refreshed, retrying original request for:', endpoint);
          
          // Small delay to ensure token is fully saved
          await new Promise(resolve => setTimeout(resolve, 100));
          
          // Retry the original request with new token
          const retryHeaders = await this.getAuthHeaders(isFormData);
          const retryConfig: RequestInit = {
            ...options,
            headers: {
              ...retryHeaders,
              ...options.headers,
            },
          };

          const retryResponse = await fetch(url, retryConfig);
          
          if (retryResponse.ok) {
            console.log('✅ Retry successful for:', endpoint);
            const retryData = await retryResponse.json();
            return {
              data: retryData,
              statusCode: retryResponse.status,
              message: retryData.message || 'Success'
            };
          } else {
            console.log('❌ Retry failed for:', endpoint, 'Status:', retryResponse.status);
            // If retry also gets 401, don't try again - just logout
            if (retryResponse.status === 401) {
              console.log('❌ Token still invalid after refresh, forcing logout...');
              await this.handleUnauthorized();
              throw new Error('Unauthorized: Please login again');
            }
          }
        } else {
          console.log('❌ Token refresh failed, redirecting to login...');
        }

        // If refresh failed or retry failed, clear tokens and redirect
        await this.handleUnauthorized();
        throw new Error('Unauthorized: Please login again');
      }

      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        try {
          const errorData = await response.json();
          // Backend trả về error với format: { message, statusCode, error? }
          if (errorData.message) {
            errorMessage = errorData.message;
          } else if (errorData.error) {
            errorMessage = errorData.error;
          } else if (Array.isArray(errorData.message)) {
            // Handle validation errors from NestJS
            errorMessage = errorData.message.join(', ');
          }
        } catch (parseError) {
          // Keep the original HTTP error message if parsing fails
        }
        
        throw new Error(errorMessage);
      }

      const data = await response.json();
      
      // Validate that we got proper JSON response
      if (!data) {
        throw new Error('Empty response from server');
      }
      
      // Trả về data trực tiếp từ backend 
      // Không cần wrap vì backend đã trả về đúng format
      return {
        data: data,
        statusCode: response.status,
        message: data.message || 'Success'
      };
    } catch (error) {
      //console.error('API Request failed:', error);
      
      // Handle network errors
      if (error instanceof TypeError && error.message.includes('fetch')) {
        throw new Error('Network error: Please check your internet connection');
      }
      
      // Handle timeout errors
      if (error instanceof Error && error.name === 'AbortError') {
        throw new Error('Request timeout: Please try again');
      }
      
      // Re-throw the error as-is if it's already an Error object
      throw error;
    }
  }

  private async handleUnauthorized(): Promise<void> {
    // Prevent multiple redirects - never reset this flag once set
    if (this.isRedirecting) {
      return;
    }
    
    this.isRedirecting = true;
    await TokenStorage.clearAllTokens();
    
    // Navigate to login immediately
    try {
      router.replace('/login');
    } catch (error) {
      // Ignore navigation errors
      console.error('Navigation error:', error);
    }
  }

  async get<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'GET',
    });
  }

  async post<T>(endpoint: string, data?: any, options?: { headers?: Record<string, string> }): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    
    return this.request<T>(endpoint, {
      method: 'POST',
      body: isFormData ? data : (data ? JSON.stringify(data) : undefined),
      headers: options?.headers,
    });
  }

  async put<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    
    return this.request<T>(endpoint, {
      method: 'PUT',
      body: isFormData ? data : (data ? JSON.stringify(data) : undefined),
    });
  }

  async delete<T>(endpoint: string): Promise<ApiResponse<T>> {
    return this.request<T>(endpoint, {
      method: 'DELETE',
    });
  }

  async patch<T>(endpoint: string, data?: any): Promise<ApiResponse<T>> {
    const isFormData = data instanceof FormData;
    
    return this.request<T>(endpoint, {
      method: 'PATCH',
      body: isFormData ? data : (data ? JSON.stringify(data) : undefined),
    });
  }
}

const API_BASE_URL = process.env.EXPO_PUBLIC_BASE_URL || 'http://192.168.88.104:3000/api';

export const apiClient = new HttpClient(API_BASE_URL);

export default apiClient;