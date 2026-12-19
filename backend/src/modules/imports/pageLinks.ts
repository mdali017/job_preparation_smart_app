import { normalizeQuestionSegment, type OptionKey } from '../questions/index.js';
import type { PageExtraction } from './imports.schema.js';
import type { LooseAnswer } from './imports.types.js';

interface AnswerPage {
  page_no: number;
  printed_page_no: number | null;
  page_type: string | null;
  loose_answers: readonly LooseAnswer[];
}

interface AnswerTarget {
  id: string;
  source_page_no: number | null;
  source_q_no: number | null;
  correct_option: OptionKey | null;
}

/**
 * Gives unanswered questions the answer printed on another photo.
 * Numbering restarts inside guide books, so an answer is used only when its page is known
 * (or it comes from an answer-key page) and exactly one question fits. No guessing.
 */
export function matchLooseAnswers(
  pages: readonly AnswerPage[],
  questions: readonly AnswerTarget[]
): Array<{ id: string; option: OptionKey }> {
  const found = new Map<string, Set<OptionKey>>();

  for (const page of pages) {
    for (const answer of page.loose_answers) {
      const target =
        answer.printed_page_no === null
          ? null
          : pages.find((p) => p.printed_page_no === answer.printed_page_no);
      if (!target && page.page_type !== 'answer_key') continue;

      const fits = questions.filter(
        (q) =>
          q.source_q_no === answer.q_no && (target ? q.source_page_no === target.page_no : true)
      );
      const only = fits[0];
      if (!only || fits.length !== 1) continue;
      found.set(only.id, (found.get(only.id) ?? new Set()).add(answer.option));
    }
  }

  return questions.flatMap((q) => {
    const options = [...(found.get(q.id) ?? [])];
    return q.correct_option === null && options.length === 1 ? [{ id: q.id, option: options[0]! }] : [];
  });
}

interface PreviousPage {
  printed: number | null;
  page: number;
  title: string | null;
}

interface SectionPage {
  page_no: number;
  printed_page_no: number | null;
  raw_output: Pick<PageExtraction, 'questions'> | null;
}

/**
 * Lists the (page, question number) pairs that belong to a note section, including the
 * questions that run on to the top of the following page without repeating the heading.
 */
export function questionsOfSection(
  pages: readonly SectionPage[],
  sectionTitle: string
): Array<{ page_no: number; q_no: number }> {
  const wanted = normalizeQuestionSegment(sectionTitle);
  const ordered = [...pages].sort(
    (a, b) => (a.printed_page_no ?? a.page_no) - (b.printed_page_no ?? b.page_no)
  );
  const result: Array<{ page_no: number; q_no: number }> = [];
  let previous: PreviousPage | null = null;

  for (const page of ordered) {
    let title = titleCarriedOver(previous, page);

    for (const question of page.raw_output?.questions ?? []) {
      if (question.section_title) title = normalizeQuestionSegment(question.section_title);
      if (title === wanted && question.q_no !== null) {
        result.push({ page_no: page.page_no, q_no: question.q_no });
      }
    }
    previous = { printed: page.printed_page_no, page: page.page_no, title };
  }
  return result;
}

function titleCarriedOver(previous: PreviousPage | null, page: SectionPage): string | null {
  if (!previous) return null;
  const follows =
    page.printed_page_no !== null && previous.printed !== null
      ? page.printed_page_no === previous.printed + 1
      : page.page_no === previous.page + 1;
  return follows ? previous.title : null;
}

export function findTopicByTitle<T extends { id: string; name_bn: string; name_en: string | null }>(
  topics: readonly T[],
  title: string | null
): T | null {
  if (!title) return null;
  const wanted = normalizeQuestionSegment(title);
  return (
    topics.find(
      (t) =>
        normalizeQuestionSegment(t.name_bn) === wanted ||
        (t.name_en !== null && normalizeQuestionSegment(t.name_en) === wanted)
    ) ?? null
  );
}
