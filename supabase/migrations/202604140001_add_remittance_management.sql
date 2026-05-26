-- Remittance verification workflow for rider COD handling.

CREATE TYPE public.remittance_status AS ENUM ('pending', 'verified', 'rejected');

CREATE TABLE public.remittances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  rider_id uuid NOT NULL REFERENCES public.riders(id) ON DELETE CASCADE,
  amount_claimed numeric(12,2) NOT NULL CHECK (amount_claimed > 0),
  proof_url text NOT NULL,
  status public.remittance_status NOT NULL DEFAULT 'pending',
  rejection_reason text NULL,
  verified_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz NULL,
  created_at timestamptz NOT NULL DEFAULT timezone('utc', now()),
  updated_at timestamptz NOT NULL DEFAULT timezone('utc', now())
);

CREATE INDEX idx_remittances_rider_id ON public.remittances(rider_id);
CREATE INDEX idx_remittances_status ON public.remittances(status);
CREATE INDEX idx_remittances_created_at ON public.remittances(created_at DESC);

CREATE OR REPLACE FUNCTION public.set_remittances_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = timezone('utc', now());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_set_remittances_updated_at
BEFORE UPDATE ON public.remittances
FOR EACH ROW
EXECUTE FUNCTION public.set_remittances_updated_at();

ALTER TABLE public.remittances ENABLE ROW LEVEL SECURITY;

-- Riders can submit and view only their own remittances.
CREATE POLICY remittances_rider_insert_own
ON public.remittances
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = remittances.rider_id
      AND r.user_id = auth.uid()
  )
);

CREATE POLICY remittances_rider_select_own
ON public.remittances
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = remittances.rider_id
      AND r.user_id = auth.uid()
  )
);

-- Admin roles can inspect and verify all remittances.
CREATE POLICY remittances_admin_select_all
ON public.remittances
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  )
);

CREATE POLICY remittances_admin_update_all
ON public.remittances
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  )
);

-- Atomic admin verification mutation.
CREATE OR REPLACE FUNCTION public.admin_verify_remittance(
  p_remittance_id uuid,
  p_admin_id uuid
)
RETURNS public.remittances
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.remittances;
  v_actor uuid;
BEGIN
  v_actor := auth.uid();

  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_admin_id IS DISTINCT FROM v_actor THEN
    RAISE EXCEPTION 'Admin ID must match authenticated user';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_actor
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  ) THEN
    RAISE EXCEPTION 'Only admins can verify remittances';
  END IF;

  SELECT *
  INTO v_row
  FROM public.remittances
  WHERE id = p_remittance_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Remittance record not found';
  END IF;

  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending remittances can be verified';
  END IF;

  UPDATE public.remittances
  SET status = 'verified',
      verified_by = p_admin_id,
      verified_at = timezone('utc', now()),
      rejection_reason = NULL
  WHERE id = p_remittance_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_verify_remittance(uuid, uuid) TO authenticated;

-- Atomic admin rejection mutation.
CREATE OR REPLACE FUNCTION public.admin_reject_remittance(
  p_remittance_id uuid,
  p_admin_id uuid,
  p_rejection_reason text
)
RETURNS public.remittances
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_row public.remittances;
  v_actor uuid;
BEGIN
  v_actor := auth.uid();

  IF v_actor IS NULL THEN
    RAISE EXCEPTION 'Authentication required';
  END IF;

  IF p_admin_id IS DISTINCT FROM v_actor THEN
    RAISE EXCEPTION 'Admin ID must match authenticated user';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = v_actor
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  ) THEN
    RAISE EXCEPTION 'Only admins can reject remittances';
  END IF;

  IF coalesce(trim(p_rejection_reason), '') = '' THEN
    RAISE EXCEPTION 'Rejection reason is required';
  END IF;

  SELECT *
  INTO v_row
  FROM public.remittances
  WHERE id = p_remittance_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Remittance record not found';
  END IF;

  IF v_row.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending remittances can be rejected';
  END IF;

  UPDATE public.remittances
  SET status = 'rejected',
      verified_by = p_admin_id,
      verified_at = timezone('utc', now()),
      rejection_reason = trim(p_rejection_reason)
  WHERE id = p_remittance_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_reject_remittance(uuid, uuid, text) TO authenticated;

-- Proof bucket for rider submissions.
INSERT INTO storage.buckets (id, name, public)
VALUES ('remittance-proofs', 'remittance-proofs', false)
ON CONFLICT (id) DO NOTHING;

-- Riders can upload and view only their own proof objects under: <auth.uid()>/...
CREATE POLICY remittance_proofs_rider_insert_own
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'remittance-proofs'
  AND split_part(name, '/', 1) = auth.uid()::text
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'RIDER'
  )
);

CREATE POLICY remittance_proofs_rider_select_own
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'remittance-proofs'
  AND split_part(name, '/', 1) = auth.uid()::text
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role = 'RIDER'
  )
);

-- Admins can read all proof objects.
CREATE POLICY remittance_proofs_admin_select_all
ON storage.objects
FOR SELECT
TO authenticated
USING (
  bucket_id = 'remittance-proofs'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  )
);
