import Link from 'next/link';
import { signUp } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function SignupPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  return (
    <AuthPanel
      eyebrow="JOIN THE COMMUNITY"
      title="Create your account"
      description="Build a personal library, follow your favorite series, and discover independent creators."
    >
      {params.error && (
        <p className="alert" role="alert">
          {params.error}
        </p>
      )}
      <form action={signUp} className="auth-form">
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
        <AuthSubmitButton pendingLabel="Creating account…">Create account</AuthSubmitButton>
      </form>
      <p className="muted" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 20 }}>
        Already have an account?{' '}
        <Link href="/login" style={{ color: 'var(--lx-accent)', fontWeight: 600 }}>
          Log in
        </Link>
      </p>
    <p style={{textAlign:"center",marginTop:12}}><Link className="section-link" href="/signup/creator">Create Creator Account</Link></p>
    </AuthPanel>
  );
}
