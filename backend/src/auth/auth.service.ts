/* eslint-disable @typescript-eslint/no-unsafe-call */
/* eslint-disable @typescript-eslint/no-unsafe-argument */
/* eslint-disable @typescript-eslint/no-unsafe-assignment */
/* eslint-disable @typescript-eslint/no-unsafe-member-access */
import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SupabaseService } from '../supabase/supabase.service';
import { DatabaseService } from '../database/database.service';
import { EmailService } from '../email/email.service';
import {
  RegisterDto,
  LoginDto,
  RefreshTokenDto,
  VerifyOtpDto,
  ResendOtpDto,
} from './dto';
import { AuthError, User as SupabaseUser } from '@supabase/supabase-js';
import * as bcrypt from 'bcrypt';
import * as crypto from 'crypto';

export interface AuthResponse {
  user: {
    id: string;
    email: string;
    name: string;
    avatarUrl: string | null;
    role: string;
    teamId: string | null;
    isEmailVerified: boolean;
  } | null;
  session: {
    accessToken: string;
    refreshToken: string;
    expiresIn: number;
    expiresAt: number;
  } | null;
  message: string;
}

export interface OAuthUrlResponse {
  url: string;
  provider: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    private supabaseService: SupabaseService,
    private databaseService: DatabaseService,
    private configService: ConfigService,
    private emailService: EmailService,
  ) {}

  /**
   * Hash password using bcrypt
   */
  private async hashPassword(password: string): Promise<string> {
    const saltRounds = 10;
    return bcrypt.hash(password, saltRounds);
  }

  /**
   * Compare password with hash
   */
  private async comparePassword(
    password: string,
    hash: string,
  ): Promise<boolean> {
    return bcrypt.compare(password, hash);
  }

  /**
   * Generate a secure 6-digit OTP
   */
  private generateOtp(): string {
    return crypto.randomInt(100000, 999999).toString();
  }

  /**
   * Send OTP email using the email service
   */
  private async sendOtpEmail(
    email: string,
    otp: string,
    name: string,
  ): Promise<void> {
    try {
      await this.emailService.sendOtpEmail(email, otp, name);
      this.logger.log(`OTP email sent successfully to ${email}`);
    } catch (error) {
      this.logger.error(`Failed to send OTP email to ${email}:`, error);
      // Don't fail registration if email fails - OTP is stored in database
      // User can request resend
    }
  }

  /**
   * Register a new user with email and password
   * Generates OTP and sends it via email
   */
  async register(registerDto: RegisterDto): Promise<AuthResponse> {
    const { email, password, name } = registerDto;

    try {
      // Check if user already exists in our database
      const existingUser = await this.databaseService.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (existingUser && existingUser.isEmailVerified) {
        throw new ConflictException('User with this email already exists');
      }

      // Generate OTP
      const otp = this.generateOtp();
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes expiration

      // Hash the password
      const hashedPassword = await this.hashPassword(password);

      let user;

      if (existingUser && !existingUser.isEmailVerified) {
        // Update existing unverified user with new OTP
        user = await this.databaseService.user.update({
          where: { id: existingUser.id },
          data: {
            name,
            password: hashedPassword,
            otp,
            otpExpiresAt,
            otpAttempts: 0,
          },
        });
      } else {
        // Create new user in our database with OTP
        user = await this.databaseService.user.create({
          data: {
            email: email.toLowerCase(),
            name,
            password: hashedPassword,
            role: 'MEMBER',
            isEmailVerified: false,
            otp,
            otpExpiresAt,
            otpAttempts: 0,
          },
        });
      }

      // Send OTP email
      await this.sendOtpEmail(email.toLowerCase(), otp, name);

      this.logger.log(`User registered: ${user.email}, OTP sent`);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role: user.role,
          teamId: user.teamId,
          isEmailVerified: false,
        },
        session: null, // No session until OTP is verified
        message:
          'Registration successful. Please check your email for the OTP code.',
      };
    } catch (error) {
      if (
        error instanceof ConflictException ||
        error instanceof BadRequestException ||
        error instanceof UnauthorizedException
      ) {
        throw error;
      }
      this.logger.error(`Registration error: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        'An error occurred during registration',
      );
    }
  }

  /**
   * Verify OTP code
   */
  async verifyOtp(verifyOtpDto: VerifyOtpDto): Promise<AuthResponse> {
    const { email, token } = verifyOtpDto;
    const MAX_ATTEMPTS = 5;

    try {
      // Get user from database
      const user = await this.databaseService.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (!user) {
        throw new BadRequestException('User not found');
      }

      if (user.isEmailVerified) {
        throw new BadRequestException('Email is already verified');
      }

      // Check if too many attempts
      if (user.otpAttempts >= MAX_ATTEMPTS) {
        throw new BadRequestException(
          'Too many failed attempts. Please request a new OTP.',
        );
      }

      // Check if OTP exists and is not expired
      if (!user.otp || !user.otpExpiresAt) {
        throw new BadRequestException(
          'No OTP found. Please request a new one.',
        );
      }

      if (new Date() > user.otpExpiresAt) {
        throw new BadRequestException(
          'OTP has expired. Please request a new one.',
        );
      }

      // Verify OTP
      if (user.otp !== token) {
        // Increment attempt counter
        await this.databaseService.user.update({
          where: { id: user.id },
          data: { otpAttempts: user.otpAttempts + 1 },
        });

        const remainingAttempts = MAX_ATTEMPTS - user.otpAttempts - 1;
        throw new BadRequestException(
          `Invalid OTP. ${remainingAttempts} attempts remaining.`,
        );
      }

      // OTP is valid - create user in Supabase Auth and mark as verified
      const supabase = this.supabaseService.getClient();
      let authId = user.authId;
      let session: AuthResponse['session'] = null;

      if (!authId) {
        // Create user in Supabase Auth (they need to be there for session management)

        // Since we don't have the original password, we'll use admin API to create user
        const supabaseAdmin = this.supabaseService.getAdminClient();
        const { data: adminUser, error: adminError } =
          await supabaseAdmin.auth.admin.createUser({
            email: user.email,
            email_confirm: true,
            user_metadata: { name: user.name },
          });

        if (adminError) {
          this.logger.warn(
            `Failed to create Supabase user: ${adminError.message}`,
          );
        } else if (adminUser.user) {
          authId = adminUser.user.id;
        }
      }

      // Update user as verified and clear OTP
      const updatedUser = await this.databaseService.user.update({
        where: { id: user.id },
        data: {
          isEmailVerified: true,
          otp: null,
          otpExpiresAt: null,
          otpAttempts: 0,
          authId: authId || user.authId,
        },
      });

      // Try to create a session if we have authId
      if (authId) {
        try {
          const supabaseAdmin = this.supabaseService.getAdminClient();
          const { data: sessionData, error: sessionError } =
            await supabaseAdmin.auth.admin.generateLink({
              type: 'magiclink',
              email: user.email,
            });

          if (!sessionError && sessionData) {
            // Generate session tokens
            const { data: signInData } = await supabase.auth.signInWithPassword(
              {
                email: user.email,
                password: user.password,
              },
            );

            if (signInData?.session) {
              session = {
                accessToken: signInData.session.access_token,
                refreshToken: signInData.session.refresh_token,
                expiresIn: signInData.session.expires_in ?? 0,
                expiresAt: signInData.session.expires_at ?? 0,
              };
            }
          }
        } catch (sessionErr) {
          this.logger.warn(`Session creation failed: ${sessionErr.message}`);
          // Continue without session - user can log in manually
        }
      }

      this.logger.log(`OTP verified for user: ${user.email}`);

      return {
        user: {
          id: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
          avatarUrl: updatedUser.avatarUrl,
          role: updatedUser.role,
          teamId: updatedUser.teamId,
          isEmailVerified: true,
        },
        session,
        message: 'Email verified successfully',
      };
    } catch (error) {
      if (
        error instanceof BadRequestException ||
        error instanceof UnauthorizedException
      ) {
        throw error;
      }
      this.logger.error(
        `OTP verification error: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An error occurred during OTP verification',
      );
    }
  }

  /**
   * Resend OTP code
   */
  async resendOtp(resendOtpDto: ResendOtpDto): Promise<{ message: string }> {
    const { email } = resendOtpDto;

    try {
      // Get user from database
      const user = await this.databaseService.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (!user) {
        // Don't reveal if user exists
        return {
          message:
            'If an account exists with this email, a new OTP has been sent.',
        };
      }

      if (user.isEmailVerified) {
        throw new BadRequestException('Email is already verified');
      }

      // Check rate limiting - don't allow resend within 1 minute
      if (user.otpExpiresAt) {
        const timeSinceLastOtp =
          Date.now() - (user.otpExpiresAt.getTime() - 10 * 60 * 1000);
        if (timeSinceLastOtp < 60 * 1000) {
          throw new BadRequestException(
            'Please wait at least 1 minute before requesting a new OTP',
          );
        }
      }

      // Generate new OTP
      const otp = this.generateOtp();
      const otpExpiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

      // Update user with new OTP
      await this.databaseService.user.update({
        where: { id: user.id },
        data: {
          otp,
          otpExpiresAt,
          otpAttempts: 0, // Reset attempts on resend
        },
      });

      // Send OTP email
      await this.sendOtpEmail(email.toLowerCase(), otp, user.name);

      this.logger.log(`OTP resent for user: ${user.email}`);

      return { message: 'A new OTP has been sent to your email.' };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }
      this.logger.error(`Resend OTP error: ${error.message}`, error.stack);
      // Don't reveal errors
      return {
        message:
          'If an account exists with this email, a new OTP has been sent.',
      };
    }
  }

  /**
   * Login with email and password
   */
  async login(loginDto: LoginDto): Promise<AuthResponse> {
    const { email, password } = loginDto;

    try {
      // Get user from database
      const user = await this.databaseService.user.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (!user) {
        throw new UnauthorizedException('Invalid email or password');
      }

      // Verify password
      const isPasswordValid = await this.comparePassword(
        password,
        user.password,
      );
      if (!isPasswordValid) {
        throw new UnauthorizedException('Invalid email or password');
      }

      // Check if email is verified
      if (!user.isEmailVerified) {
        throw new UnauthorizedException(
          'Email not verified. Please check your email and click the verification link.',
        );
      }

      // Create session using Supabase
      const supabase = this.supabaseService.getClient();

      // If user has authId, sign in with Supabase
      let session: AuthResponse['session'] = null;
      if (user.authId) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: user.email,
          password,
        });

        if (!error && data.session) {
          session = {
            accessToken: data.session.access_token,
            refreshToken: data.session.refresh_token,
            expiresIn: data.session.expires_in ?? 0,
            expiresAt: data.session.expires_at ?? 0,
          };
        }
      }

      this.logger.log(`User logged in: ${user.email}`);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role: user.role,
          teamId: user.teamId,
          isEmailVerified: true,
        },
        session,
        message: 'Login successful',
      };
    } catch (error) {
      if (
        error instanceof UnauthorizedException ||
        error instanceof BadRequestException
      ) {
        throw error;
      }
      this.logger.error(`Login error: ${error.message}`, error.stack);
      throw new InternalServerErrorException('An error occurred during login');
    }
  }

  /**
   * Get Google OAuth URL for login/signup
   */
  async getGoogleOAuthUrl(redirectTo?: string): Promise<OAuthUrlResponse> {
    try {
      const supabase = this.supabaseService.getClient();
      const frontendUrl = this.configService.get<string>('FRONTEND_URL');

      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: redirectTo || `${frontendUrl}/auth/callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          },
        },
      });

      if (error) {
        this.handleSupabaseError(error);
      }

      return {
        url: data.url,
        provider: 'google',
      };
    } catch (error) {
      this.logger.error(
        `Google OAuth URL error: ${error.message}`,
        error.stack,
      );
      throw new InternalServerErrorException(
        'An error occurred while generating OAuth URL',
      );
    }
  }

  /**
   * Handle OAuth callback and create/update user
   * Also handles email verification callback
   */
  async handleOAuthCallback(code: string): Promise<AuthResponse> {
    try {
      const supabase = this.supabaseService.getClient();

      // Exchange code for session
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);

      if (error) {
        this.handleSupabaseError(error);
      }

      if (!data.user || !data.session) {
        throw new UnauthorizedException('Authentication failed');
      }

      // Check if user exists in our database
      let user = await this.databaseService.user.findUnique({
        where: { authId: data.user.id },
      });

      if (!user) {
        // Try to find by email (for email verification callback)
        user = await this.databaseService.user.findUnique({
          where: { email: data.user.email?.toLowerCase() },
        });
      }

      if (!user) {
        // This is an OAuth login, create user from OAuth data
        user = await this.upsertUserFromOAuth(data.user);
      } else {
        // Mark email as verified
        user = await this.databaseService.user.update({
          where: { id: user.id },
          data: {
            isEmailVerified: true,
            authId: data.user.id, // Update authId if not set
          },
        });
      }

      this.logger.log(`Authentication successful: ${user.email}`);

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role: user.role,
          teamId: user.teamId,
          isEmailVerified: true,
        },
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresIn: data.session.expires_in ?? 0,
          expiresAt: data.session.expires_at ?? 0,
        },
        message: 'OAuth login successful',
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error(`OAuth callback error: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        'An error occurred during OAuth authentication',
      );
    }
  }

  /**
   * Refresh access token using refresh token
   */
  async refreshToken(refreshTokenDto: RefreshTokenDto): Promise<AuthResponse> {
    const { refreshToken } = refreshTokenDto;

    try {
      const supabase = this.supabaseService.getClient();

      const { data, error } = await supabase.auth.refreshSession({
        refresh_token: refreshToken,
      });

      if (error) {
        this.handleSupabaseError(error);
      }

      if (!data.user || !data.session) {
        throw new UnauthorizedException('Invalid refresh token');
      }

      // Get user from our database
      const user = await this.databaseService.user.findUnique({
        where: { authId: data.user.id },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return {
        user: {
          id: user.id,
          email: user.email,
          name: user.name,
          avatarUrl: user.avatarUrl,
          role: user.role,
          teamId: user.teamId,
          isEmailVerified: true,
        },
        session: {
          accessToken: data.session.access_token,
          refreshToken: data.session.refresh_token,
          expiresIn: data.session.expires_in ?? 0,
          expiresAt: data.session.expires_at ?? 0,
        },
        message: 'Token refreshed successfully',
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error(`Refresh token error: ${error.message}`, error.stack);
      throw new UnauthorizedException('Invalid or expired refresh token');
    }
  }

  /**
   * Logout user
   */
  async logout(accessToken: string): Promise<{ message: string }> {
    try {
      const supabaseAdmin = this.supabaseService.getAdminClient();

      // Get user from token
      const {
        data: { user },
        error: userError,
      } = await supabaseAdmin.auth.getUser(accessToken);

      if (userError || !user) {
        // Token might be invalid, but we'll still return success
        return { message: 'Logged out successfully' };
      }

      // Sign out from Supabase
      const supabase = this.supabaseService.getClient();
      await supabase.auth.signOut();

      this.logger.log(`User logged out: ${user.email}`);

      return { message: 'Logged out successfully' };
    } catch (error) {
      this.logger.error(`Logout error: ${error.message}`, error.stack);
      return { message: 'Logged out successfully' };
    }
  }

  /**
   * Get current user from access token
   */
  async getCurrentUser(accessToken: string): Promise<AuthResponse['user']> {
    try {
      const supabaseAdmin = this.supabaseService.getAdminClient();

      const {
        data: { user: supabaseUser },
        error,
      } = await supabaseAdmin.auth.getUser(accessToken);

      if (error || !supabaseUser) {
        throw new UnauthorizedException('Invalid or expired token');
      }

      // Get user from our database
      const user = await this.databaseService.user.findUnique({
        where: { authId: supabaseUser.id },
      });

      if (!user) {
        throw new UnauthorizedException('User not found');
      }

      return {
        id: user.id,
        email: user.email,
        name: user.name,
        avatarUrl: user.avatarUrl,
        role: user.role,
        teamId: user.teamId,
        isEmailVerified: !!supabaseUser.email_confirmed_at,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error(
        `Get current user error: ${error.message}`,
        error.stack,
      );
      throw new UnauthorizedException('Invalid or expired token');
    }
  }

  /**
   * Request password reset
   */
  async requestPasswordReset(email: string): Promise<{ message: string }> {
    try {
      const supabase = this.supabaseService.getClient();
      const frontendUrl = this.configService.get<string>('FRONTEND_URL');

      const { error } = await supabase.auth.resetPasswordForEmail(
        email.toLowerCase(),
        {
          redirectTo: `${frontendUrl}/auth/reset-password`,
        },
      );

      if (error) {
        this.handleSupabaseError(error);
      }

      // Always return success to prevent email enumeration
      return {
        message:
          'If an account exists with this email, you will receive a password reset link',
      };
    } catch (error) {
      this.logger.error(
        `Password reset request error: ${error.message}`,
        error.stack,
      );
      // Return success even on error to prevent email enumeration
      return {
        message:
          'If an account exists with this email, you will receive a password reset link',
      };
    }
  }

  /**
   * Update password with reset token
   */
  async updatePassword(
    accessToken: string,
    newPassword: string,
  ): Promise<{ message: string }> {
    try {
      const supabase = this.supabaseService.getClient();

      // Set the session from the access token
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: '', // Not needed for password update
      });

      if (sessionError) {
        throw new UnauthorizedException('Invalid or expired reset token');
      }

      const { error } = await supabase.auth.updateUser({
        password: newPassword,
      });

      if (error) {
        this.handleSupabaseError(error);
      }

      return { message: 'Password updated successfully' };
    } catch (error) {
      if (error instanceof UnauthorizedException) {
        throw error;
      }
      this.logger.error(`Update password error: ${error.message}`, error.stack);
      throw new InternalServerErrorException(
        'An error occurred while updating password',
      );
    }
  }

  /**
   * Helper: Create or update user from OAuth data
   */
  private async upsertUserFromOAuth(supabaseUser: SupabaseUser) {
    const email = supabaseUser.email?.toLowerCase();

    if (!email) {
      throw new BadRequestException('Email is required for OAuth signup');
    }

    const name =
      supabaseUser.user_metadata?.full_name ||
      supabaseUser.user_metadata?.name ||
      supabaseUser.email?.split('@')[0] ||
      'User';
    const avatarUrl =
      supabaseUser.user_metadata?.avatar_url ||
      supabaseUser.user_metadata?.picture ||
      null;

    // Try to find existing user
    let user = await this.databaseService.user.findFirst({
      where: {
        OR: [{ authId: supabaseUser.id }, { email }],
      },
    });

    if (user) {
      // Update existing user with OAuth data
      user = await this.databaseService.user.update({
        where: { id: user.id },
        data: {
          authId: supabaseUser.id,
          avatarUrl: avatarUrl || user.avatarUrl,
          name: user.name || name, // Don't overwrite existing name
        },
      });
    } else {
      // Create new user with a random password (since OAuth users don't have a password)
      const randomPassword = await this.hashPassword(
        Math.random().toString(36).slice(-8),
      );
      user = await this.databaseService.user.create({
        data: {
          email,
          name,
          authId: supabaseUser.id,
          avatarUrl,
          role: 'MEMBER',
          password: randomPassword,
        },
      });
    }

    return user;
  }

  /**
   * Helper: Handle Supabase errors
   */
  private handleSupabaseError(error: AuthError): never {
    this.logger.warn(`Supabase auth error: ${error.message}`);

    switch (error.message) {
      case 'Invalid login credentials':
        throw new UnauthorizedException('Invalid email or password');
      case 'Email not confirmed':
        throw new UnauthorizedException(
          'Please verify your email before logging in',
        );
      case 'User already registered':
        throw new ConflictException('User with this email already exists');
      case 'Token has expired or is invalid':
        throw new UnauthorizedException('Invalid or expired token');
      case 'Email rate limit exceeded':
        throw new BadRequestException(
          'Too many requests. Please try again later',
        );
      case 'Signups not allowed for otp':
        throw new BadRequestException('Invalid OTP');
      default:
        if (error.message.includes('rate limit')) {
          throw new BadRequestException(
            'Too many requests. Please try again later',
          );
        }
        throw new BadRequestException(error.message);
    }
  }
}
