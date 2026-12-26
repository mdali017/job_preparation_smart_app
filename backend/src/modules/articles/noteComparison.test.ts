import { describe, expect, it } from 'vitest';
import { noteBlocksSchema, plainText, type NoteBlock } from './articles.schema.js';
import { compareNotes, findUndecided, mergeNotes, startNote } from './noteComparison.js';

const blocks = (...raw: object[]): NoteBlock[] => noteBlocksSchema.parse(raw);
const facts = (...rows: Array<[string, string]>) => ({
  type: 'facts',
  items: rows.map(([label, value]) => ({ label, value })),
});
const TOPIC = 'ফরাসি বিপ্লব';
const note = (...raw: object[]) => ({ title: TOPIC, blocks: blocks(...raw) });
const statuses = (existing: object[], incoming: object[], title = TOPIC) =>
  compareNotes(note(...existing), { title, blocks: blocks(...incoming) }).map((e) => e.status);

describe('compareNotes', () => {
  it('finds the same fact whatever its spacing, digits, punctuation or formatting', () => {
    const bold = {
      type: 'facts',
      items: [{ label: 'সময়কাল', value: [{ text: '1789', marks: ['bold'] }, { text: '-১৭৯৯' }] }],
    };
    expect(statuses([facts(['সময় কাল', '১৭৮৯–১৭৯৯'])], [bold])).toEqual(['same']);
  });

  it('asks when the same thing has another answer', () => {
    const [entry] = compareNotes(note(facts(['সময়কাল', '১৭৮৯–১৭৯৯'])), note(facts(['সময়কাল', '১৭৮৮–১৭৯৯'])));
    expect(entry).toMatchObject({
      status: 'conflict',
      match: { id: '0.0', text: 'সময়কাল: ১৭৮৯–১৭৯৯' },
    });
  });

  it.each([
    [facts(['শুরু যে দেশে', 'ইংল্যান্ড']), facts(['শুরু হয়', 'ইংল্যান্ডে'])],
    [facts(['অনুমোদন', '১৭৯১']), facts(['অনুমোদিত হয়', '১৭৯১ সালে'])],
    [
      facts(['স্লোগান', 'স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব']),
      { type: 'bullets', items: ['ফরাসি বিপ্লবের স্লোগান ছিল স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব'] },
    ],
  ])('recognises a reworded fact, also in another form', (known, reworded) => {
    expect(statuses([known], [reworded])).toEqual(['similar']);
  });

  it('keeps neighbouring facts apart', () => {
    const known = [facts(['সংবিধানের মোট অনুচ্ছেদ', '৭টি'], ['জন্ম', '১৭৬৯ সালে'])];
    expect(statuses(known, [facts(['সংবিধানের মোট সংশোধন', '২৭ বার'], ['মৃত্যু', '১৮২১ সালে'])])).toEqual([
      'new',
      'new',
    ]);
  });

  it('does not take "সময়কাল" of one heading for that of another', () => {
    const known = [{ type: 'heading', text: 'শিল্পবিপ্লব' }, facts(['সময়কাল', '১৭৫০–১৮৫০'])];
    expect(statuses(known, [facts(['সময়কাল', '১৬৮৮–১৬৮৯'])], 'গৌরবময় বিপ্লব')).toEqual(['new']);
    // The same short text under another heading may be a different fact, so it is asked.
    expect(statuses(known, [facts(['সময়কাল', '১৭৫০–১৮৫০'])], 'গৌরবময় বিপ্লব')).toEqual(['similar']);
  });

  it('does not match table rows by their serial number', () => {
    const table = (...rows: string[][]) => ({ type: 'table', columns: ['ক্রম', 'নাম'], rows });
    expect(statuses([table(['১', 'মন্টেস্কু'])], [table(['১', 'রোবসপিয়র'])])).toEqual(['new']);
  });
});

