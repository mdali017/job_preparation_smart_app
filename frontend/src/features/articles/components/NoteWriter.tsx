'use client';

import { useState } from 'react';
import dynamic from 'next/dynamic';
import { Check, Eye, PenLine, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/formControls';
import type { NoteEditorProps } from './editor/NoteEditor';
import { NoteBlockView } from './NoteBlocks';

// The editor is heavy and only writers need it, so it loads when writing starts.
const NoteEditor = dynamic<NoteEditorProps>(
  () => import('./editor/NoteEditor').then((module) => module.NoteEditor),
  {
    ssr: false,
    loading: () => <div className="h-80 animate-pulse rounded-xl bg-[var(--bg-muted)]" />,
  }
);

interface NoteWriterProps extends NoteEditorProps {
  startWriting?: boolean;
}

/** A note that can be read as learners will see it, or written like a page in Word. */
export function NoteWriter({ blocks, onChange, startWriting = false }: NoteWriterProps) {
  const [writing, setWriting] = useState(startWriting);
  const Icon = writing ? Eye : PenLine;

  return (
    <div className="space-y-4">
      <Button onClick={() => setWriting((prev) => !prev)}>
        <Icon aria-hidden="true" className="h-4 w-4" />
        {writing ? 'শিক্ষার্থী যেমন দেখবে' : 'নোটটি লিখুন / বদলান'}
      </Button>

      {writing ? (
        <NoteEditor blocks={blocks} onChange={onChange} />
      ) : blocks.length === 0 ? (
        <p className="text-base text-[var(--text-secondary)]">এখনো কিছু লেখা হয়নি।</p>
      ) : (
        <div className="space-y-5">
          {blocks.map((block, index) => (
            <div key={index} className="space-y-2">
              {block.check_note ? (
                <div className="flex flex-wrap items-start gap-2 rounded-lg bg-[var(--color-warning-bg)] px-3 py-2.5 text-sm text-[var(--color-warning)]">
                  <TriangleAlert aria-hidden="true" className="mt-1 h-4 w-4 shrink-0" />
                  <p className="min-w-0 flex-1 basis-48">
                    <span className="font-semibold">যাচাই করুন: </span>
                    {block.check_note}
                  </p>
                  <Button
                    onClick={() =>
                      onChange(blocks.map((b, i) => (i === index ? { ...b, check_note: null } : b)))
                    }
                  >
                    <Check aria-hidden="true" className="h-4 w-4" />
                    মিলিয়ে দেখেছি
                  </Button>
                </div>
              ) : null}
              <NoteBlockView block={block} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
