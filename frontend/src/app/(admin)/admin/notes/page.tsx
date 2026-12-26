import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { NotesAdminView } from '@/features/articles/components/NotesAdminView';

export const dynamic = 'force-dynamic';

export default function AdminNotesPage() {
  return (
    <SignedInPage path="/admin/notes" back={{ href: '/admin', label: 'অ্যাডমিন হোম' }} staffOnly>
      <NotesAdminView />
    </SignedInPage>
  );
}
