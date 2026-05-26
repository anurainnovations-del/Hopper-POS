-- Support both remote rider remittance submissions and office walk-in remittances.

ALTER TABLE public.remittances
ADD COLUMN IF NOT EXISTS submission_channel text NOT NULL DEFAULT 'remote',
ADD COLUMN IF NOT EXISTS office_received_by uuid NULL REFERENCES public.profiles(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS office_received_at timestamptz NULL,
ADD COLUMN IF NOT EXISTS office_notes text NULL;

ALTER TABLE public.remittances
ALTER COLUMN proof_url DROP NOT NULL;

ALTER TABLE public.remittances
DROP CONSTRAINT IF EXISTS remittances_submission_channel_chk;

ALTER TABLE public.remittances
ADD CONSTRAINT remittances_submission_channel_chk
CHECK (submission_channel IN ('remote', 'office'));

ALTER TABLE public.remittances
DROP CONSTRAINT IF EXISTS remittances_remote_proof_required_chk;

ALTER TABLE public.remittances
ADD CONSTRAINT remittances_remote_proof_required_chk
CHECK (
  (submission_channel = 'remote' AND coalesce(trim(proof_url), '') <> '')
  OR submission_channel = 'office'
);

DROP POLICY IF EXISTS remittances_rider_insert_own ON public.remittances;

CREATE POLICY remittances_rider_insert_remote_own
ON public.remittances
FOR INSERT
TO authenticated
WITH CHECK (
  submission_channel = 'remote'
  AND coalesce(trim(proof_url), '') <> ''
  AND EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = remittances.rider_id
      AND r.user_id = auth.uid()
  )
);

CREATE POLICY remittances_admin_insert_all
ON public.remittances
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('ADMIN', 'SUPER_ADMIN')
  )
);

CREATE OR REPLACE FUNCTION public.admin_record_office_remittance(
  p_rider_id uuid,
  p_amount_claimed numeric,
  p_admin_id uuid,
  p_office_notes text DEFAULT NULL
)
RETURNS public.remittances
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor uuid;
  v_row public.remittances;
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
    RAISE EXCEPTION 'Only admins can record office remittances';
  END IF;

  IF p_amount_claimed IS NULL OR p_amount_claimed <= 0 THEN
    RAISE EXCEPTION 'Amount must be greater than zero';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = p_rider_id
  ) THEN
    RAISE EXCEPTION 'Rider not found';
  END IF;

  INSERT INTO public.remittances (
    rider_id,
    amount_claimed,
    proof_url,
    status,
    verified_by,
    verified_at,
    submission_channel,
    office_received_by,
    office_received_at,
    office_notes
  )
  VALUES (
    p_rider_id,
    p_amount_claimed,
    NULL,
    'verified',
    p_admin_id,
    timezone('utc', now()),
    'office',
    p_admin_id,
    timezone('utc', now()),
    nullif(trim(coalesce(p_office_notes, '')), '')
  )
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

GRANT EXECUTE ON FUNCTION public.admin_record_office_remittance(uuid, numeric, uuid, text) TO authenticated;
