import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { StudyGoalForm } from '@/features/auth/components/StudyGoalForm';

export const dynamic = 'force-dynamic';

export default function OnboardingPage() {
  return (
    <SignedInPage path="/onboarding" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <StudyGoalForm firstTime />
    </SignedInPage>
  );
}
