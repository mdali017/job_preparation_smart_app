import { z } from 'zod';

export const MAX_QUESTIONS = 200;
export const SECONDS_PER_QUESTION = 36;

const ids = z.array(z.guid()).max(100).default([]);

export const testRequestSchema = z
  .object({
    /** Exams decide the subjects, and their syllabus the shares. */
    exam_ids: ids,
    by_syllabus: z.boolean().default(false),
    subject_ids: ids,
    topic_ids: ids,
    question_count: z
      .number()
      .int()
      .min(1, 'কমপক্ষে ১টি প্রশ্ন দিন')
      .max(MAX_QUESTIONS, 'একটি টেস্টে সর্বোচ্চ ২০০টি প্রশ্ন দেওয়া যাবে'),
    source: z.enum(['all', 'repeated', 'mistakes', 'unseen', 'edition']).default('all'),
    edition_id: z.guid().nullable().default(null),
    difficulty: z.enum(['easy', 'medium', 'hard']).nullable().default(null),
  })
  .superRefine((test, ctx) => {
    const issue = (path: string, message: string) =>
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
    if (test.by_syllabus && test.exam_ids.length === 0) issue('exam_ids', 'একটি পরীক্ষা বেছে নিন');
    if (test.source === 'edition' && !test.edition_id) issue('edition_id', 'কোন পরীক্ষা, বেছে নিন');
  });

export type TestRequest = z.infer<typeof testRequestSchema>;

export const createTestSchema = z.object({
  request: testRequestSchema,
  mode: z.enum(['practice', 'exam']),
  /** `auto` gives 36 seconds per question; null means no time limit. */
  duration: z.union([
    z.literal('auto'),
    z.null(),
    z
      .number()
      .int()
      .min(1, 'সময় কমপক্ষে ১ মিনিট দিন')
      .max(360, 'সময় সর্বোচ্চ ৬ ঘণ্টা দেওয়া যাবে'),
  ]),
  negative_marking: z.union([z.literal(0), z.literal(0.25), z.literal(0.5)]).default(0),
  /** The learner saw that there are fewer questions than asked for. */
  accept_fewer: z.boolean().default(false),
});

export type CreateTestInput = z.infer<typeof createTestSchema>;
