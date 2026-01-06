import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { VerifyOtpDto } from '@/services/auth';
import {
  authApi,
  authStorage,
} from '@/services/auth';

export const useAuth = () => {
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  // Check if we're in the browser
  const isBrowser = typeof window !== 'undefined';

  // Get current user query (only on client side)
  const { data: user, isLoading } = useQuery({
    queryKey: ['currentUser'],
    queryFn: authApi.getCurrentUser,
    enabled: isBrowser && !!authStorage.getToken(),
    retry: false,
  });

  // Register mutation
  const registerMutation = useMutation({
    mutationFn: authApi.register,
    onSuccess: (data) => {
      if (data.session) {
        // If we got a session, save it and redirect to onboarding
        authStorage.saveAuthResponse(data);
        queryClient.invalidateQueries({ queryKey: ['currentUser'] });
        navigate({ to: '/onboarding' });
      }
      // If no session, the calling component will handle the redirect
    },
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: authApi.login,
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      if (data.user) {
        navigate({ to: '/' });
      }
    },
  });

  // Google OAuth - get URL
  const getGoogleOAuthUrl = async () => {
    const { url } = await authApi.getGoogleOAuthUrl('/onboarding');
    window.location.href = url;
  };

  // Handle OAuth callback
  const handleOAuthCallbackMutation = useMutation({
    mutationFn: authApi.handleOAuthCallback,
    onSuccess: (data) => {
      // Save authentication credentials
      authStorage.saveAuthResponse(data);
      queryClient.invalidateQueries({ queryKey: ['currentUser'] })
      // Redirect to onboarding for both OAuth and email verification
      navigate({ to: '/onboarding' })
    },
  })

  // Logout mutation
  const logoutMutation = useMutation({
    mutationFn: authApi.logout,
    onSuccess: () => {
      queryClient.clear();
      navigate({ to: '/auth/login' });
    },
  });

  // Forgot password mutation
  const forgotPasswordMutation = useMutation({
    mutationFn: authApi.forgotPassword,
  });

  // Verify OTP mutation
  const verifyOtpMutation = useMutation({
    mutationFn: (data: VerifyOtpDto) => authApi.verifyOtp(data),
    onSuccess: (data) => {
      if (data.session) {
        authStorage.saveAuthResponse(data);
        queryClient.invalidateQueries({ queryKey: ['currentUser'] });
      }
      navigate({ to: '/onboarding' });
    },
  });

  // Resend OTP mutation
  const resendOtpMutation = useMutation({
    mutationFn: authApi.resendOtp,
  });

  return {
    user,
    isLoading,
    isAuthenticated: !!user && !!authStorage.getToken(),
    register: registerMutation.mutateAsync,
    registerMutation,
    login: loginMutation.mutateAsync,
    loginMutation,
    loginWithGoogle: getGoogleOAuthUrl,
    handleOAuthCallback: handleOAuthCallbackMutation.mutateAsync,
    handleOAuthCallbackMutation,
    logout: logoutMutation.mutateAsync,
    logoutMutation,
    forgotPassword: forgotPasswordMutation.mutateAsync,
    forgotPasswordMutation,
    verifyOtp: verifyOtpMutation.mutateAsync,
    verifyOtpMutation,
    resendOtp: resendOtpMutation.mutateAsync,
    resendOtpMutation,
  };
};