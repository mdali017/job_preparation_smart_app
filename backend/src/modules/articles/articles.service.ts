import { GeminiError, writeWithGemini } from '../../core/ai/geminiClient.js';
import type { Actor } from '../../core/http/actorHandler.js';
import { AppError } from '../../core/errors/AppError.js';
import { ArticlesRepository, noteChangedError } from './articles.repository.js';
import type { ExistingNoteChoice, NoteBlock, SaveNoteInput } from './articles.schema.js';
import type {
  ApprovedNoteSection,
  ArticleDto,
  ArticleListItem,
  NoteComparisonDto,
  NoteDraftDto,
  TopicNoteDto,
} from './articles.types.js';
import { compareNotes, findUndecided, mergeNotes, startNote } from './noteComparison.js';
import { buildDraftPrompt, MAX_DRAFT_SOURCES, parseDraft } from './noteDraft.js';

/** Learners must never see an empty note or a fact nobody has checked. */
export function assertPublishable(blocks: readonly NoteBlock[]): void {
  if (!blocks.some((block) => block.type !== 'heading')) {
    throw new AppError('নোটটি খালি।', 400, 'BAD_REQUEST');
  }
  if (blocks.some((block) => block.check_note)) {
    throw new AppError('"যাচাই করুন" চিহ্নিত তথ্যগুলো আগে ঠিক করুন।', 400, 'BAD_REQUEST');
  }
}

export class ArticlesService {
  constructor(
    private readonly repository = new ArticlesRepository(),
    private readonly write: typeof writeWithGemini = writeWithGemini
  ) {}

  list(actor: Actor): Promise<ArticleListItem[]> {
    return this.repository.list(actor.accessToken);
  }

  async getTopicNote(actor: Actor, topicId: string): Promise<TopicNoteDto> {
    const [topic, article] = await Promise.all([
      this.repository.getTopic(actor.accessToken, topicId),
      this.repository.findByTopic(actor.accessToken, topicId),
    ]);
    return { topic, article };
  }

  /** Saves a whole note as the admin wrote it. */
  async save(actor: Actor, topicId: string, input: SaveNoteInput): Promise<ArticleDto> {
    if (input.status === 'published') assertPublishable(input.blocks);
    const { article } = await this.getTopicNote(actor, topicId);
    const values = {
      one_line_summary: input.summary,
      blocks: input.blocks,
      importance: input.importance,
      status: input.status,
    };
    if (!article) {
      return this.repository.create(actor.accessToken, actor.userId, topicId, values);
    }
    // The admin started on an empty page, but a note exists now: never overwrite it unseen.
    if (!input.base_updated_at) throw noteChangedError();
    return this.repository.update(
      actor.accessToken,
      actor.userId,
      article.id,
      input.base_updated_at,
      values
    );
  }

  /** Writes a draft from the topic's published questions. Nothing is stored here. */
  async draft(actor: Actor, topicId: string): Promise<NoteDraftDto> {
    const [{ topic }, all] = await Promise.all([
      this.getTopicNote(actor, topicId),
      this.repository.listDraftSources(actor.accessToken, topicId),
    ]);
    const sources = all.slice(0, MAX_DRAFT_SOURCES);
    if (sources.length === 0) {
      throw new AppError(
        'এই টপিকে এখনো কোনো প্রকাশিত প্রশ্ন নেই, তাই খসড়া লেখার মতো তথ্য নেই।',
        400,
        'BAD_REQUEST'
      );
    }
    try {
      const { text } = await this.write(buildDraftPrompt(topic.name_bn, sources));
      return { ...parseDraft(text, sources.length), question_count: sources.length };
    } catch (error) {
      if (error instanceof GeminiError) {
        throw new AppError(error.message, 503, 'SERVICE_UNAVAILABLE');
      }
      throw error;
    }
  }

  /** Tells which parts of a section the topic's note already has. */
  async compare(
    actor: Actor,
    topicId: string,
    section: { title: string; blocks: NoteBlock[] }
  ): Promise<NoteComparisonDto> {
    const { topic, article } = await this.getTopicNote(actor, topicId);
    if (!article || article.blocks.length === 0) return { existing: null, entries: [] };
    return {
      existing: article,
      entries: compareNotes({ title: topic.name_bn, blocks: article.blocks }, section),
    };
  }

  /** Publishes a reviewed section: starts the topic's note, adds to it, or takes its place. */
  async publishSection(
    actor: Actor,
    section: ApprovedNoteSection,
    choice: ExistingNoteChoice | null
  ): Promise<ArticleDto> {
    const { topic, article } = await this.getTopicNote(actor, section.topic_id);
    const fresh = {
      one_line_summary: section.summary || section.title,
      blocks: startNote(topic.name_bn, section),
      importance: section.importance,
      status: 'published' as const,
    };
    if (!article) {
      assertPublishable(fresh.blocks);
      return this.repository.create(actor.accessToken, actor.userId, section.topic_id, fresh);
    }

    const write = (baseUpdatedAt: string, values: typeof fresh) => {
      assertPublishable(values.blocks);
      return this.repository.update(
        actor.accessToken,
        actor.userId,
        article.id,
        baseUpdatedAt,
        values
      );
    };
    if (article.blocks.length === 0) return write(article.updated_at, fresh);
    if (!choice) {
      throw new AppError(
        'এই টপিকে আগে থেকেই নোট আছে। আগে মিলিয়ে দেখে ঠিক করুন কী যোগ হবে।',
        409,
        'CONFLICT'
      );
    }
    if (choice.mode === 'replace') return write(choice.base_updated_at, fresh);

    const existing = { title: topic.name_bn, blocks: article.blocks };
    if (findUndecided(compareNotes(existing, section), choice.decisions).length > 0) {
      throw new AppError('আগের নোটের সাথে মিলে যাওয়া তথ্যগুলো আগে ঠিক করুন।', 409, 'CONFLICT');
    }
    return write(choice.base_updated_at, {
      one_line_summary: article.one_line_summary || fresh.one_line_summary,
      blocks: mergeNotes(existing, section, choice.decisions),
      importance: Math.max(article.importance, section.importance),
      status: 'published',
    });
  }
}
