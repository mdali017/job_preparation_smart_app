import { loadExamHistory } from '@/lib/examHistory';
import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';
import type { ExplanationSource, OptionKey } from '@/types/database.types';
import type {
  LearnerQuestion,
  PracticeCursor,
  PracticeFilter,
  PracticePage,
  PracticeTaxonomy,
  ReportReason,
} from '../types/practice.types';

const PAGE_SIZE = 10;
const MAX_BOOKMARKS = 1000;
const UNIQUE_VIOLATION = '23505';

/** Refusals of `submit_practice_answer` that trying again will not solve. */
const REFUSED: Record<string, string> = {
  '55000': 'এই প্রশ্নটি আপনার চলমান পরীক্ষায় আছে। পরীক্ষা শেষ করে আবার দিন।',
  '54000': 'আজ অনেক বেশি উত্তর দিয়েছেন। কাল আবার শুরু করুন।',
};

export interface AnswerResult {
  is_correct: boolean;
  correct_option: OptionKey;
  explanation: string | null;
  explanation_source: ExplanationSource;
}

export interface AnswerInput {
  questionId: string;
  option: OptionKey;
  timeMs: number;
  source: 'practice' | 'daily_task';
  /** The task, or one try of a practice card. A second answer with the same id is ignored. */
  sessionId: string;
}

/** The database's own words are for developers; learners get a sentence they can act on. */
const failed = (message: string) => ({ error: { status: 400, data: message } });

