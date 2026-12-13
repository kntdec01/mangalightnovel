import Link from 'next/link';
import { updatePassword } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function UpdatePasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const p = await searchParams;
  return (
    <AuthPanel
      eyebrow="SECURE YOUR ACCOUNT"
      title="Choose a new password"
      description="Use at least 8 characters. You can sign in with it as soon as it is saved."
    >
      {p.error && (
        <p className="alert" role="alert">
          {p.error}
        </p>
      )}
      <form action={updatePassword} className="auth-form">
        <PasswordField
          name="password"
          label="New password"
          autoComplete="new-password"
          minLength={8}
        />
        <PasswordField
          name="confirm_password"
          label="Confirm new password"
          autoComplete="new-password"
          minLength={8}
        />
        <AuthSubmitButton pendingLabel="Saving password…">Save new password</AuthSubmitButton>
      </form>
      <p className="muted" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 20 }}>
        <Link href="/login" style={{ color: 'var(--lx-accent)', fontWeight: 600 }}>
          Back to log in
        </Link>
      </p>
    </AuthPanel>
  );
}
