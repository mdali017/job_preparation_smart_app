-- =============================================================================
-- Migration 0011: One topic per name
-- =============================================================================
-- Plan:
--   Two editors could create the same topic twice, which split its note and questions
--   over two places. A name is now unique among the topics beside it (same subject and
--   same parent). Spaces and letter case do not count, so "শিল্প বিপ্লব" and
--   "শিল্পবিপ্লব" are one name. The same name under another parent stays allowed.
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS idx_topics_unique_name
  ON public.topics (
    subject_id,
    parent_id,
    lower(regexp_replace(normalize(name_bn, NFC), '[[:space:]]+', '', 'g'))
  ) NULLS NOT DISTINCT;
