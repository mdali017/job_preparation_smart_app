-- =============================================================================
-- Migration 0001: Extensions, Custom Enums & Utility Trigger Functions
-- Purpose:
--   1. Enable `pgcrypto` (UUID generation) and `vector` (pgvector for 1536-dim
--      semantic duplicate detection in Phase 3).
--   2. Define strongly typed PostgreSQL enums for user roles, question states,
--      imports, study plans, tests, attempts, reports, and deduplication.
--   3. Provide a reusable `set_updated_at()` trigger function for audit timestamps.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;
CREATE EXTENSION IF NOT EXISTS vector;

-- User authorization roles
DO $$ BEGIN
  CREATE TYPE public.user_role AS ENUM ('learner', 'editor', 'admin');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Question lifecycle & metadata enums
DO $$ BEGIN
  CREATE TYPE public.question_status AS ENUM ('draft', 'in_review', 'published', 'reported', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.question_difficulty AS ENUM ('easy', 'medium', 'hard');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.question_language AS ENUM ('bn', 'en', 'mixed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.option_key AS ENUM ('a', 'b', 'c', 'd');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.explanation_source AS ENUM ('manual', 'ai', 'imported');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Import pipeline enums
DO $$ BEGIN
  CREATE TYPE public.import_status AS ENUM ('uploaded', 'processing', 'review', 'done', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.import_page_status AS ENUM ('pending', 'processing', 'done', 'failed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Articles, study plans, tests, attempts, reports & dedupe enums
DO $$ BEGIN
  CREATE TYPE public.article_status AS ENUM ('draft', 'published');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.study_plan_type AS ENUM ('one_subject', 'multi_subject', 'topics', 'weak_topics', 'repeated_only');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.study_plan_status AS ENUM ('active', 'paused', 'completed', 'cancelled');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.test_mode AS ENUM ('practice', 'exam');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.test_status AS ENUM ('in_progress', 'submitted', 'expired');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.attempt_source AS ENUM ('practice', 'daily_task', 'test');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.report_status AS ENUM ('open', 'resolved', 'dismissed');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.dedupe_match_type AS ENUM ('exact', 'semantic');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

DO $$ BEGIN
  CREATE TYPE public.dedupe_decision AS ENUM ('pending', 'same_question', 'different_question', 'related');
EXCEPTION WHEN duplicate_object THEN NULL; END $$;

-- Shared updated_at trigger function
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;
