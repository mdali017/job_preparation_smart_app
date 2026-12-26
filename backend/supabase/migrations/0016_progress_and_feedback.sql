-- =============================================================================
-- Migration 0016: Progress Report, Reports & Feedback Limits
-- Purpose:
--   1. `progress_report`: everything /progress shows, worked out in one pass over the
--      learner's own attempts.
--   2. Keep `reports` and `feedback` usable: length limits and a cap per person and hour.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.progress_report()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH mine AS MATERIALIZED (
    SELECT a.question_id, a.is_correct, a.created_at, q.subject_id, q.topic_id
    FROM public.attempts a
    JOIN public.questions q ON q.id = a.question_id
    WHERE a.user_id = auth.uid()
  ),
  by_subject AS (
    SELECT s.id, s.name_bn, s.sort_order, COUNT(*) AS answered,
           COUNT(*) FILTER (WHERE m.is_correct) AS correct
    FROM mine m JOIN public.subjects s ON s.id = m.subject_id
    GROUP BY s.id
  ),
  by_topic AS (
    SELECT t.id, t.name_bn, t.subject_id, COUNT(*) AS answered,
           COUNT(*) FILTER (WHERE m.is_correct) AS correct
    FROM mine m JOIN public.topics t ON t.id = m.topic_id
    GROUP BY t.id
  ),
  totals AS (
    SELECT COUNT(*) AS answered, COUNT(*) FILTER (WHERE is_correct) AS correct,
           COUNT(DISTINCT question_id) AS distinct_questions
    FROM mine
  ),
  -- Week 0 is the last seven days, today included.
  recent AS (
    SELECT FLOOR(date_part('epoch', midnight.next - m.created_at) / 604800)::integer AS ago,
           COUNT(*) AS answered, COUNT(*) FILTER (WHERE m.is_correct) AS correct
    FROM mine m
    CROSS JOIN (
      SELECT ((now() AT TIME ZONE 'Asia/Dhaka')::date + 1)::timestamp AT TIME ZONE 'Asia/Dhaka' AS next
    ) midnight
    WHERE m.created_at > now() - interval '57 days'
    GROUP BY 1
  ),
  by_week AS (
    SELECT weeks.ago, COALESCE(recent.answered, 0) AS answered, COALESCE(recent.correct, 0) AS correct
    FROM generate_series(0, 7) AS weeks(ago) LEFT JOIN recent USING (ago)
  ),
  repeated AS (
    SELECT qa.question_id
    FROM public.question_appearances qa
    JOIN public.questions q ON q.id = qa.question_id
    WHERE q.status = 'published' AND q.answer_verified = true
    GROUP BY qa.question_id
    HAVING COUNT(*) >= 2
  )
  SELECT jsonb_build_object(
    'answered', (SELECT answered FROM totals),
    'correct', (SELECT correct FROM totals),
    'distinct_questions', (SELECT distinct_questions FROM totals),
    'subjects', COALESCE((
      SELECT jsonb_agg(to_jsonb(b) - 'sort_order' ORDER BY b.sort_order) FROM by_subject b), '[]'),
    'topics', COALESCE((
      SELECT jsonb_agg(to_jsonb(b) ORDER BY b.correct::numeric / b.answered, b.name_bn)
      FROM by_topic b), '[]'),
    'weeks', (SELECT jsonb_agg(to_jsonb(w) ORDER BY w.ago DESC) FROM by_week w),
    'mistakes', (
      SELECT COUNT(*) FROM public.unmastered_questions() AS open_mistake(id)
      JOIN public.questions q USING (id)
      WHERE q.status = 'published' AND q.answer_verified = true),
    'repeated_total', (SELECT COUNT(*) FROM repeated),
    'repeated_correct', (
      SELECT COUNT(DISTINCT m.question_id) FROM mine m JOIN repeated r USING (question_id)
      WHERE m.is_correct)
  );
$$;

REVOKE ALL ON FUNCTION public.progress_report() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.progress_report() TO authenticated;

-- 2. Messages from learners -----------------------------------------------------
ALTER TABLE public.reports
  ADD CONSTRAINT chk_reports_reason
    CHECK (reason IN ('wrong_answer', 'wrong_text', 'wrong_explanation', 'other')) NOT VALID,
  ADD CONSTRAINT chk_reports_note CHECK (note IS NULL OR char_length(note) <= 1000) NOT VALID;

ALTER TABLE public.feedback
  ADD CONSTRAINT chk_feedback_message CHECK (char_length(message) BETWEEN 1 AND 2000) NOT VALID,
  ADD CONSTRAINT chk_feedback_page CHECK (char_length(page_url) <= 500) NOT VALID;

CREATE INDEX IF NOT EXISTS idx_reports_status_created
  ON public.reports (status, created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_reports_user_created ON public.reports (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_created ON public.feedback (created_at DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_feedback_user_created ON public.feedback (user_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.limit_messages_per_hour()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent integer;
BEGIN
  EXECUTE format(
    'SELECT COUNT(*) FROM public.%I WHERE user_id = $1 AND created_at > now() - interval ''1 hour''',
    TG_TABLE_NAME
  ) INTO v_recent USING NEW.user_id;
  IF v_recent >= 30 THEN
    RAISE EXCEPTION 'Too many messages' USING ERRCODE = '54000';
  END IF;
  -- Set here, so that a client cannot backdate its rows past the limit.
  NEW.created_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_limit ON public.reports;
CREATE TRIGGER trg_reports_limit BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.limit_messages_per_hour();
DROP TRIGGER IF EXISTS trg_feedback_limit ON public.feedback;
CREATE TRIGGER trg_feedback_limit BEFORE INSERT ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.limit_messages_per_hour();

-- A learner opens a report; only staff close it.
DROP POLICY IF EXISTS reports_insert_own ON public.reports;
CREATE POLICY reports_insert_own ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id AND status = 'open' AND resolved_by IS NULL);
