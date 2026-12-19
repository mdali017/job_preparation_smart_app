import { ArticlesRepository } from './articles.repository.js';
import type { NoteBlock } from './articles.schema.js';
import type { ApprovedNoteSection, ArticleDto } from './articles.types.js';

/** Adds a section below what the topic note already has, under its own heading. */
export function mergeNoteBlocks(
  existing: readonly NoteBlock[],
  section: { title: string; blocks: readonly NoteBlock[] }
): NoteBlock[] {
  if (existing.length === 0) return [...section.blocks];
  return [...existing, { type: 'heading', text: section.title, check_note: null }, ...section.blocks];
}

export class ArticlesService {
  constructor(private readonly repository = new ArticlesRepository()) {}

  async publishSection(
    accessToken: string,
    userId: string,
    section: ApprovedNoteSection
  ): Promise<ArticleDto> {
    const existing = await this.repository.findByTopic(accessToken, section.topic_id);
    return this.repository.savePublished(
      accessToken,
      userId,
      {
        topic_id: section.topic_id,
        one_line_summary: existing?.one_line_summary || section.summary || section.title,
        blocks: mergeNoteBlocks(existing?.blocks ?? [], section),
        importance: Math.max(existing?.importance ?? 0, section.importance),
      },
      existing?.id ?? null
    );
  }
}
