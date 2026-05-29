-- Fix rider role assignment during signup and harden rider insert role check.

-- 1) Ensure new auth users get a normalized profile role from metadata.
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

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2) Backfill users whose metadata says RIDER but profile role is not RIDER.
UPDATE public.profiles p
SET role = 'RIDER',
    updated_at = NOW()
FROM auth.users u
WHERE p.id = u.id
  AND upper(coalesce(u.raw_user_meta_data->>'role', '')) = 'RIDER'
  AND upper(coalesce(p.role::text, '')) <> 'RIDER';

-- 3) Recreate rider insert policy with case-insensitive role check.
DROP POLICY IF EXISTS "Riders can insert own rider profile" ON public.riders;

CREATE POLICY "Riders can insert own rider profile"
ON public.riders FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND upper(coalesce(p.role::text, '')) = 'RIDER'
  )
);
