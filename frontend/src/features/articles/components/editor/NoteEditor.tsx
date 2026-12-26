'use client';

import { useRef } from 'react';
import { EditorContent, useEditor } from '@tiptap/react';
import type { NoteBlock } from '../../types/articles.types';
import { blocksToDoc, docToBlocks } from '../../utils/noteDoc';
import { EditorToolbar } from './EditorToolbar';
import { noteExtensions } from './noteExtensions';
import './noteEditor.css';

export interface NoteEditorProps {
  /** The note to start from; later changes to this prop do not touch the text being written. */
  blocks: readonly NoteBlock[];
  onChange: (blocks: NoteBlock[]) => void;
}

export function NoteEditor({ blocks, onChange }: NoteEditorProps) {
  const lastSaved = useRef<string | null>(null);
  lastSaved.current ??= JSON.stringify(docToBlocks(blocksToDoc(blocks)));

  const editor = useEditor({
    extensions: noteExtensions,
    content: blocksToDoc(blocks),
    immediatelyRender: false,
    editorProps: {
      attributes: {
        class: 'note-editor',
        lang: 'bn',
        role: 'textbox',
        'aria-multiline': 'true',
        'aria-label': 'নোটের লেখা',
        // Browsers have no Bangla dictionary and would underline every word in red.
        spellcheck: 'false',
      },
    },
    onUpdate: ({ editor: current }) => {
      const next = docToBlocks(current.getJSON());
      const text = JSON.stringify(next);
      // Moving around adds blank lines that mean nothing in the note.
      if (text === lastSaved.current) return;
      lastSaved.current = text;
      onChange(next);
    },
  });

  return (
    <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] focus-within:border-[var(--color-primary)]">
      {editor ? <EditorToolbar editor={editor} /> : <div className="h-14" />}
      <EditorContent editor={editor} />
    </div>
  );
}
