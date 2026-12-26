'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CARD, ErrorNote, FIELD, LABEL } from '@/components/ui/formControls';
import { useGetQuestionMetadataQuery } from '@/features/questions/api/questionsApi';
import { errorText } from '@/lib/backendQuery';
import { useListNotesQuery } from '../api/notesAdminApi';
import { Importance } from './Importance';

/** Every topic with the state of its note, so that missing ones are easy to spot. */
export function NotesAdminView() {
  const { data: notes, error } = useListNotesQuery();
  const { data: meta, error: metaError } = useGetQuestionMetadataQuery();
  const [subjectId, setSubjectId] = useState('');
  const problem = error ?? metaError;

  if (problem) return <ErrorNote>{errorText(problem, 'নোটগুলো লোড করা যায়নি।')}</ErrorNote>;
  if (!notes || !meta) {
    return <div aria-busy="true" className="h-96 animate-pulse rounded-xl bg-[var(--bg-muted)]" />;
  }
  const noteOf = new Map(notes.map((note) => [note.topic_id, note]));
  const subjects = meta.subjects.filter((s) => !subjectId || s.id === subjectId);

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">টপিক নোট</h1>
      <label className="block max-w-xs">
        <span className={LABEL}>বিষয়</span>
        <select value={subjectId} onChange={(e) => setSubjectId(e.target.value)} className={FIELD}>
          <option value="">সব বিষয়</option>
          {meta.subjects.map((subject) => (
            <option key={subject.id} value={subject.id}>
              {subject.name_bn}
            </option>
          ))}
        </select>
      </label>
      {subjects.map((subject) => {
        const topics = meta.topics.filter((t) => t.subject_id === subject.id);
        if (topics.length === 0) return null;
        return (
          <section key={subject.id} className={CARD}>
            <h2 className="text-lg font-semibold text-[var(--text-primary)]">{subject.name_bn}</h2>
            <ul className="mt-2 divide-y divide-[var(--border-default)]">
              {topics.map((topic) => {
                const note = noteOf.get(topic.id);
                return (
                  <li key={topic.id}>
                    <Link
                      href={`/admin/notes/${topic.id}`}
                      className="flex min-h-[48px] items-center gap-3 text-base text-[var(--text-primary)] hover:text-[var(--color-primary-hover)]"
                    >
                      <span className="flex-1" style={{ paddingLeft: `${topic.depth * 1.25}rem` }}>
                        {topic.name_bn}
                      </span>
                      <Importance value={note?.importance ?? 0} />
                      <span
                        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold ${
                          note?.status === 'published'
                            ? 'bg-[var(--color-success-bg)] text-[var(--color-success)]'
                            : note
                              ? 'bg-[var(--color-warning-bg)] text-[var(--color-warning)]'
                              : 'bg-[var(--bg-muted)] text-[var(--text-secondary)]'
                        }`}
                      >
                        {note ? (note.status === 'published' ? 'প্রকাশিত' : 'খসড়া') : 'নোট নেই'}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
