import { NotesIndex } from '@/features/articles/components/NotesIndex';
import { SignedInPage } from '@/features/auth/components/SignedInPage';

export const dynamic = 'force-dynamic';

export default function ArticlesPage() {
  return (
    <SignedInPage path="/articles" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <NotesIndex />
    </SignedInPage>
  );
}
