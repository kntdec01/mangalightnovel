import Link from 'next/link';
import { signIn } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith('/') && !params.next.startsWith('//') ? params.next : '/';

  return (
    <AuthPanel
      eyebrow="WELCOME BACK"
      title="Log in to Loxada"
      description="Pick up where you left off, track orders, or open your workspace."
    >
      {params.error && (
        <p className="alert" role="alert">
          {params.error}
        </p>
      )}
      {params.message && (
        <p className="notice" role="status">
          {params.message}
        </p>
      )}
      <form action={signIn} className="auth-form">
        <input type="hidden" name="next" value={next} />
        <label>
          Email
          <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
        </label>
        <PasswordField name="password" label="Password" autoComplete="current-password" />
        <div style={{ display: 'flex', justifyContent: 'flex-end', fontSize: 13 }}>
          <Link href="/forgot-password" className="section-link">
            Forgot password?
          </Link>
        </div>
        <AuthSubmitButton pendingLabel="Signing in…">Log in</AuthSubmitButton>
      </form>
      <p className="muted" style={{ textAlign: 'center', fontSize: 13.5, marginTop: 20 }}>
        New to Loxada?{' '}
        <Link href="/signup" style={{ color: 'var(--lx-accent)', fontWeight: 600 }}>
          Create an account
        </Link>
      </p>
    <p style={{textAlign:"center",marginTop:12}}><Link className="section-link" href="/signup/creator">Create Creator Account</Link></p>
    </AuthPanel>
  );
}
