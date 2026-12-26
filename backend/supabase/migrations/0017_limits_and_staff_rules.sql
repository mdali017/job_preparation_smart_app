-- =============================================================================
-- Migration 0017: Limits for Learners, Rules for Staff
-- Purpose (findings of docs/security-review-independent.md):
--   1. One learner can no longer fill the database: size limits on the tables they write
--      directly, and a daily limit on plans, tests and answers.
--   2. The answer of a question in one's own running exam is not given out by practice or
--      by a second test.
--   3. Exam names read by the AI wait for an editor when the question is already published.
--   4. The audit log can only be added to, under one's own name. Only drafts can be deleted,
--      and an exam that questions refer to cannot be deleted at all.
--   5. New tables and functions are closed until a migration opens them.
-- From here on every new function needs its own GRANT EXECUTE.
-- =============================================================================

-- 1. Sizes and daily limits -----------------------------------------------------
ALTER TABLE public.profiles
  ADD CONSTRAINT chk_profiles_full_name CHECK (char_length(full_name) <= 120) NOT VALID,
  ADD CONSTRAINT chk_profiles_target_exam CHECK (char_length(target_exam) <= 80) NOT VALID;

ALTER TABLE public.study_plans
  ADD CONSTRAINT chk_study_plans_title CHECK (char_length(title) <= 200) NOT VALID,
  ADD CONSTRAINT chk_study_plans_filter CHECK (octet_length(filter_config::text) <= 8192) NOT VALID;

ALTER TABLE public.daily_tasks
  ADD CONSTRAINT chk_daily_tasks_questions CHECK (cardinality(question_ids) <= 100) NOT VALID;

-- A long name typed at sign-up is cut, so that it does not stop the sign-up.
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    LEFT(COALESCE(
      NULLIF(trim(NEW.raw_user_meta_data ->> 'full_name'), ''),
      NULLIF(trim(NEW.raw_user_meta_data ->> 'name'), ''),
      split_part(COALESCE(NEW.email, ''), '@', 1)
    ), 120),
    'learner'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

-- Arguments: the most rows one person may add, and in how much time.
CREATE OR REPLACE FUNCTION public.limit_rows_per_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recent integer;
BEGIN
  -- One at a time per person, so that requests sent together are counted too.
  PERFORM pg_advisory_xact_lock(hashtextextended(TG_TABLE_NAME || NEW.user_id::text, 0));
  EXECUTE format(
    'SELECT COUNT(*) FROM public.%I WHERE user_id = $1 AND created_at > now() - $2::interval',
    TG_TABLE_NAME
  ) INTO v_recent USING NEW.user_id, TG_ARGV[1];
  IF v_recent >= TG_ARGV[0]::integer THEN
    RAISE EXCEPTION 'Too many rows in %', TG_TABLE_NAME USING ERRCODE = '54000';
  END IF;
  -- Set here, so that a client cannot backdate its rows past the limit.
  IF auth.uid() IS NOT NULL THEN
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_reports_limit ON public.reports;
CREATE TRIGGER trg_reports_limit BEFORE INSERT ON public.reports
  FOR EACH ROW EXECUTE FUNCTION public.limit_rows_per_user('30', '1 hour');
DROP TRIGGER IF EXISTS trg_feedback_limit ON public.feedback;
CREATE TRIGGER trg_feedback_limit BEFORE INSERT ON public.feedback
  FOR EACH ROW EXECUTE FUNCTION public.limit_rows_per_user('30', '1 hour');
DROP TRIGGER IF EXISTS trg_study_plans_limit ON public.study_plans;
CREATE TRIGGER trg_study_plans_limit BEFORE INSERT ON public.study_plans
  FOR EACH ROW EXECUTE FUNCTION public.limit_rows_per_user('20', '1 day');
DROP TRIGGER IF EXISTS trg_tests_limit ON public.tests;
CREATE TRIGGER trg_tests_limit BEFORE INSERT ON public.tests
  FOR EACH ROW EXECUTE FUNCTION public.limit_rows_per_user('30', '1 day');
