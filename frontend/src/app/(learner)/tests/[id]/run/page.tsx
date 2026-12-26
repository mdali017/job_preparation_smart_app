import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { TestRunner } from '@/features/tests/components/TestRunner';

export const dynamic = 'force-dynamic';

export default async function TestRunPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SignedInPage path={`/tests/${id}/run`} back={{ href: '/tests', label: 'সব টেস্ট' }}>
      <TestRunner key={id} testId={id} />
    </SignedInPage>
  );
}
