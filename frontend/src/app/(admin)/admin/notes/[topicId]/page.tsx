import { NoteEditorView } from '@/features/articles/components/NoteEditorView';
import { SignedInPage } from '@/features/auth/components/SignedInPage';

export const dynamic = 'force-dynamic';

export default async function AdminNotePage({ params }: { params: Promise<{ topicId: string }> }) {
  const { topicId } = await params;
  return (
    <SignedInPage
      path={`/admin/notes/${topicId}`}
      back={{ href: '/admin/notes', label: 'সব নোট' }}
      staffOnly
    >
      <NoteEditorView key={topicId} topicId={topicId} />
    </SignedInPage>
  );
}
