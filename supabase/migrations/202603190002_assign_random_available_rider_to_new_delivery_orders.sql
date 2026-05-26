-- Assign each new delivery order to exactly one currently available rider.
-- This keeps assignment fair (random) and ensures offline riders do not
-- receive orders created while they are unavailable.

ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.assign_random_available_rider_to_order()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  selected_rider_id uuid;
BEGIN
  IF NEW.rider_id IS NOT NULL THEN
    RETURN NEW;
  END IF;

  IF upper(coalesce(NEW.order_type::text, '')) <> 'DELIVERY' THEN
    RETURN NEW;
  END IF;

  SELECT r.id
  INTO selected_rider_id
  FROM public.riders r
  WHERE r.is_available = true
    AND upper(coalesce(r.status::text, '')) = 'ONLINE'
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = r.user_id
        AND upper(coalesce(p.role::text, '')) = 'RIDER'
    )
  ORDER BY random()
  LIMIT 1;

  IF selected_rider_id IS NOT NULL THEN
    NEW.rider_id := selected_rider_id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS before_insert_assign_random_rider ON public.orders;
CREATE TRIGGER before_insert_assign_random_rider
BEFORE INSERT ON public.orders
FOR EACH ROW
EXECUTE FUNCTION public.assign_random_available_rider_to_order();

-- Riders can read only delivery orders assigned to themselves.
DROP POLICY IF EXISTS "Riders can view assigned delivery orders" ON public.orders;
CREATE POLICY "Riders can view assigned delivery orders"
ON public.orders
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = orders.rider_id
      AND r.user_id = auth.uid()
  )
  AND upper(coalesce(order_type::text, '')) = 'DELIVERY'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND upper(coalesce(p.role::text, '')) = 'RIDER'
  )
);

-- Riders can update only delivery orders assigned to themselves.
DROP POLICY IF EXISTS "Riders can update assigned delivery orders" ON public.orders;
CREATE POLICY "Riders can update assigned delivery orders"
ON public.orders
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = orders.rider_id
      AND r.user_id = auth.uid()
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
  EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.id = orders.rider_id
      AND r.user_id = auth.uid()
  )
);
