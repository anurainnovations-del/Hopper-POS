import 'react-native-url-polyfill/auto';
import { createClient } from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { ENV } from '@/config/env';
console.log('🛰️ Supabase URL →', ENV.SUPABASE_URL);
// Use localStorage for web, AsyncStorage for native
const storage = Platform.OS === 'web'
  ? {
    getItem: async (key: string): Promise<string | null> => {
      if (typeof window !== 'undefined') {
        const value = window.localStorage.getItem(key);
        // localStorage returns "null" string for missing keys, convert to actual null
        return value === 'null' ? null : value;
      }
      return null;
    },
    setItem: async (key: string, value: string): Promise<void> => {
      if (typeof window !== 'undefined') {
        window.localStorage.setItem(key, value);
      }
    },
    removeItem: async (key: string): Promise<void> => {
      if (typeof window !== 'undefined') {
        window.localStorage.removeItem(key);
      }
    },
  }
  : AsyncStorage;

export const supabase = createClient(ENV.SUPABASE_URL, ENV.SUPABASE_ANON_KEY, {
  auth: {
    storage: storage as any,
    autoRefreshToken: true as boolean,
    persistSession: true as boolean,
    detectSessionInUrl: false as boolean,
  },
});
