import type { NoteBlock, NoteBlockType } from '@/features/articles/types/articles.types';
import { toBanglaNumber } from '@/lib/banglaNumber';

export const BLOCK_META: Record<NoteBlockType, { label: string; hint: string }> = {
  facts: { label: 'তথ্য তালিকা', hint: 'প্রতি লাইনে: বিষয় | উত্তর' },
  timeline: { label: 'সময়রেখা', hint: 'প্রতি লাইনে: সময় | ঘটনা | বিস্তারিত (ঐচ্ছিক)' },
  bullets: { label: 'পয়েন্ট', hint: 'প্রতি লাইনে একটি পয়েন্ট' },
  table: { label: 'টেবিল', hint: 'প্রথম লাইনে কলামের নাম, পরের লাইনগুলোতে সারি; ঘর আলাদা করতে |' },
  callout: { label: 'গুরুত্বপূর্ণ কথা', hint: 'ছোট একটি বাক্য' },
  quote: { label: 'উক্তি', hint: 'উক্তি | কার উক্তি (ঐচ্ছিক)' },
  heading: { label: 'উপশিরোনাম', hint: 'ছোট শিরোনাম' },
};

const cell = (value: string) => value.replace(/\s*\|\s*/g, ' / ').replace(/\s*\n\s*/g, ' ');

/** The block's content as plain lines an editor can change in a text box. */
export function blockToText(block: NoteBlock): string {
  switch (block.type) {
    case 'facts':
      return block.items.map((i) => `${cell(i.label)} | ${cell(i.value)}`).join('\n');
    case 'timeline':
      return block.items
        .map((i) => [i.when, i.title, i.detail].flatMap((v) => (v ? cell(v) : [])).join(' | '))
        .join('\n');
    case 'bullets':
      return block.items.map((i) => i.replace(/\s*\n\s*/g, ' ')).join('\n');
    case 'table':
      return [block.columns, ...block.rows].map((row) => row.map(cell).join(' | ')).join('\n');
    case 'quote':
      return block.by ? `${cell(block.text)} | ${cell(block.by)}` : cell(block.text);
    case 'callout':
    case 'heading':
      return block.text;
  }
}

type ParseResult = { block: NoteBlock } | { error: string };

/** Puts edited lines back into the block, or says which line needs fixing. */
export function textToBlock(block: NoteBlock, text: string): ParseResult {
  const lines = text
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: 'ঘরটি খালি। লেখা দিন অথবা অংশটি মুছে ফেলুন।' };
  const rows = lines.map((line) => line.split('|').map((part) => part.trim()));
  const incomplete = rows.findIndex((row) => !row[0] || !row[1]);
  const missing = { error: `লাইন ${toBanglaNumber(incomplete + 1)}: মাঝে | দিয়ে দুই অংশ লিখুন।` };

  switch (block.type) {
    case 'facts':
      if (incomplete >= 0) return missing;
      return {
        block: {
          ...block,
          items: rows.map(([label = '', ...value]) => ({ label, value: value.join(' | ') })),
        },
      };
    case 'timeline':
      if (incomplete >= 0) return missing;
      return {
        block: {
          ...block,
          items: rows.map(([when = '', title = '', ...detail]) => ({
            when,
            title,
            detail: detail.join(' | ') || null,
          })),
        },
      };
    case 'bullets':
      return { block: { ...block, items: lines } };
    case 'table': {
      const [columns = [], ...body] = rows;
      if (columns.length < 2) return { error: 'টেবিলে অন্তত দুটি কলাম লাগবে।' };
      if (body.length === 0) return { error: 'টেবিলে অন্তত একটি সারি লাগবে।' };
      const uneven = body.findIndex((row) => row.length !== columns.length);
      if (uneven >= 0) {
        return { error: `লাইন ${toBanglaNumber(uneven + 2)}: ঘর ${toBanglaNumber(columns.length)}টি হওয়ার কথা।` };
      }
      return { block: { ...block, columns, rows: body } };
    }
    case 'quote': {
      const parts = lines.join(' ').split('|').map((part) => part.trim());
      const by = parts.length > 1 ? (parts.pop() ?? '') : '';
      const quote = parts.join(' / ');
      return quote ? { block: { ...block, text: quote, by: by || null } } : missing;
    }
    case 'callout':
    case 'heading':
      return { block: { ...block, text: lines.join(' ') } };
  }
}

/** A starting block of each type, filled with an example line to overwrite. */
export function createBlock(type: NoteBlockType): NoteBlock {
  const check_note = null;
  switch (type) {
    case 'facts':
      return { type, title: null, items: [{ label: 'বিষয়', value: 'উত্তর' }], check_note };
    case 'timeline':
      return { type, title: null, items: [{ when: 'সাল', title: 'ঘটনা', detail: null }], check_note };
    case 'bullets':
      return { type, title: null, items: ['নতুন পয়েন্ট'], check_note };
    case 'table':
      return { type, title: null, columns: ['কলাম ১', 'কলাম ২'], rows: [['ক', 'খ']], check_note };
    case 'callout':
      return { type, tone: 'important', text: 'মনে রাখুন', check_note };
    case 'quote':
      return { type, text: 'উক্তি', by: null, check_note };
    case 'heading':
      return { type, text: 'উপশিরোনাম', check_note };
  }
}
