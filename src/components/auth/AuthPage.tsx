import React, { useState } from 'react';
import { Eye, EyeOff, FileSpreadsheet, LockKeyhole, ShieldCheck } from 'lucide-react';
import type { AuthenticatedUser } from '../../services/authService';

interface AuthPageProps {
  initialError: string;
  onAuthenticated: (user: AuthenticatedUser) => void;
  onSignIn: (email: string, password: string) => Promise<AuthenticatedUser>;
  onRegister: (
    fullName: string,
    email: string,
    password: string,
    confirmPassword: string
  ) => Promise<AuthenticatedUser>;
}

export const AuthPage: React.FC<AuthPageProps> = ({
  initialError,
  onAuthenticated,
  onSignIn,
  onRegister,
}) => {
  const [isRegistering, setIsRegistering] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState(initialError);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    if (isRegistering && password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = isRegistering
        ? await onRegister(fullName, email, password, confirmPassword)
        : await onSignIn(email, password);
      onAuthenticated(user);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication could not be completed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <div className="auth-brand-badge">
          <FileSpreadsheet size={23} />
        </div>
        <p className="auth-eyebrow">INSURANCE MIS PORTAL</p>
        <h1 id="auth-title">{isRegistering ? 'Create your account' : 'Welcome back'}</h1>
        <p className="auth-intro">
          {isRegistering
            ? 'Set up your secure account to access your reporting workspace.'
            : 'Sign in to access your insurance reporting workspace.'}
        </p>

        <form className="auth-form" onSubmit={handleSubmit}>
          {isRegistering && (
            <label className="auth-field">
              <span>Full name</span>
              <input
                autoComplete="name"
                maxLength={100}
                minLength={2}
                onChange={(event) => setFullName(event.target.value)}
                placeholder="Your full name"
                required
                value={fullName}
              />
            </label>
          )}
          <label className="auth-field">
            <span>Email address</span>
            <input
              autoComplete="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@company.com"
              required
              type="email"
              value={email}
            />
          </label>
          <label className="auth-field">
            <span>Password</span>
            <span className="auth-password-control">
              <input
                autoComplete={isRegistering ? 'new-password' : 'current-password'}
                maxLength={128}
                minLength={isRegistering ? 8 : undefined}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={isRegistering ? 'At least 8 characters' : 'Enter your password'}
                required
                type={showPassword ? 'text' : 'password'}
                value={password}
              />
              <button
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="auth-password-toggle"
                onClick={() => setShowPassword((visible) => !visible)}
                type="button"
              >
                {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
              </button>
            </span>
          </label>
          {isRegistering && (
            <label className="auth-field">
              <span>Confirm password</span>
              <input
                autoComplete="new-password"
                maxLength={128}
                minLength={8}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Re-enter your password"
                required
                type={showPassword ? 'text' : 'password'}
                value={confirmPassword}
              />
            </label>
          )}

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary auth-submit" disabled={isSubmitting} type="submit">
            {isSubmitting ? 'Please wait…' : isRegistering ? 'Create account' : 'Sign in'}
          </button>
        </form>

        <p className="auth-switch">
          {isRegistering ? 'Already have an account?' : 'New to the portal?'}{' '}
          <button
            onClick={() => {
              setIsRegistering((value) => !value);
              setError('');
            }}
            type="button"
          >
            {isRegistering ? 'Sign in' : 'Create an account'}
          </button>
        </p>
        <div className="auth-security-note">
          <ShieldCheck size={16} />
          <span>
            <LockKeyhole size={13} /> Your account is protected with secure authentication.
          </span>
        </div>
      </section>
      <p className="auth-footer">Analytics, commission &amp; policy intelligence</p>
    </main>
  );
};
