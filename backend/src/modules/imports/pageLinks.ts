import { normalizeQuestionSegment, type OptionKey } from '../questions/index.js';
import type { ExtractedQuestion, PageExtraction } from './imports.schema.js';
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

interface PageNumbers {
  page_no: number;
  printed_page_no: number | null;
}

/** Printed order when it is known, whatever order the photos were taken in. */
export function inReadingOrder<T extends PageNumbers>(pages: readonly T[]): T[] {
  return [...pages].sort(
    (a, b) => (a.printed_page_no ?? a.page_no) - (b.printed_page_no ?? b.page_no)
  );
}

export function isNextPage(previous: PageNumbers, page: PageNumbers): boolean {
  return page.printed_page_no !== null && previous.printed_page_no !== null
    ? page.printed_page_no === previous.printed_page_no + 1
    : page.page_no === previous.page_no + 1;
}

/**
 * Puts together a question that begins at the bottom of one page and ends at the top of
 * the next. Returns null unless the two parts add up to exactly four options.
 */
export function joinSplitQuestion(
  tail: ExtractedQuestion | undefined,
  head: ExtractedQuestion | undefined
): ExtractedQuestion | null {
  if (!tail || !head) return null;
  const first = tail.options.filter((o) => o.length > 0);
  const rest = head.options.filter((o) => o.length > 0);
  const belongs = head.continues_previous || (head.q_no !== null && head.q_no === tail.q_no);
  if (!belongs || !tail.question_text || first.length + rest.length !== 4 || first.length === 4) {
    return null;
  }
  const repeated = normalizeQuestionSegment(tail.question_text).includes(
    normalizeQuestionSegment(head.question_text)
  );
  return {
    ...tail,
    question_text: repeated ? tail.question_text : `${tail.question_text} ${head.question_text}`,
    options: [...first, ...rest],
    correct_option: head.correct_option ?? tail.correct_option,
    explanation: head.explanation ?? tail.explanation,
    exam_tags: [...tail.exam_tags, ...head.exam_tags],
    has_figure: tail.has_figure || head.has_figure,
    confidence: Math.min(tail.confidence, head.confidence),
  };
}

interface PreviousPage extends PageNumbers {
  title: string | null;
}

interface SectionPage extends PageNumbers {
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
  const ordered = inReadingOrder(pages);
  const result: Array<{ page_no: number; q_no: number }> = [];
  let previous: PreviousPage | null = null;

  for (const page of ordered) {
    let title: string | null = previous && isNextPage(previous, page) ? previous.title : null;

    for (const question of page.raw_output?.questions ?? []) {
      if (question.section_title) title = normalizeQuestionSegment(question.section_title);
      if (title === wanted && question.q_no !== null) {
        result.push({ page_no: page.page_no, q_no: question.q_no });
      }
    }
    previous = { printed_page_no: page.printed_page_no, page_no: page.page_no, title };
  }
  return result;
}

export function findTopicByTitle<T extends { id: string; name_bn: string; name_en: string | null }>(
  topics: readonly T[],
  title: string | null
): T | null {
  if (!title) return null;
  // "শিল্প বিপ্লব" and "শিল্পবিপ্লব" are one topic, so spaces do not count.
  const nameKey = (name: string) => normalizeQuestionSegment(name).replaceAll(' ', '');
  const wanted = nameKey(title);
  return (
    topics.find(
      (t) => nameKey(t.name_bn) === wanted || (t.name_en !== null && nameKey(t.name_en) === wanted)
    ) ?? null
  );
}
