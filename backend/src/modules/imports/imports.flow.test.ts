import { describe, expect, it, vi } from 'vitest';
import {
  classifyGeminiFailure,
  GeminiError,
  readGeminiText,
} from '../../core/ai/geminiClient.js';
import { ImportRunner, nextDailyReset } from './importRunner.js';
import type { ImportsRepository } from './imports.repository.js';
import type { PageExtraction } from './imports.schema.js';
import type {
  AppearanceRow,
  ImportDto,
  ImportPageDto,
  ImportQuestionDto,
} from './imports.types.js';
import { addAppearances, storePageExtraction } from './pageProcessor.js';
import { parseExtraction } from './parseExtraction.js';
import type { SemanticFinding, SemanticSearch } from '../dedupe/index.js';

/** In-memory stand-in for the database, with only what page processing touches. */
function createFakeRepository(imp: Partial<ImportDto> = {}, pageCount = 1) {
  let nextId = 1;
  const state = {
    imp: {
      id: 'imp',
      source_type: 'book_page',
      title: 'বই',
      default_subject_id: 'gk',
      default_topic_id: null,
      status: 'uploaded',
      token_usage: {},
      uploaded_by: 'admin',
      ...imp,
    } as ImportDto,
    pages: Array.from({ length: pageCount }, (_, i) => ({
      id: `page-${i + 1}`,
      page_no: i + 1,
      status: 'pending',
      image_path: 'x.jpg',
      printed_page_no: null,
      page_type: null,
      loose_answers: [],
      issues: [],
      error_message: null,
    })) as unknown as ImportPageDto[],
    questions: [] as Array<ImportQuestionDto & { source_import_id: string }>,
    appearances: [] as AppearanceRow[],
    events: [] as Array<Record<string, unknown>>,
    sections: [] as Array<Record<string, unknown>>,
  };
  const page = (id: string) => state.pages.find((p) => p.id === id)!;

  const repository = {
    loadTaxonomy: async () => ({
      exams: [{ id: 'bcs-id', slug: 'bcs', name_bn: 'বিসিএস', name_en: 'BCS' }],
      editions: [],
      topics: [{ id: 'topic-ir', subject_id: 'gk', name_bn: 'শিল্পবিপ্লব', name_en: null }],
    }),
    getImport: async () => state.imp,
    updateImport: async (_id: string, values: object) => void Object.assign(state.imp, values),
    listPages: async () => state.pages.map((p) => ({ ...p })),
    setPageStatus: async (id: string, values: object) => void Object.assign(page(id), values),
    savePageResult: async (id: string, r: { extraction: PageExtraction; issues: string[] }) =>
      void Object.assign(page(id), {
        status: 'done',
        printed_page_no: r.extraction.printed_page_no,
        page_type: r.extraction.page_type,
        loose_answers: r.extraction.loose_answers,
        issues: r.issues,
        raw_output: r.extraction,
      }),
    listPagesWithOutput: async () => state.pages.map((p) => ({ raw_output: null, ...p })),
    savePageIssues: async (id: string, issues: string[]) => void Object.assign(page(id), { issues }),
    listEvents: async () => state.events,
    clearPageDrafts: async (_id: string, pageNo: number) => {
      state.questions = state.questions.filter(
        (q) => q.source_page_no !== pageNo || q.status !== 'draft'
      );
    },
    downloadImage: async () => ({ base64: '', mimeType: 'image/jpeg' }),
    findSimilar: async (text: string) =>
      state.questions
        .filter((q) => q.question_text === text)
        .map((q) => ({ ...q, similarity: 1 })),
    listImportQuestions: async () => state.questions,
    getQuestions: async (ids: string[]) => state.questions.filter((q) => ids.includes(q.id)),
    listSections: async () => state.sections,
    insertSections: async (rows: object[]) =>
      void state.sections.push(...rows.map((r) => ({ ...r, status: 'draft' }))),
    insertDraftQuestion: async (input: {
      question: ImportQuestionDto;
      topic_id: string | null;
      page_no: number;
      needs_duplicate_review: boolean;
      conflict_with_question_id: string | null;
    }) => {
      const id = `q${nextId++}`;
      state.questions.push({
        ...input.question,
        id,
        topic_id: input.topic_id,
        status: 'draft',
        answer_verified: false,
        source_page_no: input.page_no,
        source_q_no: (input.question as unknown as { q_no: number }).q_no,
        needs_duplicate_review: input.needs_duplicate_review,
        conflict_with_question_id: input.conflict_with_question_id,
        source_import_id: 'imp',
      });
      return id;
    },
    setDraftAnswer: async (id: string, option: 'a' | 'b' | 'c' | 'd') => {
      const q = state.questions.find((row) => row.id === id);
      if (q && !q.correct_option) q.correct_option = option;
    },
    listAppearances: async (ids: string[]) =>
      state.appearances.filter((a) => ids.includes(a.question_id)),
    insertAppearances: async (question_id: string, rows: AppearanceRow[]) =>
      void state.appearances.push(...rows.map((r) => ({ ...r, id: `a${nextId++}`, question_id }))),
    updateAppearance: async (row: AppearanceRow) => {
      state.appearances = state.appearances.map((a) => (a.id === row.id ? row : a));
    },
    insertEvent: async (_id: string, event: Record<string, unknown>) =>
      void state.events.push(event),
    writeAudit: async () => undefined,
  };
  return { state, repository: repository as unknown as ImportsRepository };
}