DROP FUNCTION IF EXISTS public.limit_messages_per_hour();

-- One task per day and only for today: that alone bounds the number of rows.
CREATE OR REPLACE FUNCTION public.check_daily_task_date()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL
     AND ABS(NEW.task_date - (now() AT TIME ZONE 'Asia/Dhaka')::date) > 1 THEN
    RAISE EXCEPTION 'A task can only be made for today' USING ERRCODE = '22023';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_daily_tasks_date ON public.daily_tasks;
CREATE TRIGGER trg_daily_tasks_date BEFORE INSERT ON public.daily_tasks
  FOR EACH ROW EXECUTE FUNCTION public.check_daily_task_date();

-- 2. Answers during an exam -------------------------------------------------------
-- Exams without a time limit are left out, or a forgotten one would block for ever.
CREATE OR REPLACE FUNCTION public.running_exam_questions(p_except_test_id uuid DEFAULT NULL)
RETURNS uuid[]
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(array_agg(tq.question_id), '{}')
  FROM public.tests t
  JOIN public.test_questions tq ON tq.test_id = t.id
  WHERE t.user_id = auth.uid() AND t.status = 'in_progress' AND t.mode = 'exam'
    AND t.ends_at > now() AND t.id IS DISTINCT FROM p_except_test_id;
$$;

-- As in 0012, with a daily limit and without answers for one's own running exam.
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
  v_question record;
  v_is_correct boolean;
  v_attempt_id uuid;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  -- A test shows its answers only after it is submitted.
  IF p_source = 'test' THEN
    RAISE EXCEPTION 'Test answers are not checked here' USING ERRCODE = '42501';
  END IF;
  IF p_question_id = ANY (public.running_exam_questions()) THEN
    RAISE EXCEPTION 'Question is part of a running exam' USING ERRCODE = '55000';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended('attempts' || v_user_id::text, 0));
  IF (
    SELECT COUNT(*) FROM (
      SELECT 1 FROM public.attempts a
      WHERE a.user_id = v_user_id AND a.created_at > now() - interval '1 day'
      LIMIT 3000
    ) today
  ) >= 3000 THEN
    RAISE EXCEPTION 'Too many answers today' USING ERRCODE = '54000';
  END IF;

  SELECT q.correct_option, q.explanation, q.explanation_source
  INTO v_question
  FROM public.questions q
  WHERE q.id = p_question_id
    AND q.status = 'published'
    AND q.answer_verified = true
    AND q.correct_option IS NOT NULL;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Question not found or not available for practice' USING ERRCODE = 'P0002';
  END IF;

  IF p_source = 'daily_task' AND NOT EXISTS (
    SELECT 1 FROM public.daily_tasks t
    WHERE t.id = p_source_ref_id
      AND t.user_id = v_user_id
      AND p_question_id = ANY (t.question_ids)
  ) THEN
    RAISE EXCEPTION 'Question is not part of this task' USING ERRCODE = 'P0002';
  END IF;

  v_is_correct := (p_selected_option = v_question.correct_option);

  INSERT INTO public.attempts (
    user_id, question_id, selected_option, is_correct, time_ms, source, source_ref_id
  ) VALUES (
    v_user_id, p_question_id, p_selected_option, v_is_correct,
    GREATEST(p_time_ms, 0), p_source, p_source_ref_id
  )
  ON CONFLICT (user_id, source, source_ref_id, question_id) WHERE source_ref_id IS NOT NULL
  DO NOTHING
  RETURNING id INTO v_attempt_id;

  -- Answered before in this session: the first answer stands.
  IF v_attempt_id IS NULL THEN
    SELECT a.id, a.is_correct INTO v_attempt_id, v_is_correct
    FROM public.attempts a
    WHERE a.user_id = v_user_id
      AND a.source = p_source
      AND a.source_ref_id = p_source_ref_id
      AND a.question_id = p_question_id;
  ELSIF p_source = 'daily_task' THEN
    -- A question withdrawn after the task was made can no longer be answered, so it
    -- does not hold the task open.
    UPDATE public.daily_tasks t
    SET completed_count = progress.answered,
        is_completed = progress.finished,
        completed_at = CASE WHEN progress.finished THEN COALESCE(t.completed_at, now()) END
    FROM (
      SELECT
        COUNT(a.id)::integer AS answered,
        BOOL_AND(a.id IS NOT NULL OR NOT public.is_public_question(item.question_id)) AS finished
      FROM public.daily_tasks own
      CROSS JOIN LATERAL unnest(own.question_ids) AS item(question_id)
      LEFT JOIN public.attempts a
        ON a.user_id = v_user_id
       AND a.source = 'daily_task'
       AND a.source_ref_id = own.id
       AND a.question_id = item.question_id
      WHERE own.id = p_source_ref_id
    ) AS progress
    WHERE t.id = p_source_ref_id AND t.user_id = v_user_id;
  END IF;

  RETURN QUERY SELECT v_attempt_id, v_is_correct, v_question.correct_option,
                      v_question.explanation, v_question.explanation_source;
