import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { NewPlanForm } from '@/features/focus-plans/components/NewPlanForm';

export const dynamic = 'force-dynamic';

export default async function NewPlanPage({
  searchParams,
}: {
  searchParams: Promise<{ topic?: string; days?: string }>;
}) {
  const { topic, days } = await searchParams;
  return (
    <SignedInPage path="/plans/new" back={{ href: '/plans', label: 'সব প্ল্যান' }}>
      <NewPlanForm topicId={topic} days={/^\d{1,2}$/.test(days ?? '') ? days : undefined} />
    </SignedInPage>
  );
}