const mcq = (over: object = {}) => ({
  q_no: 1,
  section_title: 'শিল্পবিপ্লব',
  question_text: 'বাষ্পীয় ইঞ্জিনের আবিষ্কারক কে?',
  options: ['নিউটন', 'জেমস ওয়াট', 'কেপলার', 'হাইগ্রেন'],
  correct_option: 'b',
  exam_tags: [{ label: '২৪তম বিসিএস', year: null }],
  confidence: 0.9,
  ...over,
});
const extraction = (body: object) => parseExtraction(JSON.stringify(body));

describe('the same question arriving twice', () => {
  it('counts the 24th BCS once when it comes from a book and then from the full paper', async () => {
    const { state, repository } = createFakeRepository();
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [mcq()] }), 'paste');
    expect(state.questions).toHaveLength(1);
    expect(state.questions[0]).toMatchObject({ status: 'draft', topic_id: 'topic-ir' });

    const paper = {
      ...state.imp,
      id: 'paper',
      source_type: 'question_paper',
      exam_id: 'bcs-id',
      exam_edition_id: 'ed-24',
      edition_number: 24,
      year: 2003,
      title: '২৪তম বিসিএস প্রিলিমিনারি',
    } as ImportDto;
    const secondPage = { ...state.pages[0]!, page_no: 9 };
    // Same question on the paper: options shuffled, no topic, number 37.
    const onPaper = mcq({
      q_no: 37,
      section_title: null,
      options: ['জেমস ওয়াট', 'নিউটন', 'হাইগ্রেন', 'কেপলার'],
      correct_option: 'a',
      exam_tags: [],
    });
    await storePageExtraction(repository, paper, secondPage, extraction({ questions: [onPaper] }), 'paste');

    expect(state.questions).toHaveLength(1);
    expect(state.appearances).toHaveLength(1);
    expect(state.appearances[0]).toMatchObject({
      exam_key: 'bcs:24',
      exam_edition_id: 'ed-24',
      question_number: 37,
    });
    expect(state.events).toEqual([
      expect.objectContaining({ decision: 'same_question', question_id: 'q1', source_q_no: 37 }),
    ]);
  });

  it('adds one more appearance when a different exam asked it', async () => {
    const { state, repository } = createFakeRepository();
    const other = mcq({ q_no: 5, exam_tags: [{ label: 'সড়ক অধিদপ্তর', year: 10 }] });
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [mcq(), other] }), 'paste');
    expect(state.questions).toHaveLength(1);
    expect(state.appearances.map((a) => a.year)).toEqual([null, 2010]);
  });

  it('lets exam names from the AI wait when the question is already published', async () => {
    const { state, repository } = createFakeRepository();
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [mcq()] }), 'paste');
    state.questions[0]!.status = 'published';
    const invented = ['সড়ক অধিদপ্তর', 'তিতাস গ্যাস'].map((label) => ({ label, year: 2010 }));
    const again = mcq({ exam_tags: [{ label: '২৪তম বিসিএস', year: null }, ...invented] });
    const secondPage = { ...state.pages[0]!, page_no: 2 };
    await storePageExtraction(repository, state.imp, secondPage, extraction({ questions: [again] }), 'paste');

    expect(state.appearances).toHaveLength(1);
    expect(state.events[0]!.proposed_appearances).toEqual([
      expect.objectContaining({ source_label: 'সড়ক অধিদপ্তর' }),
      expect.objectContaining({ source_label: 'তিতাস গ্যাস' }),
    ]);
  });

  it('keeps both and flags a conflict when the printed answers differ', async () => {
    const { state, repository } = createFakeRepository();
    const wrong = mcq({ q_no: 2, correct_option: 'a' });
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [mcq(), wrong] }), 'paste');
    expect(state.questions[1]).toMatchObject({
      needs_duplicate_review: true,
      conflict_with_question_id: 'q1',
    });
  });

  it('moves exams from a merged draft as new rows, skipping the ones already known', async () => {
    const { state, repository } = createFakeRepository();
    const row = (id: string, question_id: string, exam_key: string): AppearanceRow => ({
      id,
      question_id,
      exam_key,
      exam_id: null,
      exam_edition_id: null,
      source_label: null,
      year: null,
      question_number: null,
    });
    state.appearances.push(row('a1', 'kept', 'bcs:24'));
    const insert = vi.spyOn(repository, 'insertAppearances');
    await addAppearances(repository, 'kept', [
      row('a2', 'draft', 'bcs:24'),
      row('a3', 'draft', 'bcs:30'),
    ]);
    const inserted = insert.mock.calls[0]?.[1];
    expect(inserted).toEqual([expect.objectContaining({ exam_key: 'bcs:30' })]);
    expect(inserted?.[0]).not.toHaveProperty('id');
    expect(inserted?.[0]).not.toHaveProperty('question_id');
  });

  it('does not double the page when it is pasted again', async () => {
    const { state, repository } = createFakeRepository();
    const body = extraction({ questions: [mcq()] });
    await storePageExtraction(repository, state.imp, state.pages[0]!, body, 'paste');
    await storePageExtraction(repository, state.imp, state.pages[0]!, body, 'paste');
    expect(state.questions).toHaveLength(1);
  });
});

