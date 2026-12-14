import Link from 'next/link';
import { signUp } from '../../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function CreatorSignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthPanel
      eyebrow="JOIN LOXADA CREATORS"
      title="Create Creator Account"
      description="Register to publish your manga and light novels. Verify your email and submit your creator application for administrator approval."
    >
      {params.error && (
        <p className="alert" role="alert">
          {params.error}
        </p>
      )}
      <form action={signUp} className="auth-form">
        <input type="hidden" name="account_type" value="creator" />
        <label>
          Display name
          <input name="display_name" required minLength={2} maxLength={100} autoComplete="name" />
        </label>
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
        </label>
        <PasswordField
          name="password"
          label="Password"
          autoComplete="new-password"
          minLength={8}
          hint="Use at least 8 characters."
        />
        <AuthSubmitButton pendingLabel="Creating account…">Create Creator Account</AuthSubmitButton>
      </form>
      <p className="muted" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 20 }}>
        Already have an account?{' '}
        <Link href="/login?next=/creator" style={{ color: 'var(--lx-accent)', fontWeight: 600 }}>
          Log in
        </Link>
      </p>
    <p className="muted" style={{textAlign:'center'}}><Link href="/signup">Create a reader account instead</Link></p>
    </AuthPanel>
  );
}
