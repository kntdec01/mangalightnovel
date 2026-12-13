import Link from 'next/link';
import { requestPasswordReset, verifyPasswordResetCode } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; step?: string }>;
}) {
  const p = await searchParams;
  const isCodeStep = p.step === 'code';
  return (
    <AuthPanel
      eyebrow="ACCOUNT RECOVERY"
      title={isCodeStep ? 'Enter your reset code' : 'Reset your password'}
      description={
        isCodeStep
          ? 'Enter your email, the 6-digit code from your inbox, and choose a new password.'
          : 'Enter the email address connected to your account. We will send a reset code.'
      }
    >
      {p.error && (
        <p className="alert" role="alert">
          {p.error}
        </p>
      )}
      {p.message && (
        <p className="notice" role="status">
          {p.message}
        </p>
      )}
      {isCodeStep ? (
        <>
          <form action={verifyPasswordResetCode} className="auth-form">
            <label>
              Email
              <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
            </label>
            <label>
              6-digit code
              <input
                name="token"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                minLength={6}
                required
              />
            </label>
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
            <AuthSubmitButton pendingLabel="Verifying code…">
              Verify code and reset password
            </AuthSubmitButton>
          </form>
          <form
            action={requestPasswordReset}
            className="auth-form"
            style={{ marginTop: 22, paddingTop: 18, borderTop: '1px solid var(--lx-border)' }}
          >
            <label>
              Did not receive a code? Enter your email to resend
              <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
            </label>
            <AuthSubmitButton pendingLabel="Sending code…">Send a new code</AuthSubmitButton>
          </form>
          <p className="muted" style={{ fontSize: 12.5, marginTop: 12 }}>
            If no code arrives, check spam and verify Supabase’s Reset Password email template
            includes <code>{'{{ .Token }}'}</code>.
          </p>
        </>
      ) : (
        <form action={requestPasswordReset} className="auth-form">
          <label>
            Email
            <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
          </label>
          <AuthSubmitButton pendingLabel="Sending code…">Send reset code</AuthSubmitButton>
        </form>
      )}
      <p className="muted" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 20 }}>
        <Link href="/login" style={{ color: 'var(--lx-accent)', fontWeight: 600 }}>
          Back to log in
        </Link>
      </p>
    </AuthPanel>
  );
}
