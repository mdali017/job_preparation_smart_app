-- =============================================================================
-- Migration 0006: High-Scale Indexes, Private Storage Policies & Core RPCs
-- Purpose:
--   1. Create all hot-path composite, partial, text_hash, and pgvector HNSW
--      indexes for 100K-1M user scale (<100ms P95 queries, zero full scans).
--   2. Configure the private Supabase Storage bucket `papers` (20MB limit,
--      PDF/JPG/PNG only) with RLS policies blocking learners.
--   3. Create server-side `submit_practice_answer` RPC so `correct_option` is
--      never exposed to clients before answering in practice mode.
-- =============================================================================

-- Hot-path indexes for attempts & analytics
CREATE INDEX IF NOT EXISTS idx_attempts_user_created
  ON public.attempts(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_attempts_user_question
  ON public.attempts(user_id, question_id);

-- Hot-path index for daily tasks lookup
CREATE INDEX IF NOT EXISTS idx_daily_tasks_user_date
  ON public.daily_tasks(user_id, task_date DESC);

-- Partial indexes for published + verified learner question browsing
CREATE INDEX IF NOT EXISTS idx_questions_topic_published
  ON public.questions(topic_id, status)
  WHERE status = 'published' AND answer_verified = true;

CREATE INDEX IF NOT EXISTS idx_questions_subject_published
  ON public.questions(subject_id, status)
  WHERE status = 'published' AND answer_verified = true;

CREATE INDEX IF NOT EXISTS idx_questions_topic_status_all
  ON public.questions(topic_id, status);

-- Exact-hash & pgvector semantic duplicate detection indexes
CREATE INDEX IF NOT EXISTS idx_questions_text_hash
  ON public.questions(text_hash)
  WHERE text_hash IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_questions_embedding_hnsw
  ON public.questions USING hnsw (embedding vector_cosine_ops);

-- Mock exam batching & expiry scheduler indexes
CREATE INDEX IF NOT EXISTS idx_test_questions_test_order
  ON public.test_questions(test_id, order_no);

CREATE INDEX IF NOT EXISTS idx_tests_expired_open
  ON public.tests(ends_at)
  WHERE status = 'in_progress' AND ends_at IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_question_appearances_question
  ON public.question_appearances(question_id);

CREATE INDEX IF NOT EXISTS idx_topics_subject_parent
  ON public.topics(subject_id, parent_id, sort_order);

-- Private storage bucket `papers` for imported PDFs & page PNGs
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'papers',
  'papers',
  false,
  20971520, -- 20 MB
  ARRAY['application/pdf', 'image/jpeg', 'image/png']
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Storage RLS: only editor/admin can read/write/delete in `papers` bucket
CREATE POLICY papers_bucket_staff_select ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'papers' AND public.is_editor_or_admin());

CREATE POLICY papers_bucket_staff_insert ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'papers' AND public.is_editor_or_admin());

CREATE POLICY papers_bucket_staff_update ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'papers' AND public.is_editor_or_admin())
  WITH CHECK (bucket_id = 'papers' AND public.is_editor_or_admin());

CREATE POLICY papers_bucket_staff_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'papers' AND public.is_editor_or_admin());

-- Server-side practice answer verification RPC (prevents leaking correct_option early)
CREATE OR REPLACE FUNCTION public.submit_practice_answer(
  p_question_id uuid,
  p_selected_option public.option_key,
  p_time_ms integer DEFAULT NULL,
  p_source public.attempt_source DEFAULT 'practice',
  p_source_ref_id uuid DEFAULT NULL
)
RETURNS TABLE (
  attempt_id uuid,
  is_correct boolean,
  correct_option public.option_key,
  explanation text,
  explanation_source public.explanation_source
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_correct public.option_key;
  v_explanation text;
  v_explanation_source public.explanation_source;
  v_is_correct boolean;
  v_attempt_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT q.correct_option, q.explanation, q.explanation_source
  INTO v_correct, v_explanation, v_explanation_source
  FROM public.questions q
  WHERE q.id = p_question_id
    AND q.status = 'published'
    AND q.answer_verified = true;

  IF NOT FOUND OR v_correct IS NULL THEN
    RAISE EXCEPTION 'Question not found or not available for practice' USING ERRCODE = 'P0002';
  END IF;

  v_is_correct := (p_selected_option = v_correct);

  -- Avoid duplicate attempt writes for the same source session + question
  IF p_source_ref_id IS NOT NULL THEN
    SELECT a.id INTO v_attempt_id
    FROM public.attempts a
    WHERE a.user_id = v_user_id
      AND a.question_id = p_question_id
      AND a.source = p_source
      AND a.source_ref_id = p_source_ref_id
    LIMIT 1;
  END IF;

  IF v_attempt_id IS NULL THEN
    INSERT INTO public.attempts (
      user_id, question_id, selected_option, is_correct, time_ms, source, source_ref_id
    ) VALUES (
      v_user_id, p_question_id, p_selected_option, v_is_correct, p_time_ms, p_source, p_source_ref_id
    )
    RETURNING id INTO v_attempt_id;
  END IF;

  RETURN QUERY SELECT v_attempt_id, v_is_correct, v_correct, v_explanation, v_explanation_source;
END;
$$;
