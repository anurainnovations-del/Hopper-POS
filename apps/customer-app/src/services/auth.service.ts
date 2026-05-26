import { supabase } from '@/lib/supabase';
import type { SignUpData, AuthResult } from '@/types/auth.types';
import { UserRole, type Profile } from '@hopper/types';

const CALLBACK_BASE_URL = 'https://pedrosroving.auvfoodsinc.com';
const EMAIL_VERIFIED_REDIRECT_URL =
  `${CALLBACK_BASE_URL}/auth/callback/customer`;

export const authService = {
  /**
   * Sign in with email and password
   */
  async signIn(email: string, password: string): Promise<AuthResult> {
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) throw error;

      if (data.user && !data.user.email_confirmed_at) {
        await supabase.auth.signOut();
        return {
          success: false,
          error: 'Email not confirmed. Please verify your email first.',
        };
      }

      if (data.user) {
        // Enforce Role Check
        const { data: profile, error: profileError } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', data.user.id)
          .single();

        if (profileError) {
          console.error('Error fetching profile for role check:', profileError);
          // If profile fetch fails, we can't verify role. Safest to deny or allow?
          // Choosing to DENY to be safe, or allow if waiting for profile creation?
          // If profile doesn't exist yet, it's weird. 
          // Assume strict check: Throw error.
          await supabase.auth.signOut();
          return { success: false, error: 'Failed to verify account permissions.' };
        }

        if (profile.role !== UserRole.CUSTOMER) {
          console.warn('Unauthorized access attempt by role:', profile.role);
          await supabase.auth.signOut();
          return { success: false, error: 'Access denied. Account is not a registered customer.' };
        }
      }

      return { success: true };
    } catch (error: any) {
      console.error('Sign in error:', error);
      return {
        success: false,
        error: error.message || 'Failed to sign in',
      };
    }
  },

  /**
   * Sign up new user
   */
  async signUp(data: SignUpData): Promise<AuthResult> {
    try {
      const emailRedirectTo = EMAIL_VERIFIED_REDIRECT_URL;
      if (__DEV__) {
        console.log('[Auth Debug] signUp emailRedirectTo:', emailRedirectTo);
      }

      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          emailRedirectTo,
          data: {
            full_name: data.fullName,
            phone: data.phone,
            role: String(data.role),
          },
        },
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error('User creation failed');

      // Sign out any session returned from signup to prevent auto-login
      if (authData.session) {
        console.log('Session returned from signup, signing out to force email verification');
        await supabase.auth.signOut();
      }

      console.log('Auth user created:', {
        id: authData.user?.id,
        email: authData.user?.email,
        email_confirmed_at: authData.user?.email_confirmed_at,
        session_exists: !!authData.session,
      });

      // Profile will be automatically created by the database trigger
      // (handle_new_user function in setup-customer-auth.sql)
      console.log('Signup flow: User must confirm email before logging in');

      return {
        success: true,
      };
    } catch (error: any) {
      console.error('Sign up error:', error);
      return {
        success: false,
         
        error: error.message || 'Failed to create account',
      };
    }
  },

  /**
   * Sign out current user
   */
  async signOut(): Promise<void> {
    const { error } = await supabase.auth.signOut();
    if (error) {
      console.error('Sign out error:', error);
      throw error;
    }
  },

  /**
   * Send password reset email
   */
  async resetPassword(email: string): Promise<AuthResult> {
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${CALLBACK_BASE_URL}/auth/callback/customer`,
      });

      if (error) throw error;

      return { success: true };
    } catch (error: any) {
      console.error('Password reset error:', error);
      return {
        success: false,
        error: error.message || 'Failed to send reset email',
      };
    }
  },
  /**
   * Resend confirmation email
   */
  async resendConfirmationEmail(email: string): Promise<AuthResult> {
    try {
      const emailRedirectTo = EMAIL_VERIFIED_REDIRECT_URL;
      if (__DEV__) {
        console.log('[Auth Debug] resend emailRedirectTo:', emailRedirectTo);
      }

      console.log('Attempting to resend confirmation email to:', email);
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email,
        options: {
          emailRedirectTo,
        },
      });

      if (error) {
        console.error('Resend confirmation email error from Supabase:', error);
        throw error;
      }

      console.log('Resend confirmation email success for:', email);
      return { success: true };
    } catch (error: any) {
      console.error('Resend confirmation email error:', error.message || error);
      return {
        success: false,
        error: error.message || 'Failed to resend confirmation email',
      };
    }
  },
  /**
   * Get current session
   */
  async getSession() {
    const { data, error } = await supabase.auth.getSession();
    if (error) {
      console.error('Get session error:', error);
      return null;
    }
    return data.session;
  },

  /**
   * Get current user profile
   */
  async getProfile(userId: string) {
    try {
      console.log('Fetching profile for user:', userId);

      // Add timeout to prevent hanging
      const timeoutPromise = new Promise((_, reject) =>
        setTimeout(() => reject(new Error('Profile fetch timeout')), 5000)
      );

      const fetchPromise = supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();

      const { data, error } = await Promise.race([
        fetchPromise,
        timeoutPromise
      ]) as any;

      if (error) {
        console.error('Get profile error:', error);

        // If profile doesn't exist (PGRST116), that's ok - it might be creating
        if (error.code === 'PGRST116') {
          console.warn('Profile not found yet - might still be creating');
        }
        return null;
      }

      console.log('Profile fetched successfully');
      return data;
    } catch (error) {
      console.error('Get profile exception:', error);
      return null;
    }
  },

  /**
   * Update user profile
   */
  async updateProfile(
    userId: string,
    updates: Partial<Profile>
  ): Promise<AuthResult> {
    try {
      const { error } = await supabase
        .from('profiles')
        .update(updates)
        .eq('id', userId);

      if (error) throw error;

      return { success: true };
    } catch (error: any) {
      console.error('Update profile error:', error);
      return {
        success: false,
        error: error.message || 'Failed to update profile',
      };
    }
  },

  /**
   * OAuth sign in
   */
  async signInWithOAuth(provider: 'google' | 'apple') {
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: 'customerapp://auth/callback',
      },
    });

    if (error) {
      console.error('OAuth error:', error);
      throw error;
    }

    return data;
  },
};
