import type { User, Session } from '@supabase/supabase-js';
import type { Profile, UserRole } from '@hopper/types';

export interface AuthState {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface AuthContextValue extends AuthState {
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (data: SignUpData) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<AuthResult>;
  updateProfile: (data: Partial<Profile>) => Promise<AuthResult>;
  refreshSession: () => Promise<void>;
}

export interface SignUpData {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: UserRole;
}

export interface AuthResult {
  success: boolean;
  error?: string;
}
