'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { Button, CARD, ErrorNote, LABEL, TEXT_AREA } from '@/components/ui/formControls';
import { errorText } from '@/lib/backendQuery';
import { toBanglaNumber } from '@/lib/banglaNumber';
import {
  useDraftNoteMutation,
  useGetNoteForEditingQuery,
  useSaveNoteMutation,
} from '../api/notesAdminApi';
import type { NoteBlock } from '../types/articles.types';
import type { NoteStatus, TopicNoteForEditing } from '../types/notesAdmin.types';
import { boldShare, MAX_BOLD_SHARE } from '../utils/boldShare';
import { ImportanceSelect } from './Importance';
import { NoteWriter } from './NoteWriter';

function NoteForm({ topicId, stored }: { topicId: string; stored: TopicNoteForEditing }) {
  const { topic, article } = stored;
  const [saveNote, saving] = useSaveNoteMutation();
  const [draftNote, drafting] = useDraftNoteMutation();
  const [summary, setSummary] = useState(article?.one_line_summary ?? '');
  const [importance, setImportance] = useState(article?.importance ?? 0);
  const [blocks, setBlocks] = useState<NoteBlock[]>(article?.blocks ?? []);
  const [version, setVersion] = useState(article?.updated_at ?? null);
  const [status, setStatus] = useState<NoteStatus | null>(article?.status ?? null);
  const [saved, setSaved] = useState(false);
  /** A new draft gives the editor a fresh page; typing must not. */
  const [draftCount, setDraftCount] = useState(0);
  const [replacing, setReplacing] = useState(false);

  const share = boldShare(blocks);
  const unchecked = blocks.filter((block) => block.check_note).length;
  const isEmpty = !blocks.some((block) => block.type !== 'heading');
  const change = (update: () => void) => {
    update();
    setSaved(false);
  };

  async function save(next: NoteStatus) {
    const { data } = await saveNote({
      topicId,
      input: { summary: summary.trim(), importance, status: next, blocks, base_updated_at: version },
    });
    if (!data) return;
    setVersion(data.updated_at);
    setStatus(data.status);
    setSaved(true);
  }

  async function writeDraft() {
    setReplacing(false);
    const { data } = await draftNote(topicId);
    if (!data) return;
    change(() => {
      setBlocks(data.blocks);
      setSummary((prev) => prev || data.summary);
      setDraftCount((prev) => prev + 1);
    });
  }

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold leading-[1.3] text-[var(--text-primary)]">{topic.name_bn}</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            {status === 'published' ? 'প্রকাশিত নোট' : status === 'draft' ? 'খসড়া নোট' : 'এখনো নোট নেই'}
          </p>
        </div>
        <Button
          busy={drafting.isLoading}
          onClick={() => (isEmpty ? void writeDraft() : setReplacing(true))}
        >
          <Sparkles aria-hidden="true" className="h-4 w-4" />
          AI খসড়া তৈরি করুন
        </Button>
      </header>
      {drafting.isLoading ? (
        <p role="status" className="text-base text-[var(--text-secondary)]">
          এই টপিকের প্রকাশিত প্রশ্ন থেকে খসড়া লেখা হচ্ছে। এক-দুই মিনিট লাগতে পারে।
        </p>
      ) : null}
      {replacing ? (
        <div role="alertdialog" aria-label="খসড়া বদলানো" className={`${CARD} space-y-3`}>
          <p className="text-base text-[var(--text-primary)]">
            এখানে লেখা নোটের জায়গায় নতুন খসড়া বসবে। সংরক্ষণ না করা পর্যন্ত আগের নোট বদলাবে না।
          </p>
          <div className="flex gap-2">
            <Button look="primary" onClick={() => void writeDraft()}>
              নতুন খসড়া বসান
            </Button>
            <Button onClick={() => setReplacing(false)}>থাক</Button>
          </div>
        </div>
      ) : null}
      <ErrorNote>{drafting.error ? errorText(drafting.error) : null}</ErrorNote>
      {drafting.data ? (
        <p className="rounded-lg bg-[var(--color-info-bg)] px-3 py-2.5 text-sm text-[var(--color-info)]">
          {toBanglaNumber(drafting.data.question_count)}টি প্রশ্ন থেকে লেখা AI খসড়া। প্রতিটি তথ্য প্রশ্নের
          সাথে মিলিয়ে তারপর প্রকাশ করুন।
        </p>
      ) : null}

      <div className={`${CARD} grid gap-4 sm:grid-cols-[1fr_10rem]`}>
        <label className="block">
          <span className={LABEL}>এক কথায় সার</span>
          <textarea
            rows={2}
            maxLength={2000}
            value={summary}
            onChange={(event) => change(() => setSummary(event.target.value))}
            className={TEXT_AREA}
          />
        </label>
        <ImportanceSelect
          value={importance}
          onChange={(value) => change(() => setImportance(value))}
        />
      </div>

      <div className={CARD}>
        <NoteWriter
          key={draftCount}
          blocks={blocks}
          onChange={(next) => change(() => setBlocks(next))}
          startWriting={blocks.length === 0}
        />
      </div>

      {share > MAX_BOLD_SHARE ? (
        <p className="rounded-lg bg-[var(--color-warning-bg)] px-3 py-2.5 text-sm text-[var(--color-warning)]">
          লেখার {toBanglaNumber(Math.round(share * 100))}% বোল্ড। ২০%-এর কম রাখলে আসল কথাগুলো চোখে পড়বে।
        </p>
      ) : null}
      <ErrorNote>{saving.error ? errorText(saving.error) : null}</ErrorNote>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          look="primary"
          busy={saving.isLoading && saving.originalArgs?.input.status === 'published'}
          disabled={saving.isLoading || isEmpty || unchecked > 0}
          onClick={() => void save('published')}
        >
          যাচাই করে প্রকাশ করুন
        </Button>
        <Button
          busy={saving.isLoading && saving.originalArgs?.input.status === 'draft'}
          disabled={saving.isLoading}
          onClick={() => void save('draft')}
        >
          {status === 'published' ? 'খসড়ায় ফিরিয়ে নিন' : 'খসড়া সংরক্ষণ'}
        </Button>
        {unchecked > 0 ? (
          <p className="text-sm text-[var(--color-warning)]">
            যাচাই বাকি {toBanglaNumber(unchecked)}টি অংশ
          </p>
        ) : null}
        {saved ? (
          <p role="status" className="text-sm font-medium text-[var(--color-success)]">
            সংরক্ষণ হয়েছে।
          </p>
        ) : null}
      </div>
    </div>
  );
}

export function NoteEditorView({ topicId }: { topicId: string }) {
  const { data, error } = useGetNoteForEditingQuery(topicId, { refetchOnMountOrArgChange: true });
  if (error) return <ErrorNote>{errorText(error, 'নোটটি লোড করা যায়নি।')}</ErrorNote>;
  if (!data) {
    return <div aria-busy="true" className="h-96 animate-pulse rounded-xl bg-[var(--bg-muted)]" />;
  }
  return <NoteForm topicId={topicId} stored={data} />;
}
