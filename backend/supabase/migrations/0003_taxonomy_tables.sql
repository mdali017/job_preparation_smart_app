-- =============================================================================
-- Migration 0003: Taxonomy Tables (Exams, Editions, Subjects, Syllabi, Topics)
-- Purpose:
--   1. Store job exams (BCS, SI, Bank, etc.) and specific exam editions (e.g., 45th BCS).
--   2. Store subjects, per-exam syllabus weightages (`exam_syllabi`), and
--      hierarchical topics (`parent_id` self-reference for subtopics).
--   3. Use ON DELETE RESTRICT on topic/subject relations to protect question integrity.
--   4. Enable RLS: public/authenticated read, editor/admin write.
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_bn text NOT NULL,
  name_en text,
  description_bn text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_exams_updated_at
  BEFORE UPDATE ON public.exams
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.exam_editions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  edition_number integer,
  name_bn text NOT NULL,
  name_en text,
  year integer,
  exam_date date,
  total_marks numeric(6, 2),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_exam_editions_updated_at
  BEFORE UPDATE ON public.exam_editions
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.subjects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name_bn text NOT NULL,
  name_en text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_subjects_updated_at
  BEFORE UPDATE ON public.subjects
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.exam_syllabi (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  question_count integer NOT NULL DEFAULT 0 CHECK (question_count >= 0),
  marks numeric(6, 2) NOT NULL DEFAULT 0 CHECK (marks >= 0),
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (exam_id, subject_id)
);

CREATE TRIGGER trg_exam_syllabi_updated_at
  BEFORE UPDATE ON public.exam_syllabi
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  parent_id uuid REFERENCES public.topics(id) ON DELETE RESTRICT,
  name_bn text NOT NULL,
  name_en text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_topics_updated_at
  BEFORE UPDATE ON public.topics
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- Enable RLS on all taxonomy tables
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_editions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exam_syllabi ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.topics ENABLE ROW LEVEL SECURITY;

-- Read access for all signed-in learners (and public anon for ISR/static shells)
CREATE POLICY exams_select_all ON public.exams FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY exam_editions_select_all ON public.exam_editions FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY subjects_select_all ON public.subjects FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY exam_syllabi_select_all ON public.exam_syllabi FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY topics_select_all ON public.topics FOR SELECT TO anon, authenticated USING (true);

-- Write access restricted to editors and admins
CREATE POLICY exams_write_staff ON public.exams FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY exam_editions_write_staff ON public.exam_editions FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY subjects_write_staff ON public.subjects FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY exam_syllabi_write_staff ON public.exam_syllabi FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

CREATE POLICY topics_write_staff ON public.topics FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());
