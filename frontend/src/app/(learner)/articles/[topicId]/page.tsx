import { notFound } from 'next/navigation';
import { getTopicNote } from '@/features/articles/api/topicNotes';
import { TopicNoteView } from '@/features/articles/components/TopicNoteView';
import { SignedInPage } from '@/features/auth/components/SignedInPage';

export const dynamic = 'force-dynamic';

export default async function TopicNotePage({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  const note = await getTopicNote(topicId);
  if (!note) notFound();

  return (
    <SignedInPage path={`/articles/${topicId}`} back={{ href: '/articles', label: 'সব নোট' }}>
      <TopicNoteView note={note} />
    </SignedInPage>
  );
}
