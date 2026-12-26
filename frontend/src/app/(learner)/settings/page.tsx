import { AccountSection } from '@/features/auth/components/AccountSection';
import { SignedInPage } from '@/features/auth/components/SignedInPage';
import { StudyGoalForm } from '@/features/auth/components/StudyGoalForm';

export const dynamic = 'force-dynamic';

export default function SettingsPage() {
  return (
    <SignedInPage path="/settings" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <StudyGoalForm />
      <AccountSection />
    </SignedInPage>
  );
}
