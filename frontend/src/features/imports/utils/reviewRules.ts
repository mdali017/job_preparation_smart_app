import type { ImportDetail, ImportQuestion, ImportRow } from '../types/imports.types';

/** Why a question cannot go live yet, or null. The backend checks the same rules again. */
export function findPublishBlocker(
  question: Pick<ImportQuestion, 'needs_duplicate_review' | 'correct_option' | 'topic_id'>
): string | null {
  if (question.needs_duplicate_review) return 'আগে ঠিক করুন এটি পুরোনো প্রশ্ন কি না';
  if (!question.correct_option) return 'সঠিক উত্তর বাকি';
  if (!question.topic_id) return 'টপিক বাকি';
  return null;
}

export interface ReviewCounts {
  notesLeft: number;
  questionsLeft: number;
  /** Published questions with exam names that wait for a decision. */
  examsLeft: number;
  ready: number;
  alreadyInBank: number;
}

export function countReview(detail: ImportDetail, pageNo?: number): ReviewCounts {
  const onPage = (no: number | null) => pageNo === undefined || no === pageNo;
  const drafts = detail.questions.filter((q) => q.status === 'draft' && onPage(q.source_page_no));
  return {
    notesLeft: detail.sections.filter((s) => s.status === 'draft' && onPage(s.page_no)).length,
    questionsLeft: drafts.length,
    examsLeft: detail.dedupe_events.filter(
      (e) => e.proposed_appearances && onPage(e.source_page_no)
    ).length,
    ready: drafts.filter((q) => findPublishBlocker(q) === null).length,
    alreadyInBank: detail.dedupe_events.filter(
      (e) => e.decision === 'same_question' && onPage(e.source_page_no)
    ).length,
  };
}

/** Pages are being read right now, so the screen should keep refreshing. */
export function isReading(
  imp: Pick<ImportRow, 'status' | 'paused_until'>,
  now: Date = new Date()
): boolean {
  return imp.status === 'processing' && !(imp.paused_until && new Date(imp.paused_until) > now);
}
