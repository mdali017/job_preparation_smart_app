-- =============================================================================
-- Migration 0015: Custom Tests & Mock Exams
-- Purpose:
--   1. Make tests writable only through functions. `test_questions` holds a snapshot with
--      the correct option, so learners can no longer select it (or change it) directly.
--   2. `create_test` stores the exact question list; later edits do not reach a test.
--   3. `save_test_answers` takes answers until `ends_at` (last write wins by client time),
--      `get_test_state` / `get_test_questions` read a test without giving answers away.
--   4. `submit_test` scores once and copies the answers to `attempts`;
--      `finish_expired_tests` does the same for tests whose time ran out.
--   5. The mistake notebook: `unmastered_questions`.
-- Which questions go into a test is decided in backend/src/modules/tests.
-- =============================================================================

-- 1. Access ----------------------------------------------------------------------
DROP POLICY IF EXISTS tests_own ON public.tests;
CREATE POLICY tests_own_select ON public.tests
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

-- RLS stays on without a policy: no direct access at all.
DROP POLICY IF EXISTS test_questions_own ON public.test_questions;

CREATE INDEX IF NOT EXISTS idx_tests_user_created
  ON public.tests (user_id, created_at DESC);

-- 2. Mistake notebook ----------------------------------------------------------
-- Covers the older (user_id, question_id) index and gives the newest answer first.
CREATE INDEX IF NOT EXISTS idx_attempts_user_question_created
  ON public.attempts (user_id, question_id, created_at DESC) INCLUDE (is_correct);
DROP INDEX IF EXISTS public.idx_attempts_user_question;

-- Answered wrongly at least once, and not yet right twice in a row since.
CREATE OR REPLACE FUNCTION public.unmastered_questions()
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT recent.question_id
  FROM (
    SELECT a.question_id, a.is_correct,
           ROW_NUMBER() OVER (PARTITION BY a.question_id ORDER BY a.created_at DESC) AS place
    FROM public.attempts a
    WHERE a.user_id = auth.uid()
  ) recent
  GROUP BY recent.question_id
  HAVING BOOL_OR(NOT recent.is_correct)
     AND COUNT(*) FILTER (WHERE recent.place <= 2 AND recent.is_correct) < 2;
$$;

