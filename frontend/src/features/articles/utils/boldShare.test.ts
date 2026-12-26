import { describe, expect, it } from 'vitest';
import type { NoteBlock } from '../types/articles.types';
import { boldShare } from './boldShare';

const bold = (text: string) => ({ text, marks: ['bold' as const] });
const plain = (text: string) => ({ text, marks: [] });

describe('boldShare', () => {
  it('compares bold letters with all letters, spaces aside', () => {
    const blocks: NoteBlock[] = [
      { type: 'heading', text: 'শিরোনাম', check_note: null },
      { type: 'paragraph', text: [bold('ab'), plain(' cdefgh')], check_note: null },
      { type: 'facts', title: null, items: [{ label: 'xy', value: [bold('z')] }], check_note: null },
    ];
    expect(boldShare(blocks)).toBeCloseTo(3 / 11);
  });

  it('is zero for an empty or plain note', () => {
    expect(boldShare([])).toBe(0);
    expect(boldShare([{ type: 'paragraph', text: 'সাধারণ', check_note: null }])).toBe(0);
  });
});
