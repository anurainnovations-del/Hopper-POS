-- Introduce rider matchmaking fields and atomic offer/accept/decline RPCs.
-- This replaces immediate rider auto-assignment on order insert.

ALTER TABLE public.orders
  ADD COLUMN IF NOT EXISTS pending_rider_id uuid REFERENCES public.riders(id),
  ADD COLUMN IF NOT EXISTS declined_riders uuid[] NOT NULL DEFAULT '{}';

CREATE INDEX IF NOT EXISTS idx_orders_pending_rider_id ON public.orders(pending_rider_id);

DROP TRIGGER IF EXISTS before_insert_assign_random_rider ON public.orders;
DROP FUNCTION IF EXISTS public.assign_random_available_rider_to_order();

CREATE OR REPLACE FUNCTION public.fn_offer_rider_for_order(
  p_order_id uuid,
  p_rider_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  did_update integer;
BEGIN
  UPDATE public.orders
  SET pending_rider_id = p_rider_id
  WHERE id = p_order_id
    AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
    AND upper(coalesce(status::text, '')) = 'SEARCHING_RIDER'
    AND rider_id IS NULL
    AND pending_rider_id IS NULL
    AND NOT (coalesce(declined_riders, '{}'::uuid[]) @> ARRAY[p_rider_id]);

  GET DIAGNOSTICS did_update = ROW_COUNT;
  RETURN did_update > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_decline_pending_order_offer(
  p_order_id uuid,
  p_rider_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  did_update integer;
BEGIN
  UPDATE public.orders
  SET
    pending_rider_id = NULL,
    declined_riders = array_remove(
      array_append(coalesce(declined_riders, '{}'::uuid[]), p_rider_id),
      NULL
    )
  WHERE id = p_order_id
    AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
    AND upper(coalesce(status::text, '')) = 'SEARCHING_RIDER'
    AND rider_id IS NULL
    AND pending_rider_id = p_rider_id;

  GET DIAGNOSTICS did_update = ROW_COUNT;
  RETURN did_update > 0;
END;
$$;

CREATE OR REPLACE FUNCTION public.fn_accept_pending_order_offer(
  p_order_id uuid,
  p_rider_id uuid
)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  did_update integer;
BEGIN
  UPDATE public.orders
  SET
    rider_id = p_rider_id,
    pending_rider_id = NULL,
    status = 'ASSIGNED',
    rider_accepted = true
  WHERE id = p_order_id
    AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
    AND upper(coalesce(status::text, '')) = 'SEARCHING_RIDER'
    AND rider_id IS NULL
    AND pending_rider_id = p_rider_id;

  GET DIAGNOSTICS did_update = ROW_COUNT;

  IF did_update > 0 THEN
    UPDATE public.riders
    SET
      is_available = false,
      status = 'ON_DELIVERY'
    WHERE id = p_rider_id;

    RETURN true;
  END IF;

  RETURN false;
END;
$$;

GRANT EXECUTE ON FUNCTION public.fn_offer_rider_for_order(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_decline_pending_order_offer(uuid, uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_accept_pending_order_offer(uuid, uuid) TO authenticated;

DROP POLICY IF EXISTS "Riders can view assigned delivery orders" ON public.orders;
CREATE POLICY "Riders can view assigned delivery orders"
ON public.orders
FOR SELECT
TO authenticated
USING (
  (
    EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.rider_id
        AND r.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.pending_rider_id
        AND r.user_id = auth.uid()
    )
  )
  AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND upper(coalesce(p.role::text, '')) = 'RIDER'
  )
);

DROP POLICY IF EXISTS "Riders can update assigned delivery orders" ON public.orders;
CREATE POLICY "Riders can update assigned delivery orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (
  (
    EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.rider_id
        AND r.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.pending_rider_id
        AND r.user_id = auth.uid()
    )
  )
  AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND upper(coalesce(p.role::text, '')) = 'RIDER'
  )
)
WITH CHECK (
  (
    EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.rider_id
        AND r.user_id = auth.uid()
    )
    OR EXISTS (
      SELECT 1
      FROM public.riders r
      WHERE r.id = orders.pending_rider_id
        AND r.user_id = auth.uid()
    )
  )
);
