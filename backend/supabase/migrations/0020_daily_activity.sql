-- =============================================================================
-- Migration 0020: Answers per day
-- =============================================================================
-- Plan:
--   `daily_activity`: the caller's last 30 days, oldest first, one row per day in Dhaka time.
--   Days without answers are there with zeros, so the dashboard chart shows them as gaps.
--   The index idx_attempts_user_created keeps it to one month of the learner's own rows.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.daily_activity()
RETURNS TABLE (day date, answered integer, correct integer)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  WITH today AS (SELECT (now() AT TIME ZONE 'Asia/Dhaka')::date AS date),
  mine AS (
    SELECT (a.created_at AT TIME ZONE 'Asia/Dhaka')::date AS day,
           COUNT(*) AS answered,
           COUNT(*) FILTER (WHERE a.is_correct) AS correct
    FROM public.attempts a, today
    WHERE a.user_id = auth.uid()
      AND a.created_at >= (today.date - 29)::timestamp AT TIME ZONE 'Asia/Dhaka'
    GROUP BY 1
  )
  SELECT days.day::date, COALESCE(mine.answered, 0)::integer, COALESCE(mine.correct, 0)::integer
  FROM today, generate_series(today.date - 29, today.date, interval '1 day') AS days(day)
  LEFT JOIN mine ON mine.day = days.day::date
  ORDER BY days.day;
$$;

REVOKE ALL ON FUNCTION public.daily_activity() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.daily_activity() TO authenticated, service_role;
