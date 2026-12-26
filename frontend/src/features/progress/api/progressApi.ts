import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type { ProgressReport } from '../types/progress.types';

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
  }),
});

export const { useGetProgressQuery } = progressApi;
