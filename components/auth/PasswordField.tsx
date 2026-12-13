'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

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

  return (
    <label>
      <span>{label}</span>
      <span className="auth-pw-wrap">
        <input
          type={visible ? 'text' : 'password'}
          name={name}
          required
          autoComplete={autoComplete}
          minLength={minLength}
        />
        <button
          type="button"
          className="auth-pw-toggle"
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          onClick={() => setVisible((current) => !current)}
        >
          {visible ? <EyeOff className="ico-sm" /> : <Eye className="ico-sm" />}
        </button>
      </span>
      {hint && (
        <small className="muted" style={{ fontWeight: 400 }}>
          {hint}
        </small>
      )}
    </label>
  );
}
