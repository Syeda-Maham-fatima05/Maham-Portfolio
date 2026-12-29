-- =============================================================================
-- 002_rls_and_storage.sql
-- Row Level Security (RLS) policies + Storage Buckets for Supabase
-- Run this SECOND in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Helper function: checks whether current auth user is an authorized admin
-- SECURITY DEFINER prevents RLS recursion when checking admin_users.
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
    SELECT EXISTS (
        SELECT 1
        FROM public.admin_users
        WHERE user_id = auth.uid()
    );
$$;

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;

-- -----------------------------------------------------------------------------
-- Enable RLS on ALL tables
-- -----------------------------------------------------------------------------
ALTER TABLE public.admin_users     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.social_links    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects        ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_images  ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experience      ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements    ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents       ENABLE ROW LEVEL SECURITY;

-- -----------------------------------------------------------------------------
-- admin_users policies
-- Only a signed-in user can read their OWN row.
-- NO INSERT/UPDATE/DELETE policies for anon or authenticated: admins can only
-- be provisioned from the Supabase SQL Editor or service role.
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Users can read own admin status" ON public.admin_users;
CREATE POLICY "Users can read own admin status"
    ON public.admin_users
    FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- -----------------------------------------------------------------------------
-- profiles policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view profiles" ON public.profiles;
CREATE POLICY "Public can view profiles"
    ON public.profiles FOR SELECT TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Admins can insert profiles" ON public.profiles;
CREATE POLICY "Admins can insert profiles"
    ON public.profiles FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update profiles" ON public.profiles;
CREATE POLICY "Admins can update profiles"
    ON public.profiles FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete profiles" ON public.profiles;
CREATE POLICY "Admins can delete profiles"
    ON public.profiles FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- social_links policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published social links" ON public.social_links;
CREATE POLICY "Public can view published social links"
    ON public.social_links FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage social links insert" ON public.social_links;
CREATE POLICY "Admins can manage social links insert"
    ON public.social_links FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage social links update" ON public.social_links;
CREATE POLICY "Admins can manage social links update"
    ON public.social_links FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can manage social links delete" ON public.social_links;
CREATE POLICY "Admins can manage social links delete"
    ON public.social_links FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- projects policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published projects" ON public.projects;
