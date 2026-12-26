import { z } from 'zod';

export const MIN_DAYS = 3;
export const MAX_DAYS = 60;
export const MIN_PER_DAY = 5;
export const MAX_PER_DAY = 30;

const ids = z.array(z.guid()).max(100).default([]);

const planFields = z.object({
  plan_type: z.enum(['one_subject', 'multi_subject', 'topics', 'weak_topics', 'repeated_only']),
  subject_ids: ids,
  topic_ids: ids,
  total_days: z
    .number()
    .int()
    .min(MIN_DAYS, 'কমপক্ষে ৩ দিন দিন')
    .max(MAX_DAYS, 'সর্বোচ্চ ৬০ দিন দেওয়া যাবে'),
  questions_per_day: z
    .number()
    .int()
    .min(MIN_PER_DAY, 'প্রতিদিন কমপক্ষে ৫টি প্রশ্ন দিন')
    .max(MAX_PER_DAY, 'প্রতিদিন সর্বোচ্চ ৩০টি প্রশ্ন দেওয়া যাবে'),
});

function checkSelection(plan: z.infer<typeof planFields>, ctx: z.RefinementCtx): void {
  const issue = (path: string, message: string) =>
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: [path], message });
  if (plan.plan_type === 'one_subject' && plan.subject_ids.length !== 1) {
    issue('subject_ids', 'একটি বিষয় বেছে নিন');
  }
  if (plan.plan_type === 'multi_subject' && plan.subject_ids.length < 2) {
    issue('subject_ids', 'কমপক্ষে দুটি বিষয় বেছে নিন');
  }
  if (plan.plan_type === 'topics' && plan.topic_ids.length === 0) {
    issue('topic_ids', 'কমপক্ষে একটি টপিক বেছে নিন');
  }
}

export const planRequestSchema = planFields.superRefine(checkSelection);
export type PlanRequest = z.infer<typeof planRequestSchema>;

export const createPlanSchema = planFields
  .extend({ allow_repeats: z.boolean().default(false) })
  .superRefine(checkSelection);
export type CreatePlanInput = z.infer<typeof createPlanSchema>;

export const changeStatusSchema = z.object({ status: z.enum(['active', 'paused', 'cancelled']) });
export const planIdSchema = z.guid('অবৈধ আইডি');
