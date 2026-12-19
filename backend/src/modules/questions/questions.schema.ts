import { z } from 'zod';

export const questionStatusSchema = z.enum([
  'draft',
  'in_review',
  'published',
  'reported',
  'archived',
]);

export const questionDifficultySchema = z.enum(['easy', 'medium', 'hard']);
export const questionLanguageSchema = z.enum(['bn', 'en', 'mixed']);
export const optionKeySchema = z.enum(['a', 'b', 'c', 'd']);
export const explanationSourceSchema = z.enum(['manual', 'ai', 'imported']);

export const appearanceInputSchema = z.object({
  exam_id: z.string().uuid().nullable().optional(),
  exam_edition_id: z.string().uuid().nullable().optional(),
  year: z.number().int().min(1971).max(2100).nullable().optional(),
  question_number: z.number().int().min(1).max(500).nullable().optional(),
  source_label: z.string().trim().max(300).nullable().optional(),
  exam_key: z.string().trim().max(300).nullable().optional(),
});

export const saveQuestionSchema = z.object({
  subject_id: z.string().uuid().nullable().optional(),
  topic_id: z.string().uuid().nullable().optional(),
  passage: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v)),
  question_text: z.string().trim().min(1, 'প্রশ্নের লেখা দিন'),
  options: z
    .tuple([z.string().trim(), z.string().trim(), z.string().trim(), z.string().trim()])
    .refine((opts) => opts.every((o) => o.length > 0), {
      message: '৪টি অপশনই পূরণ করতে হবে',
    }),
  correct_option: optionKeySchema.nullable().optional(),
  explanation: z
    .string()
    .trim()
    .nullable()
    .optional()
    .transform((v) => (v === '' ? null : v)),
  explanation_source: explanationSourceSchema.optional(),
  difficulty: questionDifficultySchema.optional(),
  language: questionLanguageSchema.optional(),
  status: questionStatusSchema.default('draft'),
  answer_verified: z.boolean().default(false),
  appearances: z.array(appearanceInputSchema).optional(),
});

export const listQuestionsQuerySchema = z.object({
  search: z.string().trim().optional(),
  examId: z.string().uuid().optional(),
  subjectId: z.string().uuid().optional(),
  topicId: z.string().uuid().optional(),
  status: questionStatusSchema.optional(),
  language: questionLanguageSchema.optional(),
  answerVerified: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  cursorCreatedAt: z.string().optional(),
  cursorId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).default(25),
});
