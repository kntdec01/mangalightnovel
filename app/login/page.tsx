import Link from 'next/link';
import { signIn } from '../(auth)/actions';
import AuthPanel from '@/components/auth/AuthPanel';
import AuthSubmitButton from '@/components/auth/AuthSubmitButton';
import PasswordField from '@/components/auth/PasswordField';

export default async function LoginPage({ searchParams }: {
  searchParams: Promise<{ error?: string; message?: string; next?: string }>;
}) {
  const params = await searchParams;
  const next = params.next?.startsWith('/') && !params.next.startsWith('//') ? params.next : '/';

  return <AuthPanel
    eyebrow="WELCOME BACK"
    title="Log in to your library"
    description="Pick up where you left off and find your next great read."
  >
    {params.error && <p className="alert" role="alert">{params.error}</p>}
    {params.message && <p className="notice" role="status">{params.message}</p>}
    <form action={signIn} className="auth-form">
      <input type="hidden" name="next" value={next} />
      <label className="auth-field">Email
        <input type="email" name="email" required autoComplete="email" autoCapitalize="none" />
      </label>
      <PasswordField name="password" label="Password" autoComplete="current-password" />
      <div className="auth-form-meta"><Link href="/forgot-password">Forgot password?</Link></div>
      <AuthSubmitButton pendingLabel="Signing in…">Log in</AuthSubmitButton>
    </form>
    <p className="auth-switch">New to Loxada? <Link href="/signup">Create an account</Link></p>
  </AuthPanel>;
}
