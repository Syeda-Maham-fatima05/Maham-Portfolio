-- =============================================================================
-- 006_graphic_design_items.sql
-- Makes Graphic Design Pictures & Videos dynamic and manageable from /admin.
-- Safe to run multiple times (idempotent).
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.graphic_design_items (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           TEXT NOT NULL DEFAULT '',
    media_type      TEXT NOT NULL CHECK (media_type IN ('picture', 'video')),
    category        TEXT NOT NULL DEFAULT 'logo'
                    CHECK (category IN ('logo', 'emote', 'poster', 'banner', 'video', 'other')),
    media_url       TEXT NOT NULL DEFAULT '',
    storage_bucket  TEXT NOT NULL DEFAULT '',
    storage_path    TEXT NOT NULL DEFAULT '',
    display_order   INTEGER NOT NULL DEFAULT 0,
    is_published    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_graphic_design_public
    ON public.graphic_design_items (is_published, media_type, category, display_order);

DROP TRIGGER IF EXISTS trg_graphic_design_updated_at ON public.graphic_design_items;
CREATE TRIGGER trg_graphic_design_updated_at
    BEFORE UPDATE ON public.graphic_design_items
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- Enable RLS
ALTER TABLE public.graphic_design_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view published graphic design items" ON public.graphic_design_items;
CREATE POLICY "Public can view published graphic design items"
    ON public.graphic_design_items FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert graphic design items" ON public.graphic_design_items;
CREATE POLICY "Admins can insert graphic design items"
    ON public.graphic_design_items FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update graphic design items" ON public.graphic_design_items;
CREATE POLICY "Admins can update graphic design items"
    ON public.graphic_design_items FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete graphic design items" ON public.graphic_design_items;
CREATE POLICY "Admins can delete graphic design items"
    ON public.graphic_design_items FOR DELETE TO authenticated
    USING (public.is_admin());

-- Storage bucket for videos (images reuse existing project-gallery bucket)
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('design-videos', 'design-videos', TRUE, 52428800, ARRAY['video/mp4', 'video/webm', 'video/quicktime'])
ON CONFLICT (id) DO NOTHING;

DROP POLICY IF EXISTS "Public read design videos" ON storage.objects;
CREATE POLICY "Public read design videos"
    ON storage.objects FOR SELECT TO anon, authenticated
    USING (bucket_id = 'design-videos');

DROP POLICY IF EXISTS "Admins upload design videos" ON storage.objects;
CREATE POLICY "Admins upload design videos"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (bucket_id = 'design-videos' AND public.is_admin());

DROP POLICY IF EXISTS "Admins update design videos" ON storage.objects;
CREATE POLICY "Admins update design videos"
    ON storage.objects FOR UPDATE TO authenticated
    USING (bucket_id = 'design-videos' AND public.is_admin())
    WITH CHECK (bucket_id = 'design-videos' AND public.is_admin());

DROP POLICY IF EXISTS "Admins delete design videos" ON storage.objects;
CREATE POLICY "Admins delete design videos"
    ON storage.objects FOR DELETE TO authenticated
    USING (bucket_id = 'design-videos' AND public.is_admin());

-- Seed existing hardcoded pictures & videos so nothing disappears immediately
INSERT INTO public.graphic_design_items (id, title, media_type, category, media_url, display_order, is_published) VALUES
    -- Logos
    ('00000000-0000-4000-8007-000000000101', 'Logo 1', 'picture', 'logo', '/static/projects/l1.png', 1, TRUE),
    ('00000000-0000-4000-8007-000000000102', 'Logo 2', 'picture', 'logo', '/static/projects/l2.jpg', 2, TRUE),
    ('00000000-0000-4000-8007-000000000103', 'Logo 3', 'picture', 'logo', '/static/projects/l3.jpg', 3, TRUE),
    ('00000000-0000-4000-8007-000000000104', 'Logo 4', 'picture', 'logo', '/static/projects/l4.jpg', 4, TRUE),
    ('00000000-0000-4000-8007-000000000105', 'Logo 5', 'picture', 'logo', '/static/projects/l5.jpg', 5, TRUE),
    ('00000000-0000-4000-8007-000000000106', 'Logo 6', 'picture', 'logo', '/static/projects/l6.jpg', 6, TRUE),
    ('00000000-0000-4000-8007-000000000107', 'Logo 7', 'picture', 'logo', '/static/projects/l7.jpg', 7, TRUE),
    ('00000000-0000-4000-8007-000000000108', 'Logo 8', 'picture', 'logo', '/static/projects/l8.jpg', 8, TRUE),
    -- Emotes
    ('00000000-0000-4000-8007-000000000201', 'Emote 1', 'picture', 'emote', '/static/projects/e1.png', 1, TRUE),
    ('00000000-0000-4000-8007-000000000202', 'Emote 2', 'picture', 'emote', '/static/projects/e2.png', 2, TRUE),
    ('00000000-0000-4000-8007-000000000203', 'Emote 3', 'picture', 'emote', '/static/projects/e3.png', 3, TRUE),
    ('00000000-0000-4000-8007-000000000204', 'Emote 4', 'picture', 'emote', '/static/projects/e4.png', 4, TRUE),
    -- Posters
    ('00000000-0000-4000-8007-000000000301', 'Poster 1', 'picture', 'poster', '/static/projects/p1.jpg', 1, TRUE),
    ('00000000-0000-4000-8007-000000000302', 'Poster 2', 'picture', 'poster', '/static/projects/p2.png', 2, TRUE),
    ('00000000-0000-4000-8007-000000000303', 'Poster 3', 'picture', 'poster', '/static/projects/p3.jpg', 3, TRUE),
    ('00000000-0000-4000-8007-000000000304', 'Poster 4', 'picture', 'poster', '/static/projects/p4.jpg', 4, TRUE),
    ('00000000-0000-4000-8007-000000000305', 'Poster 5', 'picture', 'poster', '/static/projects/p5.jpg', 5, TRUE),
    -- Banners
    ('00000000-0000-4000-8007-000000000401', 'Banner 1', 'picture', 'banner', '/static/projects/b1.jpg', 1, TRUE),
    ('00000000-0000-4000-8007-000000000402', 'Banner 2', 'picture', 'banner', '/static/projects/b2.jpg', 2, TRUE),
    -- Videos
    ('00000000-0000-4000-8007-000000000501', 'Video 1', 'video', 'video', '/static/projects/v1.mp4', 1, TRUE),
    ('00000000-0000-4000-8007-000000000502', 'Video 2', 'video', 'video', '/static/projects/v2.mp4', 2, TRUE),
    ('00000000-0000-4000-8007-000000000503', 'Video 3', 'video', 'video', '/static/projects/v3.mp4', 3, TRUE),
    ('00000000-0000-4000-8007-000000000504', 'Video 4', 'video', 'video', '/static/projects/v4.mp4', 4, TRUE)
ON CONFLICT (id) DO NOTHING;
