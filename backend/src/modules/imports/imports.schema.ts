import { z } from 'zod';
import { existingNoteChoiceSchema, noteBlocksSchema } from '../articles/index.js';

const BANGLA_OPTION_KEYS: Record<string, 'a' | 'b' | 'c' | 'd'> = {
  ক: 'a',
  খ: 'b',
  গ: 'c',
  ঘ: 'd',
};

export function toAsciiDigits(value: string): string {
  return value.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

export function toBanglaDigits(value: number): string {
  return String(value).replace(/\d/g, (d) => String.fromCharCode(0x09e6 + Number(d)));
}

/** AI answers mix "৫", "5." and 5; anything that is not a plain number becomes null. */
const looseInt = z.preprocess((value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? Math.trunc(value) : null;
  if (typeof value !== 'string') return null;
  const digits = /^\D*(\d{1,4})\D*$/.exec(toAsciiDigits(value))?.[1];
  return digits ? Number(digits) : null;
}, z.number().int().min(0).max(9999).nullable());

const looseOptionKey = z.preprocess((value) => {
  if (typeof value !== 'string') return null;
  const key = value.trim().replace(/[().।:\s]/g, '').toLowerCase();
  return BANGLA_OPTION_KEYS[key] ?? (/^[a-d]$/.test(key) ? key : null);
}, z.enum(['a', 'b', 'c', 'd']).nullable());

const nullableText = z
  .string()
  .trim()
  .nullish()
  .transform((v) => (v ? v : null));

const examTagSchema = z.object({
  label: z.string().trim().min(1).max(300),
  year: looseInt,
});

const questionFieldsSchema = z.object({
  q_no: looseInt,
  section_title: nullableText,
  question_text: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v ?? ''),
  passage: nullableText,
  options: z.array(z.string().trim()).max(6),
  correct_option: looseOptionKey,
  explanation: nullableText,
  language: z.enum(['bn', 'en', 'mixed']).catch('bn'),
  has_figure: z.boolean().catch(false),
  exam_tags: z.array(examTagSchema).max(20).catch([]),
  confidence: z.coerce.number().min(0).max(1).catch(0.5),
  /** The rest of a question that began on the previous page. */
  continues_previous: z.boolean().catch(false),
});

export const extractedQuestionSchema = questionFieldsSchema.refine(
  (q) => q.question_text.length > 0 || q.continues_previous,
  { message: 'question_text is empty', path: ['question_text'] }
);

const extractedSectionSchema = z.object({
  title_bn: z.string().trim().min(1).max(300),
  title_en: nullableText,
  importance: z.coerce.number().int().min(0).max(3).catch(0),
  summary: z
    .string()
    .trim()
    .nullish()
    .transform((v) => v ?? ''),
  blocks: noteBlocksSchema,
});

const looseAnswerSchema = z.object({
  q_no: looseInt,
  option: looseOptionKey,
  printed_page_no: looseInt,
});

const TURNS = [0, 90, 180, 270] as const;

/** Only the direction, for an answer that says the photo is not upright. */
export const pageTurnSchema = z.object({
  turn_needed: z.coerce
    .number()
    .refine((turn): turn is (typeof TURNS)[number] => (TURNS as readonly number[]).includes(turn))
    .catch(0),
});

export const pageExtractionSchema = z.object({
  page_type: z.enum(['notes', 'questions', 'answer_key', 'other']).catch('other'),
  printed_page_no: looseInt,
  sections: z.array(extractedSectionSchema).max(30).default([]),
  questions: z.array(extractedQuestionSchema).max(120).default([]),
  loose_answers: z
    .array(looseAnswerSchema)
    .max(300)
    .default([])
    .transform((rows) =>
      rows.flatMap((r) =>
        r.q_no !== null && r.q_no > 0 && r.option !== null
          ? [{ q_no: r.q_no, option: r.option, printed_page_no: r.printed_page_no }]
          : []
      )
    ),
});

