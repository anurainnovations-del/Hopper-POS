import React, { createContext, useContext, useEffect, useState } from "react";
import type { User, Session } from "@supabase/supabase-js";
import { UserRole, type Profile } from "@hopper/types";
import { supabase } from "@/lib/supabase";
import { authService } from "@/services/auth.service";
import { registerForOrderPushNotifications } from "@/services/pushNotifications.service";
import type {
  AuthContextValue,
  AuthState,
  SignUpData,
  AuthResult,
} from "@/types/auth.types";

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [dataLoading, setDataLoading] = useState(false);

  // 1. Auth Listener
  useEffect(() => {
    // Initial Session Check
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  // 2. Load Profile when user exists
  useEffect(() => {
    if (!user?.id) {
      setProfile(null);
      return;
    }

    const loadData = async () => {
      setDataLoading(true);
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("*")
          .eq("id", user.id)
          .single();

        if (error) {
          console.error("Profile load error:", error);
          setProfile(null);
        } else {
          setProfile(data);

          // Strict Role Check for persisted sessions
          if (data.role !== UserRole.CUSTOMER) {
            console.warn(
              "Unauthorized role detected in background:",
              data.role,
            );
            await signOut();
          } else {
            void registerForOrderPushNotifications(
              user.id,
              data.expo_push_token,
            ).then((token) => {
              if (!token || token === data.expo_push_token) {
                return;
              }

              setProfile((prev) =>
                prev
                  ? {
                      ...prev,
                      expo_push_token: token,
                    }
                  : prev,
              );
            });
          }
        }
      } catch (e) {
        console.error("Profile load exception:", e);
        setProfile(null);
      } finally {
        setDataLoading(false);
      }
    };

    loadData();
  }, [user?.id]);

  const signIn = async (
    email: string,
    password: string,
  ): Promise<AuthResult> => {
    return authService.signIn(email, password);
  };

  const signUp = async (data: SignUpData): Promise<AuthResult> => {
    return authService.signUp(data);
  };

  const signOut = async (): Promise<void> => {
    setProfile(null);
    setUser(null);
    setSession(null);
    await authService.signOut();
  };

  const resetPassword = async (email: string): Promise<AuthResult> => {
    return authService.resetPassword(email);
  };

  const updateProfile = async (data: Partial<Profile>): Promise<AuthResult> => {
    if (!user) return { success: false, error: "No user" };

    // Optimistic update
    setProfile((prev) => (prev ? { ...prev, ...data } : null));

    return authService.updateProfile(user.id, data);
  };

  const refreshSession = async (): Promise<void> => {
    await supabase.auth.refreshSession();
  };

  // Loading is true if:
  // 1. Auth is still loading, OR
  // 2. We have a user but profile hasn't loaded yet (dataLoading OR no profile yet)
  const isLoading = authLoading || (!!user && (dataLoading || !profile));

  // Authenticated ONLY if email is verified and role is CUSTOMER.
  const isAuthenticated =
    !!user &&
    !!user.email_confirmed_at &&
    !!profile &&
    profile.role === UserRole.CUSTOMER;

  const value: AuthContextValue = {
    user,
    profile,
    session,
    isLoading,
    isAuthenticated,
    signIn,
    signUp,
    signOut,
    resetPassword,
    updateProfile,
    refreshSession,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
