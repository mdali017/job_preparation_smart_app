import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type {
  ArticleDto,
  ArticleListItem,
  ArticleValues,
  DraftSource,
  TopicNoteDto,
} from './articles.types.js';

const LIST_COLUMNS = 'topic_id, one_line_summary, importance, status, updated_at';
const ARTICLE_COLUMNS = `id, blocks, ${LIST_COLUMNS}`;
const UNIQUE_VIOLATION = '23505';

export const noteChangedError = () =>
  new AppError(
    'এর মধ্যে অন্য কেউ এই টপিকের নোট বদলেছেন। পাতাটি আবার খুলে মিলিয়ে নিন।',
    409,
    'CONFLICT'
  );

function publishStamp(status: ArticleValues['status'], userId: string) {
  return status === 'published'
    ? { published_by: userId, published_at: new Date().toISOString() }
    : {};
}

export class ArticlesRepository {
  async getTopic(accessToken: string, topicId: string): Promise<TopicNoteDto['topic']> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('topics')
      .select('id, name_bn')
      .eq('id', topicId)
      .maybeSingle();
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    if (!data) throw new AppError('টপিকটি পাওয়া যায়নি', 404, 'NOT_FOUND');
    return data;
  }

  /** Published questions of the topic, the ones asked most often first. */
  async listDraftSources(accessToken: string, topicId: string): Promise<DraftSource[]> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('questions')
      .select('question_text, options, correct_option, explanation, question_appearances(id)')
      .eq('topic_id', topicId)
      .eq('status', 'published')
      .eq('answer_verified', true)
      .limit(300);
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    return (data ?? [])
      .map((q) => ({
        question_text: q.question_text as string,
        answer: (q.options as string[])['abcd'.indexOf(q.correct_option as string)] ?? '',
        explanation: q.explanation as string | null,
        exam_count: (q.question_appearances as unknown[]).length,
      }))
      .sort((a, b) => b.exam_count - a.exam_count);
  }

  /** There is at most one note per topic, so the list is as short as the topic tree. */
  async list(accessToken: string): Promise<ArticleListItem[]> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('articles')
      .select(LIST_COLUMNS)
      .order('updated_at', { ascending: false })
      .limit(1000);
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    return data as ArticleListItem[];
  }

  async findByTopic(accessToken: string, topicId: string): Promise<ArticleDto | null> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('articles')
      .select(ARTICLE_COLUMNS)
      .eq('topic_id', topicId)
      .maybeSingle();
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    return data as ArticleDto | null;
  }

  async create(
    accessToken: string,
    userId: string,
    topicId: string,
    values: ArticleValues
  ): Promise<ArticleDto> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('articles')
      .insert({
        ...values,
        ...publishStamp(values.status, userId),
        topic_id: topicId,
        body: '',
        created_by: userId,
      })
      .select(ARTICLE_COLUMNS)
      .single();
    // Someone else started this topic's note a moment earlier.
    if (error?.code === UNIQUE_VIOLATION) throw noteChangedError();
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    return data as ArticleDto;
  }

  /** Writes only over the version the editor was looking at, so no one's work is lost. */
  async update(
    accessToken: string,
    userId: string,
    articleId: string,
    baseUpdatedAt: string,
    values: ArticleValues
  ): Promise<ArticleDto> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('articles')
      .update({ ...values, ...publishStamp(values.status, userId) })
      .eq('id', articleId)
      .eq('updated_at', baseUpdatedAt)
      .select(ARTICLE_COLUMNS)
      .maybeSingle();
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    if (!data) throw noteChangedError();
    return data as ArticleDto;
  }
}
