'use client';

import { useFormStatus } from 'react-dom';

export default function AuthSubmitButton({
  children,
  pendingLabel,
}: {
  children: React.ReactNode;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();
  return <button className="button auth-submit" type="submit" disabled={pending}>
    {pending ? pendingLabel : children}
  </button>;
}