describe('a question split over two pages', () => {
  const tail = mcq({ q_no: 7, options: ['নিউটন', 'জেমস ওয়াট'], correct_option: null });
  const head = mcq({
    q_no: null,
    section_title: null,
    question_text: '',
    options: ['কেপলার', 'হাইগ্রেন'],
    correct_option: 'b',
    exam_tags: [],
    continues_previous: true,
  });

  it('is joined once both pages are read, in either order, and only once', async () => {
    for (const order of [[0, 1], [1, 0]]) {
      const { state, repository } = createFakeRepository({}, 2);
      const bodies = [extraction({ questions: [tail] }), extraction({ questions: [head] })];
      for (const index of order) {
        await storePageExtraction(repository, state.imp, state.pages[index]!, bodies[index]!, 'paste');
      }
      expect(state.questions).toHaveLength(1);
      expect(state.questions[0]).toMatchObject({
        options: ['নিউটন', 'জেমস ওয়াট', 'কেপলার', 'হাইগ্রেন'],
        correct_option: 'b',
        source_page_no: 1,
        source_q_no: 7,
      });
      expect(state.pages.map((p) => p.issues)).toEqual([[], []]);

      await storePageExtraction(repository, state.imp, state.pages[1]!, bodies[1]!, 'paste');
      expect(state.questions).toHaveLength(1);
    }
  });

  it('stays an open issue when the parts do not add up to four options', async () => {
    const { state, repository } = createFakeRepository({}, 2);
    const short = { ...head, options: ['কেপলার'] };
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [tail] }), 'paste');
    await storePageExtraction(repository, state.imp, state.pages[1]!, extraction({ questions: [short] }), 'paste');
    expect(state.questions).toHaveLength(0);
    expect(state.pages.map((p) => p.issues.length)).toEqual([1, 1]);
  });
});

