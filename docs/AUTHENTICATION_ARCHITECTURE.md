# Authentication Architecture

**Pedro's Roving Market - Multi-platform Authentication Strategy**

## Executive Summary

This document outlines the recommended authentication architecture for Pedro's Roving Market monorepo using Supabase Auth as the primary authentication provider.

## Current State Analysis

### Infrastructure
- ✅ **Supabase configured** - Backend authentication ready
- ✅ **API package exists** - `@hopper/api` with `createProfilesAPI`
- ✅ **User roles defined** - CUSTOMER, STORE_OWNER, RIDER, ADMIN in types
- ✅ **Environment variables** - Supabase URL and keys configured

### Issues Identified
- ❌ **No auth implementation** - Login/Register screens are UI-only
- ❌ **No Supabase client** - Apps don't initialize Supabase
- ❌ **No auth state management** - No context or hooks for auth state
- ❌ **No session persistence** - Users would need to login every time
- ❌ **No auth guards** - Screens not protected based on authentication
- ❌ **No role-based access** - User roles not enforced

## Recommended Architecture

### Core Technology: Supabase Auth

**Why Supabase Auth?**
- ✅ Already integrated in the backend
- ✅ Built-in email/password authentication
- ✅ Social OAuth providers (Google, Apple, etc.)
- ✅ Row Level Security (RLS) policies
- ✅ JWT-based sessions
- ✅ Works seamlessly on React Native and Next.js
- ✅ Free tier includes 50,000 monthly active users

### Authentication Flow

```
User Opens App
    ↓
Check Stored Session
    ↓
   ┌────────────┐
   │  Session?  │
   └────────────┘
    │         │
  Yes        No
    │         │
    ↓         ↓
Validate   Show
Session    Login
    │         │
  Valid    Invalid
    │         │
    ↓         ↓
  Main    Auth
  App     Flow
```

## Implementation Architecture

### 1. Shared Configuration

#### Environment Variables

```bash
# Root .env (for all apps)
SUPABASE_URL=https://nmjfqnfrnnwqvkilbjjv.supabase.co
SUPABASE_ANON_KEY=sb_publishable_7I2oQWJywbR_rUG4bubOLg_D7uEFi5K
```

```bash
# apps/customer-app/.env
EXPO_PUBLIC_SUPABASE_URL=https://nmjfqnfrnnwqvkilbjjv.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_7I2oQWJywbR_rUG4bubOLg_D7uEFi5K
```

```bash
# apps/store-pos/.env.local
NEXT_PUBLIC_SUPABASE_URL=https://nmjfqnfrnnwqvkilbjjv.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=sb_publishable_7I2oQWJywbR_rUG4bubOLg_D7uEFi5K
```

### 2. React Native Apps (Customer & Rider)

#### Installation

```bash
cd apps/customer-app
npm install @supabase/supabase-js @react-native-async-storage/async-storage
```

#### File Structure

```
apps/customer-app/src/
├── lib/
│   └── supabase.ts           # Supabase client initialization
├── contexts/
│   └── AuthContext.tsx       # Auth state management
├── hooks/
│   ├── useAuth.ts           # Auth hook for components
│   └── useSession.ts        # Session management hook
├── services/
│   └── auth.service.ts      # Auth business logic
└── types/
    └── auth.types.ts        # Auth-related types
```

#### Implementation

##### Supabase Client

```typescript
// apps/customer-app/src/lib/supabase.ts
import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
```

##### Auth Types

```typescript
// apps/customer-app/src/types/auth.types.ts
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
```

##### Auth Service

