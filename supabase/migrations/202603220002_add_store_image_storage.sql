-- Create the store-images storage bucket (public so images can be viewed by anyone)
INSERT INTO storage.buckets (id, name, public)
VALUES ('store-images', 'store-images', true)
ON CONFLICT (id) DO NOTHING;

-- Policy: Authenticated users can upload store images
CREATE POLICY "Authenticated users can upload store images"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'store-images');

-- Policy: Authenticated users can update their uploaded images
CREATE POLICY "Authenticated users can update store images"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'store-images');

-- Policy: Authenticated users can delete store images
CREATE POLICY "Authenticated users can delete store images"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'store-images');

-- Policy: Anyone can view store images (public bucket)
CREATE POLICY "Anyone can view store images"
ON storage.objects FOR SELECT
TO public
USING (bucket_id = 'store-images');