describe('the same meaning in other words', () => {
  const candidate = {
    id: 'old',
    question_text: 'কে বাষ্পীয় ইঞ্জিন আবিষ্কার করেন?',
    options: ['নিউটন', 'জেমস ওয়াট', 'কেপলার', 'হাইগ্রেন'],
    correct_option: 'b' as const,
    similarity: 0.97,
  };
  const semanticWith = (verdict: SemanticFinding['verdict']) => {
    const remember = vi.fn(async () => undefined);
    const search: SemanticSearch = {
      lookup: async (questions) => questions.map(() => ({ embedding: [1], verdict, related: [] })),
      remember,
    };
    return { search, remember };
  };
  const store = async (verdict: SemanticFinding['verdict']) => {
    const { state, repository } = createFakeRepository();
    const { search, remember } = semanticWith(verdict);
    await storePageExtraction(repository, state.imp, state.pages[0]!, extraction({ questions: [mcq()] }), 'paste', search);
    return { state, remember };
  };

  it('adds the exam to the old question instead of storing a copy', async () => {
    const { state } = await store({ kind: 'link', candidate });
    expect(state.questions).toHaveLength(0);
    expect(state.appearances[0]?.question_id).toBe('old');
    expect(state.events[0]).toMatchObject({ match_type: 'semantic', similarity: 0.97 });
  });

  it('asks an editor when the answer or options differ, and keeps the embedding', async () => {
    const { state, remember } = await store({ kind: 'review', candidate });
    expect(state.questions[0]).toMatchObject({ needs_duplicate_review: true });
    expect(state.events[0]).toMatchObject({ decision: 'pending', candidate_question_id: 'old' });
    expect(remember).toHaveBeenCalledWith('q1', expect.objectContaining({ embedding: [1] }));
  });
});

describe('sideways photos', () => {
  const page = { text: JSON.stringify({ turn_needed: 0, questions: [mcq()] }), inputTokens: 1, outputTokens: 1, model: 'm' };
  const answer = (turn_needed: number) => ({ ...page, text: JSON.stringify({ turn_needed, questions: [mcq({ question_text: 'বানানো প্রশ্ন?' })] }) });
  const run = async (answers: object[]) => {
    const { state, repository } = createFakeRepository();
    const replaceImage = vi.fn(async () => undefined);
    Object.assign(repository, { replaceImage });
    const turnImage = vi.fn(async (image: object, turn: number) => ({ ...image, base64: `turned ${turn}` }));
    const readImage = vi.fn();
    for (const item of answers) readImage.mockResolvedValueOnce(item);
    const runner = new ImportRunner({ repository: () => repository, readImage, turnImage, now: () => new Date(), wait: async () => undefined } as never);
    await runner.run('imp');
    return { state, replaceImage, turnImage, readImage };
  };

  it('are turned and read again, and nothing read sideways is kept', async () => {
    const { state, replaceImage, turnImage } = await run([answer(90), page]);
    expect(turnImage).toHaveBeenCalledWith(expect.anything(), 90);
    expect(state.questions.map((q) => q.question_text)).toEqual([mcq().question_text]);
    expect(replaceImage).toHaveBeenCalledTimes(1);
  });

  it('fail instead of storing guesses when no direction helps', async () => {
    const { state, readImage, replaceImage } = await run([answer(90), answer(180), answer(90)]);
    expect(readImage).toHaveBeenCalledTimes(3);
    expect(state.questions).toHaveLength(0);
    expect(state.pages[0]).toMatchObject({ status: 'failed', error_message: expect.stringContaining('কাত') });
    expect(replaceImage).not.toHaveBeenCalled();
  });

  it('are noticed when the direction comes as an object of its own', () => {
    const read = JSON.stringify({ questions: [mcq({ question_text: 'কোনটি {ঠিক}? "}"' })] });
    expect(parseExtraction(`{"turn_needed": 0}\n${read}`).questions).toHaveLength(1);
    expect(() => parseExtraction(`{"turn_needed": 90}\n${read}`)).toThrow(/কাত/);
  });

  it('are refused when an answer is pasted by hand', () => {
    expect(() => parseExtraction(answer(270).text)).toThrow(/কাত/);
  });

  it('really turns the picture', async () => {
    const { default: sharp } = await import('sharp');
    const { turnImage } = await import('./pageImage.js');
    const wide = await sharp({ create: { width: 40, height: 20, channels: 3, background: 'white' } }).jpeg().toBuffer();
    const turned = await turnImage({ base64: wide.toString('base64'), mimeType: 'image/jpeg' }, 90);
    expect(await sharp(Buffer.from(turned.base64, 'base64')).metadata()).toMatchObject({ width: 20, height: 40 });
  });
});