export type PageExtraction = z.infer<typeof pageExtractionSchema>;
export type ExtractedQuestion = z.infer<typeof extractedQuestionSchema>;

export const sourceTypeSchema = z.enum(['question_paper', 'book_page']);

const nullableUuid = z.guid().nullable().default(null);

export const createImportSchema = z
  .object({
    id: z.guid(),
    source_type: sourceTypeSchema,
    title: z.string().trim().min(1, 'একটি নাম দিন').max(200),
    exam_id: nullableUuid,
    edition_number: z.number().int().min(1).max(9999).nullable().default(null),
    year: z.number().int().min(1971).max(2100).nullable().default(null),
    total_marks: z.number().min(0).max(9999).nullable().default(null),
    default_subject_id: nullableUuid,
    default_topic_id: nullableUuid,
    pages: z
      .array(
        z.object({
          image_path: z.string().min(1).max(300),
          original_name: z.string().trim().min(1).max(200),
        })
      )
      .min(1, 'অন্তত একটি ছবি দিন')
      .max(60, 'একবারে সর্বোচ্চ ৬০টি পাতা দেওয়া যাবে'),
  })
  .superRefine((value, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });

    if (value.source_type === 'question_paper') {
      if (!value.exam_id) issue('exam_id', 'পরীক্ষা নির্বাচন করুন');
      if (!value.edition_number && !value.year) issue('edition_number', 'কততম পরীক্ষা বা সাল দিন');
    } else if (!value.default_subject_id) {
      issue('default_subject_id', 'বিষয় নির্বাচন করুন');
    }
    // Every file must sit in this import's own storage folder.
    const inFolder = new RegExp(`^imports/${value.id}/[\\w-]+\\.(?:jpg|jpeg|png)$`);
    if (value.pages.some((page) => !inFolder.test(page.image_path))) {
      issue('pages', 'ছবির অবস্থান সঠিক নয়');
    }
  });

export type CreateImportInput = z.infer<typeof createImportSchema>;

export const listImportsQuerySchema = z.object({
  cursorCreatedAt: z.string().datetime({ offset: true }).optional(),
  cursorId: z.guid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export const processImportSchema = z.object({
  page_no: z.number().int().min(1).optional(),
});

export const pasteExtractionSchema = z.object({
  text: z.string().min(2, 'AI-এর উত্তরটি পেস্ট করুন').max(400_000),
});

export const reviewQuestionSchema = z.object({
  action: z.enum(['save', 'publish', 'archive']),
  subject_id: nullableUuid,
  topic_id: nullableUuid,
  question_text: z.string().trim().min(1, 'প্রশ্নের লেখা দিন'),
  options: z.tuple([z.string().trim(), z.string().trim(), z.string().trim(), z.string().trim()]),
  correct_option: z.enum(['a', 'b', 'c', 'd']).nullable(),
  explanation: nullableText,
});

export type ReviewQuestionInput = z.infer<typeof reviewQuestionSchema>;

export const publishPageSchema = z.object({
  question_ids: z.array(z.guid()).min(1).max(120),
});

export const examNamesDecisionSchema = z.object({ accept: z.boolean() });

export const duplicateDecisionSchema = z.object({
  decision: z.enum(['same_question', 'different_question']),
});

export const reviewSectionSchema = z.object({
  title_bn: z.string().trim().min(1, 'শিরোনাম দিন').max(300),
  summary: z.string().trim().max(2000).default(''),
  importance: z.number().int().min(0).max(3),
  topic_id: nullableUuid,
  blocks: noteBlocksSchema,
});

export type ReviewSectionInput = z.infer<typeof reviewSectionSchema>;

export const approveSectionSchema = reviewSectionSchema.extend({
  /** Needed only when the topic already has a note. */
  existing_note: existingNoteChoiceSchema.nullable().default(null),
});

export type ApproveSectionInput = z.infer<typeof approveSectionSchema>;
