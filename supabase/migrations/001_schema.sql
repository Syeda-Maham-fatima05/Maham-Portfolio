-- =============================================================================
-- 001_schema.sql
-- Dynamic Portfolio Database Schema for Supabase (PostgreSQL)
-- Run this FIRST in Supabase Dashboard -> SQL Editor
-- =============================================================================

-- Enable pgcrypto for gen_random_uuid() (usually already enabled in Supabase)
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- -----------------------------------------------------------------------------
-- Shared trigger function to automatically maintain updated_at timestamps
-- -----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$;

-- -----------------------------------------------------------------------------
-- 1. admin_users (Authorized administrator allow-list)
--    Only users whose auth.users.id exists in this table have admin access.
--    Public self-registration is blocked by RLS (no public INSERT policy).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
    user_id     UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    email       TEXT NOT NULL UNIQUE,
    role        TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('admin', 'super_admin')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- -----------------------------------------------------------------------------
-- 2. profiles (Single-row or primary portfolio owner profile)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.profiles (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    full_name        TEXT NOT NULL,
    brand_name       TEXT NOT NULL DEFAULT 'MAHAM',
    headline         TEXT NOT NULL DEFAULT '',
    subheadline      TEXT NOT NULL DEFAULT '',
    intro_primary    TEXT NOT NULL DEFAULT '',
    intro_secondary  TEXT NOT NULL DEFAULT '',
    portrait_url     TEXT NOT NULL DEFAULT '',
    email            TEXT NOT NULL DEFAULT '',
    university       TEXT NOT NULL DEFAULT '',
    cv_title         TEXT NOT NULL DEFAULT 'View My CV',
    cv_url           TEXT NOT NULL DEFAULT '',
    contact_heading  TEXT NOT NULL DEFAULT 'Get In Touch',
    contact_tagline  TEXT NOT NULL DEFAULT '',
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_profiles_updated_at ON public.profiles;
CREATE TRIGGER trg_profiles_updated_at
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 3. social_links (GitHub, LinkedIn, etc.)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.social_links (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    platform       TEXT NOT NULL,
    label          TEXT NOT NULL,
    url            TEXT NOT NULL,
    icon           TEXT NOT NULL DEFAULT 'link',
    display_order  INTEGER NOT NULL DEFAULT 0,
    is_published   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_social_links_order
    ON public.social_links (is_published, display_order);

DROP TRIGGER IF EXISTS trg_social_links_updated_at ON public.social_links;
CREATE TRIGGER trg_social_links_updated_at
    BEFORE UPDATE ON public.social_links
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 4. projects (Highlighted, Software, Hardware, Graphic Design)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.projects (
    id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title             TEXT NOT NULL,
    description       TEXT NOT NULL DEFAULT '',
    category          TEXT NOT NULL DEFAULT 'software'
                      CHECK (category IN ('highlighted', 'software', 'hardware', 'graphic_design', 'other')),
    technologies      TEXT[] NOT NULL DEFAULT '{}',
    thumbnail_url     TEXT NOT NULL DEFAULT '',
    thumbnail_path    TEXT NOT NULL DEFAULT '',
    thumbnail_filter  TEXT NOT NULL DEFAULT '',
    github_url        TEXT NOT NULL DEFAULT '',
    live_demo_url     TEXT NOT NULL DEFAULT '',
    demo_video_url    TEXT NOT NULL DEFAULT '',
    demo_pictures_url TEXT NOT NULL DEFAULT '',
    pdf_url           TEXT NOT NULL DEFAULT '',
    action_label      TEXT NOT NULL DEFAULT 'GitHub',
    is_featured       BOOLEAN NOT NULL DEFAULT FALSE,
    status            TEXT NOT NULL DEFAULT 'published'
                      CHECK (status IN ('published', 'draft')),
    display_order     INTEGER NOT NULL DEFAULT 0,
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_projects_public_listing
    ON public.projects (status, category, display_order);

CREATE INDEX IF NOT EXISTS idx_projects_featured
    ON public.projects (status, is_featured, display_order);

DROP TRIGGER IF EXISTS trg_projects_updated_at ON public.projects;
CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON public.projects
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 5. project_images (Multiple gallery images per project)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.project_images (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    project_id     UUID NOT NULL REFERENCES public.projects(id) ON DELETE CASCADE,
    image_url      TEXT NOT NULL,
    storage_path   TEXT NOT NULL DEFAULT '',
    caption        TEXT NOT NULL DEFAULT '',
    display_order  INTEGER NOT NULL DEFAULT 0,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_project_images_project
    ON public.project_images (project_id, display_order);

-- -----------------------------------------------------------------------------
-- 6. skills
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.skills (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           TEXT NOT NULL,
    category       TEXT NOT NULL DEFAULT 'Technical',
    proficiency    INTEGER NOT NULL DEFAULT 80 CHECK (proficiency >= 0 AND proficiency <= 100),
    icon           TEXT NOT NULL DEFAULT '✨',
    display_order  INTEGER NOT NULL DEFAULT 0,
    is_published   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_skills_order
    ON public.skills (is_published, display_order);

DROP TRIGGER IF EXISTS trg_skills_updated_at ON public.skills;
CREATE TRIGGER trg_skills_updated_at
    BEFORE UPDATE ON public.skills
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 7. education
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.education (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    institution    TEXT NOT NULL,
    degree         TEXT NOT NULL,
    start_date     TEXT NOT NULL DEFAULT '',
    end_date       TEXT NOT NULL DEFAULT '',
    grade          TEXT NOT NULL DEFAULT '',
    description    TEXT NOT NULL DEFAULT '',
    display_order  INTEGER NOT NULL DEFAULT 0,
    is_published   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_education_order
    ON public.education (is_published, display_order);

DROP TRIGGER IF EXISTS trg_education_updated_at ON public.education;
CREATE TRIGGER trg_education_updated_at
    BEFORE UPDATE ON public.education
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 8. experience (Internships, work experience, positions & responsibilities)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.experience (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title          TEXT NOT NULL,
    organization   TEXT NOT NULL,
    role_type      TEXT NOT NULL DEFAULT 'internship'
                   CHECK (role_type IN ('internship', 'work', 'position', 'volunteer')),
    start_date     TEXT NOT NULL DEFAULT '',
    end_date       TEXT NOT NULL DEFAULT '',
    description    TEXT NOT NULL DEFAULT '',
    display_order  INTEGER NOT NULL DEFAULT 0,
    is_published   BOOLEAN NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_experience_order
    ON public.experience (is_published, display_order);

DROP TRIGGER IF EXISTS trg_experience_updated_at ON public.experience;
CREATE TRIGGER trg_experience_updated_at
    BEFORE UPDATE ON public.experience
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 9. achievements (Certifications, awards, achievements)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.achievements (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           TEXT NOT NULL,
    issuer          TEXT NOT NULL DEFAULT '',
    category        TEXT NOT NULL DEFAULT 'achievement'
                    CHECK (category IN ('certification', 'award', 'achievement')),
    date_label      TEXT NOT NULL DEFAULT '',
    description     TEXT NOT NULL DEFAULT '',
    credential_url  TEXT NOT NULL DEFAULT '',
    document_url    TEXT NOT NULL DEFAULT '',
    display_order   INTEGER NOT NULL DEFAULT 0,
    is_published    BOOLEAN NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_achievements_order
    ON public.achievements (is_published, display_order);

DROP TRIGGER IF EXISTS trg_achievements_updated_at ON public.achievements;
CREATE TRIGGER trg_achievements_updated_at
    BEFORE UPDATE ON public.achievements
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- -----------------------------------------------------------------------------
-- 10. documents (CV, Certificates, Project Docs, Reports — Upload OR Drive Link)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.documents (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    title           TEXT NOT NULL,
    description     TEXT NOT NULL DEFAULT '',
    category        TEXT NOT NULL DEFAULT 'other'
                    CHECK (category IN ('cv', 'certificate', 'project_doc', 'report', 'other')),
    source_type     TEXT NOT NULL DEFAULT 'upload'
                    CHECK (source_type IN ('upload', 'external_link')),
    file_url        TEXT NOT NULL DEFAULT '',
    external_url    TEXT NOT NULL DEFAULT '',
    storage_bucket  TEXT NOT NULL DEFAULT '',
    storage_path    TEXT NOT NULL DEFAULT '',
    is_public       BOOLEAN NOT NULL DEFAULT TRUE,
    display_order   INTEGER NOT NULL DEFAULT 0,
    created_at      TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at      TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_documents_public
    ON public.documents (is_public, category, display_order);

DROP TRIGGER IF EXISTS trg_documents_updated_at ON public.documents;
CREATE TRIGGER trg_documents_updated_at
    BEFORE UPDATE ON public.documents
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();
