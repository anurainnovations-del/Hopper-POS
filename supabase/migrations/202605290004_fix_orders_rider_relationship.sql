-- Update legacy rider_id values in orders that referenced profiles.id (which is riders.user_id) to reference riders.id
UPDATE public.orders o
SET rider_id = r.id
FROM public.riders r
WHERE o.rider_id = r.user_id;

-- Set any remaining rider_id values that do not exist in the riders table to NULL to avoid constraint violations
UPDATE public.orders
SET rider_id = NULL
WHERE rider_id IS NOT NULL
  AND rider_id NOT IN (SELECT id FROM public.riders);

-- Drop the old constraint referencing profiles(id)
ALTER TABLE public.orders DROP CONSTRAINT IF EXISTS orders_rider_id_fkey;

-- Add the correct foreign key constraint referencing public.riders(id)
ALTER TABLE public.orders
  ADD CONSTRAINT orders_rider_id_fkey
  FOREIGN KEY (rider_id)
  REFERENCES public.riders(id)
  ON DELETE SET NULL;
