import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { TestResultView } from '@/features/tests/components/TestResultView';

export const dynamic = 'force-dynamic';

export default async function TestResultPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SignedInPage path={`/tests/${id}/result`} back={{ href: '/tests', label: 'সব টেস্ট' }}>
      <TestResultView key={id} testId={id} />
    </SignedInPage>
  );
}
