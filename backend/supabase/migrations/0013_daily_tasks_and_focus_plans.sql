-- =============================================================================
-- Migration 0013: Daily Tasks & Focus Plans
-- Purpose:
--   1. `study_question_pool`: the questions a task may draw from, per subject, with the
--      ones the learner has never seen first and then the ones seen longest ago.
--   2. `count_study_questions`: how many questions a plan filter has, for the
--      "enough questions?" check before a plan starts.
--   3. `due_mistakes`, `plan_days` and `plan_topics`: mistakes to repeat, and plan progress.
--   4. Drop today's untouched task when the learner's plan changes, so that the next
--      visit makes one that fits the new plan.
-- The choice of the day's questions itself is made in backend/src/modules/daily-tasks.
-- =============================================================================

-- NULL means "no limit" for subjects and topics; an empty list matches nothing.
CREATE OR REPLACE FUNCTION public.study_questions(
  p_subject_ids uuid[],
  p_topic_ids uuid[],
  p_only_repeated boolean
)
RETURNS TABLE (question_id uuid, subject_id uuid, last_attempt_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH seen AS (
    SELECT a.question_id, MAX(a.created_at) AS last_attempt_at
    FROM public.attempts a
    WHERE a.user_id = auth.uid()
    GROUP BY a.question_id
  )
  SELECT q.id, q.subject_id, seen.last_attempt_at
  FROM public.questions q
  LEFT JOIN seen ON seen.question_id = q.id
  WHERE auth.uid() IS NOT NULL
    AND q.status = 'published'
    AND q.answer_verified = true
    AND q.subject_id IS NOT NULL
    AND (p_subject_ids IS NULL OR q.subject_id = ANY (p_subject_ids))
    AND (p_topic_ids IS NULL OR q.topic_id IN (SELECT public.topics_with_children(p_topic_ids)))
    AND (NOT p_only_repeated OR (
      SELECT COUNT(*) >= 2 FROM public.question_appearances qa WHERE qa.question_id = q.id
    ));
$$;

-- Runs once per learner per day.
CREATE OR REPLACE FUNCTION public.study_question_pool(
  p_subject_ids uuid[] DEFAULT NULL,
  p_topic_ids uuid[] DEFAULT NULL,
  p_only_repeated boolean DEFAULT false,
  p_per_subject integer DEFAULT 100
)
RETURNS TABLE (question_id uuid, subject_id uuid, last_attempt_at timestamptz)
LANGUAGE sql
VOLATILE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT ranked.question_id, ranked.subject_id, ranked.last_attempt_at
  FROM (
    SELECT s.*, ROW_NUMBER() OVER (
      PARTITION BY s.subject_id ORDER BY s.last_attempt_at ASC NULLS FIRST, random()
    ) AS place
    FROM public.study_questions(p_subject_ids, p_topic_ids, p_only_repeated) s
  ) ranked
  WHERE ranked.place <= LEAST(GREATEST(p_per_subject, 1), 100)
  ORDER BY ranked.subject_id, ranked.place;
$$;

-- `fresh` leaves out what the learner answered in the last 30 days.
CREATE OR REPLACE FUNCTION public.count_study_questions(
  p_subject_ids uuid[] DEFAULT NULL,
  p_topic_ids uuid[] DEFAULT NULL,
  p_only_repeated boolean DEFAULT false
)
RETURNS TABLE (total integer, fresh integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COUNT(*)::integer,
         COUNT(*) FILTER (
           WHERE s.last_attempt_at IS NULL OR s.last_attempt_at < now() - interval '30 days'
         )::integer
  FROM public.study_questions(p_subject_ids, p_topic_ids, p_only_repeated) s;
$$;

-- Questions answered wrongly on the given days (1, 3 and 7 days ago), latest first.
CREATE OR REPLACE FUNCTION public.due_mistakes(
  p_days date[],
  p_subject_ids uuid[] DEFAULT NULL,
  p_topic_ids uuid[] DEFAULT NULL,
  p_only_repeated boolean DEFAULT false
)
RETURNS SETOF uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.question_id
  FROM (
    SELECT a.question_id, MAX(a.created_at) AS wrong_at
    FROM public.attempts a
    WHERE a.user_id = auth.uid()
      AND NOT a.is_correct
      AND a.created_at >= now() - interval '9 days'
      AND (a.created_at AT TIME ZONE 'Asia/Dhaka')::date = ANY (p_days)
    GROUP BY a.question_id
  ) wrong
  JOIN public.study_questions(p_subject_ids, p_topic_ids, p_only_repeated) s
    ON s.question_id = wrong.question_id
  ORDER BY wrong.wrong_at DESC
  LIMIT 100;
$$;

-- One row per day of a plan, for its progress page.
CREATE OR REPLACE FUNCTION public.plan_days(p_plan_id uuid)
RETURNS TABLE (task_date date, question_count integer, answered integer, correct integer, is_completed boolean)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT t.task_date, cardinality(t.question_ids), COUNT(a.id)::integer,
         COUNT(a.id) FILTER (WHERE a.is_correct)::integer, t.is_completed
  FROM public.daily_tasks t
  LEFT JOIN public.attempts a
    ON a.user_id = t.user_id AND a.source = 'daily_task' AND a.source_ref_id = t.id
  WHERE t.study_plan_id = p_plan_id AND t.user_id = auth.uid()
  GROUP BY t.id
  ORDER BY t.task_date;
$$;

CREATE OR REPLACE FUNCTION public.plan_topics(p_plan_id uuid)
RETURNS TABLE (topic_id uuid, name_bn text, answered integer, correct integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT topic.id, topic.name_bn, COUNT(*)::integer, COUNT(*) FILTER (WHERE a.is_correct)::integer
  FROM public.daily_tasks t
  JOIN public.attempts a
    ON a.user_id = t.user_id AND a.source = 'daily_task' AND a.source_ref_id = t.id
  JOIN public.questions q ON q.id = a.question_id
  JOIN public.topics topic ON topic.id = q.topic_id
  WHERE t.study_plan_id = p_plan_id AND t.user_id = auth.uid()
  GROUP BY topic.id;
$$;

CREATE OR REPLACE FUNCTION public.drop_untouched_task_of_today()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.daily_tasks
  WHERE user_id = NEW.user_id
    AND task_date = (now() AT TIME ZONE 'Asia/Dhaka')::date
    AND completed_count = 0;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trg_study_plans_refresh_task ON public.study_plans;
CREATE TRIGGER trg_study_plans_refresh_task
  AFTER INSERT OR UPDATE OF status ON public.study_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.drop_untouched_task_of_today();

CREATE INDEX IF NOT EXISTS idx_daily_tasks_plan
  ON public.daily_tasks (study_plan_id, task_date)
  WHERE study_plan_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_study_plans_user_created
  ON public.study_plans (user_id, created_at DESC);

REVOKE ALL ON FUNCTION
  public.study_questions(uuid[], uuid[], boolean),
  public.study_question_pool(uuid[], uuid[], boolean, integer),
  public.count_study_questions(uuid[], uuid[], boolean),
  public.due_mistakes(date[], uuid[], uuid[], boolean),
  public.plan_days(uuid),
  public.plan_topics(uuid),
  public.drop_untouched_task_of_today()
FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION
  public.study_question_pool(uuid[], uuid[], boolean, integer),
  public.count_study_questions(uuid[], uuid[], boolean),
  public.due_mistakes(date[], uuid[], uuid[], boolean),
  public.plan_days(uuid),
  public.plan_topics(uuid)
TO authenticated, service_role;
