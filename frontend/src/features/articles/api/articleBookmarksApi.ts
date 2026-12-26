import { createClient } from '@/lib/supabase/client';
import { baseApi } from '@/store/baseApi';

const UNIQUE_VIOLATION = '23505';

export const articleBookmarksApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    /** Which of these topics have a note learners can open. */
    getPublishedTopics: builder.query<string[], string[]>({
      async queryFn(topicIds) {
        const { data, error } = await createClient()
          .from('articles')
          .select('topic_id')
          .eq('status', 'published')
          .in('topic_id', topicIds);
        return error
          ? { error: { status: 400, data: error.message } }
          : { data: data.map((row) => row.topic_id) };
      },
      providesTags: ['Articles'],
    }),

    getArticleBookmarks: builder.query<string[], void>({
      async queryFn() {
        const { data, error } = await createClient()
          .from('article_bookmarks')
          .select('article_id')
          .order('created_at', { ascending: false })
          .limit(500);
        return error
          ? { error: { status: 400, data: error.message } }
          : { data: data.map((row) => row.article_id) };
      },
      providesTags: ['ArticleBookmarks'],
    }),

    setArticleBookmark: builder.mutation<null, { articleId: string; saved: boolean }>({
      async queryFn({ articleId, saved }) {
        const supabase = createClient();
        const { data } = await supabase.auth.getSession();
        const userId = data.session?.user.id;
        if (!userId) return { error: { status: 401, data: 'অনুগ্রহ করে লগইন করুন।' } };
        const table = supabase.from('article_bookmarks');
        const { error } = saved
          ? await table.insert({ user_id: userId, article_id: articleId })
          : await table.delete().eq('user_id', userId).eq('article_id', articleId);
        return error && error.code !== UNIQUE_VIOLATION
          ? { error: { status: 400, data: error.message } }
          : { data: null };
      },
      async onQueryStarted({ articleId, saved }, { dispatch, queryFulfilled }) {
        const change = dispatch(
          articleBookmarksApi.util.updateQueryData('getArticleBookmarks', undefined, (ids) =>
            saved ? [articleId, ...ids] : ids.filter((id) => id !== articleId)
          )
        );
        await queryFulfilled.catch(() => change.undo());
      },
    }),
  }),
});

export const {
  useGetPublishedTopicsQuery,
  useGetArticleBookmarksQuery,
  useSetArticleBookmarkMutation,
} = articleBookmarksApi;