```typescript
// apps/customer-app/src/services/auth.service.ts
import { supabase } from '@/lib/supabase';
import type { SignUpData, AuthResult } from '@/types/auth.types';
import type { UserRole } from '@hopper/types';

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

      return { success: true };
    } catch (error: any) {
      console.error('Sign in error:', error);
      return { 
        success: false, 
        error: error.message || 'Failed to sign in' 
      };
    }
  },

  /**
   * Sign up new user
   */
  async signUp(data: SignUpData): Promise<AuthResult> {
    try {
      // 1. Create auth user
      const { data: authData, error: authError } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
        options: {
          data: {
            full_name: data.fullName,
            phone: data.phone,
            role: data.role,
          },
        },
      });

      if (authError) throw authError;
      if (!authData.user) throw new Error('User creation failed');

      // 2. Create profile (triggered by database trigger, but we can update)
      const { error: profileError } = await supabase
        .from('profiles')
        .update({
          full_name: data.fullName,
          phone: data.phone,
          role: data.role,
        })
        .eq('id', authData.user.id);

      if (profileError) {
        console.error('Profile update error:', profileError);
      }

      return { success: true };
    } catch (error: any) {
      console.error('Sign up error:', error);
      return { 
        success: false, 
        error: error.message || 'Failed to create account' 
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
        redirectTo: 'pedros://reset-password',
      });

      if (error) throw error;

      return { success: true };
    } catch (error: any) {
      console.error('Password reset error:', error);
      return { 
        success: false, 
        error: error.message || 'Failed to send reset email' 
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
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    if (error) {
      console.error('Get profile error:', error);
      return null;
    }

    return data;
  },

  /**
   * Update user profile
   */
  async updateProfile(userId: string, updates: Partial<Profile>): Promise<AuthResult> {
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
        error: error.message || 'Failed to update profile' 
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
        redirectTo: 'pedros://auth/callback',
      },
    });

    if (error) {
      console.error('OAuth error:', error);
      throw error;
    }

    return data;
  },
};
```

##### Auth Context

```typescript
// apps/customer-app/src/contexts/AuthContext.tsx
import React, { createContext, useContext, useEffect, useState } from 'react';
import type { User, Session } from '@supabase/supabase-js';
import type { Profile } from '@hopper/types';
import { supabase } from '@/lib/supabase';
import { authService } from '@/services/auth.service';
import type { AuthContextValue, AuthState, SignUpData, AuthResult } from '@/types/auth.types';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>({
    user: null,
    profile: null,
    session: null,
    isLoading: true,
    isAuthenticated: false,
  });

  useEffect(() => {
    // Check active session
    checkSession();

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (event, session) => {
        console.log('Auth state change:', event);
        
        if (session?.user) {
          await loadUserData(session.user, session);
        } else {
          setState({
            user: null,
            profile: null,
            session: null,
            isLoading: false,
            isAuthenticated: false,
          });
        }
      }
    );

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const checkSession = async () => {
    try {
      const session = await authService.getSession();
      
      if (session?.user) {
        await loadUserData(session.user, session);
      } else {
        setState(prev => ({ ...prev, isLoading: false }));
      }
    } catch (error) {
      console.error('Session check error:', error);
      setState(prev => ({ ...prev, isLoading: false }));
    }
  };

  const loadUserData = async (user: User, session: Session) => {
    try {
      const profile = await authService.getProfile(user.id);

      setState({
        user,
        profile,
        session,
        isLoading: false,
        isAuthenticated: true,
      });
    } catch (error) {
      console.error('Load user data error:', error);
      setState({
        user,
        profile: null,
        session,
        isLoading: false,
        isAuthenticated: true,
      });
    }
  };

  const signIn = async (email: string, password: string): Promise<AuthResult> => {
    setState(prev => ({ ...prev, isLoading: true }));
    const result = await authService.signIn(email, password);
    if (!result.success) {
      setState(prev => ({ ...prev, isLoading: false }));
    }
    return result;
  };

  const signUp = async (data: SignUpData): Promise<AuthResult> => {
    setState(prev => ({ ...prev, isLoading: true }));
    const result = await authService.signUp(data);
    if (!result.success) {
      setState(prev => ({ ...prev, isLoading: false }));
    }
    return result;
  };

  const signOut = async (): Promise<void> => {
    await authService.signOut();
  };

  const resetPassword = async (email: string): Promise<AuthResult> => {
    return authService.resetPassword(email);
  };

  const updateProfile = async (data: Partial<Profile>): Promise<AuthResult> => {
    if (!state.user) {
      return { success: false, error: 'No user logged in' };
    }

    const result = await authService.updateProfile(state.user.id, data);
    
    if (result.success) {
      // Refresh profile data
      const profile = await authService.getProfile(state.user.id);
      setState(prev => ({ ...prev, profile }));
    }

    return result;
  };

  const refreshSession = async (): Promise<void> => {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) {
      console.error('Refresh session error:', error);
    }
  };

  const value: AuthContextValue = {
    ...state,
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
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
```

