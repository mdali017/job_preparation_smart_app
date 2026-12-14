import { z } from 'zod';

export const updateProfileSchema = z
  .object({
    full_name: z.string().trim().min(1, 'নাম কমপক্ষে ১ অক্ষরের হতে হবে').max(120).nullable().optional(),
    target_exam: z.string().trim().max(80).nullable().optional(),
    exam_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'সঠিক তারিখ (YYYY-MM-DD) দিন')
      .nullable()
      .optional(),
    daily_goal: z.number().int().min(1).max(100).optional(),
  })
  .strict();