describe('a broken AI answer', () => {
  const good = { text: JSON.stringify({ questions: [mcq()] }), inputTokens: 1, outputTokens: 1, model: 'm' };
  const broken = { ...good, text: good.text.slice(0, -4) };
  const run = async (readImage: ReturnType<typeof vi.fn>) => {
    const { state, repository } = createFakeRepository();
    await new ImportRunner({ repository: () => repository, readImage, now: () => new Date(), wait: async () => undefined } as never).run('imp');
    return state;
  };

  it('gets a second chance, also after the service was busy', async () => {
    const readImage = vi.fn().mockRejectedValueOnce(new GeminiError('transient', 'ব্যস্ত')).mockResolvedValueOnce(broken).mockResolvedValueOnce(good);
    expect((await run(readImage)).questions).toHaveLength(1);
  });

  it('does not get a third', async () => {
    const readImage = vi.fn().mockResolvedValue(broken);
    expect((await run(readImage)).pages[0]).toMatchObject({ status: 'failed' });
    expect(readImage).toHaveBeenCalledTimes(2);
  });
});

describe('a busy AI service', () => {
  const busyRun = async (retry_count: number) => {
    const { state, repository } = createFakeRepository();
    Object.assign(state.pages[0]!, { retry_count });
    const readImage = vi.fn().mockRejectedValue(new GeminiError('transient', 'ব্যস্ত'));
    const now = new Date('2026-12-26T06:00:00Z');
    await new ImportRunner({ repository: () => repository, readImage, now: () => now, wait: async () => undefined } as never).run('imp');
    return state;
  };

  it('puts the page off for ten minutes', async () => {
    const state = await busyRun(0);
    expect(state.pages[0]).toMatchObject({ status: 'pending', retry_count: 1 });
    expect(state.imp.paused_until).toBe('2026-12-26T06:10:00.000Z');
  });

  it('waits longer each time', async () => {
    expect((await busyRun(2)).imp.paused_until).toBe('2026-12-26T06:40:00.000Z');
  });

  it('gives up on a page that was put off too often', async () => {
    expect((await busyRun(5)).pages[0]).toMatchObject({ status: 'failed' });
  });
});

