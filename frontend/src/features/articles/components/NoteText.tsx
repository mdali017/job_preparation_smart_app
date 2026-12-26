import type { ReactNode } from 'react';
import type { RichText, TextMark } from '../types/articles.types';

const WRAP: Record<TextMark, (children: ReactNode) => ReactNode> = {
  bold: (children) => <strong className="font-bold">{children}</strong>,
  italic: (children) => <em>{children}</em>,
  // A little distance keeps the line clear of Bangla vowel signs below the letters.
  underline: (children) => <u className="underline-offset-4">{children}</u>,
  highlight: (children) => (
    <mark className="rounded-sm bg-[var(--note-highlight)] px-0.5 text-inherit">{children}</mark>
  ),
  superscript: (children) => <sup>{children}</sup>,
  subscript: (children) => <sub>{children}</sub>,
};

/** Text of a note with its bold, highlight and so on. Never renders stored HTML. */
export function NoteText({ value }: { value: RichText }) {
  if (typeof value === 'string') return <span className="whitespace-pre-line">{value}</span>;
  return (
    <span className="whitespace-pre-line">
      {value.map((run, index) => (
        <span key={index}>
          {run.marks.reduce<ReactNode>((children, mark) => WRAP[mark](children), run.text)}
        </span>
      ))}
    </span>
  );
}
