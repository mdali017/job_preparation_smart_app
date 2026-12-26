import { describe, expect, it, vi } from 'vitest';
import type { ArticlesRepository } from './articles.repository.js';
import { noteBlocksSchema, saveNoteSchema } from './articles.schema.js';
import { ArticlesService } from './articles.service.js';
import type { ArticleDto } from './articles.types.js';

const actor = { userId: 'editor', accessToken: 'token' };
const VERSION = '2026-12-21T10:00:00.123456+00:00';
const parse = (...raw: object[]) => noteBlocksSchema.parse(raw);
const fact = (label: string, value: string) => ({ type: 'facts', items: [{ label, value }] });

function setup(article: Partial<ArticleDto> | null) {
  const repository = {
    getTopic: vi.fn(async () => ({ id: 't', name_bn: 'ফরাসি বিপ্লব' })),
    findByTopic: vi.fn(async () =>
      article
        ? {
            id: 'a',
            topic_id: 't',
            one_line_summary: 'আগের সার',
            importance: 1,
            status: 'published',
            updated_at: VERSION,
            blocks: parse(fact('সময়কাল', '১৭৮৯–১৭৯৯')),
            ...article,
          }
        : null
    ),
    create: vi.fn(async () => ({})),
    update: vi.fn(async () => ({})),
  };
  const service = new ArticlesService(repository as unknown as ArticlesRepository);
  return { repository, service };
}

const section = (...raw: object[]) => ({
  topic_id: 't',
  title: 'ফরাসি বিপ্লব',
  summary: 'নতুন সার',
  importance: 3,
  blocks: parse(...raw),
});

describe('publishing a section into a topic', () => {
  it('starts the note when the topic has none', async () => {
    const { repository, service } = setup(null);
    await service.publishSection(actor, section(fact('স্থান', 'ফ্রান্স')), null);
    expect(repository.create).toHaveBeenCalledWith('token', 'editor', 't', {
      one_line_summary: 'নতুন সার',
      blocks: parse(fact('স্থান', 'ফ্রান্স')),
      importance: 3,
      status: 'published',
    });
  });

  it('never adds to an existing note without a choice, nor with an open question', async () => {
    const { repository, service } = setup({});
    const same = section(fact('সময়কাল', '১৭৮৮–১৭৯৯'));
    await expect(service.publishSection(actor, same, null)).rejects.toMatchObject({ statusCode: 409 });
    await expect(
      service.publishSection(actor, same, { mode: 'merge', base_updated_at: VERSION, decisions: {} })
    ).rejects.toMatchObject({ statusCode: 409 });
    expect(repository.update).not.toHaveBeenCalled();
  });

  it('adds only what is new, against the version the editor saw', async () => {
    const { repository, service } = setup({});
    await service.publishSection(
      actor,
      section(fact('সময়কাল', '১৭৮৯–১৭৯৯'), fact('স্থান', 'ফ্রান্স')),
      { mode: 'merge', base_updated_at: VERSION, decisions: {} }
    );
    expect(repository.update).toHaveBeenCalledWith('token', 'editor', 'a', VERSION, {
      one_line_summary: 'আগের সার',
      blocks: parse({
        type: 'facts',
        items: [
          { label: 'সময়কাল', value: '১৭৮৯–১৭৯৯' },
          { label: 'স্থান', value: 'ফ্রান্স' },
        ],
      }),
      importance: 3,
      status: 'published',
    });
  });

  it('does not publish an old draft that still has doubts in it', async () => {
    const { service } = setup({
      status: 'draft',
      blocks: parse({ ...fact('সময়কাল', '১৭৮৯'), check_note: 'সাল মিলিয়ে নিন' }),
    });
    await expect(
      service.publishSection(actor, section(fact('স্থান', 'ফ্রান্স')), {
        mode: 'merge',
        base_updated_at: VERSION,
        decisions: {},
      })
    ).rejects.toThrow(/যাচাই করুন/);
  });
});

describe('saving a note written by hand', () => {
  const input = (over: object = {}) =>
    saveNoteSchema.parse({
      importance: 2,
      status: 'published',
      blocks: [{ type: 'paragraph', text: [{ text: 'বাংলা ', marks: ['bold'] }, { text: 'লেখা' }] }],
      base_updated_at: VERSION,
      ...over,
    });

  it('refuses to overwrite a note that appeared after the page was opened', async () => {
    const { repository, service } = setup({});
    await expect(service.save(actor, 't', input({ base_updated_at: null }))).rejects.toMatchObject({
      statusCode: 409,
    });
    await service.save(actor, 't', input());
    expect(repository.update).toHaveBeenCalledTimes(1);
  });

  it('keeps an empty note as a draft but does not publish it', async () => {
    const { repository, service } = setup(null);
    const empty = { blocks: [], base_updated_at: null };
    await expect(service.save(actor, 't', input(empty))).rejects.toThrow('নোটটি খালি');
    await service.save(actor, 't', input({ ...empty, status: 'draft' }));
    expect(repository.create).toHaveBeenCalledTimes(1);
  });
});

describe('note blocks', () => {
  it('reads blocks saved before headings had levels and lists had numbers', () => {
    expect(parse({ type: 'heading', text: 'ফল' }, { type: 'bullets', items: ['ক'] })).toMatchObject([
      { level: 1, align: null },
      { ordered: false },
    ]);
  });

  it('rejects blank text, also when it is formatted', () => {
    const blank = [{ type: 'paragraph', text: [{ text: '  ', marks: ['bold'] }] }];
    const result = noteBlocksSchema.safeParse(blank);
    expect(result.success).toBe(false);
    expect(result.error?.issues[0]?.message).toMatch(/লেখা খালি/);
  });
});
