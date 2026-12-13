import Link from 'next/link';
import { requestPasswordReset } from '../(auth)/actions';
import { verifyPasswordResetCode } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function ForgotPasswordPage({searchParams}:{searchParams:Promise<{error?:string;message?:string;step?:string}>}) {
 const p=await searchParams;
 const isCodeStep=p.step==='code';
 return <AuthPanel
  eyebrow="ACCOUNT RECOVERY"
  title={isCodeStep?'Enter your reset code':'Reset your password'}
  description={isCodeStep?'Enter the same email, the 6-digit code from your inbox, and choose a new password.':'Enter the email address connected to your account. We’ll send a reset code if it matches an account.'}
 >
  {p.error&&<p className="alert" role="alert">{p.error}</p>}
  {p.message&&<p className="notice" role="status">{p.message}</p>}
  {isCodeStep?<>
   <form action={verifyPasswordResetCode} className="auth-form">
    <label className="auth-field">Email
     <input type="email" name="email" required autoComplete="email" autoCapitalize="none"/>
    </label>
    <label className="auth-field">6-digit code
     <input name="token" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} minLength={6} required/>
    </label>
    <PasswordField name="password" label="New password" autoComplete="new-password" minLength={8}/>
    <PasswordField name="confirm_password" label="Confirm new password" autoComplete="new-password" minLength={8}/>
    <AuthSubmitButton pendingLabel="Verifying code…">Verify code and reset password</AuthSubmitButton>
   </form>
   <form action={requestPasswordReset} className="auth-resend-form">
    <label className="auth-field">Didn't receive a code? Enter your email to resend
     <input type="email" name="email" required autoComplete="email" autoCapitalize="none"/>
    </label>
    <AuthSubmitButton pendingLabel="Sending code…">Send a new code</AuthSubmitButton>
   </form>
   <p className="auth-reset-help">
    If no code arrives, check your spam folder. Supabase’s Reset Password email template must include <code>{'{{ .Token }}'}</code>, and email delivery must be configured; otherwise the email may contain a link or never arrive.
   </p>
  </>:<form action={requestPasswordReset} className="auth-form">
   <label className="auth-field">Email
    <input type="email" name="email" required autoComplete="email" autoCapitalize="none"/>
   </label>
   <AuthSubmitButton pendingLabel="Sending code…">Send reset code</AuthSubmitButton>
  </form>}
  <p className="auth-switch"><Link href="/login">Back to log in</Link></p>
 </AuthPanel>;
}
