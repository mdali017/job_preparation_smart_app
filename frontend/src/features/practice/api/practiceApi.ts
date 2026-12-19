import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type { OptionKey } from '@/types/database.types';

export interface AnswerResult {
  is_correct: boolean;
  correct_option: OptionKey;
  explanation: string | null;
}

export const practiceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** The server compares the answer; the correct option reaches the browser only after this. */
    submitPracticeAnswer: builder.mutation<
      AnswerResult,
      { questionId: string; option: OptionKey; timeMs: number }
    >({
      async queryFn({ questionId, option, timeMs }) {
        const { data, error } = await createClient().rpc('submit_practice_answer', {
          p_question_id: questionId,
          p_selected_option: option,
          p_time_ms: timeMs,
        });
        const result = data?.[0];
        return result
          ? { data: result }
          : { error: { status: 400, data: error?.message ?? 'উত্তর জমা হয়নি' } };
      },
    }),
  }),
});

export const { useSubmitPracticeAnswerMutation } = practiceApi;
