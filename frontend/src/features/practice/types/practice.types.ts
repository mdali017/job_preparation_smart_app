/** A published question as a learner may see it before answering: no answer inside. */
export interface LearnerQuestion {
  id: string;
  passage: string | null;
  question_text: string;
  options: string[];
  /** Every exam that asked it. */
  exams: string[];
}

export type PracticeFilter = 'all' | 'repeated' | 'new' | 'mistakes' | 'bookmarked';

export interface PracticeCursor {
  createdAt: string;
  id: string;
}

export interface PracticePage {
  items: LearnerQuestion[];
  nextCursor: PracticeCursor | null;
}

export interface PracticeTaxonomy {
  exams: Array<{ id: string; slug: string; name_bn: string; subject_ids: string[] }>;
  subjects: Array<{ id: string; name_bn: string }>;
  topics: Array<{ id: string; subject_id: string; parent_id: string | null; name_bn: string }>;
  /** Published questions placed directly in each topic. */
  counts: Record<string, number>;
}

export interface PracticeTopicNode {
  id: string;
  name_bn: string;
  /** Including the topics below it. */
  count: number;
  /** How many of them the learner has answered at least once. */
  done: number;
  children: PracticeTopicNode[];
}

export interface PracticeSubjectNode {
  id: string;
  name_bn: string;
  count: number;
  done: number;
  topics: PracticeTopicNode[];
}

export const REPORT_REASONS = {
  wrong_answer: 'উত্তর ভুল',
  wrong_text: 'প্রশ্ন বা অপশনে ভুল লেখা',
  wrong_explanation: 'ব্যাখ্যা ভুল',
  other: 'অন্য কিছু',
} as const;
export type ReportReason = keyof typeof REPORT_REASONS;
