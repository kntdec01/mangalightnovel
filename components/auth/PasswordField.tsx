'use client';

import { useState } from 'react';

export default function PasswordField({
  name,
  label,
  autoComplete,
  minLength,
  hint,
}: {
  name: string;
  label: string;
  autoComplete: 'current-password' | 'new-password';
  minLength?: number;
  hint?: string;
}) {
  const [visible, setVisible] = useState(false);

  return <label className="auth-field">
    <span>{label}</span>
    <span className="auth-password-wrap">
      <input
        type={visible ? 'text' : 'password'}
        name={name}
        required
        autoComplete={autoComplete}
        minLength={minLength}
      />
      <button
        type="button"
        className="auth-password-toggle"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        onClick={() => setVisible((current) => !current)}
      >{visible ? 'Hide' : 'Show'}</button>
    </span>
    {hint && <small>{hint}</small>}
  </label>;
}