-- "My mistakes" in topic practice now means the same as the notebook.
CREATE OR REPLACE FUNCTION public.list_practice_questions(
  p_topic_id uuid,
  p_filter text DEFAULT 'all',
  p_after_created_at timestamptz DEFAULT NULL,
  p_after_id uuid DEFAULT NULL,
  p_limit integer DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  passage text,
  question_text text,
  options jsonb,
  has_figure boolean,
  figure_url text,
  created_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id, q.passage, q.question_text, q.options, q.has_figure, q.figure_url, q.created_at
  FROM public.questions q
  WHERE auth.uid() IS NOT NULL
    AND q.status = 'published'
    AND q.answer_verified = true
    AND q.topic_id IN (SELECT public.topics_with_children(ARRAY[p_topic_id]))
    AND (p_after_id IS NULL OR (q.created_at, q.id) > (p_after_created_at, p_after_id))
    AND CASE p_filter
      WHEN 'repeated' THEN (
        SELECT COUNT(*) >= 2 FROM public.question_appearances qa WHERE qa.question_id = q.id
      )
      WHEN 'new' THEN NOT EXISTS (
        SELECT 1 FROM public.attempts a WHERE a.user_id = auth.uid() AND a.question_id = q.id
      )
      WHEN 'mistakes' THEN q.id IN (SELECT public.unmastered_questions())
      WHEN 'bookmarked' THEN EXISTS (
        SELECT 1 FROM public.bookmarks b WHERE b.user_id = auth.uid() AND b.question_id = q.id
      )
      ELSE true
    END
  ORDER BY q.created_at, q.id
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
$$;

-- 3. Choosing questions ----------------------------------------------------------
-- NULL means "no limit"; an empty list matches nothing.
CREATE OR REPLACE FUNCTION public.matching_test_questions(
  p_subject_ids uuid[],
  p_topic_ids uuid[],
  p_source text,
  p_edition_id uuid,
  p_difficulty public.question_difficulty
)
RETURNS TABLE (question_id uuid, subject_id uuid)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.id, q.subject_id
  FROM public.questions q
  WHERE auth.uid() IS NOT NULL
    AND q.status = 'published'
    AND q.answer_verified = true
    AND q.subject_id IS NOT NULL
    AND (p_subject_ids IS NULL OR q.subject_id = ANY (p_subject_ids))
    AND (p_topic_ids IS NULL OR q.topic_id IN (SELECT public.topics_with_children(p_topic_ids)))
    AND (p_difficulty IS NULL OR q.difficulty = p_difficulty)
    AND CASE p_source
      WHEN 'repeated' THEN (
        SELECT COUNT(*) >= 2 FROM public.question_appearances qa WHERE qa.question_id = q.id
      )
      WHEN 'unseen' THEN NOT EXISTS (
        SELECT 1 FROM public.attempts a WHERE a.user_id = auth.uid() AND a.question_id = q.id
      )
      WHEN 'mistakes' THEN q.id IN (SELECT public.unmastered_questions())
      WHEN 'edition' THEN EXISTS (
        SELECT 1 FROM public.question_appearances qa
        WHERE qa.question_id = q.id AND qa.exam_edition_id = p_edition_id
      )
      ELSE true
    END;
$$;

CREATE OR REPLACE FUNCTION public.count_test_questions(
  p_subject_ids uuid[] DEFAULT NULL,
  p_topic_ids uuid[] DEFAULT NULL,
  p_source text DEFAULT 'all',
  p_edition_id uuid DEFAULT NULL,
  p_difficulty public.question_difficulty DEFAULT NULL
)
RETURNS TABLE (subject_id uuid, question_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.subject_id, COUNT(*)::integer
  FROM public.matching_test_questions(
    p_subject_ids, p_topic_ids, p_source, p_edition_id, p_difficulty
  ) m
  GROUP BY m.subject_id;
$$;

-- A random draw per subject, never more than one test can hold.
CREATE OR REPLACE FUNCTION public.draw_test_questions(
  p_subject_ids uuid[] DEFAULT NULL,
  p_topic_ids uuid[] DEFAULT NULL,
  p_source text DEFAULT 'all',
  p_edition_id uuid DEFAULT NULL,
  p_difficulty public.question_difficulty DEFAULT NULL,
  p_per_subject integer DEFAULT 200
)
RETURNS TABLE (question_id uuid, subject_id uuid)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT drawn.question_id, drawn.subject_id
  FROM (
    SELECT m.*, ROW_NUMBER() OVER (PARTITION BY m.subject_id ORDER BY random()) AS place
    FROM public.matching_test_questions(
      p_subject_ids, p_topic_ids, p_source, p_edition_id, p_difficulty
    ) m
  ) drawn
  WHERE drawn.place <= LEAST(GREATEST(p_per_subject, 1), 200);
$$;

-- 4. Starting a test -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.create_test(
  p_title text,
  p_mode public.test_mode,
  p_question_ids uuid[],
  p_duration_seconds integer DEFAULT NULL,
  p_negative_marking numeric DEFAULT 0,
  p_config jsonb DEFAULT '{}'::jsonb
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_test_id uuid := gen_random_uuid();
  v_total integer;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;
  IF COALESCE(cardinality(p_question_ids), 0) NOT BETWEEN 1 AND 200
     OR p_negative_marking NOT IN (0, 0.25, 0.5)
     OR (p_duration_seconds IS NOT NULL AND p_duration_seconds NOT BETWEEN 60 AND 21600)
     OR char_length(p_title) NOT BETWEEN 1 AND 200
     OR pg_column_size(p_config) > 8192 THEN
    RAISE EXCEPTION 'Invalid test settings' USING ERRCODE = '22023';
  END IF;
  IF (SELECT COUNT(*) FROM public.tests t
      WHERE t.user_id = v_user_id AND t.created_at > now() - interval '1 day') >= 100 THEN
    RAISE EXCEPTION 'Too many tests today' USING ERRCODE = '54000';
  END IF;

  SELECT COUNT(DISTINCT q.id) INTO v_total
  FROM public.questions q
  WHERE q.id = ANY (p_question_ids)
    AND q.status = 'published' AND q.answer_verified = true AND q.correct_option IS NOT NULL;
  IF v_total = 0 THEN
    RAISE EXCEPTION 'No question available' USING ERRCODE = 'P0002';
  END IF;

  INSERT INTO public.tests (
    id, user_id, title, mode, config, total_questions, duration_seconds, negative_marking,
    started_at, ends_at
  ) VALUES (
    v_test_id, v_user_id, p_title, p_mode, p_config, v_total, p_duration_seconds,
    p_negative_marking, now(), now() + make_interval(secs => p_duration_seconds)
  );

  INSERT INTO public.test_questions (
    test_id, question_id, order_no, subject_id, topic_id, question_snapshot
  )
  SELECT v_test_id, q.id, ROW_NUMBER() OVER (ORDER BY wanted.place), q.subject_id, q.topic_id,
         jsonb_build_object(
           'passage', q.passage,
           'question_text', q.question_text,
           'options', q.options,
           'correct_option', q.correct_option,
           'explanation', q.explanation,
           'explanation_source', q.explanation_source
         )
  FROM (
    SELECT item.id, MIN(item.place) AS place
    FROM unnest(p_question_ids) WITH ORDINALITY AS item(id, place)
    GROUP BY item.id
  ) wanted
  JOIN public.questions q ON q.id = wanted.id
  WHERE q.status = 'published' AND q.answer_verified = true AND q.correct_option IS NOT NULL;

  RETURN v_test_id;
END;
$$;

-- 5. Scoring ---------------------------------------------------------------------
-- Internal: the callers below check who may finish a test. Safe to run twice.
CREATE OR REPLACE FUNCTION public.finish_test(p_test_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_test public.tests%ROWTYPE;
  v_end timestamptz;
BEGIN
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR UPDATE;
  IF NOT FOUND OR v_test.status <> 'in_progress' THEN
    RETURN;
  END IF;
  v_end := LEAST(now(), COALESCE(v_test.ends_at, now()));

  WITH marked AS (
    SELECT tq.subject_id, tq.topic_id,
           CASE
             WHEN tq.selected_option IS NULL THEN 'skipped'
             WHEN tq.selected_option::text = tq.question_snapshot ->> 'correct_option' THEN 'correct'
             ELSE 'wrong'
           END AS outcome
    FROM public.test_questions tq
    WHERE tq.test_id = p_test_id
  ),
  totals AS (
    SELECT COUNT(*)::integer AS total,
           COUNT(*) FILTER (WHERE outcome = 'correct')::integer AS correct,
           COUNT(*) FILTER (WHERE outcome = 'wrong')::integer AS wrong,
           COUNT(*) FILTER (WHERE outcome = 'skipped')::integer AS skipped
    FROM marked
  ),
  by_subject AS (
    SELECT s.id, s.name_bn, s.sort_order, COUNT(*) AS total,
           COUNT(*) FILTER (WHERE outcome = 'correct') AS correct,
           COUNT(*) FILTER (WHERE outcome = 'wrong') AS wrong,
           COUNT(*) FILTER (WHERE outcome = 'skipped') AS skipped
    FROM marked JOIN public.subjects s ON s.id = marked.subject_id
    GROUP BY s.id
  ),
  by_topic AS (
    SELECT t.id, t.name_bn, COUNT(*) AS total,
           COUNT(*) FILTER (WHERE outcome = 'correct') AS correct,
           COUNT(*) FILTER (WHERE outcome = 'wrong') AS wrong,
           COUNT(*) FILTER (WHERE outcome = 'skipped') AS skipped
    FROM marked JOIN public.topics t ON t.id = marked.topic_id
    GROUP BY t.id
  )
  INSERT INTO public.test_results (
    test_id, user_id, total_questions, correct_count, wrong_count, skipped_count,
    negative_marks, final_score, time_spent_seconds, subject_breakdown, topic_breakdown
  )
  SELECT p_test_id, v_test.user_id, totals.total, totals.correct, totals.wrong, totals.skipped,
         totals.wrong * v_test.negative_marking,
         totals.correct - totals.wrong * v_test.negative_marking,
         GREATEST(EXTRACT(EPOCH FROM v_end - v_test.started_at), 0)::integer,
         COALESCE((SELECT jsonb_agg(to_jsonb(b) - 'sort_order' ORDER BY b.sort_order) FROM by_subject b), '[]'),
         COALESCE((SELECT jsonb_agg(to_jsonb(b) ORDER BY b.wrong DESC, b.name_bn) FROM by_topic b), '[]')
  FROM totals
  ON CONFLICT (test_id) DO NOTHING;

  INSERT INTO public.attempts (
    user_id, question_id, selected_option, is_correct, source, source_ref_id, created_at
  )
  SELECT v_test.user_id, tq.question_id, tq.selected_option,
         tq.selected_option::text = tq.question_snapshot ->> 'correct_option',
         'test', p_test_id, COALESCE(tq.answered_at, v_end)
  FROM public.test_questions tq
  WHERE tq.test_id = p_test_id AND tq.selected_option IS NOT NULL
  ON CONFLICT (user_id, source, source_ref_id, question_id) WHERE source_ref_id IS NOT NULL
  DO NOTHING;

  UPDATE public.tests
  SET status = CASE
        WHEN v_test.ends_at IS NOT NULL AND now() >= v_test.ends_at
        THEN 'expired'::public.test_status ELSE 'submitted'::public.test_status
      END,
      submitted_at = v_end
  WHERE id = p_test_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.assert_own_test(p_test_id uuid)
RETURNS void
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (
    SELECT 1 FROM public.tests WHERE id = p_test_id AND user_id = auth.uid()
  ) THEN
    RAISE EXCEPTION 'Test not found' USING ERRCODE = 'P0002';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.submit_test(p_test_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  PERFORM public.finish_test(p_test_id);
END;
$$;

-- Run every minute by the backend. Returns how many tests it closed.
CREATE OR REPLACE FUNCTION public.finish_expired_tests(p_limit integer DEFAULT 200)
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_id uuid;
  v_count integer := 0;
BEGIN
  FOR v_id IN
    SELECT t.id FROM public.tests t
    WHERE t.status = 'in_progress' AND t.ends_at IS NOT NULL AND t.ends_at <= now()
    ORDER BY t.ends_at
    LIMIT p_limit
    FOR UPDATE SKIP LOCKED
  LOOP
    PERFORM public.finish_test(v_id);
    v_count := v_count + 1;
  END LOOP;
  RETURN v_count;
END;
$$;

-- 6. Taking a test ---------------------------------------------------------------
-- p_answers: [{question_id, option|null, marked, at}], one entry per question.
CREATE OR REPLACE FUNCTION public.save_test_answers(
  p_test_id uuid,
  p_answers jsonb,
  p_tab_switches integer DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_test public.tests%ROWTYPE;
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  IF jsonb_typeof(p_answers) <> 'array' OR jsonb_array_length(p_answers) > 200 THEN
    RAISE EXCEPTION 'Invalid answers' USING ERRCODE = '22023';
  END IF;

  -- Shares the row with other saves, but waits for a submit that is under way.
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id FOR SHARE;
  IF v_test.status <> 'in_progress' OR (v_test.ends_at IS NOT NULL AND now() > v_test.ends_at) THEN
    RETURN jsonb_build_object('over', true, 'server_now', now());
  END IF;

  UPDATE public.test_questions tq
  SET selected_option = a.option,
      is_marked_for_review = COALESCE(a.marked, false),
      answered_at = CASE WHEN a.option IS NOT NULL THEN now() END,
      -- A phone clock that runs ahead must not block later answers from another device.
      client_updated_at = LEAST(a.at, now() + interval '5 seconds')
  FROM jsonb_to_recordset(p_answers)
    AS a(question_id uuid, option public.option_key, marked boolean, at timestamptz)
  WHERE tq.test_id = p_test_id
    AND tq.question_id = a.question_id
    AND (tq.client_updated_at IS NULL OR tq.client_updated_at <= a.at)
    -- Practice mode shows the answer at once, so the first choice stands.
    AND (v_test.mode <> 'practice' OR tq.selected_option IS NULL OR tq.selected_option = a.option);

  IF p_tab_switches IS NOT NULL THEN
    UPDATE public.tests
    SET tab_switch_count = GREATEST(tab_switch_count, LEAST(p_tab_switches, 10000))
    WHERE id = p_test_id AND tab_switch_count < p_tab_switches;
  END IF;
  RETURN jsonb_build_object('over', false, 'server_now', now());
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
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  IF v_test.status = 'in_progress' AND v_test.ends_at IS NOT NULL AND now() >= v_test.ends_at THEN
    PERFORM public.finish_test(p_test_id);
    SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;
  END IF;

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

-- The answer is included only after the test, or in practice mode after answering.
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
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  IF COALESCE(cardinality(p_numbers), 0) > 50 THEN
    RAISE EXCEPTION 'At most 50 questions at a time' USING ERRCODE = '22023';
  END IF;
  SELECT * INTO v_test FROM public.tests WHERE id = p_test_id;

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
    SELECT v_test.status <> 'in_progress'
           OR (v_test.mode = 'practice' AND tq.selected_option IS NOT NULL) AS answer
  ) shown
  WHERE tq.test_id = p_test_id AND tq.order_no = ANY (p_numbers)
  ORDER BY tq.order_no;
END;
$$;

-- A practice test from the questions answered wrongly in a finished test.
CREATE OR REPLACE FUNCTION public.create_mistakes_test(p_test_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_ids uuid[];
  v_title text;
BEGIN
  PERFORM public.assert_own_test(p_test_id);
  SELECT array_agg(tq.question_id ORDER BY tq.order_no), MAX(t.title)
  INTO v_ids, v_title
  FROM public.test_questions tq
  JOIN public.tests t ON t.id = tq.test_id
  WHERE tq.test_id = p_test_id
    AND t.status <> 'in_progress'
    AND tq.selected_option IS NOT NULL
    AND tq.selected_option::text <> tq.question_snapshot ->> 'correct_option';
  IF v_ids IS NULL THEN
    RAISE EXCEPTION 'No wrong answers' USING ERRCODE = 'P0002';
  END IF;
  RETURN public.create_test(
    LEFT('ভুল প্রশ্ন: ' || v_title, 200), 'practice', v_ids, NULL, 0,
    jsonb_build_object('from_test_id', p_test_id)
  );
END;
$$;

REVOKE ALL ON FUNCTION
  public.unmastered_questions(),
  public.matching_test_questions(uuid[], uuid[], text, uuid, public.question_difficulty),
  public.count_test_questions(uuid[], uuid[], text, uuid, public.question_difficulty),
  public.draw_test_questions(uuid[], uuid[], text, uuid, public.question_difficulty, integer),
  public.create_test(text, public.test_mode, uuid[], integer, numeric, jsonb),
  public.finish_test(uuid),
  public.assert_own_test(uuid),
  public.submit_test(uuid),
  public.finish_expired_tests(integer),
  public.save_test_answers(uuid, jsonb, integer),
  public.get_test_state(uuid),
  public.get_test_questions(uuid, integer[]),
  public.create_mistakes_test(uuid)
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.unmastered_questions(),
  public.count_test_questions(uuid[], uuid[], text, uuid, public.question_difficulty),
  public.draw_test_questions(uuid[], uuid[], text, uuid, public.question_difficulty, integer),
  public.create_test(text, public.test_mode, uuid[], integer, numeric, jsonb),
  public.submit_test(uuid),
  public.save_test_answers(uuid, jsonb, integer),
  public.get_test_state(uuid),
  public.get_test_questions(uuid, integer[]),
  public.create_mistakes_test(uuid)
TO authenticated;
GRANT EXECUTE ON FUNCTION public.finish_expired_tests(integer) TO service_role;
