import { api } from '@/lib/api';

export interface AuthUser {
  id: string;
  email: string;
  name: string;
  avatarUrl: string | null;
  role: string;
  teamId: string | null;
  isEmailVerified: boolean;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  expiresAt: number;
}

export interface AuthResponse {
  user: AuthUser | null;
  session: AuthSession | null;
  message: string;
}

export interface RegisterDto {
  email: string;
  password: string;
  name: string;
}

export interface LoginDto {
  email: string;
  password: string;
}

export interface OAuthUrlResponse {
  url: string;
  provider: string;
}

export interface VerifyOtpDto {
  email: string;
  token: string;
}

export interface ResendOtpDto {
  email: string;
}

// Token management
const TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'refresh_token';
const USER_KEY = 'auth_user';

// Helper to check if we're in the browser
const isBrowser = typeof window !== 'undefined';

export const authStorage = {
  getToken: () => isBrowser ? localStorage.getItem(TOKEN_KEY) : null,
  setToken: (token: string) => {
    if (isBrowser) localStorage.setItem(TOKEN_KEY, token);
  },
  getRefreshToken: () => isBrowser ? localStorage.getItem(REFRESH_TOKEN_KEY) : null,
  setRefreshToken: (token: string) => {
    if (isBrowser) localStorage.setItem(REFRESH_TOKEN_KEY, token);
  },
  getUser: () => {
    if (!isBrowser) return null;
    const user = localStorage.getItem(USER_KEY);
    return user ? JSON.parse(user) : null;
  },
  setUser: (user: AuthUser) => {
    if (isBrowser) localStorage.setItem(USER_KEY, JSON.stringify(user));
  },
  clearAuth: () => {
    if (!isBrowser) return;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
  },
  saveAuthResponse: (response: AuthResponse) => {
    if (response.session) {
      authStorage.setToken(response.session.accessToken);
      authStorage.setRefreshToken(response.session.refreshToken);
    }
    if (response.user) {
      authStorage.setUser(response.user);
    }
  },
};

// Configure axios interceptor to add token to requests
api.interceptors.request.use((config) => {
  const token = authStorage.getToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Auth API functions
export const authApi = {
  // Register with email/password
  register: async (data: RegisterDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/register', data);
    return response.data;
  },

  // Login with email/password
  login: async (data: LoginDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/login', data);
    authStorage.saveAuthResponse(response.data);
    return response.data;
  },

  // Get Google OAuth URL
  getGoogleOAuthUrl: async (redirectTo?: string): Promise<OAuthUrlResponse> => {
    const response = await api.get<OAuthUrlResponse>('/auth/google', {
      params: { redirectTo },
    });
    return response.data;
  },

  // Handle OAuth callback
  handleOAuthCallback: async (code: string): Promise<AuthResponse> => {
    const response = await api.get<AuthResponse>('/auth/callback', {
      params: { code },
    });
    authStorage.saveAuthResponse(response.data);
    return response.data;
  },

  // Get current user
  getCurrentUser: async (): Promise<AuthUser> => {
    const response = await api.get<AuthUser>('/auth/me');
    authStorage.setUser(response.data);
    return response.data;
  },

  // Logout
  logout: async (): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/logout');
    authStorage.clearAuth();
    return response.data;
  },

  // Forgot password
  forgotPassword: async (email: string): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/forgot-password', { email });
    return response.data;
  },

  // Refresh token
  refreshToken: async (refreshToken: string): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/refresh', { refreshToken });
    authStorage.saveAuthResponse(response.data);
    return response.data;
  },

  // Verify OTP
  verifyOtp: async (data: VerifyOtpDto): Promise<AuthResponse> => {
    const response = await api.post<AuthResponse>('/auth/verify-otp', data);
    authStorage.saveAuthResponse(response.data);
    return response.data;
  },

  // Resend OTP
  resendOtp: async (email: string): Promise<{ message: string }> => {
    const response = await api.post<{ message: string }>('/auth/resend-otp', { email });
    return response.data;
  },
};