##### App Integration

```typescript
// apps/customer-app/App.tsx
import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { AuthProvider } from './src/contexts/AuthContext';
import { RootNavigator } from './src/navigation/RootNavigator';

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}
```

##### Screen Integration

```typescript
// apps/customer-app/src/screens/LoginScreen.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, Alert } from 'react-native';
import { Input, Button, CheckBox } from '../components';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@react-navigation/native';

export const LoginScreen: React.FC = () => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(false);
  const { signIn, isLoading } = useAuth();
  const navigation = useNavigation();

  const handleLogin = async () => {
    if (!email || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    const result = await signIn(email, password);
    
    if (!result.success) {
      Alert.alert('Login Failed', result.error || 'Please try again');
    }
    // Navigation is handled automatically by RootNavigator
  };

  const handleForgotPassword = () => {
    navigation.navigate('ForgotPassword');
  };

  const handleCreateAccount = () => {
    navigation.navigate('Register');
  };

  return (
    <View style={styles.container}>
      {/* UI components */}
      <Input
        placeholder="E-mail"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
        autoCapitalize="none"
      />
      <Input
        placeholder="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <Button 
        title="LOG IN" 
        onPress={handleLogin}
        loading={isLoading}
      />
    </View>
  );
};
```

```typescript
// apps/customer-app/src/screens/RegisterScreen.tsx
import React, { useState } from 'react';
import { View, Alert } from 'react-native';
import { InputField, Button, CheckBox } from '../components';
import { useAuth } from '@/contexts/AuthContext';
import { UserRole } from '@hopper/types';

export const RegisterScreen: React.FC = () => {
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [agreeToTerms, setAgreeToTerms] = useState(false);
  const { signUp, isLoading } = useAuth();

  const handleRegister = async () => {
    if (!fullName || !email || !phone || !password) {
      Alert.alert('Error', 'Please fill in all fields');
      return;
    }

    if (!agreeToTerms) {
      Alert.alert('Error', 'Please agree to the Terms of Service');
      return;
    }

    const result = await signUp({
      email,
      password,
      fullName,
      phone,
      role: UserRole.CUSTOMER, // For customer app
    });

    if (!result.success) {
      Alert.alert('Registration Failed', result.error || 'Please try again');
    } else {
      Alert.alert(
        'Success', 
        'Account created! Please check your email to verify your account.',
        [{ text: 'OK' }]
      );
    }
  };

  return (
    <View>
      <InputField
        label="FULL NAME"
        value={fullName}
        onChangeText={setFullName}
      />
      <InputField
        label="EMAIL"
        value={email}
        onChangeText={setEmail}
        keyboardType="email-address"
      />
      <InputField
        label="PHONE"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
      />
      <InputField
        label="PASSWORD"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
      />
      <CheckBox
        checked={agreeToTerms}
        onPress={setAgreeToTerms}
      />
      <Button 
        title="CREATE ACCOUNT"
        onPress={handleRegister}
        loading={isLoading}
      />
    </View>
  );
};
```

### 3. Next.js App (Store POS)

#### Installation

```bash
cd apps/store-pos
npm install @supabase/supabase-js @supabase/ssr
```

#### File Structure

```
apps/store-pos/
├── lib/
│   └── supabase/
│       ├── client.ts        # Client-side Supabase
│       ├── server.ts        # Server-side Supabase
│       └── middleware.ts    # Auth middleware
├── contexts/
│   └── AuthContext.tsx      # Client-side auth context
├── hooks/
│   └── useAuth.ts          # Auth hook
└── app/
    ├── (auth)/
    │   ├── login/
    │   └── register/
    └── (dashboard)/
        └── layout.tsx       # Protected layout
```

#### Implementation

##### Supabase Client (Browser)

