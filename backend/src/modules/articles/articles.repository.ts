import { createUserSupabaseClient } from '../../core/database/supabaseClient.js';
import { AppError } from '../../core/errors/AppError.js';
import type { NoteBlock } from './articles.schema.js';
import type { ArticleDto } from './articles.types.js';

const ARTICLE_COLUMNS = 'id, topic_id, one_line_summary, blocks, importance, status';

export class ArticlesRepository {
  async findByTopic(accessToken: string, topicId: string): Promise<ArticleDto | null> {
    const { data, error } = await createUserSupabaseClient(accessToken)
      .from('articles')
      .select(ARTICLE_COLUMNS)
      .eq('topic_id', topicId)
      .maybeSingle();
    if (error) throw new AppError(error.message, 400, 'BAD_REQUEST');
    return data as ArticleDto | null;
  }

  async savePublished(
    accessToken: string,
    userId: string,
    input: { topic_id: string; one_line_summary: string; blocks: NoteBlock[]; importance: number },
    existingId: string | null
  ): Promise<ArticleDto> {
    const client = createUserSupabaseClient(accessToken);
    const values = {
      one_line_summary: input.one_line_summary,
      blocks: input.blocks,
      importance: input.importance,
      status: 'published',
      published_by: userId,
      published_at: new Date().toISOString(),
    };
    const query = existingId
      ? client.from('articles').update(values).eq('id', existingId)
      : client
          .from('articles')
          .insert({ ...values, topic_id: input.topic_id, body: '', created_by: userId });

    const { data, error } = await query.select(ARTICLE_COLUMNS).single();
    if (error || !data) {
      throw new AppError(error?.message ?? 'নোট প্রকাশ করা যায়নি', 400, 'BAD_REQUEST');
    }
    return data as ArticleDto;
  }
}
