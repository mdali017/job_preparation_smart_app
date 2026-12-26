-- =============================================================================
-- Migration 0014: Semantic Duplicates & Related Questions
-- Purpose:
--   1. Clear a question's embedding when its text or answer changes; the embedding
--      worker fills empty ones again.
--   2. `find_similar_questions`: nearest questions by meaning (pgvector, HNSW index).
--   3. `merge_duplicate_question`: joins two copies of one question in one transaction.
--   4. Indexes for the /admin/duplicates queue and for remembering decided pairs.
-- Thresholds stay in `dedupe_config` (migration 0004), so they can be tuned without code.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.clear_stale_embedding()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF (NEW.question_text, NEW.options, NEW.correct_option)
     IS DISTINCT FROM (OLD.question_text, OLD.options, OLD.correct_option) THEN
    NEW.embedding := NULL;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_questions_clear_embedding ON public.questions;
CREATE TRIGGER trg_questions_clear_embedding
  BEFORE UPDATE OF question_text, options, correct_option ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.clear_stale_embedding();

CREATE INDEX IF NOT EXISTS idx_questions_without_embedding
  ON public.questions (created_at, id)
  WHERE embedding IS NULL AND status <> 'archived';

CREATE INDEX IF NOT EXISTS idx_dedupe_events_pending
  ON public.import_dedupe_events (created_at DESC, id DESC)
  WHERE decision = 'pending';

CREATE INDEX IF NOT EXISTS idx_dedupe_events_question
  ON public.import_dedupe_events (question_id);

CREATE INDEX IF NOT EXISTS idx_dedupe_events_candidate
  ON public.import_dedupe_events (candidate_question_id);

CREATE INDEX IF NOT EXISTS idx_question_relations_related
  ON public.question_relations (related_id);

-- Staff and the server worker only: the answer is part of the comparison.
CREATE OR REPLACE FUNCTION public.find_similar_questions(
  p_embedding text,
  p_threshold real DEFAULT 0.85,
  p_limit integer DEFAULT 10,
  p_exclude_id uuid DEFAULT NULL
)
RETURNS TABLE (
  id uuid,
  question_text text,
  options jsonb,
  correct_option public.option_key,
  similarity real
)
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_embedding vector(1536) := p_embedding::vector(1536);
BEGIN
  IF NOT (public.is_editor_or_admin() OR COALESCE(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT nearest.id, nearest.question_text, nearest.options, nearest.correct_option,
         (1 - nearest.distance)::real
  FROM (
    SELECT q.id, q.question_text, q.options, q.correct_option,
           q.embedding <=> v_embedding AS distance
    FROM public.questions q
    WHERE q.embedding IS NOT NULL
      AND q.status <> 'archived'
      AND q.id IS DISTINCT FROM p_exclude_id
    ORDER BY q.embedding <=> v_embedding
    LIMIT LEAST(GREATEST(p_limit, 1), 50)
  ) nearest
  WHERE 1 - nearest.distance >= p_threshold
  ORDER BY nearest.distance;
END;
$$;

-- Keeps the older question (the candidate) and moves the exams of the other one to it.
CREATE OR REPLACE FUNCTION public.merge_duplicate_question(p_event_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_event public.import_dedupe_events%ROWTYPE;
  v_extra public.questions%ROWTYPE;
BEGIN
  IF NOT public.is_editor_or_admin() THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_event FROM public.import_dedupe_events
  WHERE id = p_event_id AND decision = 'pending' FOR UPDATE;
  IF NOT FOUND OR v_event.candidate_question_id IS NULL THEN
    RAISE EXCEPTION 'Already decided' USING ERRCODE = 'P0002';
  END IF;

  SELECT * INTO v_extra FROM public.questions WHERE id = v_event.question_id FOR UPDATE;

  INSERT INTO public.question_appearances
    (question_id, exam_id, exam_edition_id, exam_key, source_label, year, question_number)
  SELECT v_event.candidate_question_id, a.exam_id, a.exam_edition_id, a.exam_key,
         a.source_label, a.year, a.question_number
  FROM public.question_appearances a
  WHERE a.question_id = v_extra.id
  ON CONFLICT (question_id, exam_key) DO NOTHING;

  -- Moved first: deleting the extra copy would delete its events with it.
  UPDATE public.import_dedupe_events
  SET decision = 'same_question', decided_by = auth.uid(), decided_at = now(),
      question_id = v_event.candidate_question_id
  WHERE question_id = v_extra.id AND candidate_question_id = v_event.candidate_question_id;

  INSERT INTO public.question_audit_log (question_id, user_id, action, changed_fields)
  VALUES (v_event.candidate_question_id, auth.uid(), 'merge_duplicate',
          jsonb_build_object('merged_question_id', v_extra.id, 'merged_text', v_extra.question_text));

  -- Learners may have answered a verified copy, so that one is kept out of sight instead.
  IF v_extra.status = 'draft' AND NOT v_extra.answer_verified THEN
    DELETE FROM public.questions WHERE id = v_extra.id;
  ELSE
    UPDATE public.questions
    SET status = 'archived', needs_duplicate_review = false, conflict_with_question_id = NULL
    WHERE id = v_extra.id;
  END IF;

  RETURN v_event.candidate_question_id;
END;
$$;

REVOKE ALL ON FUNCTION
  public.find_similar_questions(text, real, integer, uuid),
  public.merge_duplicate_question(uuid),
  public.clear_stale_embedding()
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.find_similar_questions(text, real, integer, uuid),
  public.merge_duplicate_question(uuid)
TO authenticated, service_role;
