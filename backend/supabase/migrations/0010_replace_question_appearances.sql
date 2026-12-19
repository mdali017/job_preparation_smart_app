-- =============================================================================
-- Migration 0010: Replace a question's exam appearances in one step
-- =============================================================================
-- Plan:
--   Saving a question used to delete its appearances and insert the new list in two
--   requests. Since 0009 the same exam twice is rejected, so a failed insert would
--   have lost the deleted rows. This function does both in one transaction.
--   It runs with the caller's rights, so the staff-only RLS policies still apply.
-- =============================================================================

CREATE OR REPLACE FUNCTION public.replace_question_appearances(
  p_question_id uuid,
  p_appearances jsonb
)
RETURNS SETOF public.question_appearances
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
BEGIN
  DELETE FROM public.question_appearances WHERE question_id = p_question_id;

  RETURN QUERY
  INSERT INTO public.question_appearances
    (question_id, exam_id, exam_edition_id, year, question_number, source_label, exam_key)
  SELECT p_question_id, a.exam_id, a.exam_edition_id, a.year, a.question_number,
         a.source_label, a.exam_key
  FROM jsonb_to_recordset(p_appearances) AS a(
    exam_id uuid, exam_edition_id uuid, year integer, question_number integer,
    source_label text, exam_key text
  )
  RETURNING *;
END;
$$;

REVOKE ALL ON FUNCTION public.replace_question_appearances(uuid, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.replace_question_appearances(uuid, jsonb)
  TO authenticated, service_role;
