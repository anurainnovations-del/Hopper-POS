-- Soft-lock helper for customer checkout.
-- Returns true when at least one rider is online and available for delivery.

CREATE OR REPLACE FUNCTION public.fn_has_available_delivery_rider()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.riders r
    WHERE r.is_available = true
      AND upper(coalesce(r.status::text, '')) = 'ONLINE'
      AND EXISTS (
        SELECT 1
        FROM public.profiles p
        WHERE p.id = r.user_id
          AND upper(coalesce(p.role::text, '')) = 'RIDER'
      )
  );
$$;

GRANT EXECUTE ON FUNCTION public.fn_has_available_delivery_rider() TO authenticated;
GRANT EXECUTE ON FUNCTION public.fn_has_available_delivery_rider() TO anon;
