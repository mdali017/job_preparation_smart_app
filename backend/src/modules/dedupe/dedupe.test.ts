import { describe, expect, it, vi } from 'vitest';
import type { DedupeRepository } from './dedupe.repository.js';
import { embeddingText, judgeSemantic } from './dedupe.rules.js';
import type { SimilarQuestion } from './dedupe.types.js';
import { GeminiSemanticSearch, indexMissingQuestions } from './semanticSearch.js';

const thresholds = { auto_link_threshold: 0.95, related_threshold: 0.85 };
const incoming = {
  question_text: 'কত সালে রবীন্দ্রনাথ ঠাকুর নোবেল পান?',
  options: ['১৯১১', '১৯১৩', '১৯১৫', '১৯২১'],
  correct_option: 'b' as const,
};
const similar = (over: Partial<SimilarQuestion> = {}): SimilarQuestion => ({
  id: 'old',
  question_text: 'রবীন্দ্রনাথ ঠাকুর কত সালে নোবেল পুরস্কার পান?',
  options: ['১৯১৩', '১৯১১', '১৯২১', '১৯১৫'],
  correct_option: 'a',
  similarity: 0.97,
  ...over,
});

describe('judgeSemantic', () => {
  it('links the same question even when its options are in another order', () => {
    expect(judgeSemantic(incoming, [similar()], thresholds).verdict.kind).toBe('link');
  });

  it.each([
    ['another answer', { correct_option: 'b' as const }],
    ['other options', { options: ['১৯১৩', '১৯১০', '১৯০৯', '১৯০৮'] }],
    ['no known answer', { correct_option: null }],
  ])('leaves it to an editor: %s', (_name, over) => {
    expect(judgeSemantic(incoming, [similar(over)], thresholds).verdict.kind).toBe('review');
  });

  it('calls it related between the two thresholds, and new below them', () => {
    const related = judgeSemantic(incoming, [similar({ similarity: 0.9 })], thresholds);
    expect(related.verdict.kind).toBe('new');
    expect(related.related.map((r) => r.id)).toEqual(['old']);
    const unrelated = judgeSemantic(incoming, [similar({ similarity: 0.7 })], thresholds);
    expect(unrelated).toEqual({ verdict: { kind: 'new' }, related: [] });
  });

  it('follows changed thresholds', () => {
    const strict = { auto_link_threshold: 0.99, related_threshold: 0.98 };
    expect(judgeSemantic(incoming, [similar()], strict)).toEqual({ verdict: { kind: 'new' }, related: [] });
  });

  it('puts the answer into the compared text', () => {
    expect(embeddingText(incoming)).toContain('১৯১৩');
    expect(embeddingText({ ...incoming, correct_option: null })).toBe(incoming.question_text);
  });
});

function fakeRepository(found: SimilarQuestion[], compared: string[] = []) {
  return {
    getThresholds: vi.fn(async () => thresholds),
    findSimilar: vi.fn(async () => found),
    listWithoutEmbedding: vi.fn(async () => [{ id: 'new', ...incoming }]),
    saveEmbedding: vi.fn(async () => undefined),
    addRelations: vi.fn(async () => undefined),
    listComparedWith: vi.fn(async () => new Set(compared)),
    insertPending: vi.fn(async () => undefined),
  };
}
const asRepository = (fake: object) => fake as unknown as DedupeRepository;
const embed = async (texts: readonly string[]) => texts.map(() => [1, 0]);

describe('GeminiSemanticSearch', () => {
  it('lets the import go on when the embedding service is down', async () => {
    const search = new GeminiSemanticSearch(asRepository(fakeRepository([])), async () => {
      throw new Error('quota');
    });
    expect(await search.lookup([incoming])).toEqual([]);
  });
});

describe('indexMissingQuestions', () => {
  it('queues a likely copy for an editor and never merges it alone', async () => {
    const fake = fakeRepository([similar()]);
    expect(await indexMissingQuestions(asRepository(fake), 10, embed)).toBe(1);
    expect(fake.insertPending).toHaveBeenCalledWith('new', expect.objectContaining({ id: 'old' }));
    expect(fake.saveEmbedding).toHaveBeenCalledWith('new', [1, 0]);
  });

  it('does not bring back a pair that was already compared', async () => {
    const fake = fakeRepository([similar()], ['new', 'old']);
    await indexMissingQuestions(asRepository(fake), 10, embed);
    expect(fake.insertPending).not.toHaveBeenCalled();
  });
});
