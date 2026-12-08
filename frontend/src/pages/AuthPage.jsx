import React, { useState } from 'react';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

export function AuthPage() {
  const { login, register } = useAuth();
  const { searchParams, navigate } = useRouter();
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const redirectTo = searchParams.get('redirect') || '/';

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email.trim(), password);
        navigate(redirectTo, { replace: true });
      } else {
        await register(fullName.trim(), email.trim(), password);
        setSuccess('Account created! Sign in with your new credentials.');
        setMode('login');
        setPassword('');
      }
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="auth-card">
        <div className="auth-header">
          <div className="brand-mark brand-mark-lg">TS</div>
          <h1>TripSync</h1>
          <p className="muted">
            Plan itineraries, split expenses, settle balances, and manage shared travel documents.
          </p>
        </div>

        <div className="segmented-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`segmented-tab ${mode === 'login' ? 'active' : ''}`}
            onClick={() => {
              setMode('login');
              setError(null);
            }}
          >
            Sign In
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'register'}
            className={`segmented-tab ${mode === 'register' ? 'active' : ''}`}
            onClick={() => {
              setMode('register');
              setError(null);
              setSuccess('');
            }}
          >
            Create Account
          </button>
        </div>

        <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

        <form onSubmit={handleSubmit} className="stack-md">
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-fullname">Full Name</label>
              <input
                id="auth-fullname"
                type="text"
                required
                maxLength={100}
                placeholder="Alex Morgan"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              type="email"
              required
              maxLength={150}
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              type="password"
              required
              minLength={mode === 'register' ? 8 : 1}
              maxLength={72}
              placeholder={mode === 'register' ? 'Minimum 8 characters' : 'Enter your password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>

          <button type="submit" className="btn btn-primary btn-block" disabled={loading}>
            {loading
              ? 'Please wait...'
              : mode === 'login'
              ? 'Sign In'
              : 'Create Account'}
          </button>
        </form>
      </div>
    </div>
  );
}
