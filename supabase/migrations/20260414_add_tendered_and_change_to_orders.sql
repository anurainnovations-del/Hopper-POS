-- Add amount_tendered and change_amount to orders table
ALTER TABLE public.orders
ADD COLUMN amount_tendered NUMERIC(10, 2),
ADD COLUMN change_amount NUMERIC(10, 2);

-- Update the TypeScript definitions manually or rely on supabase gen types
-- Ensure that these fields can be queried.
