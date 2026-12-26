import { describe, expect, it } from 'vitest';
import { judgeDuplicate, type DuplicateCandidate } from './duplicateRules.js';
import {
  mergeAppearances,
  mergeSessions,
  paperAppearance,
  resolveExamTag,
} from './examLabels.js';
import { createImportSchema } from './imports.schema.js';
import { matchLooseAnswers, questionsOfSection } from './pageLinks.js';
import { expandYear, findQuestionProblem } from './pageProcessor.js';
import { parseExtraction } from './parseExtraction.js';

const BCS = { id: 'exam-bcs', slug: 'bcs', name_bn: 'বিসিএস (BCS)', name_en: 'BCS' };
const taxonomy = {
  exams: [BCS],
  editions: [{ id: 'ed-45', exam_id: BCS.id, edition_number: 45, year: 2023 }],
};

const question = {
  q_no: 1,
  section_title: null,
  question_text: 'বিদ্যুৎ আবিষ্কারের সাথে কোন শিল্প বিপ্লবের সম্পর্ক আছে?',
  options: ['২য়', '১ম', '৪র্থ', '৩য়'],
  correct_option: 'ক',
  confidence: 0.95,
};

describe('parseExtraction', () => {
  it('accepts a fenced answer with chat text, Bangla digits and Bangla option letters', () => {
    const result = parseExtraction(
      `এই নিন:\n\`\`\`json\n${JSON.stringify({
        page_type: 'questions',
        printed_page_no: '২২',
        questions: [{ ...question, q_no: '০১.' }],
      })}\n\`\`\`\nআর কিছু লাগবে?`
    );
    expect(result.printed_page_no).toBe(22);
    expect(result.questions[0]).toMatchObject({ q_no: 1, correct_option: 'a', exam_tags: [] });
  });

  it('keeps an unseen answer empty instead of guessing', () => {
    const result = parseExtraction(
      JSON.stringify({ questions: [{ ...question, correct_option: 'দেখা যায় না' }] })
    );
    expect(result.questions[0]?.correct_option).toBeNull();
  });

  it('rejects a cut-off answer, a wrong shape and an empty page with a Bangla message', () => {
    expect(() => parseExtraction('{"questions": [{"q_no": 1')).toThrowError(/JSON/);
    expect(() => parseExtraction('{"questions": [{"q_no": 1}]}')).toThrowError(/গঠনে নেই/);
    expect(() => parseExtraction('{"questions": []}')).toThrowError(/পাওয়া যায়নি/);
  });
});

describe('exam labels', () => {
  it('gives a book tag and a full paper of the same BCS one key', () => {
    const fromBook = resolveExamTag({ label: '২৪তম বিসিএস', year: null }, taxonomy);
    const fromPaper = paperAppearance(
      { exam_id: BCS.id, exam_edition_id: 'ed-24', edition_number: 24, year: 2003, title: 'BCS 24' },
      taxonomy,
      37
    )!;
    expect(fromBook.exam_key).toBe('bcs:24');
    expect(fromPaper.exam_key).toBe('bcs:24');
    expect(mergeAppearances([fromBook, fromPaper])).toEqual([
      expect.objectContaining({
        exam_key: 'bcs:24',
        exam_edition_id: 'ed-24',
        year: 2003,
        question_number: 37,
        source_label: '২৪তম বিসিএস',
      }),
    ]);
  });

  it.each(['45th BCS', 'BCS 45', '৪৫তম বিসিএস প্রিলিমিনারি', '৪৫ তম বি.সি.এস'])(
    'links "%s" to the known edition',
    (label) => {
      expect(resolveExamTag({ label, year: null }, taxonomy)).toMatchObject({
        exam_key: 'bcs:45',
        exam_edition_id: 'ed-45',
      });
    }
  );

  it('keeps other exams apart by name and year', () => {
    const keys = [
      { label: 'BREB সহকারী জেনারেল ম্যানেজার', year: 2024 },
      { label: 'BREB সহকারী জেনারেল ম্যানেজার', year: 2025 },
      { label: 'তিতাস গ্যাস, সহকারী ম্যানেজার', year: 2021 },
    ].map((tag) => resolveExamTag(tag, taxonomy).exam_key);
    expect(new Set(keys).size).toBe(3);
  });

  it('expands the two-digit years books print', () => {
    expect([12, 95, 0, 2024, 1850, null].map(expandYear)).toEqual([2012, 1995, 2000, 2024, null, null]);
  });
});

describe('judgeDuplicate', () => {
  const incoming = {
    question_text: question.question_text,
    options: question.options,
    correct_option: 'a' as const,
  };
  const candidate = (over: Partial<DuplicateCandidate>): DuplicateCandidate => ({
    id: 'old',
    similarity: 1,
    ...incoming,
    ...over,
  });

  it('links the same question even when the options are in another order', () => {
    const shuffled = candidate({ options: ['১ম', '৩য়', '২য়', '৪র্থ'], correct_option: 'c' });
    expect(judgeDuplicate(incoming, [shuffled]).kind).toBe('link');
  });

  it('links when one source has no printed answer', () => {
    expect(judgeDuplicate(incoming, [candidate({ correct_option: null })]).kind).toBe('link');
  });

  it('reports a conflict when the two sources print different answers', () => {
    expect(judgeDuplicate(incoming, [candidate({ correct_option: 'b' })]).kind).toBe('conflict');
  });

  it('asks an editor when the wording differs', () => {
    const reworded = candidate({
      question_text: 'কোন শিল্প বিপ্লবের সাথে বিদ্যুৎ আবিষ্কারের সম্পর্ক?',
      similarity: 0.8,
    });
    expect(judgeDuplicate(incoming, [reworded]).kind).toBe('review');
  });

  it('does not mix up different questions that share a generic stem', () => {
    const generic = { ...incoming, question_text: 'নিচের কোনটি সঠিক?' };
    const other = candidate({
      question_text: 'নিচের কোনটি সঠিক?',
      options: ['ঢাকা', 'খুলনা', 'সিলেট', 'বগুড়া'],
    });
    expect(judgeDuplicate(generic, [other]).kind).toBe('new');
  });
});

