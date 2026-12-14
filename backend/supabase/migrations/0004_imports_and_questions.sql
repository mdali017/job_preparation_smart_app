-- =============================================================================
-- Migration 0004: Imports, Questions, Appearances, Repeat View & Audit Log
-- Purpose:
--   1. Create `imports` and `import_pages` for PDF/image upload and AI extraction.
--   2. Create `questions` with `embedding vector(1536)`, `text_hash`,
--      `status`, and `answer_verified` publish guard.
--   3. Create `question_appearances` and the computed SQL view `question_repeat_counts`.
--   4. Create `question_audit_log`, `import_dedupe_events`, `question_relations`,
--      and `dedupe_config` for Phase 1-3 workflows.
--   5. Enforce RLS so learners only ever read published + answer_verified questions.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.imports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid REFERENCES public.exams(id) ON DELETE SET NULL,
  exam_edition_id uuid REFERENCES public.exam_editions(id) ON DELETE SET NULL,
  edition_number integer,
  year integer,
  total_marks numeric(6, 2),
  status public.import_status NOT NULL DEFAULT 'uploaded',
  total_pages integer NOT NULL DEFAULT 0,
  done_pages integer NOT NULL DEFAULT 0,
  failed_pages integer NOT NULL DEFAULT 0,
  answer_key_map jsonb NOT NULL DEFAULT '{}'::jsonb,
  token_usage jsonb NOT NULL DEFAULT '{}'::jsonb,
  source_files jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_message text,
  uploaded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_imports_updated_at
  BEFORE UPDATE ON public.imports
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.import_pages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.imports(id) ON DELETE CASCADE,
  page_no integer NOT NULL,
  image_path text NOT NULL,
  page_type text,
  status public.import_page_status NOT NULL DEFAULT 'pending',
  retry_count integer NOT NULL DEFAULT 0,
  raw_output jsonb,
  error_message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (import_id, page_no)
);

CREATE TRIGGER trg_import_pages_updated_at
  BEFORE UPDATE ON public.import_pages
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.questions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid REFERENCES public.subjects(id) ON DELETE RESTRICT,
  topic_id uuid REFERENCES public.topics(id) ON DELETE RESTRICT,
  passage text,
  question_text text NOT NULL,
  options jsonb NOT NULL CHECK (
    jsonb_typeof(options) = 'array' AND jsonb_array_length(options) = 4
  ),
  correct_option public.option_key,
  explanation text,
  explanation_source public.explanation_source NOT NULL DEFAULT 'manual',
  difficulty public.question_difficulty NOT NULL DEFAULT 'medium',
  language public.question_language NOT NULL DEFAULT 'bn',
  has_figure boolean NOT NULL DEFAULT false,
  figure_url text,
  status public.question_status NOT NULL DEFAULT 'draft',
  answer_verified boolean NOT NULL DEFAULT false,
  text_hash text,
  embedding vector(1536),
  source_import_id uuid REFERENCES public.imports(id) ON DELETE SET NULL,
  source_page_no integer,
  source_q_no integer,
  confidence numeric(4, 3),
  conflict_with_question_id uuid REFERENCES public.questions(id) ON DELETE SET NULL,
  needs_duplicate_review boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_published_requires_verified_answer CHECK (
    status <> 'published' OR (answer_verified = true AND correct_option IS NOT NULL)
  )
);