END;
$$;

-- As in 0015, but a question of another running exam stays without its answer.
CREATE OR REPLACE FUNCTION public.get_test_questions(p_test_id uuid, p_numbers integer[])
RETURNS TABLE (
  order_no integer,
  question_id uuid,
  topic_id uuid,
  passage text,
  question_text text,
  options jsonb,
  correct_option public.option_key,
  explanation text,
  explanation_source public.explanation_source
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_test public.tests%ROWTYPE;
  v_hidden uuid[];
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  IF COALESCE(cardinality(p_numbers), 0) > 50 THEN
    RAISE EXCEPTION 'At most 50 questions at a time' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  v_hidden := public.running_exam_questions(p_test_id);

  RETURN QUERY
  SELECT tq.order_no, tq.question_id, tq.topic_id,
         tq.question_snapshot ->> 'passage',
         tq.question_snapshot ->> 'question_text',
         tq.question_snapshot -> 'options',
         CASE WHEN shown.answer THEN (tq.question_snapshot ->> 'correct_option')::public.option_key END,
         CASE WHEN shown.answer THEN tq.question_snapshot ->> 'explanation' END,
         CASE WHEN shown.answer THEN (tq.question_snapshot ->> 'explanation_source')::public.explanation_source END
  FROM public.test_questions tq
  CROSS JOIN LATERAL (
    SELECT tq.question_id <> ALL (v_hidden)
           AND (v_test.status <> 'in_progress'
                OR (v_test.mode = 'practice' AND tq.selected_option IS NOT NULL)) AS answer
  ) shown
  WHERE tq.test_id = p_test_id AND tq.order_no = ANY (p_numbers)
  ORDER BY tq.order_no;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_test_state(p_test_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_test public.tests%ROWTYPE;
  v_hidden uuid[];
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  IF v_test.status = 'in_progress' AND v_test.ends_at IS NOT NULL AND now() >= v_test.ends_at THEN
    PERFORM public.finish_test(p_test_id);
    SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  END IF;
  v_hidden := public.running_exam_questions(p_test_id);

  RETURN jsonb_build_object(
    'id', v_test.id,
    'title', v_test.title,
    'mode', v_test.mode,
    'status', v_test.status,
    'total_questions', v_test.total_questions,
    'negative_marking', v_test.negative_marking,
    'tab_switch_count', v_test.tab_switch_count,
    'started_at', v_test.started_at,
    'ends_at', v_test.ends_at,
    'server_now', now(),
    'items', (
      SELECT jsonb_agg(jsonb_build_object(
        'order_no', tq.order_no,
        'question_id', tq.question_id,
        'selected_option', tq.selected_option,
        'marked', tq.is_marked_for_review,
        'updated_at', tq.client_updated_at,
        'is_correct', CASE
          WHEN tq.selected_option IS NOT NULL
               AND tq.question_id <> ALL (v_hidden)
               AND (v_test.status <> 'in_progress' OR v_test.mode = 'practice')
          THEN tq.selected_option::text = tq.question_snapshot ->> 'correct_option'
        END
      ) ORDER BY tq.order_no)
      FROM public.test_questions tq WHERE tq.test_id = p_test_id
    ),
    'result', (
      SELECT to_jsonb(r) - 'id' - 'test_id' - 'user_id'
      FROM public.test_results r WHERE r.test_id = p_test_id
    )
  );
END;
$$;

-- 3. Exam names waiting for an editor ----------------------------------------------
ALTER TABLE public.import_dedupe_events
  ADD COLUMN IF NOT EXISTS proposed_appearances jsonb;
ALTER TABLE public.import_dedupe_events
  ADD CONSTRAINT chk_dedupe_events_proposed
    CHECK (proposed_appearances IS NULL OR jsonb_typeof(proposed_appearances) = 'array');

-- 4. Staff ----------------------------------------------------------------------------
DROP POLICY IF EXISTS audit_log_staff_all ON public.question_audit_log;
CREATE POLICY audit_log_staff_select ON public.question_audit_log
  FOR SELECT TO authenticated USING (public.is_editor_or_admin());
CREATE POLICY audit_log_staff_insert ON public.question_audit_log
  FOR INSERT TO authenticated WITH CHECK (public.is_editor_or_admin());

CREATE OR REPLACE FUNCTION public.sign_audit_entry()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.user_id := auth.uid();
    NEW.created_at := now();
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_audit_log_sign ON public.question_audit_log;
CREATE TRIGGER trg_audit_log_sign BEFORE INSERT ON public.question_audit_log
  FOR EACH ROW EXECUTE FUNCTION public.sign_audit_entry();

CREATE OR REPLACE FUNCTION public.sign_question_check()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL THEN
    NEW.verified_by := CASE WHEN NEW.answer_verified THEN auth.uid() END;
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_questions_sign_check ON public.questions;
CREATE TRIGGER trg_questions_sign_check
  BEFORE INSERT OR UPDATE OF answer_verified, verified_by ON public.questions
  FOR EACH ROW EXECUTE FUNCTION public.sign_question_check();

-- Learners' answers hang on a published question; archiving hides it and keeps them.
DROP POLICY IF EXISTS questions_delete_staff ON public.questions;
CREATE POLICY questions_delete_draft_staff ON public.questions
  FOR DELETE TO authenticated
  USING (public.is_editor_or_admin() AND status = 'draft' AND answer_verified = false);

ALTER TABLE public.question_appearances
  DROP CONSTRAINT IF EXISTS question_appearances_exam_id_fkey,
  DROP CONSTRAINT IF EXISTS question_appearances_exam_edition_id_fkey,
  ADD CONSTRAINT question_appearances_exam_id_fkey
    FOREIGN KEY (exam_id) REFERENCES public.exams(id) ON DELETE RESTRICT,
  ADD CONSTRAINT question_appearances_exam_edition_id_fkey
    FOREIGN KEY (exam_edition_id) REFERENCES public.exam_editions(id) ON DELETE RESTRICT;

-- The browser turns PDF pages into JPEG before the upload.
UPDATE storage.buckets SET allowed_mime_types = ARRAY['image/jpeg', 'image/png'] WHERE id = 'papers';

-- 5. Closed by default ----------------------------------------------------------------
REVOKE ALL ON FUNCTION
  public.running_exam_questions(uuid),
  public.limit_rows_per_user(),
  public.check_daily_task_date(),
  public.sign_audit_entry(),
  public.sign_question_check()
FROM PUBLIC, anon, authenticated;

ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE ALL ON TABLES FROM anon;
ALTER DEFAULT PRIVILEGES IN SCHEMA public REVOKE EXECUTE ON FUNCTIONS FROM anon, authenticated;
-- Without a schema: the grant to PUBLIC is a global default.
ALTER DEFAULT PRIVILEGES REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
