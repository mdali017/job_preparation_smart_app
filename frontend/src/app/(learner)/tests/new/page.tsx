import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { NewTestForm } from '@/features/tests/components/NewTestForm';

export const dynamic = 'force-dynamic';

export default function NewTestPage() {
  return (
    <SignedInPage path="/tests/new" back={{ href: '/tests', label: 'সব টেস্ট' }}>
      <NewTestForm />
    </SignedInPage>
  );
}
