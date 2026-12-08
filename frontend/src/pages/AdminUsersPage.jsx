import React, { useCallback, useEffect, useState } from 'react';
import { adminUsersApi } from '../api/endpoints';
import { Alert } from '../components/Alert';
import { LoadingScreen } from '../components/LoadingScreen';
import { useRouter } from '../context/RouterContext';

function formatTimestamp(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleDateString(undefined, { dateStyle: 'medium' });
  } catch {
    return value;
  }
}

export function AdminUsersPage() {
  const { navigate } = useRouter();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminUsersApi.list();
      setUsers(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const flashSuccess = (message) => {
    setError(null);
    setSuccess(message);
  };

  const handleToggleStatus = async (user) => {
    const next = user.status === 'ACTIVE' ? 'DISABLED' : 'ACTIVE';
    const verb = next === 'DISABLED' ? 'disable' : 're-enable';
    if (!window.confirm(`${verb === 'disable' ? 'Disable' : 'Re-enable'} ${user.email}?`)) return;
    setSuccess('');
    setError(null);
    try {
      await adminUsersApi.updateStatus(user.id, next);
      flashSuccess(`${user.email} is now ${next.toLowerCase()}.`);
      await load();
    } catch (err) {
      setError(err);
    }
  };

  const handleResetPassword = async (user) => {
    const newPassword = window.prompt(`Set a new password for ${user.email} (min 8 characters):`);
    if (!newPassword) return;
    if (newPassword.length < 8) {
      setError('Password must be at least 8 characters.');
      setSuccess('');
      return;
    }
    setSuccess('');
    setError(null);
    try {
      await adminUsersApi.resetPassword(user.id, newPassword);
      flashSuccess(`Password reset for ${user.email}.`);
    } catch (err) {
      setError(err);
    }
  };

  const handleEdit = async (user) => {
    const fullName = window.prompt('Full name', user.fullName || '');
    if (fullName === null) return;
    const email = window.prompt('Email', user.email || '');
    if (email === null) return;
    setSuccess('');
    setError(null);
    try {
      await adminUsersApi.update(user.id, {
        fullName: fullName.trim(),
        email: email.trim(),
      });
      flashSuccess('User updated.');
      await load();
    } catch (err) {
      setError(err);
    }
  };

  const handleDelete = async (user) => {
    if (!window.confirm(`Permanently delete ${user.email}? This cannot be undone.`)) return;
    setSuccess('');
    setError(null);
    try {
      await adminUsersApi.remove(user.id);
      flashSuccess(`${user.email} deleted.`);
      await load();
    } catch (err) {
      setError(err);
    }
  };

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>User Management</h1>
          <p className="muted">Administer every account registered on TripSync.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
            Refresh
          </button>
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

      {loading ? (
        <LoadingScreen message="Loading users..." />
      ) : users.length === 0 ? (
        <div className="empty-state card">
          <h3>No users found</h3>
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to My Trips
          </button>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Joined</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u) => (
                <tr key={u.id}>
                  <td className="muted-sm">#{u.id}</td>
                  <td>
                    <strong>{u.fullName}</strong>
                  </td>
                  <td>{u.email}</td>
                  <td>
                    <span className={`role-tag role-${(u.role || '').toLowerCase()}`}>
                      {u.role}
                    </span>
                  </td>
                  <td>
                    <span className={`status-chip status-${(u.status || '').toLowerCase()}`}>
                      {u.status}
                    </span>
                  </td>
                  <td className="muted-sm">{formatTimestamp(u.createdAt)}</td>
                  <td>
                    <div className="inline-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleEdit(u)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleToggleStatus(u)}
                      >
                        {u.status === 'ACTIVE' ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => handleResetPassword(u)}
                      >
                        Reset PW
                      </button>
                      <button
                        type="button"
                        className="btn btn-danger btn-sm"
                        onClick={() => handleDelete(u)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
