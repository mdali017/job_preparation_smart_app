-- =============================================================================
-- Migration 0019: What a learner has done so far
-- =============================================================================
-- Plan:
--   1. `learner_totals`: answers given today and in all, how many different questions that
--      were, and the sum of all finished tests. For the dashboard and the test list.
--   2. `topic_coverage`: per topic, how many of its published questions the learner has
--      answered at least once. For the practice list.
--   Both only read the caller's own rows. Answers of a running test are not in `attempts`
--   yet, so neither can tell anything about them.
-- =============================================================================

CREATE INDEX IF NOT EXISTS idx_test_results_user ON public.test_results (user_id);

CREATE OR REPLACE FUNCTION public.learner_totals()
RETURNS jsonb
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT jsonb_build_object(
    'today', a.today,
    'answered', a.answered,
    'distinct_questions', a.distinct_questions,
    'tests', t.tests,
    'test_questions', t.questions,
    'test_correct', t.correct
  )
  FROM (
    SELECT COUNT(*) AS answered,
           COUNT(DISTINCT question_id) AS distinct_questions,
           COUNT(*) FILTER (
             WHERE created_at >=
               (now() AT TIME ZONE 'Asia/Dhaka')::date::timestamp AT TIME ZONE 'Asia/Dhaka'
           ) AS today
    FROM public.attempts
    WHERE user_id = auth.uid()
  ) a
  CROSS JOIN (
    SELECT COUNT(*) AS tests,
           COALESCE(SUM(total_questions), 0) AS questions,
           COALESCE(SUM(correct_count), 0) AS correct
    FROM public.test_results
    WHERE user_id = auth.uid()
  ) t;
$$;

-- The same questions as `practice_counts`, so a topic never shows more done than it has.
CREATE OR REPLACE FUNCTION public.topic_coverage()
RETURNS TABLE (topic_id uuid, answered integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT q.topic_id, COUNT(DISTINCT q.id)::integer
  FROM public.attempts a
  JOIN public.questions q ON q.id = a.question_id
  WHERE a.user_id = auth.uid()
    AND q.status = 'published' AND q.answer_verified = true AND q.topic_id IS NOT NULL
  GROUP BY q.topic_id;
$$;

REVOKE ALL ON FUNCTION public.learner_totals(), public.topic_coverage() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.learner_totals(), public.topic_coverage()
  TO authenticated, service_role;
