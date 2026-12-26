import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type { DayActivity, LearnerTotals, ProgressReport } from '../types/progress.types';

export const progressApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getProgress: builder.query<ProgressReport, void>({
      async queryFn() {
        const { data } = await createClient().rpc('progress_report', {});
        return data
          ? { data }
          : { error: { status: 400, data: 'অগ্রগতি লোড করা যায়নি। আবার চেষ্টা করুন।' } };
      },
      providesTags: ['Progress'],
      keepUnusedDataFor: 0,
    }),
    getDailyActivity: builder.query<DayActivity[], void>({
      async queryFn() {
        const { data } = await createClient().rpc('daily_activity', {});
        return data ? { data } : { error: { status: 400, data: 'গ্রাফটি লোড করা যায়নি।' } };
      },
      providesTags: ['Progress'],
      keepUnusedDataFor: 0,
    }),
    getLearnerTotals: builder.query<LearnerTotals, void>({
      async queryFn() {
        const { data } = await createClient().rpc('learner_totals', {});
        return data ? { data } : { error: { status: 400, data: 'হিসাব লোড করা যায়নি।' } };
      },
      providesTags: ['Progress'],
      // Every answer changes it, so each visit counts again.
      keepUnusedDataFor: 0,
    }),
  }),
});

export const { useGetDailyActivityQuery, useGetLearnerTotalsQuery, useGetProgressQuery } =
  progressApi;
