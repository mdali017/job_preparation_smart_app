import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { PlanDetailView } from '@/features/focus-plans/components/PlanDetailView';

export const dynamic = 'force-dynamic';

export default async function PlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <SignedInPage path={`/plans/${id}`} back={{ href: '/plans', label: 'সব প্ল্যান' }}>
      <PlanDetailView planId={id} />
    </SignedInPage>
  );
}
