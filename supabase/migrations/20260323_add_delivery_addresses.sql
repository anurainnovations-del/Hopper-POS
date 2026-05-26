-- Migration: Add delivery_addresses table with profile ownership and RLS

CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS public.delivery_addresses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,

  coordinates point NOT NULL,
  "placeAddress" text NOT NULL,
  "streetHouseNumber" text NOT NULL,
  "floorUnitRoom" text,
  "deliveryInstructions" text,

  is_selected boolean NOT NULL DEFAULT false,
  "createdAt" timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS delivery_addresses_user_id_idx
  ON public.delivery_addresses (user_id);

CREATE INDEX IF NOT EXISTS delivery_addresses_createdAt_idx
  ON public.delivery_addresses ("createdAt" DESC);

-- Ensure each user can have only one selected address at a time
CREATE UNIQUE INDEX IF NOT EXISTS delivery_addresses_one_selected_per_user_idx
  ON public.delivery_addresses (user_id)
  WHERE is_selected = true;

-- Auto-unselect other rows for the same user when a row is marked selected
CREATE OR REPLACE FUNCTION public.fn_delivery_addresses_single_selected()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  IF NEW.is_selected THEN
    UPDATE public.delivery_addresses
    SET is_selected = false
    WHERE user_id = NEW.user_id
      AND id <> NEW.id
      AND is_selected = true;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_delivery_addresses_single_selected
ON public.delivery_addresses;

CREATE TRIGGER trg_delivery_addresses_single_selected
BEFORE INSERT OR UPDATE OF is_selected, user_id
ON public.delivery_addresses
FOR EACH ROW
EXECUTE FUNCTION public.fn_delivery_addresses_single_selected();

-- Enable and enforce RLS
ALTER TABLE public.delivery_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.delivery_addresses FORCE ROW LEVEL SECURITY;

-- Policies
DROP POLICY IF EXISTS "delivery_addresses_select_own" ON public.delivery_addresses;
CREATE POLICY "delivery_addresses_select_own"
  ON public.delivery_addresses
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "delivery_addresses_insert_own" ON public.delivery_addresses;
CREATE POLICY "delivery_addresses_insert_own"
  ON public.delivery_addresses
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delivery_addresses_update_own" ON public.delivery_addresses;
CREATE POLICY "delivery_addresses_update_own"
  ON public.delivery_addresses
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "delivery_addresses_delete_own" ON public.delivery_addresses;
CREATE POLICY "delivery_addresses_delete_own"
  ON public.delivery_addresses
  FOR DELETE
  USING (auth.uid() = user_id);
