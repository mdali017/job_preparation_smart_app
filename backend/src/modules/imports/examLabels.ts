import { normalizeQuestionSegment } from '../questions/index.js';
import type { AppearanceDraft, ImportDto, TaxonomyLookup } from './imports.types.js';

/** Words that name the same exam in different printed forms. */
const EXAM_ALIASES: Record<string, RegExp> = {
  bcs: /(^|\s)(bcs|বিসিএস|বি সি এস)(\s|$)/,
};

/**
 * Turns a printed tag such as "২৪তম বিসিএস" or "তিতাস গ্যাস (সহকারী ম্যানেজার)" into an
 * appearance row. A numbered BCS gets the key `bcs:24`, the same key a row linked to the
 * 24th BCS edition gets from the database trigger, so both count as one exam.
 */
export function resolveExamTag(
  tag: { label: string; year: number | null },
  taxonomy: Pick<TaxonomyLookup, 'exams' | 'editions'>
): AppearanceDraft {
  const normalized = normalizeQuestionSegment(tag.label);
  const exam = taxonomy.exams.find((e) => EXAM_ALIASES[e.slug]?.test(normalized));
  const number = Number(/(?:^|\D)(\d{1,3})(?!\d)/.exec(normalized)?.[1] ?? NaN);

  if (exam && Number.isInteger(number) && number > 0) {
    const edition = taxonomy.editions.find(
      (e) => e.exam_id === exam.id && e.edition_number === number
    );
    return {
      exam_id: exam.id,
      exam_edition_id: edition?.id ?? null,
      exam_key: `${exam.slug}:${number}`,
      source_label: tag.label,
      year: edition?.year ?? tag.year,
      question_number: null,
    };
  }

  return {
    exam_id: exam?.id ?? null,
    exam_edition_id: null,
    exam_key: `label:${normalized}${tag.year ? `:${tag.year}` : ''}`.slice(0, 300),
    source_label: tag.label,
    year: tag.year,
    question_number: null,
  };
}

/** "২০১৭-১৮" is one exam, but is sometimes read as one in 2017 and another in 2018. */
export function mergeSessions<T extends { label: string; year: number | null }>(
  tags: readonly T[]
): T[] {
  return tags.filter(
    (tag) =>
      tag.year === null ||
      !tags.some(
        (other) =>
          other.year === tag.year! - 1 &&
          normalizeQuestionSegment(other.label) === normalizeQuestionSegment(tag.label)
      )
  );
}

/** The appearance every question of a full question paper gets from the upload form. */
export function paperAppearance(
  imp: Pick<ImportDto, 'exam_id' | 'exam_edition_id' | 'edition_number' | 'year' | 'title'>,
  taxonomy: Pick<TaxonomyLookup, 'exams'>,
  questionNumber: number | null
): AppearanceDraft | null {
  const exam = taxonomy.exams.find((e) => e.id === imp.exam_id);
  if (!exam) return null;
  return {
    exam_id: exam.id,
    exam_edition_id: imp.exam_edition_id,
    exam_key: imp.edition_number
      ? `${exam.slug}:${imp.edition_number}`
      : `${exam.slug}:year:${imp.year}`,
    source_label: imp.title,
    year: imp.year,
    question_number: questionNumber,
  };
}

/** One row per exam; a later row only fills gaps left by an earlier one. */
export function mergeAppearances(rows: readonly AppearanceDraft[]): AppearanceDraft[] {
  const byKey = new Map<string, AppearanceDraft>();
  for (const row of rows) {
    const key = row.exam_key ?? '';
    const known = byKey.get(key);
    byKey.set(key, known ? fillAppearance(known, row) : row);
  }
  return [...byKey.values()];
}

export function fillAppearance<T extends AppearanceDraft>(known: T, extra: AppearanceDraft): T {
  return {
    ...known,
    exam_id: known.exam_id ?? extra.exam_id,
    exam_edition_id: known.exam_edition_id ?? extra.exam_edition_id,
    source_label: known.source_label ?? extra.source_label,
    year: known.year ?? extra.year,
    question_number: known.question_number ?? extra.question_number,
  };
}
