import { backendQuery } from '@/lib/backendQuery';
import type { QueuedAnswer } from '@/lib/db/answerQueue';
import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type {
  CreateTestPayload,
  TestListItem,
  TestPreview,
  TestQuestion,
  TestRequest,
  TestState,
} from '../types/tests.types';
import type { SendResult } from '../utils/answerSync';

const LIST_LIMIT = 50;

const failed = (message: string | undefined, fallback: string) => ({
  error: { status: 400, data: message ?? fallback },
});

/** Sends answers straight to the database function; timing needs the raw round trip. */
export async function saveTestAnswers(
  testId: string,
  answers: readonly QueuedAnswer[],
  tabSwitches: number
): Promise<{ result: SendResult; serverNow: string | null }> {
  const { data, error } = await createClient().rpc('save_test_answers', {
    p_test_id: testId,
    p_answers: answers.map(({ question_id, option, marked, at }) => ({
      question_id,
      option,
      marked,
      at,
    })),
    p_tab_switches: tabSwitches,
  });
  if (error || !data) return { result: 'failed', serverNow: null };
  return { result: data.over ? 'over' : 'ok', serverNow: data.server_now };
}

export const testsApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    previewTest: builder.query<TestPreview, TestRequest>({
      queryFn: (body) => backendQuery<TestPreview>('/tests/preview', { method: 'POST', body }),
      keepUnusedDataFor: 30,
    }),

    createTest: builder.mutation<{ id: string }, CreateTestPayload>({
      queryFn: (body) => backendQuery<{ id: string }>('/tests', { method: 'POST', body }),
      invalidatesTags: ['Tests'],
    }),

    createMistakesTest: builder.mutation<{ id: string }, string>({
      async queryFn(testId) {
        const { data, error } = await createClient().rpc('create_mistakes_test', {
          p_test_id: testId,
        });
        return data ? { data: { id: data } } : failed(error?.message, 'টেস্ট বানানো যায়নি।');
      },
      invalidatesTags: ['Tests'],
    }),

    listTests: builder.query<TestListItem[], void>({
      async queryFn() {
        const supabase = createClient();
        const tests = await supabase
          .from('tests')
          .select('id, title, mode, status, total_questions, created_at')
          .order('created_at', { ascending: false })
          .limit(LIST_LIMIT);
        if (tests.error) return failed(tests.error.message, 'টেস্টগুলো লোড করা যায়নি।');
        const results = await supabase
          .from('test_results')
          .select('test_id, final_score')
          .in('test_id', tests.data.map((t) => t.id));
        const scores = new Map((results.data ?? []).map((r) => [r.test_id, r.final_score]));
        return {
          data: tests.data.map((t) => ({ ...t, final_score: scores.get(t.id) ?? null })),
        };
      },
      providesTags: ['Tests'],
    }),

    getTestState: builder.query<TestState, string>({
      async queryFn(testId) {
        const { data, error } = await createClient().rpc('get_test_state', { p_test_id: testId });
        return data ? { data } : failed(error?.message, 'টেস্টটি পাওয়া যায়নি।');
      },
      // Another device may have moved the test on.
      keepUnusedDataFor: 0,
    }),

    getTestQuestions: builder.query<TestQuestion[], { testId: string; numbers: number[] }>({
      async queryFn({ testId, numbers }) {
        const { data, error } = await createClient().rpc('get_test_questions', {
          p_test_id: testId,
          p_numbers: numbers,
        });
        return error ? failed(error.message, 'প্রশ্নগুলো লোড করা যায়নি।') : { data };
      },
      keepUnusedDataFor: 3600,
    }),

    submitTest: builder.mutation<null, string>({
      async queryFn(testId) {
        const { error } = await createClient().rpc('submit_test', { p_test_id: testId });
        return error ? failed(error.message, 'জমা দেওয়া যায়নি।') : { data: null };
      },
      invalidatesTags: ['Tests', 'Progress'],
    }),
  }),
});

export const {
  usePreviewTestQuery,
  useCreateTestMutation,
  useCreateMistakesTestMutation,
  useListTestsQuery,
  useGetTestStateQuery,
  useGetTestQuestionsQuery,
  useSubmitTestMutation,
} = testsApi;