describe('answers and headings that cross a page', () => {
  const page = (page_no: number, printed: number | null, extra = {}) => ({
    page_no,
    printed_page_no: printed,
    page_type: 'notes',
    loose_answers: [],
    ...extra,
  });
  const target = (id: string, page_no: number, q_no: number) => ({
    id,
    source_page_no: page_no,
    source_q_no: q_no,
    correct_option: null,
  });

  it('uses the answer strip of page 23 for page 22 only', () => {
    const pages = [
      page(1, 22),
      page(2, 21),
      page(3, 23, { loose_answers: [{ q_no: 1, option: 'a', printed_page_no: 22 }] }),
    ];
    const questions = [target('p22-q1', 1, 1), target('p21-q1', 2, 1)];
    expect(matchLooseAnswers(pages, questions)).toEqual([{ id: 'p22-q1', option: 'a' }]);
  });

  it('ignores an answer when its page is unknown, ambiguous or contradictory', () => {
    const strip = (rows: unknown[]) => [page(1, 22), page(2, 23, { loose_answers: rows })] as never;
    const one = [target('q', 1, 1)];
    expect(matchLooseAnswers(strip([{ q_no: 1, option: 'a', printed_page_no: null }]), one)).toEqual([]);
    expect(
      matchLooseAnswers(strip([{ q_no: 1, option: 'a', printed_page_no: 22 }]), [
        ...one,
        target('q-again', 1, 1),
      ])
    ).toEqual([]);
    expect(
      matchLooseAnswers(
        strip([
          { q_no: 1, option: 'a', printed_page_no: 22 },
          { q_no: 1, option: 'b', printed_page_no: 22 },
        ]),
        one
      )
    ).toEqual([]);
  });

  it('applies an answer-key page to the whole paper', () => {
    const pages = [
      page(1, null),
      page(2, null, {
        page_type: 'answer_key',
        loose_answers: [{ q_no: 7, option: 'd', printed_page_no: null }],
      }),
    ];
    expect(matchLooseAnswers(pages, [target('q7', 1, 7)])).toEqual([{ id: 'q7', option: 'd' }]);
  });

  it('follows a heading onto the next printed page, whatever the upload order', () => {
    const q = (q_no: number, section_title: string | null) => ({ ...question, q_no, section_title }) as never;
    const pages = [
      { page_no: 1, printed_page_no: 22, raw_output: { questions: [q(9, 'শিল্পবিপ্লব')] } },
      { page_no: 2, printed_page_no: 21, raw_output: { questions: [q(19, null), q(1, 'গৌরবময় বিপ্লব')] } },
      { page_no: 3, printed_page_no: 23, raw_output: { questions: [q(10, null), q(11, null)] } },
    ];
    expect(questionsOfSection(pages, 'শিল্পবিপ্লব')).toEqual([
      { page_no: 1, q_no: 9 },
      { page_no: 3, q_no: 10 },
      { page_no: 3, q_no: 11 },
    ]);
  });
});

describe('input checks', () => {
  it('reports a question whose options were cut off', () => {
    const [cut] = parseExtraction(
      JSON.stringify({ questions: [{ ...question, options: ['২য়', '১ম', '৪র্থ'] }] })
    ).questions;
    expect(findQuestionProblem(cut!)).toMatch(/প্রশ্ন ১: ৪টি অপশন/);
  });

  it('accepts only images inside the import’s own folder', () => {
    const id = '11111111-1111-4111-8111-111111111111';
    const base = {
      id,
      source_type: 'book_page',
      title: 'বৈশ্বিক ইতিহাস',
      default_subject_id: '20000000-0000-4000-8000-000000000004',
    };
    const withPath = (image_path: string) =>
      createImportSchema.safeParse({ ...base, pages: [{ image_path, original_name: '1.jpg' }] });
    expect(withPath(`imports/${id}/page-001.jpg`).success).toBe(true);
    expect(withPath('imports/other/page-001.jpg').success).toBe(false);
    expect(withPath(`imports/${id}/../x.jpg`).success).toBe(false);
  });

  it('asks for the exam on a question paper and the subject on a book page', () => {
    const base = {
      id: '11111111-1111-4111-8111-111111111111',
      title: 'x',
      pages: [{ image_path: 'imports/11111111-1111-4111-8111-111111111111/a.jpg', original_name: 'a' }],
    };
    for (const source_type of ['question_paper', 'book_page']) {
      expect(createImportSchema.safeParse({ ...base, source_type }).success).toBe(false);
    }
  });
});

describe('mergeSessions', () => {
  it('counts a session read as two years once', () => {
    const tags = [
      { label: 'রাজশাহী বিশ্ববিদ্যালয় (এ ইউনিট)', year: 2017 },
      { label: 'রাজশাহী বিশ্ববিদ্যালয় (এ ইউনিট)', year: 2018 },
      { label: 'ঢাকা বিশ্ববিদ্যালয়', year: 2018 },
      { label: 'ঢাকা বিশ্ববিদ্যালয়', year: null },
    ];
    expect(mergeSessions(tags).map((t) => t.year)).toEqual([2017, 2018, null]);
  });
});
