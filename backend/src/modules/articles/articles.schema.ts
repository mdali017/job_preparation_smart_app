import { z } from 'zod';

const text = z.string().trim().min(1).max(2000);
const optionalText = z
  .string()
  .trim()
  .max(2000)
  .nullish()
  .transform((v) => (v ? v : null));

/** A doubt the AI (or an editor) raised. Publishing is blocked while one is left. */
const checkNote = optionalText;

/**
 * Typed building blocks of a topic note. Learner screens render each type with its own
 * mobile-first component, so notes never depend on the layout of the source page.
 */
export const noteBlockSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('heading'), text, check_note: checkNote }),
  z.object({
    type: z.literal('facts'),
    title: optionalText,
    items: z.array(z.object({ label: text, value: text })).min(1).max(60),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('bullets'),
    title: optionalText,
    items: z.array(text).min(1).max(60),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('timeline'),
    title: optionalText,
    items: z
      .array(z.object({ when: text, title: text, detail: optionalText }))
      .min(1)
      .max(60),
    check_note: checkNote,
  }),
  z.object({
    type: z.literal('table'),
    title: optionalText,
    columns: z.array(z.string().trim().max(300)).min(2).max(6),
    rows: z.array(z.array(z.string().trim().max(1000))).min(1).max(60),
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

export const noteBlocksSchema = z.array(noteBlockSchema).max(80);

export type NoteBlock = z.infer<typeof noteBlockSchema>;
