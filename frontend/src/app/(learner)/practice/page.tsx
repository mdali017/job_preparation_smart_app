import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { PracticeBrowser } from '@/features/practice/components/PracticeBrowser';

export const dynamic = 'force-dynamic';

export default async function PracticePage({
  searchParams,
}: {
  searchParams: Promise<{ subject?: string }>;
}) {
  const { subject } = await searchParams;
  return (
    <SignedInPage path="/practice" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <h1 className="mb-4 text-2xl font-bold leading-[1.3] text-[var(--text-primary)] md:text-[2rem]">
        প্র্যাকটিস
      </h1>
      <PracticeBrowser openSubjectId={subject} />
    </SignedInPage>
  );
}
