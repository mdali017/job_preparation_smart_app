import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type { FeedbackItem, MessageCursor, MessagePage, ReportItem } from '../types/feedback.types';

const PAGE_SIZE = 25;
const TOO_MANY = '54000';

const failed = (message: string) => ({ error: { status: 400, data: message } });
const olderThan = (cursor: MessageCursor) =>
  `created_at.lt.${cursor.createdAt},and(created_at.eq.${cursor.createdAt},id.lt.${cursor.id})`;

function toPage<T extends { id: string; created_at: string }>(rows: T[]): MessagePage<T> {
  const items = rows.slice(0, PAGE_SIZE);
  const last = items.at(-1);
  return {
    items,
    nextCursor: rows.length > PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
  };
}

const pages = {
  initialPageParam: null as MessageCursor | null,
  getNextPageParam: (last: MessagePage<unknown>) => last.nextCursor ?? undefined,
};

export const feedbackApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    sendFeedback: builder.mutation<null, { message: string; pageUrl: string }>({
      async queryFn({ message, pageUrl }) {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const userId = data.session?.user.id;
        if (!userId) return { error: { status: 401, data: 'মতামত পাঠাতে আগে লগইন করুন।' } };
        const { error } = await supabase
          .from('feedback')
          .insert({ user_id: userId, page_url: pageUrl, message });
        if (!error) return { data: null };
        return failed(
          error.code === TOO_MANY
            ? 'অনেকগুলো মতামত পাঠিয়েছেন। এক ঘণ্টা পরে আবার দিন।'
            : 'পাঠানো যায়নি। আবার চেষ্টা করুন।'
        );
      },
      invalidatesTags: ['Feedback'],
    }),

    listFeedback: builder.infiniteQuery<MessagePage<FeedbackItem>, void, MessageCursor | null>({
      infiniteQueryOptions: pages,
      async queryFn({ pageParam }) {
        let query = createClient()
          .from('feedback')
          .select('id, page_url, message, created_at')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(PAGE_SIZE + 1);
        if (pageParam) query = query.or(olderThan(pageParam));
        const { data, error } = await query;
        return error ? failed(error.message) : { data: toPage(data) };
      },
      providesTags: ['Feedback'],
    }),

    listReports: builder.infiniteQuery<MessagePage<ReportItem>, void, MessageCursor | null>({
      infiniteQueryOptions: pages,
      async queryFn({ pageParam }) {
        const supabase = createClient();
        let query = supabase
          .from('reports')
          .select('id, question_id, reason, note, created_at')
          .eq('status', 'open')
          .order('created_at', { ascending: false })
          .order('id', { ascending: false })
          .limit(PAGE_SIZE + 1);
        if (pageParam) query = query.or(olderThan(pageParam));
        const reports = await query;
        if (reports.error) return failed(reports.error.message);
        const page = toPage(reports.data);
        const questions = await supabase
          .from('questions')
          .select('id, question_text, options, correct_option')
          .in('id', page.items.map((r) => r.question_id));
        if (questions.error) return failed(questions.error.message);
        const byId = new Map(questions.data.map((q) => [q.id, q]));
        return {
          data: {
            ...page,
            items: page.items.map((r) => ({ ...r, question: byId.get(r.question_id) ?? null })),
          },
        };
      },
      providesTags: ['Reports'],
    }),

    closeReport: builder.mutation<null, { id: string; status: 'resolved' | 'dismissed' }>({
      async queryFn({ id, status }) {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const { error } = await supabase
          .from('reports')
          .update({ status, resolved_by: data.session?.user.id ?? null })
          .eq('id', id);
        return error ? failed(error.message) : { data: null };
      },
      invalidatesTags: ['Reports'],
    }),
  }),
});

export const {
  useSendFeedbackMutation,
  useListFeedbackInfiniteQuery,
  useListReportsInfiniteQuery,
  useCloseReportMutation,
} = feedbackApi;
