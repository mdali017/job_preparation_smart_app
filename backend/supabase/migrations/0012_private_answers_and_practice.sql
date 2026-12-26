-- =============================================================================
-- Migration 0012: Private Answers & Topic Practice
-- Purpose:
--   1. Stop learners from reading `questions` directly. RLS filters rows, not columns, so
--      the old policy let any signed-in user select `correct_option` of every published
--      question. Learners now read the `learner_question_prompts` view, which has no
--      answer, and get the answer only from `submit_practice_answer`.
--   2. Let only that function write `attempts`, once per question and session.
--   3. Add the reads behind /practice: counts per topic, a filtered question list
--      (keyset pagination) and the learner's weak topics.
-- =============================================================================

-- 1. Answers stay on the server -----------------------------------------------
CREATE OR REPLACE FUNCTION public.is_public_question(p_question_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.questions
    WHERE id = p_question_id AND status = 'published' AND answer_verified = true
  );
$$;

DROP POLICY IF EXISTS questions_select_learner_or_staff ON public.questions;
CREATE POLICY questions_select_staff ON public.questions
  FOR SELECT TO authenticated
  USING (public.is_editor_or_admin());

-- These policies looked into `questions`, which learners can no longer read.
DROP POLICY IF EXISTS appearances_select_learner_or_staff ON public.question_appearances;
CREATE POLICY appearances_select_learner_or_staff ON public.question_appearances
  FOR SELECT TO authenticated
  USING (public.is_editor_or_admin() OR public.is_public_question(question_id));

DROP POLICY IF EXISTS relations_select_learner_or_staff ON public.question_relations;
CREATE POLICY relations_select_learner_or_staff ON public.question_relations
  FOR SELECT TO authenticated
  USING (
    public.is_editor_or_admin()
    OR (public.is_public_question(question_id) AND public.is_public_question(related_id))
  );

-- The view now runs as its owner; its own WHERE clause and column list are the guard.
-- It is a simple view, hence writable, so every privilege except SELECT is removed.
ALTER VIEW public.learner_question_prompts SET (security_invoker = false, security_barrier = true);
REVOKE ALL ON public.learner_question_prompts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.learner_question_prompts TO authenticated;

-- Counts come from the appearances alone, so the view works for learners too.
-- A question that never appeared has no row here.
CREATE OR REPLACE VIEW public.question_repeat_counts
WITH (security_invoker = true) AS
SELECT qa.question_id, COUNT(*)::integer AS repeat_count
FROM public.question_appearances qa
GROUP BY qa.question_id;

-- 2. Attempts -------------------------------------------------------------------
DROP POLICY IF EXISTS attempts_own_insert ON public.attempts;

CREATE UNIQUE INDEX IF NOT EXISTS idx_attempts_once_per_session
  ON public.attempts (user_id, source, source_ref_id, question_id)
  WHERE source_ref_id IS NOT NULL;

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

-- 3. Practice reads -------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.topics_with_children(p_topic_ids uuid[])
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH RECURSIVE tree AS (
    SELECT t.id FROM public.topics t WHERE t.id = ANY (p_topic_ids)
    UNION
    SELECT child.id FROM public.topics child JOIN tree ON child.parent_id = tree.id
  )
  SELECT id FROM tree;
$$;

-- Uses the partial index idx_questions_topic_published; one row per topic.
CREATE OR REPLACE FUNCTION public.practice_counts()
RETURNS TABLE (topic_id uuid, question_count integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.topic_id, COUNT(*)::integer
  FROM public.questions q
  WHERE q.status = 'published' AND q.answer_verified = true AND q.topic_id IS NOT NULL
  GROUP BY q.topic_id;
$$;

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
      -- Still wrong the last time it was answered.
      WHEN 'mistakes' THEN COALESCE((
        SELECT NOT a.is_correct FROM public.attempts a
        WHERE a.user_id = auth.uid() AND a.question_id = q.id
        ORDER BY a.created_at DESC LIMIT 1
      ), false)
      WHEN 'bookmarked' THEN EXISTS (
        SELECT 1 FROM public.bookmarks b WHERE b.user_id = auth.uid() AND b.question_id = q.id
      )
      ELSE true
    END
  ORDER BY q.created_at, q.id
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
$$;

-- "Weak" = at least 5 answers and fewer than half of them right.
CREATE OR REPLACE FUNCTION public.my_weak_topics()
RETURNS TABLE (topic_id uuid, subject_id uuid, name_bn text, attempt_count integer, accuracy integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT t.id, t.subject_id, t.name_bn, COUNT(*)::integer,
         ROUND(100 * AVG(a.is_correct::integer))::integer
  FROM public.attempts a
  JOIN public.questions q ON q.id = a.question_id
  JOIN public.topics t ON t.id = q.topic_id
  WHERE a.user_id = auth.uid()
  GROUP BY t.id
  HAVING COUNT(*) >= 5 AND AVG(a.is_correct::integer) < 0.5
  ORDER BY AVG(a.is_correct::integer), COUNT(*) DESC;
$$;

REVOKE ALL ON FUNCTION
  public.is_public_question(uuid),
  public.topics_with_children(uuid[]),
  public.practice_counts(),
  public.list_practice_questions(uuid, text, timestamptz, uuid, integer),
  public.my_weak_topics(),
  public.submit_practice_answer(uuid, public.option_key, integer, public.attempt_source, uuid)
FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION
  public.is_public_question(uuid),
  public.topics_with_children(uuid[]),
  public.practice_counts(),
  public.list_practice_questions(uuid, text, timestamptz, uuid, integer),
  public.my_weak_topics(),
  public.submit_practice_answer(uuid, public.option_key, integer, public.attempt_source, uuid)
TO authenticated, service_role;
