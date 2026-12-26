import { z } from 'zod';

export const TEXT_MARKS = [
  'bold',
  'italic',
  'underline',
  'highlight',
  'superscript',
  'subscript',
] as const;

const textRunSchema = z.object({
  text: z.string().min(1),
  marks: z.array(z.enum(TEXT_MARKS)).max(TEXT_MARKS.length).default([]),
});

export type TextRun = z.infer<typeof textRunSchema>;

/** Plain text stays a string; text with bold, highlight and so on is a list of runs. */
export type RichText = string | TextRun[];

export function plainText(value: RichText): string {
  return typeof value === 'string' ? value : value.map((run) => run.text).join('');
}

function richText(max: number, min = 1) {
  const message = `একটি অংশের লেখা খালি, অথবা ${max} অক্ষরের বেশি।`;
  return z.union(
    [
      z.string().trim().min(min).max(max),
      z
        .array(textRunSchema)
        .max(400)
        .refine((runs) => {
          const { length } = plainText(runs).trim();
          return length >= min && length <= max;
        }, message),
    ],
    { error: message }
  );
}

const text = richText(2000);
const optionalText = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((v) => (v ? v : null));
const optionalRichText = richText(2000)
  .or(z.literal(''))
  .nullish()
  .transform((v) => (v ? v : null));
const align = z
  .literal('center')
  .nullish()
  .transform((v) => v ?? null);

export const MAX_LIST_ITEMS = 200;
const listOf = <T extends z.ZodTypeAny>(item: T) =>
  z
    .array(item)
    .min(1, 'একটি তালিকা বা টেবিল খালি আছে।')
    .max(MAX_LIST_ITEMS, 'একটি তালিকা বা টেবিলে ২০০টির বেশি সারি দেওয়া যাবে না।');

/** A doubt the AI (or an editor) raised. Publishing is blocked while one is left. */
const checkNote = optionalText;

/**
 * Typed building blocks of a topic note. Learner screens render each type with its own
 * mobile-first component, so notes never depend on the layout of the source page.
 */
export const noteBlockSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('heading'),
    level: z.union([z.literal(1), z.literal(2)]).default(1),
    align,
    text,
    check_note: checkNote,
  }),
  z.object({ type: z.literal('paragraph'), align, text: richText(8000), check_note: checkNote }),
  z.object({
    type: z.literal('facts'),
    title: optionalText,
    items: listOf(z.object({ label: text, value: text })),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('bullets'),
    title: optionalText,
    ordered: z.boolean().default(false),
    items: listOf(text),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('timeline'),
    title: optionalText,
    items: listOf(z.object({ when: text, title: text, detail: optionalRichText })),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('table'),
    title: optionalText,
    /** All empty when the table has no heading row. */
    columns: z.array(richText(300, 0)).min(2).max(8, 'টেবিলে ৮টির বেশি কলাম দেওয়া যাবে না।'),
    rows: listOf(z.array(richText(1000, 0))),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('callout'),
    tone: z.enum(['important', 'note', 'warning']).catch('note'),
    text,
    check_note: checkNote,
  }),
  z.object({ type: z.literal('quote'), text, by: optionalText, check_note: checkNote }),
]);

export const noteBlocksSchema = z
  .array(noteBlockSchema)
  .max(400, 'নোটটি খুব বড় হয়ে গেছে। কিছু অংশ অন্য টপিকে দিন।');

export type NoteBlock = z.infer<typeof noteBlockSchema>;

/** The version of the note the editor was looking at; null when the topic had none. */
const baseUpdatedAt = z.string().datetime({ offset: true });

/** What to do with the note a topic already has when another section arrives for it. */
export const existingNoteChoiceSchema = z.discriminatedUnion('mode', [
  z.object({
    mode: z.literal('merge'),
    base_updated_at: baseUpdatedAt,
    /** Per entry id, for the entries that look like something already in the note. */
    decisions: z.record(z.string(), z.enum(['skip', 'add', 'replace'])).default({}),
  }),
  z.object({ mode: z.literal('replace'), base_updated_at: baseUpdatedAt }),
]);

export type ExistingNoteChoice = z.infer<typeof existingNoteChoiceSchema>;

export const compareNoteSchema = z.object({
  title: z.string().trim().max(300),
  blocks: noteBlocksSchema,
});

export const saveNoteSchema = z.object({
  summary: z.string().trim().max(2000).default(''),
  importance: z.number().int().min(0).max(3),
  status: z.enum(['draft', 'published']),
  blocks: noteBlocksSchema,
  base_updated_at: baseUpdatedAt.nullable(),
});

export type SaveNoteInput = z.infer<typeof saveNoteSchema>;
