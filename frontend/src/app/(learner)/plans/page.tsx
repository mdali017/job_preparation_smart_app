import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { PlansView } from '@/features/focus-plans/components/PlansView';

export const dynamic = 'force-dynamic';

export default function PlansPage() {
  return (
    <SignedInPage path="/plans" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <PlansView />
    </SignedInPage>
  );
}