```typescript
// apps/store-pos/lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

##### Supabase Server (SSR)

```typescript
// apps/store-pos/lib/supabase/server.ts
import { createServerClient as createSupabaseServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function createServerClient() {
  const cookieStore = await cookies();

  return createSupabaseServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  );
}
```

##### Auth Middleware

```typescript
// apps/store-pos/middleware.ts
import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({
            request,
          });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session if expired
  const {
    data: { session },
  } = await supabase.auth.getSession();

  // Protect dashboard routes
  if (!session && request.nextUrl.pathname.startsWith('/dashboard')) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  // Redirect authenticated users away from auth pages
  if (session && (request.nextUrl.pathname === '/login' || request.nextUrl.pathname === '/register')) {
    return NextResponse.redirect(new URL('/dashboard', request.url));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
```

##### Auth Context (Client)

```typescript
// apps/store-pos/contexts/AuthContext.tsx
'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import type { User, Session } from '@supabase/supabase-js';
import type { Profile } from '@hopper/types';

interface AuthContextType {
  user: User | null;
  profile: Profile | null;
  session: Session | null;
  isLoading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const supabase = createClient();

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id);
      }
      setIsLoading(false);
    });

    // Listen for auth changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      setUser(session?.user ?? null);
      if (session?.user) {
        loadProfile(session.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  const loadProfile = async (userId: string) => {
    const { data } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .single();

    setProfile(data);
  };

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({
      email,
      password,
    });

    if (error) throw error;
  };

  const signOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <AuthContext.Provider
      value={{ user, profile, session, isLoading, signIn, signOut }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
```

##### Login Page

```typescript
// apps/store-pos/app/(auth)/login/page.tsx
'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { Button, Input } from '@hopper/ui-web';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { signIn } = useAuth();
  const router = useRouter();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      await signIn(email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || 'Failed to sign in');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto mt-8">
      <h1 className="text-2xl font-bold mb-4">Store POS Login</h1>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && (
          <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded">
            {error}
          </div>
        )}
        
        <Input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
        />
        
        <Input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
        />
        
        <Button type="submit" disabled={isLoading} className="w-full">
          {isLoading ? 'Signing in...' : 'Sign In'}
        </Button>
      </form>
    </div>
  );
}
```

##### Protected Layout

```typescript
// apps/store-pos/app/(dashboard)/layout.tsx
import { redirect } from 'next/navigation';
import { createServerClient } from '@/lib/supabase/server';
import { DashboardNav } from '@/components/DashboardNav';

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = await createServerClient();
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (!session) {
    redirect('/login');
  }

  // Check if user is STORE_OWNER or ADMIN
  const { data: profile } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', session.user.id)
    .single();

  if (profile?.role !== 'STORE_OWNER' && profile?.role !== 'ADMIN') {
    redirect('/unauthorized');
  }

  return (
    <div className="flex min-h-screen">
      <DashboardNav />
      <main className="flex-1 p-8">{children}</main>
    </div>
  );
}
```

## Role-Based Access Control (RBAC)

### Database Schema

```sql
-- Enum for user roles
CREATE TYPE user_role AS ENUM ('CUSTOMER', 'STORE_OWNER', 'RIDER', 'ADMIN');

-- Profiles table
CREATE TABLE profiles (
  id UUID REFERENCES auth.users(id) PRIMARY KEY,
  role user_role NOT NULL DEFAULT 'CUSTOMER',
  full_name TEXT,
  phone TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- RLS Policies
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

-- Users can read their own profile
CREATE POLICY "Users can view own profile"
  ON profiles FOR SELECT
  USING (auth.uid() = id);

-- Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  USING (auth.uid() = id);

-- Admins can see all profiles
CREATE POLICY "Admins can view all profiles"
  ON profiles FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM profiles
      WHERE id = auth.uid() AND role = 'ADMIN'
    )
  );
```

### Role Check Hook

```typescript
// apps/customer-app/src/hooks/useRequireRole.ts
import { useEffect } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useNavigation } from '@react-navigation/native';
import type { UserRole } from '@hopper/types';

