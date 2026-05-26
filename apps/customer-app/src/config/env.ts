export const ENV = {
  SUPABASE_URL: process.env.EXPO_PUBLIC_SUPABASE_URL,
  SUPABASE_ANON_KEY: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY,
  MAPS_API_KEY:
    process.env.EXPO_PUBLIC_MAPS_API_KEY ?? process.env.MAPS_API_KEY ?? "",
};
