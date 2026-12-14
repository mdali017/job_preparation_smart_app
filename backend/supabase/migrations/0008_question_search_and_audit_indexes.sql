-- =============================================================================
-- Migration 0008: Question Search, Keyset Pagination & Audit Log Indexes
-- Purpose:
--   1. Enable `pg_trgm` and add a GIN trigram index on `questions.question_text`
--      so Bangla & English ILIKE searches stay fast at 100K+ rows.
--   2. Add composite `(created_at DESC, id DESC)` index for keyset pagination.
--   3. Add index on `question_audit_log(question_id, created_at DESC)` and
--      `question_appearances(exam_id, question_id)`.
-- =============================================================================

CREATE EXTENSION IF NOT EXISTS pg_trgm;

CREATE INDEX IF NOT EXISTS idx_questions_text_trgm
  ON public.questions USING gin (question_text gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_questions_created_id_desc
  ON public.questions (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_question_audit_log_question_created
  ON public.question_audit_log (question_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_question_appearances_exam_question
  ON public.question_appearances (exam_id, question_id);
