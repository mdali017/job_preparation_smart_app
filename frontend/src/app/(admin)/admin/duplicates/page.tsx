import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { DuplicatesView } from '@/features/duplicates/components/DuplicatesView';

export const dynamic = 'force-dynamic';

export default function AdminDuplicatesPage() {
  return (
    <SignedInPage path="/admin/duplicates" back={{ href: '/admin', label: 'অ্যাডমিন হোম' }} staffOnly>
      <DuplicatesView />
    </SignedInPage>
  );
}
