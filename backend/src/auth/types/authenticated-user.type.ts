import { User } from '@prisma/client';
import { User as SupabaseUser } from '@supabase/supabase-js';

export interface AuthenticatedUser extends User {
  supabaseUser: SupabaseUser;
  isEmailVerified: boolean;
}
