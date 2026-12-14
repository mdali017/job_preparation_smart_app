import crypto from 'node:crypto';
import { AppError } from '../../core/errors/AppError.js';
import type { OptionKey, QuestionDto, QuestionStatus } from './questions.types.js';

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

/**
 * Normalizes Bangla and English text for deterministic duplicate hashing:
 * 1. Unicode NFC normalization
 * 2. Convert Bangla digits (০-৯) to ASCII digits (0-9)
 * 3. Strip Unicode punctuation and symbols (preserving Bangla letters, marks, hasant, and ASCII alphanumerics)
 * 4. Collapse consecutive whitespace and lowercase Latin characters
 */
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

export function computeQuestionTextHash(
  questionText: string,
  options: readonly string[]
): string {
  const canonical = buildCanonicalQuestionString(questionText, options);
  return crypto.createHash('sha256').update(canonical, 'utf8').digest('hex');
}

export function validateQuestionBusinessRules(input: {
  question_text: string;
  options: readonly string[];
  correct_option?: OptionKey | null | undefined;
  status: QuestionStatus;
  answer_verified: boolean;
}): void {
  if (!input.question_text.trim()) {
    throw new AppError('প্রশ্নের মূল লেখা (stem) ফাঁকা রাখা যাবে না।', 400, 'BAD_REQUEST');
  }

  if (input.options.length !== 4) {
    throw new AppError('প্রতিটি প্রশ্নে ঠিক ৪টি অপশন থাকতে হবে।', 400, 'BAD_REQUEST');
  }

  const trimmedOptions = input.options.map((opt) => opt.trim());
  if (trimmedOptions.some((opt) => opt.length === 0)) {
    throw new AppError('৪টি অপশনের কোনোটিই খালি রাখা যাবে না।', 400, 'BAD_REQUEST');
  }

  const uniqueNormalized = new Set(trimmedOptions.map((opt) => normalizeQuestionSegment(opt)));
  if (uniqueNormalized.size !== 4) {
    throw new AppError('৪টি অপশন অবশ্যই আলাদা হতে হবে (একই অপশন দুবার দেওয়া যাবে না)।', 400, 'BAD_REQUEST');
  }

  if (input.status === 'published') {
    if (!input.correct_option) {
      throw new AppError('প্রশ্ন প্রকাশ (published) করার আগে সঠিক উত্তর নির্বাচন করুন।', 400, 'BAD_REQUEST');
    }
    if (!input.answer_verified) {
      throw new AppError(
        'উত্তর যাচাইকৃত (answer_verified) চালু না করলে প্রশ্ন প্রকাশ করা যাবে না।',
        400,
        'BAD_REQUEST'
      );
    }
  }
}

export function computeQuestionChangedFields(
  before: QuestionDto,
  after: QuestionDto
): Record<string, { before: unknown; after: unknown }> {
  const trackedKeys: Array<keyof QuestionDto> = [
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

  const diff: Record<string, { before: unknown; after: unknown }> = {};
  for (const key of trackedKeys) {
    if (JSON.stringify(before[key]) !== JSON.stringify(after[key])) {
      diff[key] = { before: before[key], after: after[key] };
    }
  }
  return diff;
}