describe('ImportRunner', () => {
  const setup = (readImage: () => Promise<{ text: string; inputTokens: number; outputTokens: number }>, pages = 2) => {
    const fake = createFakeRepository({}, pages);
    const wait = vi.fn(async () => undefined);
    const runner = new ImportRunner({
      repository: () => fake.repository,
      readImage: vi.fn(readImage),
      now: () => new Date('2026-12-19T12:00:00Z'),
      wait,
    });
    return { ...fake, runner, wait };
  };
  const answer = (questionText: string) => ({
    text: JSON.stringify({ questions: [mcq({ question_text: questionText })] }),
    inputTokens: 100,
    outputTokens: 50,
  });

  it('reads every page, adds up tokens and leaves drafts for review', async () => {
    let n = 0;
    const { state, runner } = setup(async () => answer(`প্রশ্ন নম্বর ${++n}?`));
    await runner.run('imp');
    expect(state.imp).toMatchObject({
      status: 'review',
      done_pages: 2,
      token_usage: { input: 200, output: 100 },
    });
    expect(state.questions.every((q) => q.status === 'draft' && !q.answer_verified)).toBe(true);
  });

  it('pauses until the next day when the free quota runs out, losing no page', async () => {
    let n = 0;
    const { state, runner } = setup(async () => {
      if (++n === 2) throw new GeminiError('daily_quota', 'সীমা শেষ');
      return answer('প্রথম প্রশ্ন?');
    }, 3);
    await runner.run('imp');
    expect(state.pages.map((p) => p.status)).toEqual(['done', 'pending', 'pending']);
    expect(state.imp).toMatchObject({ status: 'processing', paused_until: '2026-12-20T08:05:00.000Z' });
  });

  it('asks once more after a badly shaped answer, then fails only that page', async () => {
    let n = 0;
    const { state, runner } = setup(async () =>
      ++n <= 2 ? { text: 'দুঃখিত', inputTokens: 1, outputTokens: 1 } : answer('দ্বিতীয় পাতার প্রশ্ন?')
    );
    await runner.run('imp');
    expect(n).toBe(3);
    expect(state.pages.map((p) => p.status)).toEqual(['failed', 'done']);
    expect(state.imp.status).toBe('review');
  });

  it('waits and retries on the per-minute limit', async () => {
    let n = 0;
    const { state, runner, wait } = setup(async () => {
      if (++n === 1) throw new GeminiError('rate_limit', 'ধীরে', 12_000);
      return answer('প্রশ্ন?');
    }, 1);
    await runner.run('imp');
    expect(wait).toHaveBeenCalledWith(12_000);
    expect(state.pages[0]?.status).toBe('done');
  });

  it('stops without failing pages when the key is wrong', async () => {
    const { state, runner } = setup(async () => {
      throw new GeminiError('invalid_key', 'key ভুল');
    });
    await runner.run('imp');
    expect(state.pages.map((p) => p.status)).toEqual(['pending', 'pending']);
    expect(state.imp).toMatchObject({ status: 'uploaded', error_message: 'key ভুল' });
  });
});

describe('Gemini responses', () => {
  it('tells a daily limit from a per-minute limit and a bad key', () => {
    const body = (quotaId: string, retryDelay: string) =>
      JSON.stringify({ error: { details: [{ violations: [{ quotaId }] }, { retryDelay }] } }).replace(
        '"retryDelay":"',
        '"retryDelay": "'
      );
    expect(classifyGeminiFailure(429, body('GenerateRequestsPerDayPerProjectPerModel-FreeTier', '20s')).kind).toBe('daily_quota');
    expect(classifyGeminiFailure(429, body('GenerateRequestsPerMinutePerProjectPerModel-FreeTier', '12.4s'))).toMatchObject({
      kind: 'rate_limit',
      retryAfterMs: 12_400,
    });
    expect(classifyGeminiFailure(400, 'API key not valid. Please pass a valid API key.').kind).toBe('invalid_key');
    expect(classifyGeminiFailure(503, '').kind).toBe('transient');
  });

  it('reads only the model output, not the thinking steps', () => {
    const steps = [
      { type: 'thought', content: [{ type: 'text', text: 'হুম' }] },
      { type: 'model_output', content: [{ type: 'text', text: '{"a"' }, { type: 'text', text: ':1}' }] },
    ];
    expect(readGeminiText({ steps })).toBe('{"a":1}');
    expect(readGeminiText(null)).toBe('');
  });

  it('finds the next quota reset in winter and summer time', () => {
    expect(nextDailyReset(new Date('2026-12-19T12:00:00Z')).toISOString()).toBe('2026-12-20T08:05:00.000Z');
    expect(nextDailyReset(new Date('2026-07-01T12:00:00Z')).toISOString()).toBe('2026-07-02T07:05:00.000Z');
  });
});