CREATE POLICY "Public can view published projects"
    ON public.projects FOR SELECT TO anon, authenticated
    USING (status = 'published' OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert projects" ON public.projects;
CREATE POLICY "Admins can insert projects"
    ON public.projects FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update projects" ON public.projects;
CREATE POLICY "Admins can update projects"
    ON public.projects FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete projects" ON public.projects;
CREATE POLICY "Admins can delete projects"
    ON public.projects FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- project_images policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view images of published projects" ON public.project_images;
CREATE POLICY "Public can view images of published projects"
    ON public.project_images FOR SELECT TO anon, authenticated
    USING (
        public.is_admin()
        OR EXISTS (
            SELECT 1 FROM public.projects p
            WHERE p.id = project_images.project_id
              AND p.status = 'published'
        )
    );

DROP POLICY IF EXISTS "Admins can insert project images" ON public.project_images;
CREATE POLICY "Admins can insert project images"
    ON public.project_images FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update project images" ON public.project_images;
CREATE POLICY "Admins can update project images"
    ON public.project_images FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete project images" ON public.project_images;
CREATE POLICY "Admins can delete project images"
    ON public.project_images FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- skills policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published skills" ON public.skills;
CREATE POLICY "Public can view published skills"
    ON public.skills FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert skills" ON public.skills;
CREATE POLICY "Admins can insert skills"
    ON public.skills FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update skills" ON public.skills;
CREATE POLICY "Admins can update skills"
    ON public.skills FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete skills" ON public.skills;
CREATE POLICY "Admins can delete skills"
    ON public.skills FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- education policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published education" ON public.education;
CREATE POLICY "Public can view published education"
    ON public.education FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert education" ON public.education;
CREATE POLICY "Admins can insert education"
    ON public.education FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update education" ON public.education;
CREATE POLICY "Admins can update education"
    ON public.education FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete education" ON public.education;
CREATE POLICY "Admins can delete education"
    ON public.education FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- experience policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published experience" ON public.experience;
CREATE POLICY "Public can view published experience"
    ON public.experience FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert experience" ON public.experience;
CREATE POLICY "Admins can insert experience"
    ON public.experience FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update experience" ON public.experience;
CREATE POLICY "Admins can update experience"
    ON public.experience FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete experience" ON public.experience;
CREATE POLICY "Admins can delete experience"
    ON public.experience FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- achievements policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view published achievements" ON public.achievements;
CREATE POLICY "Public can view published achievements"
    ON public.achievements FOR SELECT TO anon, authenticated
    USING (is_published = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert achievements" ON public.achievements;
CREATE POLICY "Admins can insert achievements"
    ON public.achievements FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update achievements" ON public.achievements;
CREATE POLICY "Admins can update achievements"
    ON public.achievements FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete achievements" ON public.achievements;
CREATE POLICY "Admins can delete achievements"
    ON public.achievements FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- documents policies
-- -----------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view public documents" ON public.documents;
CREATE POLICY "Public can view public documents"
    ON public.documents FOR SELECT TO anon, authenticated
    USING (is_public = TRUE OR public.is_admin());

DROP POLICY IF EXISTS "Admins can insert documents" ON public.documents;
CREATE POLICY "Admins can insert documents"
    ON public.documents FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update documents" ON public.documents;
CREATE POLICY "Admins can update documents"
    ON public.documents FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete documents" ON public.documents;
CREATE POLICY "Admins can delete documents"
    ON public.documents FOR DELETE TO authenticated
    USING (public.is_admin());

-- -----------------------------------------------------------------------------
-- STORAGE BUCKETS
-- Public buckets: project-images, project-gallery, profile, documents, certificates
-- Private bucket: private-documents (strictly admin-only; never public!)
-- -----------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('project-images',    'project-images',    TRUE,  5242880,  ARRAY['image/png','image/jpeg','image/webp','image/gif']),
    ('project-gallery',   'project-gallery',   TRUE,  8388608,  ARRAY['image/png','image/jpeg','image/webp','image/gif']),
    ('profile',           'profile',           TRUE,  5242880,  ARRAY['image/png','image/jpeg','image/webp']),
    ('documents',         'documents',         TRUE,  20971520, ARRAY['application/pdf']),
    ('certificates',      'certificates',      TRUE,  10485760, ARRAY['application/pdf','image/png','image/jpeg','image/webp']),
    ('private-documents', 'private-documents', FALSE, 20971520, ARRAY['application/pdf','image/png','image/jpeg','image/webp'])
ON CONFLICT (id) DO NOTHING;

-- Storage RLS: Public read ONLY for public buckets
DROP POLICY IF EXISTS "Public read public portfolio buckets" ON storage.objects;
CREATE POLICY "Public read public portfolio buckets"
    ON storage.objects FOR SELECT TO anon, authenticated
    USING (bucket_id IN ('project-images', 'project-gallery', 'profile', 'documents', 'certificates'));

-- Storage RLS: Admin read for private-documents
DROP POLICY IF EXISTS "Admins read private documents" ON storage.objects;
CREATE POLICY "Admins read private documents"
    ON storage.objects FOR SELECT TO authenticated
    USING (bucket_id = 'private-documents' AND public.is_admin());

-- Storage RLS: Admin-only upload/update/delete across all portfolio buckets
DROP POLICY IF EXISTS "Admins upload portfolio files" ON storage.objects;
CREATE POLICY "Admins upload portfolio files"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
        bucket_id IN ('project-images', 'project-gallery', 'profile', 'documents', 'certificates', 'private-documents')
        AND public.is_admin()
    );

DROP POLICY IF EXISTS "Admins update portfolio files" ON storage.objects;
CREATE POLICY "Admins update portfolio files"
    ON storage.objects FOR UPDATE TO authenticated
    USING (
        bucket_id IN ('project-images', 'project-gallery', 'profile', 'documents', 'certificates', 'private-documents')
        AND public.is_admin()
    )
    WITH CHECK (
        bucket_id IN ('project-images', 'project-gallery', 'profile', 'documents', 'certificates', 'private-documents')
        AND public.is_admin()
    );

DROP POLICY IF EXISTS "Admins delete portfolio files" ON storage.objects;
CREATE POLICY "Admins delete portfolio files"
    ON storage.objects FOR DELETE TO authenticated
    USING (
        bucket_id IN ('project-images', 'project-gallery', 'profile', 'documents', 'certificates', 'private-documents')
        AND public.is_admin()
    );
