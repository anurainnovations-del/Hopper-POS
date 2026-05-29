-- Create user_roles table if it does not exist
CREATE TABLE IF NOT EXISTS public.user_roles (
    role public.user_role PRIMARY KEY,
    permissions JSONB NOT NULL DEFAULT '{"view": [], "edit": []}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Enable Row Level Security
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- Allow authenticated users to view roles
CREATE POLICY "Allow authenticated users to read user_roles" 
ON public.user_roles 
FOR SELECT 
TO authenticated 
USING (true);

-- Allow super admins and admins to perform all operations
CREATE POLICY "Allow superadmins and admins all access on user_roles" 
ON public.user_roles 
FOR ALL 
TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.profiles
        WHERE profiles.id = auth.uid()
        AND profiles.role IN ('SUPER_ADMIN', 'ADMIN')
    )
);

-- Seed default roles and permissions
INSERT INTO public.user_roles (role, permissions) VALUES
('SUPER_ADMIN', '{"view": ["ALL"], "edit": ["ALL"]}'::jsonb),
('ADMIN', '{"view": ["ALL"], "edit": ["ALL"]}'::jsonb),
('OWNER', '{"view": ["ALL"], "edit": ["ALL"]}'::jsonb),
('STAFF', '{"view": ["DASHBOARD", "STORE_POS", "INVENTORY", "ORDERS"], "edit": ["STORE_POS", "INVENTORY", "ORDERS"]}'::jsonb),
('RIDER', '{"view": ["PROFILE"], "edit": ["PROFILE"]}'::jsonb),
('CUSTOMER', '{"view": ["PROFILE"], "edit": ["PROFILE"]}'::jsonb)
ON CONFLICT (role) DO UPDATE 
SET permissions = EXCLUDED.permissions;

-- Safely add foreign key relation to public.profiles.role if not exists
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.table_constraints tc 
        JOIN information_schema.key_column_usage kcu 
          ON tc.constraint_name = kcu.constraint_name 
          AND tc.table_schema = kcu.table_schema
        WHERE tc.constraint_type = 'FOREIGN KEY' 
          AND tc.table_name = 'profiles' 
          AND kcu.column_name = 'role'
    ) THEN
        ALTER TABLE public.profiles
        ADD CONSTRAINT fk_profiles_user_roles
        FOREIGN KEY (role) REFERENCES public.user_roles(role)
        ON UPDATE CASCADE;
    END IF;
END $$;
