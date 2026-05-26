-- Enable and configure RLS for rider self-registration.
-- This fixes registration failures where INSERT into public.riders is blocked.

ALTER TABLE public.riders ENABLE ROW LEVEL SECURITY;

-- Keep migration re-runnable
DROP POLICY IF EXISTS "Riders can insert own rider profile" ON public.riders;
DROP POLICY IF EXISTS "Riders can view own rider profile" ON public.riders;
DROP POLICY IF EXISTS "Riders can update own rider profile" ON public.riders;
DROP POLICY IF EXISTS "Admins can view all rider profiles" ON public.riders;
DROP POLICY IF EXISTS "Admins can manage rider profiles" ON public.riders;

-- Riders can create only their own rider row, and only if their profile role is RIDER.
CREATE POLICY "Riders can insert own rider profile"
ON public.riders FOR INSERT
TO authenticated
WITH CHECK (
  user_id = auth.uid()
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'RIDER'
  )
);

-- Riders can read only their own rider row.
CREATE POLICY "Riders can view own rider profile"
ON public.riders FOR SELECT
TO authenticated
USING (user_id = auth.uid());

-- Riders can update only their own rider row.
CREATE POLICY "Riders can update own rider profile"
ON public.riders FOR UPDATE
TO authenticated
USING (user_id = auth.uid())
WITH CHECK (user_id = auth.uid());

-- Admins can read all rider rows.
CREATE POLICY "Admins can view all rider profiles"
ON public.riders FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('SUPER_ADMIN', 'ADMIN')
  )
);

-- Admins can update/delete rider rows.
CREATE POLICY "Admins can manage rider profiles"
ON public.riders FOR ALL
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('SUPER_ADMIN', 'ADMIN')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('SUPER_ADMIN', 'ADMIN')
  )
);
