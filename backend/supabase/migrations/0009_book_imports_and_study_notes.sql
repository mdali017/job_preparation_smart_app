-- =============================================================================
-- Migration 0009: Book-Page Imports, Structured Study Notes & Exam-Safe Appearances
-- Purpose:
--   1. Let `imports` hold guide-book pages (`book_page`) as well as question papers,
--      with a default subject/topic and a pause marker for free-tier AI quotas.
--   2. Let `import_pages` remember how a page was extracted, its printed page number,
--      answers printed beside it, and problems an editor should look at.
--   3. Give `question_appearances` a free-text `source_label` (e.g. "তিতাস গ্যাস") and a
--      canonical `exam_key`, UNIQUE per question, so the same exam is counted once even
--      when the question arrives from a book and again from the full paper.
--   4. Store topic notes as typed `blocks` on `articles`, and keep extracted note
--      drafts in `import_note_sections` until an editor approves them.
--   5. Add a trigram lookup so near-duplicate questions are found without any AI call.
-- =============================================================================

-- 1. Imports -------------------------------------------------------------------
ALTER TABLE public.imports
  ADD COLUMN IF NOT EXISTS source_type text NOT NULL DEFAULT 'question_paper',
  ADD COLUMN IF NOT EXISTS title text,
  ADD COLUMN IF NOT EXISTS default_subject_id uuid REFERENCES public.subjects(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS default_topic_id uuid REFERENCES public.topics(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS paused_until timestamptz;

ALTER TABLE public.imports
  ADD CONSTRAINT chk_imports_source_type CHECK (source_type IN ('question_paper', 'book_page'));

CREATE INDEX IF NOT EXISTS idx_imports_created_id_desc
  ON public.imports (created_at DESC, id DESC);

CREATE INDEX IF NOT EXISTS idx_imports_processing
  ON public.imports (paused_until)
  WHERE status = 'processing';

-- 2. Import pages --------------------------------------------------------------
ALTER TABLE public.import_pages
  ADD COLUMN IF NOT EXISTS original_name text,
  ADD COLUMN IF NOT EXISTS extraction_method text,
  ADD COLUMN IF NOT EXISTS printed_page_no integer,
  ADD COLUMN IF NOT EXISTS loose_answers jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS issues jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.import_pages
  ADD CONSTRAINT chk_import_pages_extraction_method
  CHECK (extraction_method IS NULL OR extraction_method IN ('gemini', 'paste'));

-- 3. Question appearances ------------------------------------------------------
ALTER TABLE public.question_appearances
  ADD COLUMN IF NOT EXISTS source_label text,
  ADD COLUMN IF NOT EXISTS exam_key text;

-- An edition always decides the key, whoever writes the row (worker, editor form, SQL).
CREATE OR REPLACE FUNCTION public.set_appearance_exam_key()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.exam_edition_id IS NOT NULL THEN
    SELECT CASE
             WHEN ed.edition_number IS NOT NULL THEN e.slug || ':' || ed.edition_number
             ELSE 'edition:' || ed.id
           END
    INTO NEW.exam_key
    FROM public.exam_editions ed
    JOIN public.exams e ON e.id = ed.exam_id
    WHERE ed.id = NEW.exam_edition_id;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_question_appearances_exam_key
  BEFORE INSERT OR UPDATE ON public.question_appearances
  FOR EACH ROW
  EXECUTE FUNCTION public.set_appearance_exam_key();

-- Backfill existing rows through the trigger, then enforce one row per question + exam.
UPDATE public.question_appearances SET exam_edition_id = exam_edition_id
WHERE exam_edition_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_question_appearances_question_exam_key
  ON public.question_appearances (question_id, exam_key);

-- 4. Study notes ---------------------------------------------------------------
ALTER TABLE public.articles
  ADD COLUMN IF NOT EXISTS blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS importance smallint NOT NULL DEFAULT 0;

ALTER TABLE public.articles
  ADD CONSTRAINT chk_articles_blocks_array CHECK (jsonb_typeof(blocks) = 'array'),
  ADD CONSTRAINT chk_articles_importance CHECK (importance BETWEEN 0 AND 3);

CREATE TABLE IF NOT EXISTS public.import_note_sections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  import_id uuid NOT NULL REFERENCES public.imports(id) ON DELETE CASCADE,
  page_no integer NOT NULL,
  order_no integer NOT NULL,
  title_bn text NOT NULL,
  title_en text,
  importance smallint NOT NULL DEFAULT 0 CHECK (importance BETWEEN 0 AND 3),
  summary text NOT NULL DEFAULT '',
  blocks jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(blocks) = 'array'),
  topic_id uuid REFERENCES public.topics(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TRIGGER trg_import_note_sections_updated_at
  BEFORE UPDATE ON public.import_note_sections
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX IF NOT EXISTS idx_import_note_sections_import_page
  ON public.import_note_sections (import_id, page_no, order_no);

ALTER TABLE public.import_note_sections ENABLE ROW LEVEL SECURITY;

CREATE POLICY import_note_sections_staff_all ON public.import_note_sections
  FOR ALL TO authenticated
  USING (public.is_editor_or_admin()) WITH CHECK (public.is_editor_or_admin());

-- 5. Duplicate lookup ----------------------------------------------------------
ALTER TABLE public.import_dedupe_events
  ADD COLUMN IF NOT EXISTS source_page_no integer,
  ADD COLUMN IF NOT EXISTS source_q_no integer;

CREATE INDEX IF NOT EXISTS idx_import_dedupe_events_import_page
  ON public.import_dedupe_events (import_id, source_page_no);

CREATE INDEX IF NOT EXISTS idx_questions_source_import_page
  ON public.questions (source_import_id, source_page_no)
  WHERE source_import_id IS NOT NULL;

-- Uses the existing GIN trigram index on questions.question_text (migration 0008).
-- Staff and the server worker only; deliberately does not return the correct option.
CREATE OR REPLACE FUNCTION public.find_similar_questions_by_text(
  p_question_text text,
  p_threshold real DEFAULT 0.6,
  p_limit integer DEFAULT 10
)
RETURNS TABLE (
  id uuid,
  question_text text,
  options jsonb,
  status public.question_status,
  similarity real
)
LANGUAGE plpgsql
VOLATILE
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  IF NOT (public.is_editor_or_admin() OR COALESCE(auth.role(), '') = 'service_role') THEN
    RAISE EXCEPTION 'Staff access required' USING ERRCODE = '42501';
  END IF;

  -- `%` uses the index; this sets its cut-off for the current transaction only.
  PERFORM set_config('pg_trgm.similarity_threshold', p_threshold::text, true);

  RETURN QUERY
  SELECT q.id, q.question_text, q.options, q.status,
         public.similarity(q.question_text, p_question_text) AS similarity
  FROM public.questions q
  WHERE q.question_text % p_question_text
    AND q.status <> 'archived'
  ORDER BY similarity DESC, q.created_at ASC
  LIMIT LEAST(GREATEST(p_limit, 1), 50);
END;
$$;

REVOKE ALL ON FUNCTION public.find_similar_questions_by_text(text, real, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.find_similar_questions_by_text(text, real, integer)
  TO authenticated, service_role;
