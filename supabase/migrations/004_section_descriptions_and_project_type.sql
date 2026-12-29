-- =============================================================================
-- 004_section_descriptions_and_project_type.sql
-- Adds:
--   1. public.projects.project_type  (optional subtle label on project cards)
--   2. public.project_sections       (editable descriptions for Highlighted,
--                                     Software, and Hardware project sections)
-- Preserves all existing project records and data.
-- Safe to run multiple times (idempotent).
-- =============================================================================

-- 1. Add project_type column to existing projects table (if missing)
ALTER TABLE public.projects
    ADD COLUMN IF NOT EXISTS project_type TEXT NOT NULL DEFAULT '';

-- Add safe check constraint allowing empty (no label) or known project types
DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1
        FROM pg_constraint
        WHERE conname = 'projects_project_type_check'
          AND conrelid = 'public.projects'::regclass
    ) THEN
        ALTER TABLE public.projects
            ADD CONSTRAINT projects_project_type_check
            CHECK (project_type IN ('', 'Semester Project', 'Internship Project', 'Personal Project'));
    END IF;
END $$;

-- 2. Create project_sections table for editable section descriptions
CREATE TABLE IF NOT EXISTS public.project_sections (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    section_key    TEXT NOT NULL UNIQUE
                   CHECK (section_key IN ('highlighted', 'software', 'hardware')),
    title          TEXT NOT NULL,
    description    TEXT NOT NULL DEFAULT '',
    display_order  INTEGER NOT NULL DEFAULT 0,
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

DROP TRIGGER IF EXISTS trg_project_sections_updated_at ON public.project_sections;
CREATE TRIGGER trg_project_sections_updated_at
    BEFORE UPDATE ON public.project_sections
    FOR EACH ROW EXECUTE FUNCTION public.handle_updated_at();

-- 3. Enable RLS on project_sections
ALTER TABLE public.project_sections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view project sections" ON public.project_sections;
CREATE POLICY "Public can view project sections"
    ON public.project_sections FOR SELECT TO anon, authenticated
    USING (TRUE);

DROP POLICY IF EXISTS "Admins can insert project sections" ON public.project_sections;
CREATE POLICY "Admins can insert project sections"
    ON public.project_sections FOR INSERT TO authenticated
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can update project sections" ON public.project_sections;
CREATE POLICY "Admins can update project sections"
    ON public.project_sections FOR UPDATE TO authenticated
    USING (public.is_admin())
    WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "Admins can delete project sections" ON public.project_sections;
CREATE POLICY "Admins can delete project sections"
    ON public.project_sections FOR DELETE TO authenticated
    USING (public.is_admin());

-- 4. Seed the three project section descriptions (verbatim)
INSERT INTO public.project_sections (id, section_key, title, description, display_order) VALUES
    (
        '00000000-0000-4000-8006-000000000001',
        'highlighted',
        'Highlighted Project',
        'A major project integrating both software and hardware components.',
        1
    ),
    (
        '00000000-0000-4000-8006-000000000002',
        'software',
        'Software Projects',
        'A collection of projects developed through university coursework and internship experiences, including AI and Machine Learning projects.',
        2
    ),
    (
        '00000000-0000-4000-8006-000000000003',
        'hardware',
        'Hardware Projects',
        'A collection of semester projects focused on hardware concepts, digital logic, circuit design and system-level implementations.',
        3
    )
ON CONFLICT (section_key) DO NOTHING;
