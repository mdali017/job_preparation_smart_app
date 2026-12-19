import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { ImportsListView } from '@/features/imports/components/ImportsListView';

export const dynamic = 'force-dynamic';

export default function AdminImportsPage() {
  return (
    <SignedInPage path="/admin/imports" back={{ href: '/admin', label: 'অ্যাডমিন হোম' }} staffOnly>
      <ImportsListView />
    </SignedInPage>
  );
}
