import { NewPasswordForm } from '@/features/auth/components/NewPasswordForm';
import { SignedInPage } from '@/features/auth/components/SignedInPage';

export const dynamic = 'force-dynamic';

/** Reached from the email link, which signs the visitor in, and from the settings. */
export default function ResetPasswordPage() {
  return (
    <SignedInPage path="/reset-password" back={{ href: '/dashboard', label: 'ড্যাশবোর্ড' }}>
      <NewPasswordForm />
    </SignedInPage>
  );
}
