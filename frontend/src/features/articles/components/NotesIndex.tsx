import Link from 'next/link';
import { getPublishedNotes } from '../api/topicNotes';
import { SavedNotes } from './SavedNotes';
import { Importance } from './Importance';

export async function NotesIndex() {
  const subjects = await getPublishedNotes();

  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        টপিক নোট
      </h1>
      {subjects.length === 0 ? (
        <p className="text-base text-[var(--text-secondary)]">
          এখনো কোনো নোট প্রকাশ হয়নি। নতুন নোট এলে এখানে দেখা যাবে।
        </p>
      ) : null}
      <SavedNotes notes={subjects.flatMap((subject) => subject.notes)} />
      {subjects.map((subject) => (
        <section key={subject.id}>
          <h2 className="text-lg font-semibold text-[var(--text-primary)]">{subject.name}</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {subject.notes.map((note) => (
              <li key={note.topic_id}>
                <Link
                  href={`/articles/${note.topic_id}`}
                  className="block h-full rounded-xl border border-[var(--border-default)] bg-[var(--bg-surface)] p-4 shadow-xs hover:border-[var(--color-primary-border)]"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="text-base font-semibold text-[var(--text-primary)]">
                      {note.topic_name}
                    </span>
                    <Importance value={note.importance} />
                  </span>
                  <span className="mt-1 line-clamp-2 text-sm text-[var(--text-secondary)]">
                    {note.summary}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
