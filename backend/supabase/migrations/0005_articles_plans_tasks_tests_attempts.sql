-- =============================================================================
-- Migration 0005: Articles, Study Plans, Daily Tasks, Tests, Attempts, Reports & Bookmarks
-- Purpose:
--   1. Create `articles` and `article_bookmarks`.
--   2. Create `study_plans` (with partial unique index limiting 1 active plan per user)
--      and `daily_tasks` (unique per user_id + task_date in Asia/Dhaka).
--   3. Create `tests`, `test_questions` (immutable question snapshot), and `test_results`.
--   4. Create `attempts`, `reports`, `bookmarks`, and `feedback`.
--   5. Enable strict RLS on every table so learners only access their own records
--      and published articles.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.articles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id uuid NOT NULL REFERENCES public.topics(id) ON DELETE CASCADE,
  one_line_summary text NOT NULL,
  body text NOT NULL,
  status public.article_status NOT NULL DEFAULT 'draft',
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (topic_id)
);

CREATE TRIGGER trg_articles_updated_at
  BEFORE UPDATE ON public.articles
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.article_bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  article_id uuid NOT NULL REFERENCES public.articles(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, article_id)
);

CREATE TABLE IF NOT EXISTS public.study_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  plan_type public.study_plan_type NOT NULL,
  filter_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_days integer NOT NULL CHECK (total_days BETWEEN 3 AND 60),
  questions_per_day integer NOT NULL CHECK (questions_per_day BETWEEN 5 AND 30),
  allow_repeats boolean NOT NULL DEFAULT false,
  status public.study_plan_status NOT NULL DEFAULT 'active',
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_study_plans_updated_at
  BEFORE UPDATE ON public.study_plans
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Only one active study plan per learner
CREATE UNIQUE INDEX IF NOT EXISTS idx_study_plans_one_active_per_user
  ON public.study_plans(user_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS public.daily_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  task_date date NOT NULL,
  study_plan_id uuid REFERENCES public.study_plans(id) ON DELETE SET NULL,
  question_ids uuid[] NOT NULL DEFAULT '{}',
  completed_count integer NOT NULL DEFAULT 0,
  is_completed boolean NOT NULL DEFAULT false,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, task_date)
);

CREATE TRIGGER trg_daily_tasks_updated_at
  BEFORE UPDATE ON public.daily_tasks
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title text NOT NULL,
  mode public.test_mode NOT NULL DEFAULT 'exam',
  status public.test_status NOT NULL DEFAULT 'in_progress',
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  total_questions integer NOT NULL CHECK (total_questions BETWEEN 1 AND 200),
  duration_seconds integer,
  negative_marking numeric(4, 2) NOT NULL DEFAULT 0.00,
  tab_switch_count integer NOT NULL DEFAULT 0,
  started_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  submitted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.test_questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL REFERENCES public.tests(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE RESTRICT,
  order_no integer NOT NULL,
  subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  topic_id uuid REFERENCES public.topics(id) ON DELETE SET NULL,
  question_snapshot jsonb NOT NULL,
  selected_option public.option_key,
  is_marked_for_review boolean NOT NULL DEFAULT false,
  answered_at timestamptz,
  client_updated_at timestamptz,
  UNIQUE (test_id, order_no),
  UNIQUE (test_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.test_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_id uuid NOT NULL UNIQUE REFERENCES public.tests(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  total_questions integer NOT NULL,
  correct_count integer NOT NULL DEFAULT 0,
  wrong_count integer NOT NULL DEFAULT 0,
  skipped_count integer NOT NULL DEFAULT 0,
  negative_marks numeric(8, 2) NOT NULL DEFAULT 0,
  final_score numeric(8, 2) NOT NULL DEFAULT 0,
  time_spent_seconds integer NOT NULL DEFAULT 0,
  subject_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  topic_breakdown jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  selected_option public.option_key NOT NULL,
  is_correct boolean NOT NULL,
  time_ms integer CHECK (time_ms IS NULL OR time_ms >= 0),
  source public.attempt_source NOT NULL,
  source_ref_id uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  reason text NOT NULL,
  note text,
  status public.report_status NOT NULL DEFAULT 'open',
  resolved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_reports_updated_at
  BEFORE UPDATE ON public.reports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.bookmarks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, question_id)
);

CREATE TABLE IF NOT EXISTS public.feedback (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  page_url text NOT NULL,
  message text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Enable Row Level Security on every table
ALTER TABLE public.articles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.article_bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.study_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bookmarks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;

-- Articles: learners read published; staff manage all
CREATE POLICY articles_select_published_or_staff ON public.articles
  FOR SELECT TO authenticated
  USING (status = 'published' OR public.is_editor_or_admin());

CREATE POLICY articles_write_staff ON public.articles
  FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

-- User-owned tables: learners read/write ONLY their own rows
CREATE POLICY article_bookmarks_own ON public.article_bookmarks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY study_plans_own ON public.study_plans
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY daily_tasks_own ON public.daily_tasks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY tests_own ON public.tests
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY test_questions_own ON public.test_questions
  FOR ALL TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = test_id AND t.user_id = auth.uid()
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.tests t
      WHERE t.id = test_id AND t.user_id = auth.uid()
    )
  );

CREATE POLICY test_results_own ON public.test_results
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY attempts_own_select ON public.attempts
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id);

CREATE POLICY attempts_own_insert ON public.attempts
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY bookmarks_own ON public.bookmarks
  FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

-- Reports: learners can create & read their own; staff can read & update all
CREATE POLICY reports_insert_own ON public.reports
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY reports_select_own_or_staff ON public.reports
  FOR SELECT TO authenticated
  USING (auth.uid() = user_id OR public.is_editor_or_admin());

CREATE POLICY reports_update_staff ON public.reports
  FOR UPDATE TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

-- Feedback: learners can insert own; admins can read all
CREATE POLICY feedback_insert_own ON public.feedback
  FOR INSERT TO authenticated
  WITH CHECK (auth.uid() = user_id);

CREATE POLICY feedback_select_admin ON public.feedback
  FOR SELECT TO authenticated
  USING (public.is_admin() OR auth.uid() = user_id);
