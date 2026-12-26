import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { ProgressView } from '@/features/progress/components/ProgressView';

export const dynamic = 'force-dynamic';

export default function ProgressPage() {
  return (
    <SignedInPage path="/progress" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <ProgressView />
    </SignedInPage>
  );
}
