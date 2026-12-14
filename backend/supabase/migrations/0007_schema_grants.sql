-- =============================================================================
-- Migration 0007: Schema & Table Privilege Grants for Supabase API Roles
-- Purpose:
--   1. Ensure `anon`, `authenticated`, and `service_role` have required table,
--      view, sequence, and function privileges in `public` (RLS still enforces
--      row-level isolation on every table).
--   2. Set default privileges for future migrations run by `postgres`.
--   3. Keep internal `_schema_migrations` hidden from `anon` and `authenticated`.
-- =============================================================================

GRANT USAGE ON SCHEMA public TO postgres, anon, authenticated, service_role;

-- Service role & postgres full access (service_role bypasses RLS in Supabase)
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO postgres, service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO postgres, service_role;

-- Authenticated role: row access remains strictly governed by RLS policies
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO authenticated;
GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO authenticated;
GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA public TO authenticated;

-- Anon role: public taxonomy read only (for ISR / public landing & health check)
GRANT SELECT ON public.exams, public.exam_editions, public.subjects, public.exam_syllabi, public.topics TO anon;

-- Explicitly protect internal migration tracking table from client roles
REVOKE ALL ON public._schema_migrations FROM anon, authenticated;

-- Future objects created by postgres in public schema
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT ALL ON TABLES TO postgres, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO postgres, anon, authenticated, service_role;

ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT EXECUTE ON FUNCTIONS TO postgres, authenticated, service_role;
