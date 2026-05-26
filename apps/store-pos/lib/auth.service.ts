import { supabase } from '../utils/supabase/client';

/** Safely extract error message from unknown error */
function getErrorMessage(error: unknown): string {
    if (error instanceof Error) return error.message;
    if (typeof error === 'string') return error;
    return 'An unexpected error occurred';
}

export interface AuthResult {
    success: boolean;
    error?: string;
    needsEmailConfirmation?: boolean;
}

export interface SignUpData {
    email: string;
    password: string;
    fullName: string;
    phone?: string;
}

export const authService = {
    /**
     * Sign in with email and password
     */
    async signIn(email: string, password: string): Promise<AuthResult> {
        try {
            const { error } = await supabase.auth.signInWithPassword({ email, password });
            if (error) throw error;
            return { success: true };
        } catch (error: unknown) {
            return { success: false, error: getErrorMessage(error) };
        }
    },

    /**
     * Sign up new store owner
     */
    async signUp(data: SignUpData): Promise<AuthResult> {
        try {
            const { data: authData, error: authError } = await supabase.auth.signUp({
                email: data.email,
                password: data.password,
                options: {
                    data: {
                        full_name: data.fullName,
                        phone: data.phone || '',
                        role: 'STORE_OWNER',
                    },
                },
            });

            if (authError) throw authError;
            if (!authData.user) throw new Error('User creation failed');

            // Check if email confirmation is required
            const needsConfirmation = authData.user.identities?.length === 0;

            return { success: true, needsEmailConfirmation: needsConfirmation };
        } catch (error: unknown) {
            return { success: false, error: getErrorMessage(error) };
        }
    },

    /**
     * Send password reset email
     */
    async resetPassword(email: string): Promise<AuthResult> {
        try {
            const { error } = await supabase.auth.resetPasswordForEmail(email, {
                redirectTo: `${window.location.origin}/reset-password`,
            });
            if (error) throw error;
            return { success: true };
        } catch (error: unknown) {
            return { success: false, error: getErrorMessage(error) };
        }
    },

    /**
     * Update password (after reset)
     */
    async updatePassword(newPassword: string): Promise<AuthResult> {
        try {
            const { error } = await supabase.auth.updateUser({ password: newPassword });
            if (error) throw error;
            return { success: true };
        } catch (error: unknown) {
            return { success: false, error: getErrorMessage(error) };
        }
    },

    /**
     * Resend confirmation email
     */
    async resendConfirmationEmail(email: string): Promise<AuthResult> {
        try {
            const { error } = await supabase.auth.resend({ type: 'signup', email });
            if (error) throw error;
            return { success: true };
        } catch (error: unknown) {
            return { success: false, error: getErrorMessage(error) };
        }
    },

    /**
     * Sign out
     */
    async signOut(): Promise<void> {
        await supabase.auth.signOut();
    },
};
