-- Tambah kolom foto sampul kepengurusan pada kpi_settings dan bucket storage org-assets
ALTER TABLE public.kpi_settings
  ADD COLUMN IF NOT EXISTS hero_image_url text;

INSERT INTO storage.buckets (id, name, public)
VALUES ('org-assets', 'org-assets', true)
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "org-assets public read" ON storage.objects;
CREATE POLICY "org-assets public read" ON storage.objects FOR SELECT
  USING (bucket_id = 'org-assets');

DROP POLICY IF EXISTS "org-assets hr insert" ON storage.objects;
CREATE POLICY "org-assets hr insert" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'org-assets' AND public.has_role(auth.uid(), 'hr_admin'));

DROP POLICY IF EXISTS "org-assets hr update" ON storage.objects;
CREATE POLICY "org-assets hr update" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'org-assets' AND public.has_role(auth.uid(), 'hr_admin'));

DROP POLICY IF EXISTS "org-assets hr delete" ON storage.objects;
CREATE POLICY "org-assets hr delete" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'org-assets' AND public.has_role(auth.uid(), 'hr_admin'));

NOTIFY pgrst, 'reload schema';
