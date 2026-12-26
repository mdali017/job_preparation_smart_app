'use client';

import type { ChainedCommands, Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  AlignCenter,
  Bold,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  Redo2,
  Subscript,
  Superscript,
  Underline,
  Undo2,
  type LucideIcon,
} from 'lucide-react';
import { HEADING_LEVEL, type TableKind } from '../../utils/noteDoc';

type Command = (chain: ChainedCommands) => ChainedCommands;

interface Tool {
  label: string;
  icon: LucideIcon;
  run: Command;
  isActive: (editor: Editor) => boolean;
}

const mark = (name: string, label: string, icon: LucideIcon): Tool => ({
  label,
  icon,
  run: (chain) => chain.toggleMark(name),
  isActive: (editor) => editor.isActive(name),
});

const TOOLS: readonly Tool[] = [
  mark('bold', 'মোটা', Bold),
  mark('underline', 'নিচে দাগ', Underline),
  mark('highlight', 'হাইলাইট', Highlighter),
  mark('italic', 'বাঁকা', Italic),
  {
    label: 'পয়েন্ট তালিকা',
    icon: List,
    run: (chain) => chain.toggleBulletList(),
    isActive: (editor) => editor.isActive('bulletList'),
  },
  {
    label: 'নম্বর তালিকা',
    icon: ListOrdered,
    run: (chain) => chain.toggleOrderedList(),
    isActive: (editor) => editor.isActive('orderedList'),
  },
  {
    label: 'মাঝখানে',
    icon: AlignCenter,
    run: (chain) => chain.toggleTextAlign('center'),
    isActive: (editor) => editor.isActive({ textAlign: 'center' }),
  },
  mark('superscript', 'ওপরে ছোট (x²)', Superscript),
  mark('subscript', 'নিচে ছোট (H₂O)', Subscript),
];

const STYLES = {
  paragraph: { label: 'সাধারণ লেখা', run: (chain) => chain.setParagraph() },
  heading: {
    label: 'শিরোনাম',
    run: (chain) => chain.setHeading({ level: HEADING_LEVEL[1] }),
  },
  subheading: {
    label: 'উপশিরোনাম',
    run: (chain) => chain.setHeading({ level: HEADING_LEVEL[2] }),
  },
} as const satisfies Record<string, { label: string; run: Command }>;

const insertTable =
  (kind: TableKind, cols: number): Command =>
  (chain) =>
    chain
      .insertTable({ rows: 3, cols, withHeaderRow: kind === 'table' })
      .updateAttributes('table', { kind });

const INSERTS = {
  table: { label: 'টেবিল', run: insertTable('table', 3) },
  facts: { label: 'তথ্য তালিকা (বিষয় | উত্তর)', run: insertTable('facts', 2) },
  timeline: { label: 'সময়রেখা (সময় | ঘটনা | বিস্তারিত)', run: insertTable('timeline', 3) },
  callout: { label: 'গুরুত্বপূর্ণ কথার বাক্স', run: (chain) => chain.toggleWrap('callout') },
  quote: { label: 'উক্তি', run: (chain) => chain.toggleBlockquote() },
} as const satisfies Record<string, { label: string; run: Command }>;

const TABLE_TOOLS: ReadonlyArray<{ label: string; run: Command; danger?: boolean }> = [
  { label: '+ সারি', run: (chain) => chain.addRowAfter() },
  { label: '+ কলাম', run: (chain) => chain.addColumnAfter() },
  { label: 'শিরোনাম সারি', run: (chain) => chain.toggleHeaderRow() },
  { label: 'সারি মুছুন', run: (chain) => chain.deleteRow(), danger: true },
  { label: 'কলাম মুছুন', run: (chain) => chain.deleteColumn(), danger: true },
  { label: 'টেবিল মুছুন', run: (chain) => chain.deleteTable(), danger: true },
];

const SELECT =
  'h-11 shrink-0 rounded-lg border border-[var(--border-default)] bg-[var(--bg-surface)] px-2 text-base text-[var(--text-primary)] sm:text-sm';
const ICON_BUTTON =
  'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-[var(--text-primary)] hover:bg-[var(--bg-muted)] disabled:opacity-40 aria-pressed:bg-[var(--color-primary-soft)] aria-pressed:text-[var(--color-primary-hover)]';

/** Pressing a tool must not take the cursor out of the text. */
const keepFocus = (event: React.MouseEvent) => event.preventDefault();

export function EditorToolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor: current }) => ({
      active: TOOLS.map((tool) => tool.isActive(current)),
      style: current.isActive('heading', { level: HEADING_LEVEL[1] })
        ? 'heading'
        : current.isActive('heading')
          ? 'subheading'
          : 'paragraph',
      inTable: current.isActive('table'),
      canUndo: current.can().undo(),
      canRedo: current.can().redo(),
    }),
  });
  const run = (command: Command) => command(editor.chain().focus()).run();

  return (
    <div className="sticky top-0 z-10 rounded-t-xl border-b border-[var(--border-default)] bg-[var(--bg-surface)]">
      <div
        role="toolbar"
        aria-label="লেখা সাজানোর টুল"
        className="flex items-center gap-1 overflow-x-auto p-1.5 sm:flex-wrap"
      >
        <select
          aria-label="লেখার ধরন"
          value={state.style}
          onChange={(event) => run(STYLES[event.target.value as keyof typeof STYLES].run)}
          className={SELECT}
        >
          {Object.entries(STYLES).map(([value, { label }]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        {TOOLS.map(({ label, icon: Icon, run: command }, index) => (
          <button
            key={label}
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={state.active[index] ?? false}
            onMouseDown={keepFocus}
            onClick={() => run(command)}
            className={ICON_BUTTON}
          >
            <Icon aria-hidden="true" className="h-4.5 w-4.5" />
          </button>
        ))}
        <select
          aria-label="নতুন কিছু বসান"
          value=""
          onChange={(event) => run(INSERTS[event.target.value as keyof typeof INSERTS].run)}
          className={SELECT}
        >
          <option value="" disabled>
            + বসান
          </option>
          {Object.entries(INSERTS)
            // A table cannot hold another table or a box.
            .filter(() => !state.inTable)
            .map(([value, { label }]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
        </select>
        <button
          type="button"
          title="আগের অবস্থায়"
          aria-label="আগের অবস্থায় ফিরুন"
          disabled={!state.canUndo}
          onMouseDown={keepFocus}
          onClick={() => run((chain) => chain.undo())}
          className={ICON_BUTTON}
        >
          <Undo2 aria-hidden="true" className="h-4.5 w-4.5" />
        </button>
        <button
          type="button"
          title="আবার করুন"
          aria-label="আবার করুন"
          disabled={!state.canRedo}
          onMouseDown={keepFocus}
          onClick={() => run((chain) => chain.redo())}
          className={ICON_BUTTON}
        >
          <Redo2 aria-hidden="true" className="h-4.5 w-4.5" />
        </button>
      </div>

      {state.inTable ? (
        <div
          role="toolbar"
          aria-label="টেবিলের টুল"
          className="flex gap-1 overflow-x-auto border-t border-[var(--border-default)] p-1.5"
        >
          {TABLE_TOOLS.map(({ label, run: command, danger }) => (
            <button
              key={label}
              type="button"
              onMouseDown={keepFocus}
              onClick={() => run(command)}
              className={`min-h-[44px] shrink-0 rounded-lg px-3 text-sm font-medium hover:bg-[var(--bg-muted)] ${
                danger ? 'text-[var(--color-error)]' : 'text-[var(--text-primary)]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
