'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { toBanglaNumber } from '@/lib/banglaNumber';
import { QuestionPlayer } from '@/components/question/QuestionPlayer';
import type { TopicNote } from '../api/topicNotes';
import { StartTestButton } from '@/features/tests/components/StartTestButton';
import { ArticleBookmarkButton } from './ArticleBookmarkButton';
import { Importance } from './Importance';
import { NoteBlocks } from './NoteBlocks';

export function TopicNoteView({ note }: { note: TopicNote }) {
  const [hideAnswers, setHideAnswers] = useState(false);
  const Icon = hideAnswers ? Eye : EyeOff;

  return (
    <article className="mx-auto max-w-3xl space-y-8">
      <header>
        {note.subject_name ? (
          <p className="text-sm font-medium text-[var(--color-primary-hover)]">{note.subject_name}</p>
        ) : null}
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold leading-[1.35] text-[var(--text-primary)] md:text-[2rem]">
            {note.topic_name}
          </h1>
          <Importance value={note.importance} />
        </div>
        {note.summary ? (
          <p className="mt-2 text-lg text-[var(--text-secondary)]">{note.summary}</p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          {note.questions.length > 0 ? (
            <StartTestButton request={{ topic_ids: [note.topic_id], question_count: 5 }}>
              এই টপিকে ৫টি প্রশ্ন দিন
            </StartTestButton>
          ) : null}
          {note.article_id ? <ArticleBookmarkButton articleId={note.article_id} /> : null}
        </div>
      </header>

      {note.blocks.length > 0 ? (
        <section aria-label="নোট" className="space-y-4">
          <button
            type="button"
            aria-pressed={hideAnswers}
            onClick={() => setHideAnswers((prev) => !prev)}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[var(--color-primary-border)] bg-[var(--color-primary-soft)] px-4 text-sm font-semibold text-[var(--color-primary-hover)]"
          >
            <Icon aria-hidden="true" className="h-4 w-4" />
            {hideAnswers ? 'সব উত্তর দেখান' : 'উত্তর ঢেকে নিজেকে যাচাই করুন'}
          </button>
          <div className="rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs sm:p-6">
            <NoteBlocks blocks={note.blocks} hideAnswers={hideAnswers} />
          </div>
        </section>
      ) : (
        <p className="text-base text-[var(--text-secondary)]">এই টপিকের নোট এখনো প্রকাশ হয়নি।</p>
      )}

      {note.questions.length > 0 ? (
        <section>
          <h2 className="text-xl font-bold text-[var(--text-primary)]">যে প্রশ্নগুলো এসেছে</h2>
          <ol className="mt-4 space-y-4">
            {note.questions.map((question, index) => (
              <li key={question.id}>
                <QuestionPlayer number={index + 1} question={question} />
              </li>
            ))}
          </ol>
          {note.has_more_questions ? (
            <p className="mt-4 text-sm text-[var(--text-secondary)]">
              এই টপিকে আরও প্রশ্ন আছে। এখানে প্রথম {toBanglaNumber(note.questions.length)}টি দেখানো হলো।
            </p>
          ) : null}
        </section>
      ) : null}
    </article>
  );
}
