'use client';

import { useState } from 'react';
import { Info, Lightbulb, Quote, TriangleAlert } from 'lucide-react';
import type { NoteBlock, RichText } from '../types/articles.types';
import { NoteText } from './NoteText';

interface NoteBlocksProps {
  blocks: readonly NoteBlock[];
  /** Self-test: answers stay covered until tapped. */
  hideAnswers?: boolean;
}

const CALLOUT_STYLE = {
  important: {
    icon: Lightbulb,
    className: 'border-[var(--color-primary)] bg-[var(--color-primary-soft)]',
  },
  note: { icon: Info, className: 'border-[var(--color-info)] bg-[var(--color-info-bg)]' },
  warning: {
    icon: TriangleAlert,
    className: 'border-[var(--color-warning)] bg-[var(--color-warning-bg)]',
  },
} as const;

/** The answer keeps its own size while covered, so revealing it never moves the page. */
function Answer({ text, hidden }: { text: RichText; hidden: boolean }) {
  const [shown, setShown] = useState(false);
  if (!hidden) return <NoteText value={text} />;
  if (shown) {
    return (
      <span className="flex min-h-[44px] items-center border border-transparent px-2">
        <NoteText value={text} />
      </span>
    );
  }
  return (
    <button
      type="button"
      onClick={() => setShown(true)}
      aria-label="উত্তর দেখুন"
      className="min-h-[44px] w-full rounded-md border border-dashed border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-2 text-left text-transparent select-none"
    >
      {/* Highlights would show through the cover, so they are covered as well. */}
      <span aria-hidden="true" className="[&_mark]:bg-transparent">
        <NoteText value={text} />
      </span>
    </button>
  );
}

function BlockTitle({ title }: { title: string | null }) {
  if (!title) return null;
  return <h4 className="mb-2 text-base font-semibold text-[var(--text-primary)]">{title}</h4>;
}

export function NoteBlockView({
  block,
  hideAnswers = false,
}: {
  block: NoteBlock;
  hideAnswers?: boolean;
}) {
  switch (block.type) {
    case 'heading':
      if (block.level === 2) {
        return (
          <h4
            className={`text-base font-semibold text-[var(--text-primary)] ${block.align ? 'text-center' : ''}`}
          >
            <NoteText value={block.text} />
          </h4>
        );
      }
      return (
        <h3
          className={`text-lg font-bold leading-[1.4] text-[var(--text-primary)] ${
            block.align ? 'text-center' : 'border-l-4 border-[var(--color-primary)] pl-3'
          }`}
        >
          <NoteText value={block.text} />
        </h3>
      );

    case 'paragraph':
      return (
        <p className={`text-base text-[var(--text-primary)] ${block.align ? 'text-center' : ''}`}>
          <NoteText value={block.text} />
        </p>
      );

    case 'facts':
      return (
        <div>
          <BlockTitle title={block.title} />
          <dl className="divide-y divide-[var(--border-default)] overflow-hidden rounded-lg border border-[var(--border-default)]">
            {block.items.map((item, index) => (
              <div key={index} className="grid grid-cols-[2fr_3fr] items-center gap-3 px-3 py-2.5 sm:px-4">
                <dt className="text-sm text-[var(--text-secondary)] sm:text-base">
                  <NoteText value={item.label} />
                </dt>
                <dd className="text-base font-semibold text-[var(--text-primary)]">
                  <Answer text={item.value} hidden={hideAnswers} />
                </dd>
              </div>
            ))}
          </dl>
        </div>
      );

    case 'bullets': {
      const List = block.ordered ? 'ol' : 'ul';
      return (
        <div>
          <BlockTitle title={block.title} />
          <List
            className={`space-y-1.5 text-base text-[var(--text-primary)] marker:text-[var(--color-primary)] ${
              block.ordered ? 'list-[bengali] pl-7' : 'list-disc pl-5'
            }`}
          >
            {block.items.map((item, index) => (
              <li key={index}>
                <NoteText value={item} />
              </li>
            ))}
          </List>
        </div>
      );
    }

    case 'timeline':
      return (
        <div>
          <BlockTitle title={block.title} />
          <ol className="ml-2 space-y-4 border-l-2 border-[var(--color-primary-border)]">
            {block.items.map((item, index) => (
              <li key={index} className="relative pl-5">
                <span
                  aria-hidden="true"
                  className="absolute -left-[7px] top-2 h-3 w-3 rounded-full bg-[var(--color-primary)]"
                />
                <p className="text-sm font-semibold tabular-nums text-[var(--color-primary-hover)]">
                  <NoteText value={item.when} />
                </p>
                <div className="text-base font-semibold text-[var(--text-primary)]">
                  <Answer text={item.title} hidden={hideAnswers} />
                </div>
                {item.detail && !hideAnswers ? (
                  <p className="text-sm text-[var(--text-secondary)]">
                    <NoteText value={item.detail} />
                  </p>
                ) : null}
              </li>
            ))}
          </ol>
        </div>
      );

    case 'table':
      return (
        <div>
          <BlockTitle title={block.title} />
          <div className="overflow-x-auto rounded-lg border border-[var(--border-default)]">
            <table className="w-full text-left text-base">
              {block.columns.some((column) => column.length > 0) ? (
                <thead className="bg-[var(--bg-muted)] text-sm text-[var(--text-secondary)]">
                  <tr>
                    {block.columns.map((column, index) => (
                      <th key={index} scope="col" className="px-3 py-2 font-semibold sm:px-4">
                        <NoteText value={column} />
                      </th>
                    ))}
                  </tr>
                </thead>
              ) : null}
              <tbody className="divide-y divide-[var(--border-default)]">
                {block.rows.map((row, rowIndex) => (
                  <tr key={rowIndex}>
                    {row.map((value, index) => (
                      <td
                        key={index}
                        className="px-3 py-2.5 align-middle text-[var(--text-primary)] sm:px-4"
                      >
                        <Answer text={value} hidden={hideAnswers && index > 0 && value.length > 0} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );

    case 'callout': {
      const { icon: Icon, className } = CALLOUT_STYLE[block.tone];
      return (
        <p
          className={`flex gap-2.5 rounded-lg border-l-4 px-3 py-2.5 text-base text-[var(--text-primary)] ${className}`}
        >
          <Icon aria-hidden="true" className="mt-1 h-5 w-5 shrink-0" />
          <NoteText value={block.text} />
        </p>
      );
    }

    case 'quote':
      return (
        <figure className="rounded-lg bg-[var(--bg-muted)] px-4 py-3">
          <blockquote className="flex gap-2.5 text-base text-[var(--text-primary)]">
            <Quote aria-hidden="true" className="mt-1 h-4 w-4 shrink-0 text-[var(--color-primary)]" />
            <NoteText value={block.text} />
          </blockquote>
          {block.by ? (
            <figcaption className="mt-1 pl-6.5 text-sm text-[var(--text-secondary)]">
              {block.by}
            </figcaption>
          ) : null}
        </figure>
      );
  }
}

export function NoteBlocks({ blocks, hideAnswers = false }: NoteBlocksProps) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => (
        // Turning the self-test on again covers every answer, so the key includes the mode.
        <NoteBlockView key={`${index}-${hideAnswers}`} block={block} hideAnswers={hideAnswers} />
      ))}
    </div>
  );
}