export function useRequireRole(allowedRoles: UserRole[]) {
  const { profile, isAuthenticated } = useAuth();
  const navigation = useNavigation();

  useEffect(() => {
    if (!isAuthenticated) {
      navigation.navigate('Auth', { screen: 'Login' });
      return;
    }

    if (profile && !allowedRoles.includes(profile.role)) {
      // Navigate to unauthorized screen
      navigation.navigate('Unauthorized');
    }
  }, [profile, isAuthenticated, allowedRoles]);

  return {
    hasAccess: profile ? allowedRoles.includes(profile.role) : false,
    role: profile?.role,
  };
}
```

## Security Best Practices

### 1. Environment Variables
- ✅ Never commit `.env` files
- ✅ Use different keys for dev/staging/production
- ✅ Rotate keys periodically

### 2. Password Security
- ✅ Minimum 8 characters
- ✅ Validate on client and server
- ✅ Use Supabase's built-in validation

### 3. Session Management
- ✅ Auto-refresh tokens (Supabase handles this)
- ✅ Secure cookie storage (httpOnly, secure, sameSite)
- ✅ Session expiration (configurable in Supabase)

### 4. Row Level Security (RLS)
- ✅ Enable RLS on all tables
- ✅ Create policies for each role
- ✅ Test policies thoroughly

### 5. Rate Limiting
```typescript
// Implement in Supabase Edge Functions or API routes
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION = 15 * 60 * 1000; // 15 minutes
```

## Migration Plan

### Phase 1: Setup (Week 1)
1. ✅ Install Supabase packages in all apps
2. ✅ Create Supabase clients
3. ✅ Set up environment variables
4. ✅ Create auth service layer

### Phase 2: Implementation (Week 2)
1. ✅ Implement AuthContext in React Native apps
2. ✅ Implement AuthContext in Next.js app
3. ✅ Update login/register screens
4. ✅ Add middleware for route protection

### Phase 3: Integration (Week 3)
1. ✅ Connect auth with navigation
2. ✅ Add role-based access control
3. ✅ Implement session persistence
4. ✅ Add auth guards to protected routes

### Phase 4: Testing & Polish (Week 4)
1. ✅ Test all auth flows
2. ✅ Add error handling
3. ✅ Implement OAuth (optional)
4. ✅ Add password reset flow
5. ✅ Security audit

## Testing Strategy

### Unit Tests
```typescript
import { authService } from '@/services/auth.service';

describe('Auth Service', () => {
  it('should sign in with valid credentials', async () => {
    const result = await authService.signIn('test@example.com', 'password');
    expect(result.success).toBe(true);
  });

  it('should fail with invalid credentials', async () => {
    const result = await authService.signIn('test@example.com', 'wrong');
    expect(result.success).toBe(false);
  });
});
```

### Integration Tests
```typescript
import { render, fireEvent, waitFor } from '@testing-library/react-native';
import { LoginScreen } from '@/screens/LoginScreen';

test('login flow', async () => {
  const { getByPlaceholderText, getByText } = render(<LoginScreen />);
  
  fireEvent.changeText(getByPlaceholderText('E-mail'), 'test@example.com');
  fireEvent.changeText(getByPlaceholderText('Password'), 'password');
  fireEvent.press(getByText('LOG IN'));

  await waitFor(() => {
    // Assert navigation occurred
  });
});
```

## Monitoring & Analytics

### Track Auth Events
```typescript
import { analytics } from '@/lib/analytics';

// In AuthContext
const signIn = async (email: string, password: string) => {
  const result = await authService.signIn(email, password);
  
  if (result.success) {
    analytics.track('user_signed_in', {
      method: 'email',
      timestamp: new Date().toISOString(),
    });
  } else {
    analytics.track('sign_in_failed', {
      error: result.error,
    });
  }
  
  return result;
};
```

## Conclusion

This authentication architecture provides:
- ✅ Secure, production-ready authentication
- ✅ Multi-platform support (React Native + Next.js)
- ✅ Role-based access control
- ✅ Session persistence
- ✅ OAuth support ready
- ✅ Type-safe implementation
- ✅ Excellent developer experience

The architecture leverages Supabase Auth for maximum security and minimal maintenance while providing a consistent experience across all platforms.
