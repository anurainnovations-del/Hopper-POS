-- Create the new_staff table for tracking pending staff invitations.
-- Invitations expire after 7 days by default.

CREATE TABLE IF NOT EXISTS public.new_staff (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name TEXT NOT NULL,
    email TEXT NOT NULL,
    phone TEXT,
    role TEXT NOT NULL DEFAULT 'STAFF',
    store_id UUID NOT NULL REFERENCES public.stores(id) ON DELETE CASCADE,
    expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '7 days'),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_new_staff_email ON public.new_staff(email);
CREATE INDEX IF NOT EXISTS idx_new_staff_store_id ON public.new_staff(store_id);
