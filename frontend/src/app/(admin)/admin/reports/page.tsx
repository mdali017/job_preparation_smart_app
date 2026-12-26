import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { ReportsView } from '@/features/feedback/components/ReportsView';

export const dynamic = 'force-dynamic';

export default function AdminReportsPage() {
  return (
    <SignedInPage path="/admin/reports" back={{ href: '/admin', label: 'অ্যাডমিন হোম' }} staffOnly>
      <ReportsView />
    </SignedInPage>
  );
}
