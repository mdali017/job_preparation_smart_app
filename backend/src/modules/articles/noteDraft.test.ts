import { describe, expect, it, vi } from 'vitest';
import { GeminiError } from '../../core/ai/geminiClient.js';
import type { ArticlesRepository } from './articles.repository.js';
import { ArticlesService } from './articles.service.js';
import { buildDraftPrompt, parseDraft } from './noteDraft.js';

const source = { question_text: 'সন্ধি কত প্রকার?', answer: '৩ প্রকার', explanation: 'স্বর, ব্যঞ্জন ও বিসর্গ', exam_count: 4 };
const answer = (blocks: object[]) => JSON.stringify({ summary: 'সন্ধির **সার**', blocks });

describe('AI note drafts', () => {
  it('gives the model only the published questions and their answers', () => {
    const prompt = buildDraftPrompt('সন্ধি', [source]);
    expect(prompt).toContain('[1] (asked in 4 exams) সন্ধি কত প্রকার?');
    expect(prompt).toContain('Answer: ৩ প্রকার');
  });

  it('reads bold words and marks parts that name no real question', () => {
    const { summary, blocks } = parseDraft(
      answer([
        { type: 'heading', text: 'অবশ্যই পড়ুন' },
        { type: 'bullets', items: ['সন্ধি **৩ প্রকার**'], sources: [1] },
        { type: 'bullets', items: ['উৎস ছাড়া'] },
        { type: 'callout', tone: 'note', text: 'ভুল উৎস', sources: [9] },
        { type: 'unknown' },
      ]),
      1
    );
    expect(summary).toBe('সন্ধির সার');
    expect(blocks).toHaveLength(4);
    expect(blocks[1]).toMatchObject({
      items: [[{ text: 'সন্ধি ', marks: [] }, { text: '৩ প্রকার', marks: ['bold'] }]],
      check_note: null,
    });
    expect(blocks[2]?.check_note).toMatch(/মিলিয়ে দেখুন/);
    expect(blocks[3]?.check_note).toMatch(/মিলিয়ে দেখুন/);
  });

  it('refuses an answer without a usable part', () => {
    expect(() => parseDraft('not json', 1)).toThrow();
    expect(() => parseDraft(answer([{ type: 'heading', text: 'ক' }]), 1)).toThrow();
  });

  const actor = { userId: 'u', accessToken: 't' };
  const serviceWith = (sources: object[], write: () => Promise<never>) =>
    new ArticlesService(
      {
        getTopic: vi.fn(async () => ({ id: 't', name_bn: 'সন্ধি' })),
        findByTopic: vi.fn(async () => null),
        listDraftSources: vi.fn(async () => sources),
      } as unknown as ArticlesRepository,
      write
    );

  it('does not call the AI for a topic without published questions', async () => {
    const write = vi.fn();
    await expect(serviceWith([], write).draft(actor, 't')).rejects.toMatchObject({ statusCode: 400 });
    expect(write).not.toHaveBeenCalled();
  });

  it('explains a used-up quota', async () => {
    const write = async () => {
      throw new GeminiError('daily_quota', 'সীমা শেষ');
    };
    await expect(serviceWith([source], write).draft(actor, 't')).rejects.toMatchObject({ statusCode: 503, message: 'সীমা শেষ' });
  });
});
