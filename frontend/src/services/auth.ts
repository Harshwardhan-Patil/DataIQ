import { apiClient } from './api';
import { API_ENDPOINTS } from '../utils/constants';
import type { LoginCredentials, RegisterCredentials, AuthResponse, User } from '../types';

export const authService = {
  // Login user
  login: async (credentials: LoginCredentials): Promise<AuthResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.LOGIN, credentials);
    const { access_token, token_type } = response.data;
    
    // Get user info after login
    const userResponse = await apiClient.get(API_ENDPOINTS.ME, {
      headers: {
        Authorization: `Bearer ${access_token}`
      }
    });
    
    return {
      user: userResponse.data,
      tokens: {
        access_token,
        token_type,
        refresh_token: '' // Backend doesn't return refresh token yet
      }
    };
  },

  // Register new user
  register: async (credentials: RegisterCredentials): Promise<AuthResponse> => {
    // Register the user
    const registerResponse = await apiClient.post(API_ENDPOINTS.REGISTER, credentials);
    const user = registerResponse.data;
    
    // Auto-login after registration
    const loginResponse = await apiClient.post(API_ENDPOINTS.LOGIN, {
      email: credentials.email,
      password: credentials.password
    });
    const { access_token, token_type } = loginResponse.data;
    
    return {
      user,
      tokens: {
        access_token,
        token_type,
        refresh_token: ''
      }
    };
  },

  // Logout user
  logout: async (): Promise<void> => {
    await apiClient.post(API_ENDPOINTS.LOGOUT);
  },

  // Get current user
  getCurrentUser: async (): Promise<User> => {
    const response = await apiClient.get(API_ENDPOINTS.ME);
    return response.data;
  },

  // Refresh access token
  refreshToken: async (refreshToken: string): Promise<AuthResponse> => {
    const response = await apiClient.post(API_ENDPOINTS.REFRESH, {
      refresh_token: refreshToken,
    });
    return response.data;
  },
};
