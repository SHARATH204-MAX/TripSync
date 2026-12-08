import React, { useState } from 'react';
import { authApi } from '../api/endpoints';
import { decodeJwtPayload, getStoredToken } from '../api/client';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

function formatExpiry(payload) {
  if (!payload || !payload.exp) return null;
  const expires = new Date(payload.exp * 1000);
  return {
    absolute: expires.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
    remaining: Math.max(0, Math.round((expires.getTime() - Date.now()) / 60000)),
  };
}

export function AccountPage() {
  const { navigate } = useRouter();
  const { userEmail, isAdmin, logout, refreshMetadata } = useAuth();

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const payload = decodeJwtPayload(getStoredToken());
  const expiry = formatExpiry(payload);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');

    if (newPassword !== confirmPassword) {
      setError('New password and confirmation do not match.');
      return;
    }
    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters.');
      return;
    }

    setBusy(true);
    try {
      await authApi.changePassword({ currentPassword, newPassword });
      setSuccess('Password updated successfully.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Account</h1>
          <p className="muted">Your profile and sign-in security.</p>
        </div>
      </div>

      <Alert
        error={error}
        success={success}
        onDismiss={() => {
          setError(null);
          setSuccess('');
        }}
      />

      <section className="card">
        <h2 className="card-title">Profile</h2>
        <div className="profile-grid">
          <div className="profile-item">
            <span className="profile-label">Email</span>
            <span className="profile-value">{userEmail}</span>
          </div>
          <div className="profile-item">
            <span className="profile-label">Role</span>
            <span className={`role-tag role-${isAdmin ? 'admin' : 'user'}`}>
              {isAdmin ? 'ADMIN' : 'USER'}
            </span>
          </div>
          {expiry && (
            <div className="profile-item">
              <span className="profile-label">Session expires</span>
              <span className="profile-value">
                {expiry.absolute} ({expiry.remaining} min left)
              </span>
            </div>
          )}
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => {
              refreshMetadata();
            }}
          >
            Refresh session info
          </button>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => {
              logout();
              navigate('/auth');
            }}
          >
            Sign out
          </button>
        </div>
      </section>

      <section className="card">
        <h2 className="card-title">Change password</h2>
        <form onSubmit={handleSubmit} className="form-grid">
          <div className="field field-full">
            <label htmlFor="current-password">Current password</label>
            <input
              id="current-password"
              type="password"
              required
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="new-password">New password</label>
            <input
              id="new-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              placeholder="Minimum 8 characters"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="confirm-password">Confirm new password</label>
            <input
              id="confirm-password"
              type="password"
              required
              minLength={8}
              maxLength={72}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
            />
          </div>

          <div className="field-full form-actions">
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Updating...' : 'Update password'}
            </button>
          </div>
        </form>
      </section>
    </div>
  );
}
