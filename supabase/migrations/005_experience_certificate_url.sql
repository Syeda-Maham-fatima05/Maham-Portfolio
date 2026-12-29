-- =============================================================================
-- 005_experience_certificate_url.sql
-- Adds optional certificate_url (image or PDF proof) to public.experience.
-- Preserves all existing experience records.
-- Safe to run multiple times (idempotent).
-- =============================================================================

ALTER TABLE public.experience
    ADD COLUMN IF NOT EXISTS certificate_url TEXT NOT NULL DEFAULT '';
