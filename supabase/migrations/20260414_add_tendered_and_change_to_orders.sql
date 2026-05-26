-- Add amount_tendered and change_amount to orders table
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS amount_tendered NUMERIC(10, 2),
ADD COLUMN IF NOT EXISTS change_amount NUMERIC(10, 2);

-- Update the TypeScript definitions manually or rely on supabase gen types
-- Ensure that these fields can be queried.
