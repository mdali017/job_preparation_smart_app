import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { DailyTaskView } from '@/features/daily-tasks/components/DailyTaskView';

export const dynamic = 'force-dynamic';

export default async function TodayTaskPage({
  searchParams,
}: {
  searchParams: Promise<{ day?: string }>;
}) {
  const day = (await searchParams).day === 'yesterday' ? 'yesterday' : 'today';
  return (
    <SignedInPage path="/tasks/today" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <DailyTaskView key={day} day={day} />
    </SignedInPage>
  );
}
