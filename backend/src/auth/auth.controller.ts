import {
  Controller,
  Post,
  Body,
  Get,
  Query,
  Headers,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { AuthService, AuthResponse, OAuthUrlResponse } from './auth.service';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  VerifyOtpDto,
  ResendOtpDto,
} from './dto';
import { Public } from './decorators/public.decorator';
import { CurrentUser } from './decorators/current-user.decorator';
import type { AuthenticatedUser } from './types/authenticated-user.type';

@Controller('auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  /**
   * Register a new user with email and password
   * Sends OTP verification code
   * POST /auth/register
   */
  @Public()
  @Post('register')
  @HttpCode(HttpStatus.CREATED)
  async register(@Body() registerDto: RegisterDto): Promise<AuthResponse> {
    return this.authService.register(registerDto);
  }

  /**
   * Verify OTP code
   * POST /auth/verify-otp
   */
  @Public()
  @Post('verify-otp')
  @HttpCode(HttpStatus.OK)
  async verifyOtp(@Body() verifyOtpDto: VerifyOtpDto): Promise<AuthResponse> {
    return this.authService.verifyOtp(verifyOtpDto);
  }

  /**
   * Resend OTP code
   * POST /auth/resend-otp
   */
  @Public()
  @Post('resend-otp')
  @HttpCode(HttpStatus.OK)
  async resendOtp(
    @Body() resendOtpDto: ResendOtpDto,
  ): Promise<{ message: string }> {
    return this.authService.resendOtp(resendOtpDto);
  }

  /**
   * Login with email and password
   * POST /auth/login
   */
  @Public()
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() loginDto: LoginDto): Promise<AuthResponse> {
    return this.authService.login(loginDto);
  }

  /**
   * Get Google OAuth URL for login/signup
   * GET /auth/google
   */
  @Public()
  @Get('google')
  async getGoogleOAuthUrl(
    @Query('redirectTo') redirectTo?: string,
  ): Promise<OAuthUrlResponse> {
    return this.authService.getGoogleOAuthUrl(redirectTo);
  }

  /**
   * Handle OAuth callback
   * GET /auth/callback
   */
  @Public()
  @Get('callback')
  async handleOAuthCallback(
    @Query('code') code: string,
  ): Promise<AuthResponse> {
    return this.authService.handleOAuthCallback(code);
  }

  /**
   * Refresh access token using refresh token
   * POST /auth/refresh
   */
  @Public()
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  async refreshToken(
    @Body() refreshTokenDto: RefreshTokenDto,
  ): Promise<AuthResponse> {
    return this.authService.refreshToken(refreshTokenDto);
  }

  /**
   * Logout user
   * POST /auth/logout
   */
  @Post('logout')
  @HttpCode(HttpStatus.OK)
  async logout(
    @Headers('authorization') authHeader: string,
  ): Promise<{ message: string }> {
    const token = authHeader?.replace('Bearer ', '');
    return this.authService.logout(token);
  }

  /**
   * Get current authenticated user
   * GET /auth/me
   */
  @Get('me')
  getCurrentUser(@CurrentUser() user: AuthenticatedUser): AuthResponse['user'] {
    return {
      id: user.id,
      email: user.email,
      name: user.name,
      avatarUrl: user.avatarUrl,
      role: user.role,
      teamId: user.teamId,
      isEmailVerified: user.isEmailVerified,
    };
  }

  /**
   * Request password reset
   * POST /auth/forgot-password
   */
  @Public()
  @Post('forgot-password')
  @HttpCode(HttpStatus.OK)
  async requestPasswordReset(
    @Body('email') email: string,
  ): Promise<{ message: string }> {
    return this.authService.requestPasswordReset(email);
  }

  /**
   * Update password with reset token
   * POST /auth/reset-password
   */
  @Public()
  @Post('reset-password')
  @HttpCode(HttpStatus.OK)
  async updatePassword(
    @Body('accessToken') accessToken: string,
    @Body('newPassword') newPassword: string,
  ): Promise<{ message: string }> {
    return this.authService.updatePassword(accessToken, newPassword);
  }
}
