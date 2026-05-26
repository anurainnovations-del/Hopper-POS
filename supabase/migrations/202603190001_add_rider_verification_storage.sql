-- Private storage for rider KYC/verification documents.
-- Folder convention: <auth.uid()>/<doc-name>.jpg|png|pdf

-- Create the private rider verification bucket
INSERT INTO storage.buckets (id, name, public)
VALUES ('rider-verification-docs', 'rider-verification-docs', false)
ON CONFLICT (id) DO NOTHING;

-- Restrict file size and MIME types for safer uploads
UPDATE storage.buckets
SET
  file_size_limit = 10485760, -- 10 MB
  allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'application/pdf']
WHERE id = 'rider-verification-docs';

-- Drop policies to keep migration re-runnable safely
DROP POLICY IF EXISTS "Riders can upload own verification docs" ON storage.objects;
DROP POLICY IF EXISTS "Riders can view own verification docs" ON storage.objects;
DROP POLICY IF EXISTS "Riders can update own verification docs" ON storage.objects;
DROP POLICY IF EXISTS "Riders can delete own verification docs" ON storage.objects;
DROP POLICY IF EXISTS "Admins can view all verification docs" ON storage.objects;

-- Riders can upload only inside their own folder
CREATE POLICY "Riders can upload own verification docs"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'rider-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Riders can view only their own verification docs
CREATE POLICY "Riders can view own verification docs"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'rider-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Riders can update only their own verification docs
CREATE POLICY "Riders can update own verification docs"
ON storage.objects FOR UPDATE
TO authenticated
USING (
  bucket_id = 'rider-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
)
WITH CHECK (
  bucket_id = 'rider-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Riders can delete only their own verification docs
CREATE POLICY "Riders can delete own verification docs"
ON storage.objects FOR DELETE
TO authenticated
USING (
  bucket_id = 'rider-verification-docs'
  AND (storage.foldername(name))[1] = auth.uid()::text
);

-- Admin roles can review all rider verification docs
CREATE POLICY "Admins can view all verification docs"
ON storage.objects FOR SELECT
TO authenticated
USING (
  bucket_id = 'rider-verification-docs'
  AND EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.role IN ('SUPER_ADMIN', 'ADMIN')
  )
);
