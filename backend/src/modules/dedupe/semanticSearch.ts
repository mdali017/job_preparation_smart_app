import type { SupabaseClient } from '@supabase/supabase-js';
import { embedTexts, MAX_EMBEDDING_BATCH } from '../../core/ai/embeddingClient.js';
import { isGeminiConfigured } from '../../core/ai/geminiClient.js';
import { logger } from '../../core/logger/logger.js';
import { DedupeRepository } from './dedupe.repository.js';
import { embeddingText, judgeSemantic } from './dedupe.rules.js';
import type { ComparableQuestion, SemanticFinding } from './dedupe.types.js';

/** Finds questions with the same meaning while an import is being stored. */
export interface SemanticSearch {
  /** One finding per question, or an empty list when meaning cannot be compared now. */
  lookup(questions: readonly ComparableQuestion[]): Promise<SemanticFinding[]>;
  remember(questionId: string, finding: SemanticFinding): Promise<void>;
}

export const noSemanticIndex: SemanticSearch = {
  lookup: async () => [],
  remember: async () => undefined,
};

function warn(message: string, error: unknown): void {
  logger.warn(message, { error: error instanceof Error ? error.message : String(error) });
}

type Embed = (texts: readonly string[]) => Promise<number[][]>;

/**
 * An import never fails because of this: without an embedding the wording check still
 * runs, and the embedding worker catches up later.
 */
export class GeminiSemanticSearch implements SemanticSearch {
  constructor(
    private readonly repository: DedupeRepository,
    private readonly embed: Embed = embedTexts
  ) {}

  async lookup(questions: readonly ComparableQuestion[]): Promise<SemanticFinding[]> {
    if (questions.length === 0) return [];
    try {
      const thresholds = await this.repository.getThresholds();
      const findings: SemanticFinding[] = [];
      for (let start = 0; start < questions.length; start += MAX_EMBEDDING_BATCH) {
        const batch = questions.slice(start, start + MAX_EMBEDDING_BATCH);
        const embeddings = await this.embed(batch.map(embeddingText));
        findings.push(
          ...(await Promise.all(
            batch.map(async (question, index) => {
              const embedding = embeddings[index]!;
              const similar = await this.repository.findSimilar(
                embedding,
                thresholds.related_threshold
              );
              return { embedding, ...judgeSemantic(question, similar, thresholds) };
            })
          ))
        );
      }
      return findings;
    } catch (error) {
      warn('Semantic duplicate check skipped', error);
      return [];
    }
  }

  async remember(questionId: string, finding: SemanticFinding): Promise<void> {
    try {
      await this.repository.saveEmbedding(questionId, finding.embedding);
      await this.repository.addRelations(questionId, finding.related);
    } catch (error) {
      warn('Embedding not saved', error);
    }
  }
}

export function createSemanticSearch(db: SupabaseClient): SemanticSearch {
  return isGeminiConfigured() ? new GeminiSemanticSearch(new DedupeRepository(db)) : noSemanticIndex;
}

/**
 * Embeds questions that have none yet (typed by hand, edited, or stored while Gemini was
 * unavailable) and queues what looks like a duplicate. Returns how many were done.
 */
export async function indexMissingQuestions(
  repository: DedupeRepository,
  limit = MAX_EMBEDDING_BATCH,
  embed: Embed = embedTexts
): Promise<number> {
  const questions = await repository.listWithoutEmbedding(Math.min(limit, MAX_EMBEDDING_BATCH));
  if (questions.length === 0) return 0;
  const [thresholds, embeddings] = await Promise.all([
    repository.getThresholds(),
    embed(questions.map(embeddingText)),
  ]);

  // In turn, so two new copies of one question find each other.
  for (const [index, question] of questions.entries()) {
    const embedding = embeddings[index]!;
    const similar = await repository.findSimilar(
      embedding,
      thresholds.related_threshold,
      question.id
    );
    const { verdict, related } = judgeSemantic(question, similar, thresholds);
    await repository.addRelations(question.id, related);
    if (verdict.kind !== 'new') {
      // Never merged here: these rows may already be in use, so an editor decides.
      const compared = await repository.listComparedWith(question.id);
      if (!compared.has(verdict.candidate.id)) {
        await repository.insertPending(question.id, verdict.candidate);
      }
    }
    await repository.saveEmbedding(question.id, embedding);
  }
  return questions.length;
}