async function currentUserId(): Promise<string | null> {
  const { data } = await createClient().auth.getSession();
  return data.session?.user.id ?? null;
}
const SIGNED_OUT = { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন।' } };

export const practiceApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    getPracticeTaxonomy: builder.query<PracticeTaxonomy, void>({
      async queryFn() {
        const supabase = createClient();
        const [exams, syllabi, subjects, topics, counts] = await Promise.all([
          supabase
            .from('exams')
            .select('id, slug, name_bn')
            .eq('is_active', true)
            .order('sort_order', { ascending: true }),
          supabase.from('exam_syllabi').select('exam_id, subject_id'),
          supabase.from('subjects').select('id, name_bn').order('sort_order', { ascending: true }),
          supabase
            .from('topics')
            .select('id, subject_id, parent_id, name_bn')
            .order('sort_order', { ascending: true }),
          supabase.rpc('practice_counts', {}),
        ]);
        const error =
          exams.error ?? syllabi.error ?? subjects.error ?? topics.error ?? counts.error;
        if (error) return failed('বিষয়গুলো লোড করা যায়নি।');
        return {
          data: {
            exams: (exams.data ?? []).map(({ id, slug, name_bn }) => ({
              id,
              slug,
              name_bn,
              subject_ids: (syllabi.data ?? [])
                .filter((s) => s.exam_id === id)
                .map((s) => s.subject_id),
            })),
            subjects: subjects.data ?? [],
            topics: topics.data ?? [],
            counts: Object.fromEntries(
              (counts.data ?? []).map((row) => [row.topic_id, row.question_count])
            ),
          },
        };
      },
      providesTags: ['Practice', 'Taxonomy'],
      keepUnusedDataFor: 600,
    }),

    /** Apart from the taxonomy, which is kept for minutes while this changes with every answer. */
    getTopicCoverage: builder.query<Record<string, number>, void>({
      async queryFn() {
        const { data, error } = await createClient().rpc('topic_coverage', {});
        return error
          ? failed('হিসাব লোড করা যায়নি।')
          : { data: Object.fromEntries(data.map((row) => [row.topic_id, row.answered])) };
      },
      keepUnusedDataFor: 0,
    }),

    listPracticeQuestions: builder.infiniteQuery<
      PracticePage,
      { topicId: string; filter: PracticeFilter },
      PracticeCursor | null
    >({
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last) => last.nextCursor ?? undefined,
      },
      async queryFn({ queryArg, pageParam }) {
        const supabase = createClient();
        const { data, error } = await supabase.rpc('list_practice_questions', {
          p_topic_id: queryArg.topicId,
          p_filter: queryArg.filter,
          p_after_created_at: pageParam?.createdAt ?? null,
          p_after_id: pageParam?.id ?? null,
          p_limit: PAGE_SIZE + 1,
        });
        if (error) return failed('প্রশ্নগুলো লোড করা যায়নি।');
        const rows = data.slice(0, PAGE_SIZE);
        const last = rows.at(-1);
        const history = await loadExamHistory(supabase, rows.map((q) => q.id));
        return {
          data: {
            items: rows.map(({ id, passage, question_text, options }) => ({
              id,
              passage,
              question_text,
              options,
              exams: history.get(id) ?? [],
            })),
            nextCursor:
              data.length > PAGE_SIZE && last ? { createdAt: last.created_at, id: last.id } : null,
          },
        };
      },
      // "Only my mistakes" changes with every answer, so a list is never reused later.
      keepUnusedDataFor: 0,
    }),

    /** In the given order. Questions withdrawn since then are left out. */
    getLearnerQuestions: builder.query<
      Array<LearnerQuestion & { topic_id: string | null }>,
      string[]
    >({
      async queryFn(ids) {
        const supabase = createClient();
        const [prompts, history] = await Promise.all([
          supabase
            .from('learner_question_prompts')
            .select('id, topic_id, passage, question_text, options')
            .in('id', ids),
          loadExamHistory(supabase, ids),
        ]);
        if (prompts.error) return failed('প্রশ্নগুলো লোড করা যায়নি।');
        const byId = new Map(prompts.data.map((p) => [p.id, p]));
        return {
          data: ids.flatMap((id) => {
            const prompt = byId.get(id);
            return prompt ? [{ ...prompt, exams: history.get(id) ?? [] }] : [];
          }),
        };
      },
    }),

    getRelatedQuestions: builder.query<Array<{ id: string; question_text: string }>, string>({
      async queryFn(questionId) {
        const supabase = createClient();
        const relations = await supabase
          .from('question_relations')
          .select('question_id, related_id')
          .or(`question_id.eq.${questionId},related_id.eq.${questionId}`)
          .order('similarity', { ascending: false })
          .limit(5);
        if (relations.error) return failed('লোড করা যায়নি।');
        const ids = relations.data.map((r) =>
          r.question_id === questionId ? r.related_id : r.question_id
        );
        if (ids.length === 0) return { data: [] };
        const { data, error } = await supabase
          .from('learner_question_prompts')
          .select('id, question_text')
          .in('id', ids);
        return error ? failed('লোড করা যায়নি।') : { data };
      },
    }),

    /** The server compares the answer; the correct option reaches the browser only after this. */
    submitPracticeAnswer: builder.mutation<AnswerResult, AnswerInput>({
      async queryFn({ questionId, option, timeMs, source, sessionId }) {
        const { data, error } = await createClient().rpc('submit_practice_answer', {
          p_question_id: questionId,
          p_selected_option: option,
          p_time_ms: Math.round(timeMs),
          p_source: source,
          p_source_ref_id: sessionId,
        });
        const result = data?.[0];
        if (result) return { data: result };
        return failed(
          REFUSED[error?.code ?? ''] ?? 'উত্তর জমা হয়নি। ইন্টারনেট দেখে আবার চাপ দিন।'
        );
      },
    }),

    getBookmarks: builder.query<string[], void>({
      async queryFn() {
        const { data, error } = await createClient()
          .from('bookmarks')
          .select('question_id')
          .order('created_at', { ascending: false })
          .limit(MAX_BOOKMARKS);
        return error
          ? failed('বুকমার্ক লোড করা যায়নি।')
          : { data: data.map((row) => row.question_id) };
      },
      providesTags: ['Bookmarks'],
    }),

    setBookmark: builder.mutation<null, { questionId: string; saved: boolean }>({
      async queryFn({ questionId, saved }) {
        const userId = await currentUserId();
        if (!userId) return SIGNED_OUT;
        const table = createClient().from('bookmarks');
        const { error } = saved
          ? await table.insert({ user_id: userId, question_id: questionId })
          : await table.delete().eq('user_id', userId).eq('question_id', questionId);
        // Already saved from another tab is what the learner wanted anyway.
        return error && error.code !== UNIQUE_VIOLATION
          ? failed('বুকমার্ক করা যায়নি।')
          : { data: null };
      },
      async onQueryStarted({ questionId, saved }, { dispatch, queryFulfilled }) {
        const change = dispatch(
          practiceApi.util.updateQueryData('getBookmarks', undefined, (ids) =>
            saved ? [questionId, ...ids] : ids.filter((id) => id !== questionId)
          )
        );
        await queryFulfilled.catch(() => change.undo());
      },
    }),

    reportQuestion: builder.mutation<
      null,
      { questionId: string; reason: ReportReason; note: string }
    >({
      async queryFn({ questionId, reason, note }) {
        const userId = await currentUserId();
        if (!userId) return SIGNED_OUT;
        const { error } = await createClient()
          .from('reports')
          .insert({ user_id: userId, question_id: questionId, reason, note: note.trim() || null });
        return error ? failed('রিপোর্ট পাঠানো যায়নি।') : { data: null };
      },
    }),
  }),
});

export const {
  useGetPracticeTaxonomyQuery,
  useGetTopicCoverageQuery,
  useListPracticeQuestionsInfiniteQuery,
  useGetLearnerQuestionsQuery,
  useGetRelatedQuestionsQuery,
  useSubmitPracticeAnswerMutation,
  useGetBookmarksQuery,
  useSetBookmarkMutation,
  useReportQuestionMutation,
} = practiceApi;
