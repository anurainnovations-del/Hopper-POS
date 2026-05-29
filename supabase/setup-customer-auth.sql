-- =====================================================
-- Pedro's Roving Market - Database Setup
-- Customer App Authentication & Authorization
-- =====================================================

-- This script sets up the necessary database triggers and policies
-- for the customer app authentication system.
-- Run this in your Supabase SQL Editor.

-- =====================================================
-- 1. CREATE PROFILE ON USER SIGNUP
-- =====================================================

-- Function to automatically create a profile when a user signs up
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  requested_role text;
  normalized_role text;
BEGIN
  requested_role := upper(coalesce(NEW.raw_user_meta_data->>'role', 'CUSTOMER'));

  normalized_role := CASE requested_role
    WHEN 'RIDER' THEN 'RIDER'
    WHEN 'STORE_OWNER' THEN 'OWNER'
    WHEN 'OWNER' THEN 'OWNER'
    WHEN 'MANAGER' THEN 'STAFF'
    WHEN 'STAFF' THEN 'STAFF'
    WHEN 'ADMIN' THEN 'ADMIN'
    WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'
    ELSE 'CUSTOMER'
  END;

  BEGIN
    INSERT INTO public.profiles (id, role, full_name, phone)
    VALUES (
      NEW.id,
      normalized_role::public.user_role,
      NEW.raw_user_meta_data->>'full_name',
      NEW.raw_user_meta_data->>'phone'
    )
    ON CONFLICT (id) DO UPDATE
    SET role = EXCLUDED.role,
        full_name = COALESCE(EXCLUDED.full_name, public.profiles.full_name),
        phone = COALESCE(EXCLUDED.phone, public.profiles.phone),
        updated_at = NOW();
  EXCEPTION WHEN OTHERS THEN
    RAISE EXCEPTION 'Database error saving user profile (ID: %, Role: %): % (SQLSTATE: %)',
      NEW.id,
      normalized_role,
      SQLERRM,
      SQLSTATE;
  END;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger to call the function when a new user is created
DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =====================================================
-- 2. ROW LEVEL SECURITY (RLS) POLICIES
-- =====================================================

-- Enable RLS on profiles table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies if they exist
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;

-- Policy: Users can view their own profile
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  USING (auth.uid() = id);

-- Policy: Users can update their own profile
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  USING (auth.uid() = id);

-- Policy: Users can insert their own profile (for manual creation)
CREATE POLICY "Users can insert own profile"
  ON public.profiles
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- =====================================================
-- 3. ENABLE RLS ON OTHER TABLES
-- =====================================================

-- Orders table
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own orders" ON public.orders;
DROP POLICY IF EXISTS "Users can insert own orders" ON public.orders;

CREATE POLICY "Users can view own orders"
  ON public.orders
  FOR SELECT
  USING (auth.uid() = customer_id);

CREATE POLICY "Users can insert own orders"
  ON public.orders
  FOR INSERT
  WITH CHECK (auth.uid() = customer_id);

-- =====================================================
-- 4. TEST THE SETUP
-- =====================================================

-- Test query to verify profiles table structure
SELECT 
  column_name, 
  data_type, 
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public' 
  AND table_name = 'profiles'
ORDER BY ordinal_position;

-- Test query to verify RLS policies
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual
FROM pg_policies
WHERE schemaname = 'public' 
  AND tablename = 'profiles';

-- =====================================================
-- 5. OPTIONAL: UPDATE EXISTING USERS
-- =====================================================

-- If you have existing users without profiles, run this:
-- WARNING: Only run this if you have users in auth.users without profiles

/*
INSERT INTO public.profiles (id, role, full_name, phone)
SELECT 
  id,
  CASE upper(coalesce(raw_user_meta_data->>'role', 'CUSTOMER'))
    WHEN 'RIDER' THEN 'RIDER'
    WHEN 'STORE_OWNER' THEN 'STORE_OWNER'
    WHEN 'MANAGER' THEN 'MANAGER'
    WHEN 'STAFF' THEN 'STAFF'
    WHEN 'ADMIN' THEN 'ADMIN'
    WHEN 'SUPER_ADMIN' THEN 'SUPER_ADMIN'
    ELSE 'CUSTOMER'
  END as role,
  raw_user_meta_data->>'full_name' as full_name,
  raw_user_meta_data->>'phone' as phone
FROM auth.users
WHERE id NOT IN (SELECT id FROM public.profiles);
*/

-- =====================================================
-- 6. VERIFICATION QUERIES
-- =====================================================

-- Check if trigger exists
SELECT 
  trigger_name,
  event_manipulation,
  event_object_table,
  action_statement
FROM information_schema.triggers
WHERE trigger_schema = 'public'
  AND trigger_name = 'on_auth_user_created';

-- Count profiles
SELECT COUNT(*) as total_profiles FROM public.profiles;

-- Count users
SELECT COUNT(*) as total_users FROM auth.users;

-- =====================================================
-- SUCCESS!
-- =====================================================
-- Your database is now configured for the customer app.
-- 
-- Next steps:
-- 1. Test user registration from the app
-- 2. Verify profile is created automatically
-- 3. Check that RLS policies work correctly
--
-- For support, refer to:
-- - docs/AUTHENTICATION_ARCHITECTURE.md
-- - apps/customer-app/IMPLEMENTATION.md
-- =====================================================
