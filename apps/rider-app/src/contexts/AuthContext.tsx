import React, { createContext, useContext, useEffect, useState } from "react";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import { UserRole } from "@hopper/types";
import { supabase } from "@/lib/supabase";

type RiderUser = {
  id: string;
  email: string | null;
  fullName: string | null;
  role: UserRole.RIDER;
} | null;

type AuthResult = {
  success: boolean;
  error?: string;
};

interface AuthContextType {
  user: RiderUser;
  isLoading: boolean;
  isAuthenticated: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const ensureRiderStaffVerified = async (userId: string): Promise<void> => {
  const { data: staffVerification, error: staffVerificationError } =
    await supabase
      .from("staffs")
      .select("is_verified")
      .eq("staff_id", userId)
      .maybeSingle();

  if (staffVerificationError) {
    throw new Error("Failed to verify rider approval status.");
  }

  if (staffVerification?.is_verified !== true) {
    throw new Error(
      "Your rider account is pending admin verification. Please wait for approval before logging in.",
    );
  }
};

const getRiderUser = async (
  authUser: SupabaseUser,
): Promise<Exclude<RiderUser, null>> => {
  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("full_name, role")
    .eq("id", authUser.id)
    .single();

  if (profileError) {
    if (profileError.code === "PGRST116") {
      throw new Error(
        "Your rider profile is still being created. Please try again in a few seconds.",
      );
    }
    throw new Error("Failed to verify account permissions.");
  }

  const normalizedRole = String(profile.role ?? "").toUpperCase();
  if (normalizedRole !== String(UserRole.RIDER)) {
    throw new Error(
      "Access denied. This account is not registered as a rider.",
    );
  }

  await ensureRiderStaffVerified(authUser.id);

  return {
    id: authUser.id,
    email: authUser.email ?? null,
    fullName: profile.full_name ?? null,
    role: UserRole.RIDER,
  };
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<RiderUser>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const clearAuthState = () => {
    setUser(null);
    setIsAuthenticated(false);
  };

  useEffect(() => {
    let isMounted = true;

    const bootstrapAuth = async () => {
      try {
        const {
          data: { session },
          error,
        } = await supabase.auth.getSession();

        if (!isMounted) return;

        if (error || !session?.user) {
          clearAuthState();
          return;
        }

        const riderUser = await getRiderUser(session.user);
        if (!isMounted) return;

        setUser(riderUser);
        setIsAuthenticated(true);
      } catch (error) {
        console.warn("Auth bootstrap failed:", error);
        await supabase.auth.signOut();
        if (!isMounted) return;
        clearAuthState();
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    };

    void bootstrapAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event) => {
      // Keep auth state in sync on explicit sign-out while avoiding
      // auto-navigation during in-progress registration uploads.
      if (event === "SIGNED_OUT" && isMounted) {
        clearAuthState();
      }
    });

    return () => {
      isMounted = false;
      subscription.unsubscribe();
    };
  }, []);

  const signIn = async (
    email: string,
    password: string,
  ): Promise<AuthResult> => {
    setIsLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) throw error;
      if (!data.user) {
        throw new Error("Failed to sign in. Please try again.");
      }

      const riderUser = await getRiderUser(data.user);

      setUser(riderUser);
      setIsAuthenticated(true);
      return { success: true };
    } catch (error: any) {
      await supabase.auth.signOut();
      clearAuthState();
      return {
        success: false,
        error: error?.message || "Failed to sign in.",
      };
    } finally {
      setIsLoading(false);
    }
  };

  const signOut = async (): Promise<void> => {
    setIsLoading(true);
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
    } catch (error) {
      console.error("Sign out failed:", error);
    } finally {
      clearAuthState();
      setIsLoading(false);
    }
  };

  return (
    <AuthContext.Provider
      value={{ user, isLoading, isAuthenticated, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
