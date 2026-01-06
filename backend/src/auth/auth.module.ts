import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { SupabaseAuthGuard } from './guards/supabase-auth.guard';
import { RolesGuard } from './guards/roles.guard';
import { DatabaseService } from '../database/database.service';
import { EmailModule } from '../email/email.module';

@Module({
  imports: [EmailModule],
  controllers: [AuthController],
  providers: [AuthService, SupabaseAuthGuard, RolesGuard, DatabaseService],
  exports: [AuthService, SupabaseAuthGuard, RolesGuard],
})
export class AuthModule {}
