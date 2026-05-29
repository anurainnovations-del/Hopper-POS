import Constants from "expo-constants";

const extra = Constants.expoConfig?.extra ?? {};

export const ENV = {
  SUPABASE_URL: (process.env.EXPO_PUBLIC_SUPABASE_URL || extra.supabaseUrl || "") as string,
  SUPABASE_ANON_KEY: (process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || extra.supabaseAnonKey || "") as string,
  MAPS_API_KEY:
    (process.env.EXPO_PUBLIC_MAPS_API_KEY || extra.mapsApiKey || process.env.MAPS_API_KEY || "") as string,
};
