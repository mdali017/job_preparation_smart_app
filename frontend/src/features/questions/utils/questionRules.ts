import type { OptionKey, QuestionRow, QuestionStatus } from '../types/questions.types';

const BANGLA_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export const QUESTION_STATUS_META: Record<
  QuestionStatus,
  { labelBn: string; badgeClass: string }
> = {
  draft: {
    labelBn: 'খসড়া (Draft)',
    badgeClass: 'bg-slate-100 text-slate-700 border-slate-200',
  },
  in_review: {
    labelBn: 'রিভিউতে (In Review)',
    badgeClass: 'bg-[var(--color-warning-bg)] text-[var(--color-warning)] border-amber-300',
  },
  published: {
    labelBn: 'প্রকাশিত (Published)',
    badgeClass: 'bg-[var(--color-success-bg)] text-[var(--color-success)] border-emerald-300',
  },
  reported: {
    labelBn: 'রিপোর্টকৃত (Reported)',
    badgeClass: 'bg-[var(--color-error-bg)] text-[var(--color-error)] border-red-300',
  },
  archived: {
    labelBn: 'আর্কাইভড (Archived)',
    badgeClass: 'bg-zinc-100 text-zinc-600 border-zinc-300',
  },
};

export function normalizeQuestionSegment(raw: string): string {
  const nfc = raw.normalize('NFC');
  const asciiDigits = nfc.replace(/[০-৯]/g, (digit) => BANGLA_DIGITS[digit] ?? digit);
  const strippedPunctuation = asciiDigits.replace(/[\p{P}\p{S}]/gu, ' ');
  return strippedPunctuation.replace(/\s+/g, ' ').trim().toLowerCase();
}

export function buildCanonicalQuestionString(
  questionText: string,
  options: readonly string[]
): string {
  const stem = normalizeQuestionSegment(questionText);
  const normalizedOptions = options.map((opt) => normalizeQuestionSegment(opt));
  return [stem, ...normalizedOptions].join(' | ');
}

export async function computeQuestionTextHash(
  questionText: string,
  options: readonly string[]
): Promise<string> {
  const canonical = buildCanonicalQuestionString(questionText, options);
  const bytes = new TextEncoder().encode(canonical);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function validateQuestionForSave(input: {
  question_text: string;
  options: readonly string[];
  correct_option: OptionKey | null;
  status: QuestionStatus;
  answer_verified: boolean;
}): string | null {
  if (!input.question_text.trim()) {
    return 'প্রশ্নের মূল লেখা অবশ্যই দিতে হবে।';
  }

  if (input.options.length !== 4) {
    return 'প্রতিটি প্রশ্নে ঠিক ৪টি অপশন থাকতে হবে।';
  }

  const trimmed = input.options.map((opt) => opt.trim());
  if (trimmed.some((opt) => opt.length === 0)) {
    return '৪টি অপশনের কোনোটিই খালি রাখা যাবে না।';
  }

  const normalizedUnique = new Set(trimmed.map((opt) => normalizeQuestionSegment(opt)));
  if (normalizedUnique.size !== 4) {
    return '৪টি অপশন অবশ্যই স্বতন্ত্র (আলাদা) হতে হবে।';
  }

  if (input.status === 'published') {
    if (!input.correct_option) {
      return 'প্রশ্ন প্রকাশ (published) করার আগে সঠিক উত্তর নির্বাচন করুন।';
    }
    if (!input.answer_verified) {
      return 'উত্তর যাচাইকৃত (answer_verified) টগল চালু না করে প্রশ্ন প্রকাশ করা যাবে না।';
    }
  }

  return null;
}

export function computeQuestionAuditDiff(
  before: QuestionRow,
  after: QuestionRow
): Record<string, { before: unknown; after: unknown }> {
  const fields: Array<keyof QuestionRow> = [
    'subject_id',
    'topic_id',
    'passage',
    'question_text',
    'options',
    'correct_option',
    'explanation',
    'difficulty',
    'language',
    'status',
    'answer_verified',
    'text_hash',
  ];

  const changed: Record<string, { before: unknown; after: unknown }> = {};
  for (const field of fields) {
    if (JSON.stringify(before[field]) !== JSON.stringify(after[field])) {
      changed[field] = { before: before[field], after: after[field] };
    }
  }
  return changed;
}
