import { describe, expect, it } from 'vitest';
import { boldToRuns } from '../articles/index.js';
import { buildExtractionPrompt } from './extractionPrompt.js';
import { parseExtraction } from './parseExtraction.js';

const read = (blocks: object[], extra: object = {}) =>
  parseExtraction(JSON.stringify({ sections: [{ title_bn: '**বিপ্লব**', summary: '**ক** খ', blocks }], ...extra }));

describe('bold words in notes', () => {
  it('turns ** marks into bold runs and leaves the rest normal', () => {
    expect(boldToRuns('স্বাধীনতা **১৯৭১** সালে')).toEqual([
      { text: 'স্বাধীনতা ', marks: [] },
      { text: '১৯৭১', marks: ['bold'] },
      { text: ' সালে', marks: [] },
    ]);
    expect(boldToRuns('সাধারণ লেখা')).toBe('সাধারণ লেখা');
  });

  it('does not make a whole sentence bold', () => {
    const sentence = 'শিল্পবিপ্লব প্রথমে ইংল্যান্ডে শুরু হয় এবং পরে ইউরোপের অন্য দেশে ছড়িয়ে পড়ে';
    expect(boldToRuns(`**${sentence}**`)).toBe(sentence);
  });

  it('reads bold inside every kind of block', () => {
    const { sections } = read([
      { type: 'facts', title: '**তথ্য**', items: [{ label: 'আবিষ্কারক', value: '**জেমস ওয়াট**' }] },
      { type: 'timeline', title: null, items: [{ when: '১৭৬৯', title: 'ইঞ্জিন **পেটেন্ট**', detail: null }] },
      { type: 'table', title: null, columns: ['দেশ', 'সাল'], rows: [['**ইংল্যান্ড**', '১৭৬০']] },
      { type: 'quote', text: 'উক্তি **শব্দ**', by: '**লেখক**' },
    ]);
    const bold = (text: string) => expect.arrayContaining([{ text, marks: ['bold'] }]);
    expect(sections[0]).toMatchObject({ title_bn: 'বিপ্লব', summary: 'ক খ' });
    expect(sections[0]!.blocks).toMatchObject([
      { title: 'তথ্য', items: [{ label: 'আবিষ্কারক', value: bold('জেমস ওয়াট') }] },
      { items: [{ when: '১৭৬৯', title: bold('পেটেন্ট') }] },
      { rows: [[bold('ইংল্যান্ড'), '১৭৬০']] },
      { text: bold('শব্দ'), by: 'লেখক' },
    ]);
  });

  it('keeps questions free of marks', () => {
    const { questions } = read([], {
      questions: [{ q_no: 1, question_text: 'কে **প্রথম**?', options: ['**ক**', 'খ', 'গ', 'ঘ'] }],
    });
    expect(questions[0]).toMatchObject({ question_text: 'কে প্রথম?', options: ['ক', 'খ', 'গ', 'ঘ'] });
  });

  it('asks for bold in both prompts', () => {
    expect(buildExtractionPrompt('book_page')).toContain('BOLD');
    expect(buildExtractionPrompt('question_paper')).toContain('continues_previous');
  });
});
