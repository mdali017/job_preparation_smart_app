import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { TestsView } from '@/features/tests/components/TestsView';

export const dynamic = 'force-dynamic';

export default function TestsPage() {
  return (
    <SignedInPage path="/tests" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <TestsView />
    </SignedInPage>
  );
}
