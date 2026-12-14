import { describe, expect, it } from 'vitest';
import { updateProfileSchema } from './auth.schema.js';

describe('updateProfileSchema', () => {
  it('accepts valid learner onboarding fields', () => {
    const parsed = updateProfileSchema.parse({
      full_name: 'মোহাম্মদ আলী',
      target_exam: 'bcs',
      exam_date: '2027-03-15',
      daily_goal: 20,
    });
    expect(parsed.daily_goal).toBe(20);
  });

  it('rejects attempts to pass role in strict profile update payload', () => {
    const result = updateProfileSchema.safeParse({
      full_name: 'Test User',
      role: 'admin',
    });
    expect(result.success).toBe(false);
  });

  it('rejects out-of-range daily_goal', () => {
    const result = updateProfileSchema.safeParse({ daily_goal: 0 });
    expect(result.success).toBe(false);
  });
});
