# Authentication Integration Guide

## Overview

Your frontend has been successfully integrated with the backend authentication system using Google OAuth. This guide explains the implementation and how to use it.

## What Was Implemented

### 1. **Auth Service** (`frontend/src/services/auth.ts`)
- Complete API integration with your backend auth endpoints
- Token management (localStorage)
- Axios interceptor for automatic token attachment
- All auth methods: register, login, OAuth, OTP verification, password reset

### 2. **useAuth Hook** (`frontend/src/hooks/useAuth.ts`)
- React Hook built with TanStack Query
- Manages all authentication state and mutations
- Automatic token refresh and user data caching
- Automatic redirects after successful operations

### 3. **Updated Auth Pages**
- **Login** (`/auth/login`): Email/password + Google OAuth
- **Register** (`/auth/register`): Account creation + Google OAuth
- **Email Verification** (`/auth/emailVerify`): OTP verification
- **Forgot Password** (`/auth/forgot-password`): Password reset
- **OAuth Callback** (`/auth/callback`): Handles Google OAuth redirect

### 4. **React Query Integration**
- QueryClient configured in `__root.tsx`
- Automatic caching and state management
- Optimistic updates and error handling

## Authentication Flow

### Google OAuth Flow
1. User clicks "Continue with Google" button
2. Frontend calls `GET /auth/google` to get OAuth URL
3. User is redirected to Google for authentication
4. Google redirects back to `/auth/callback?code=xxx`
5. Callback page calls `GET /auth/callback?code=xxx`
6. Backend creates/updates user and returns session
7. Frontend stores tokens and redirects to `/onboarding`

### Email/Password Registration Flow
1. User fills registration form
2. Frontend calls `POST /auth/register`
3. User redirected to `/auth/emailVerify`
4. User enters OTP code
5. Frontend calls `POST /auth/verify-otp`
6. On success, user redirected to `/onboarding`

### Email/Password Login Flow
1. User fills login form
2. Frontend calls `POST /auth/login`
3. Tokens stored automatically
4. User redirected to home page `/`

## Using the Auth Hook

```tsx
import { useAuth } from '@/hooks/useAuth'

function MyComponent() {
  const {
    user,                    // Current user data
    isLoading,              // Loading state
    isAuthenticated,        // Boolean - is user logged in?
    login,                  // Login function
    register,               // Register function
    loginWithGoogle,        // Initiate Google OAuth
    logout,                 // Logout function
    verifyOtp,             // Verify OTP
    resendOtp,             // Resend OTP
    forgotPassword,        // Request password reset
  } = useAuth()

  // Example: Login
  const handleLogin = async () => {
    try {
      await login({ email: 'user@example.com', password: 'password123' })
      // Automatically redirects on success
    } catch (error) {
      console.error('Login failed:', error)
    }
  }

  // Example: Google OAuth
  const handleGoogleLogin = async () => {
    await loginWithGoogle() // Redirects to Google
  }

  return (
    <div>
      {isAuthenticated ? (
        <p>Welcome, {user?.name}!</p>
      ) : (
        <button onClick={handleLogin}>Login</button>
      )}
    </div>
  )
}
```

## Protected Routes

To protect routes, you can use the auth state:

```tsx
import { useAuth } from '@/hooks/useAuth'
import { Navigate } from '@tanstack/react-router'

function ProtectedPage() {
  const { isAuthenticated, isLoading } = useAuth()

  if (isLoading) {
    return <div>Loading...</div>
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth/login" />
  }

  return <div>Protected content</div>
}
```

## Backend Configuration Required

Ensure your backend `.env` file has these variables:

```env
# Database
DATABASE_URL="your-database-url"
DIRECT_URL="your-direct-database-url"

# Supabase
SUPABASE_URL="https://your-project.supabase.co"
SUPABASE_ANON_KEY="your-anon-key"
SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"

# Frontend URL for OAuth callbacks
FRONTEND_URL="http://localhost:3000"
```

## Google OAuth Setup in Supabase

1. Go to your Supabase Dashboard
2. Navigate to **Authentication → Providers**
3. Enable **Google** provider
4. Add your OAuth credentials from Google Cloud Console
5. Add authorized redirect URI: `https://your-project.supabase.co/auth/v1/callback`

## Token Storage

Tokens are stored in localStorage:
- `auth_token`: Access token
- `refresh_token`: Refresh token
- `auth_user`: User data (JSON)

## API Endpoints Used

- `POST /auth/register` - Register new user
- `POST /auth/verify-otp` - Verify email OTP
- `POST /auth/resend-otp` - Resend OTP
- `POST /auth/login` - Login with email/password
- `GET /auth/google` - Get Google OAuth URL
- `GET /auth/callback` - Handle OAuth callback
- `GET /auth/me` - Get current user
- `POST /auth/logout` - Logout
- `POST /auth/forgot-password` - Request password reset
- `POST /auth/refresh` - Refresh access token

## Next Steps

1. **Customize Redirects**: Update the `useAuth` hook to redirect users to different pages based on their role or status
2. **Error Handling**: Add toast notifications for errors using a library like `sonner` or `react-hot-toast`
3. **Loading States**: Add skeleton loaders to improve UX during authentication
4. **Remember Me**: Implement persistent sessions
5. **Token Refresh**: Add automatic token refresh before expiration

## Troubleshooting

### OAuth Redirect Not Working
- Check that `FRONTEND_URL` in backend `.env` matches your frontend URL
- Ensure `/auth/callback` route exists and is accessible
- Verify Google OAuth credentials in Supabase

### Tokens Not Persisting
- Check browser localStorage in DevTools
- Ensure cookies are enabled
- Check if `withCredentials: true` is set in axios config

### CORS Errors
- Verify backend CORS configuration allows your frontend origin
- Check that credentials are included in requests

## Support

For issues or questions, check:
- Backend logs for API errors
- Browser console for frontend errors
- Network tab for request/response details