CREATE TRIGGER trg_questions_updated_at
  BEFORE UPDATE ON public.questions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.question_appearances (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  exam_id uuid REFERENCES public.exams(id) ON DELETE CASCADE,
  exam_edition_id uuid REFERENCES public.exam_editions(id) ON DELETE CASCADE,
  year integer,
  question_number integer,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Computed repeat count view (never store repeat_count directly on questions)
CREATE OR REPLACE VIEW public.question_repeat_counts
WITH (security_invoker = true) AS
SELECT
  q.id AS question_id,
  COUNT(qa.id)::integer AS repeat_count
FROM public.questions q
LEFT JOIN public.question_appearances qa ON qa.question_id = q.id
GROUP BY q.id;

-- Safe learner prompt view (explicitly excludes correct_option and explanation before answering)
CREATE OR REPLACE VIEW public.learner_question_prompts
WITH (security_invoker = true) AS
SELECT
  q.id,
  q.subject_id,
  q.topic_id,
  q.passage,
  q.question_text,
  q.options,
  q.difficulty,
  q.language,
  q.has_figure,
  q.figure_url,
  q.created_at
FROM public.questions q
WHERE q.status = 'published' AND q.answer_verified = true;

CREATE TABLE IF NOT EXISTS public.question_audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  changed_fields jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Phase 3 deduplication & similarity tables
CREATE TABLE IF NOT EXISTS public.dedupe_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  auto_link_threshold numeric(4, 3) NOT NULL DEFAULT 0.950,
  related_threshold numeric(4, 3) NOT NULL DEFAULT 0.850,
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.dedupe_config (id, auto_link_threshold, related_threshold)
VALUES (1, 0.950, 0.850)
ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.import_dedupe_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid REFERENCES public.imports(id) ON DELETE CASCADE,
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  candidate_question_id uuid REFERENCES public.questions(id) ON DELETE SET NULL,
  match_type public.dedupe_match_type NOT NULL,
  similarity numeric(5, 4) NOT NULL DEFAULT 1.0000,
  decision public.dedupe_decision NOT NULL DEFAULT 'pending',
  decided_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.question_relations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  related_id uuid NOT NULL REFERENCES public.questions(id) ON DELETE CASCADE,
  similarity numeric(5, 4) NOT NULL DEFAULT 0.8500,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (question_id, related_id),
  CHECK (question_id <> related_id)
);

-- Enable RLS on all tables
ALTER TABLE public.imports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_pages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_appearances ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_audit_log ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dedupe_config ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.import_dedupe_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_relations ENABLE ROW LEVEL SECURITY;

-- Imports & pages: staff only
CREATE POLICY imports_staff_all ON public.imports FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY import_pages_staff_all ON public.import_pages FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

-- Questions: learners read ONLY published + verified; staff read/write all
CREATE POLICY questions_select_learner_or_staff ON public.questions
  FOR SELECT TO authenticated
  USING (
    (status = 'published' AND answer_verified = true)
    OR public.is_editor_or_admin()
  );

CREATE POLICY questions_insert_staff ON public.questions
  FOR INSERT TO authenticated
  WITH CHECK (public.is_editor_or_admin());

CREATE POLICY questions_update_staff ON public.questions
  FOR UPDATE TO authenticated
  USING (public.is_editor_or_admin())
  WITH CHECK (public.is_editor_or_admin());

CREATE POLICY questions_delete_staff ON public.questions
  FOR DELETE TO authenticated
  USING (public.is_editor_or_admin());

-- Appearances & relations: learners read for published+verified questions; staff write
CREATE POLICY appearances_select_learner_or_staff ON public.question_appearances
  FOR SELECT TO authenticated
  USING (
    public.is_editor_or_admin()
    OR EXISTS (
      SELECT 1 FROM public.questions q
      WHERE q.id = question_id AND q.status = 'published' AND q.answer_verified = true
    )
  );

CREATE POLICY appearances_write_staff ON public.question_appearances FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY relations_select_learner_or_staff ON public.question_relations
  FOR SELECT TO authenticated
  USING (
    public.is_editor_or_admin()
    OR (
      EXISTS (SELECT 1 FROM public.questions q1 WHERE q1.id = question_id AND q1.status = 'published' AND q1.answer_verified = true)
      AND EXISTS (SELECT 1 FROM public.questions q2 WHERE q2.id = related_id AND q2.status = 'published' AND q2.answer_verified = true)
    )
  );

CREATE POLICY relations_write_staff ON public.question_relations FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

-- Audit log & dedupe config/events: staff only
CREATE POLICY audit_log_staff_all ON public.question_audit_log FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY dedupe_config_staff_all ON public.dedupe_config FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY dedupe_events_staff_all ON public.import_dedupe_events FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());