describe('mergeNotes', () => {
  const merge = (existing: object[], incoming: object[], decisions = {}, title = TOPIC) =>
    mergeNotes(note(...existing), { title, blocks: blocks(...incoming) }, decisions);

  it('changes nothing when the same page is uploaded twice', () => {
    const page = [
      facts(['সময়কাল', '১৭৮৯–১৭৯৯'], ['স্লোগান', 'স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব']),
      { type: 'timeline', title: 'ঘটনাক্রম', items: [{ when: '১৭৮৯', title: 'বাস্তিল দুর্গের পতন' }] },
      { type: 'callout', text: 'A Tale of Two Cities উপন্যাসের দুই শহর লন্ডন ও প্যারিস।' },
    ];
    expect(merge(page, page)).toEqual(blocks(...page));
  });

  it('puts a new fact into the list that is already there', () => {
    const result = merge(
      [facts(['সময়কাল', '১৭৮৯–১৭৯৯']), { type: 'callout', text: 'মনে রাখুন' }],
      [facts(['সময়কাল', '১৭৮৯–১৭৯৯'], ['বিপ্লবের শিশু', 'নেপোলিয়ন'])]
    );
    expect(result).toEqual(
      blocks(facts(['সময়কাল', '১৭৮৯–১৭৯৯'], ['বিপ্লবের শিশু', 'নেপোলিয়ন']), {
        type: 'callout',
        text: 'মনে রাখুন',
      })
    );
  });

  it('follows the decision on an entry that looks like an old one', () => {
    const known = [facts(['সময়কাল', '১৭৮৮–১৭৯৯'], ['জন্ম', '১৭৬৯'])];
    const incoming = [facts(['সময়কাল', '১৭৮৯–১৭৯৯'])];
    const entries = compareNotes(note(...known), note(...incoming));
    expect(findUndecided(entries, {})).toHaveLength(1);
    expect(findUndecided(entries, { '0.0': 'skip' })).toHaveLength(0);

    expect(merge(known, incoming, { '0.0': 'skip' })).toEqual(blocks(...known));
    expect(merge(known, incoming, { '0.0': 'replace' })).toEqual(
      blocks(facts(['সময়কাল', '১৭৮৯–১৭৯৯'], ['জন্ম', '১৭৬৯']))
    );
    expect(merge(known, incoming, { '0.0': 'add' })[0]).toMatchObject({ items: { length: 3 } });
  });

  it('replaces an entry of another form by removing the old one', () => {
    const result = merge(
      [{ type: 'bullets', items: ['স্লোগান ছিল স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব'] }, facts(['জন্ম', '১৭৬৯'])],
      [facts(['স্লোগান', 'স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব'])],
      { '0.0': 'replace' }
    );
    expect(result).toEqual(
      blocks(facts(['জন্ম', '১৭৬৯'], ['স্লোগান', 'স্বাধীনতা, সাম্য ও ভ্রাতৃত্ব']))
    );
  });

  it('keeps each heading to its own facts', () => {
    const known = [
      facts(['স্থান', 'ফ্রান্স']),
      { type: 'heading', text: 'ফলাফল' },
      { type: 'paragraph', text: 'রাজতন্ত্রের অবসান ঘটে।' },
      { type: 'heading', text: 'নেতা' },
      { type: 'bullets', items: ['রোবসপিয়র'] },
    ];
    const result = merge(known, [
      { type: 'heading', text: 'ফলাফল' },
      { type: 'paragraph', text: 'ইউরোপে জাতীয়তাবাদ ছড়িয়ে পড়ে।' },
      { type: 'heading', text: 'কারণ' },
      { type: 'bullets', items: ['করের বোঝা'] },
    ]);
    expect(
      result.map((b) => ('text' in b ? plainText(b.text) : b.type))
    ).toEqual([
      'facts',
      'ফলাফল',
      'রাজতন্ত্রের অবসান ঘটে।',
      'ইউরোপে জাতীয়তাবাদ ছড়িয়ে পড়ে।',
      'নেতা',
      'bullets',
      'কারণ',
      'bullets',
    ]);
  });

  it('gives a section of a broader topic its own heading', () => {
    const section = { title: 'শিল্পবিপ্লব', blocks: blocks(facts(['শুরু', 'ইংল্যান্ডে'])) };
    expect(startNote('বৈশ্বিক ইতিহাস', section)[0]).toMatchObject({ type: 'heading', text: 'শিল্পবিপ্লব' });
    expect(startNote('শিল্প বিপ্লব', section)).toHaveLength(1);
    const started = { title: 'বৈশ্বিক ইতিহাস', blocks: startNote('বৈশ্বিক ইতিহাস', section) };
    expect(mergeNotes(started, section, {})).toEqual(started.blocks);
    const other = { title: TOPIC, blocks: blocks(facts(['স্লোগান', 'সাম্য'])) };
    expect(mergeNotes(started, other, {}).map((b) => b.type)).toEqual([
      'heading',
      'facts',
      'heading',
      'facts',
    ]);
  });
});
