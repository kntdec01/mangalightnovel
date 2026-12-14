import Link from 'next/link';
import { requestPasswordReset } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';

export default async function ForgotPasswordPage({searchParams}: {searchParams: Promise<{error?: string; message?: string}>}) {
  const p = await searchParams;
  return (
    <AuthPanel eyebrow="ACCOUNT RECOVERY" title="Reset your password" description="Enter your account email and we will send you a secure link to choose a new password.">
      {p.error && <p className="alert" role="alert">{p.error}</p>}
      {p.message && <p className="notice" role="status">{p.message}</p>}
      <form action={requestPasswordReset} className="auth-form">
        <label>Email address<input type="email" name="email" required autoComplete="email" autoCapitalize="none" /></label>
        <AuthSubmitButton pendingLabel="Sending link…">Send reset link</AuthSubmitButton>
      </form>
      <p className="muted" style={{textAlign:'center',fontSize:13.5,marginTop:20}}>Check your spam folder if the email does not arrive. <Link href="/login">Back to log in</Link></p>
    </AuthPanel>
  );
}
