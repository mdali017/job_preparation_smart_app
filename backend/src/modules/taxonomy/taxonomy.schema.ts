import { z } from 'zod';

const requiredBanglaName = z
  .string()
  .trim()
  .min(1, 'বাংলা নাম অবশ্যই দিতে হবে')
  .max(150, 'বাংলা নাম ১৫০ অক্ষরের বেশি হতে পারবে না');

const optionalEnglishName = z
  .string()
  .trim()
  .max(150, 'ইংরেজি নাম ১৫০ অক্ষরের বেশি হতে পারবে না')
  .nullable()
  .optional()
  .transform((val) => (val === '' ? null : val));

export const createExamSchema = z.object({
  slug: z.string().trim().min(1).max(80).optional(),
  name_bn: requiredBanglaName,
  name_en: optionalEnglishName,
  description_bn: z.string().trim().max(500).nullable().optional(),
  sort_order: z.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
});

export const updateExamSchema = z.object({
  name_bn: requiredBanglaName.optional(),
  name_en: optionalEnglishName,
  description_bn: z.string().trim().max(500).nullable().optional(),
  sort_order: z.number().int().min(0).max(10000).optional(),
  is_active: z.boolean().optional(),
});

export const createSubjectSchema = z.object({
  slug: z.string().trim().min(1).max(80).optional(),
  name_bn: requiredBanglaName,
  name_en: optionalEnglishName,
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export const updateSubjectSchema = z.object({
  name_bn: requiredBanglaName.optional(),
  name_en: optionalEnglishName,
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export const createTopicSchema = z.object({
  subject_id: z.string().uuid('সঠিক সাবজেক্ট নির্বাচন করুন'),
  parent_id: z.string().uuid().nullable().optional(),
  name_bn: requiredBanglaName,
  name_en: optionalEnglishName,
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export const updateTopicSchema = z.object({
  name_bn: requiredBanglaName.optional(),
  name_en: optionalEnglishName,
  parent_id: z.string().uuid().nullable().optional(),
  sort_order: z.number().int().min(0).max(10000).optional(),
});

export const reorderNodesSchema = z.object({
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        sort_order: z.number().int().min(0).max(10000),
      })
    )
    .min(1, 'রিঅর্ডার করার জন্য কমপক্ষে ১টি আইটেম প্রয়োজন'),
});

export const upsertSyllabusSchema = z.object({
  exam_id: z.string().uuid('সঠিক পরীক্ষা নির্বাচন করুন'),
  subject_id: z.string().uuid('সঠিক সাবজেক্ট নির্বাচন করুন'),
  question_count: z.number().int().min(0, 'প্রশ্ন সংখ্যা ০ বা বেশি হতে হবে').max(500),
  marks: z.number().min(0, 'নম্বর ০ বা বেশি হতে হবে').max(1000),
  sort_order: z.number().int().min(0).max(10000).optional(),
});
