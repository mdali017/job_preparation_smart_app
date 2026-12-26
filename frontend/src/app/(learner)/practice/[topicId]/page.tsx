import Link from 'next/link';
import { notFound } from 'next/navigation';
import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { PracticeSession } from '@/features/practice/components/PracticeSession';
import { createClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

export default async function TopicPracticePage({
  params,
}: {
  params: Promise<{ topicId: string }>;
}) {
  const { topicId } = await params;
  const supabase = await createClient();
  const [{ data: topic }, { data: note }] = await Promise.all([
    supabase.from('topics').select('id, name_bn').eq('id', topicId).maybeSingle(),
    supabase
      .from('articles')
      .select('topic_id')
      .eq('topic_id', topicId)
      .eq('status', 'published')
      .maybeSingle(),
  ]);
  if (!topic) notFound();

  return (
    <SignedInPage path={`/practice/${topicId}`} back={{ href: '/practice', label: 'সব টপিক' }}>
      <div className="mx-auto max-w-3xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-2xl font-bold leading-[1.35] text-[var(--text-primary)] md:text-[2rem]">
            {topic.name_bn}
          </h1>
          {note ? (
            <Link
              href={`/articles/${topicId}`}
              className="inline-flex min-h-[44px] items-center font-semibold text-[var(--color-primary-hover)] underline"
            >
              নোট পড়ুন
            </Link>
          ) : null}
        </div>
        <PracticeSession topicId={topicId} />
      </div>
    </SignedInPage>
  );
}
