import React, { useCallback, useEffect, useState } from 'react';
import { notificationsApi } from '../api/endpoints';
import { Alert } from '../components/Alert';
import { LoadingScreen } from '../components/LoadingScreen';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

const TYPE_LABELS = {
  INVITATION_RECEIVED: 'Invitation',
  INVITATION_ACCEPTED: 'Accepted',
  INVITATION_REJECTED: 'Declined',
};

function formatTimestamp(value) {
  if (!value) return '';
  try {
    return new Date(value).toLocaleString(undefined, {
      dateStyle: 'medium',
      timeStyle: 'short',
    });
  } catch {
    return value;
  }
}

export function NotificationsPage() {
  const { navigate } = useRouter();
  const { setUnreadCount } = useAuth();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const applyItems = useCallback(
    (next) => {
      setItems(next);
      setUnreadCount(next.filter((n) => !n.read).length);
    },
    [setUnreadCount]
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await notificationsApi.list();
      applyItems(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [applyItems]);

  useEffect(() => {
    load();
  }, [load]);

  const handleMarkRead = async (notification) => {
    if (notification.read) return;
    setError(null);
    setSuccess('');
    try {
      await notificationsApi.markAsRead(notification.id);
      applyItems(items.map((n) => (n.id === notification.id ? { ...n, read: true } : n)));
    } catch (err) {
      setError(err);
    }
  };

  const handleMarkAllRead = async () => {
    const unread = items.filter((n) => !n.read);
    if (unread.length === 0) return;
    setError(null);
    setSuccess('');
    try {
      await Promise.all(unread.map((n) => notificationsApi.markAsRead(n.id)));
      applyItems(items.map((n) => ({ ...n, read: true })));
      setSuccess(`Marked ${unread.length} notification${unread.length > 1 ? 's' : ''} as read.`);
    } catch (err) {
      setError(err);
    }
  };

  const unreadCount = items.filter((n) => !n.read).length;

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Notifications</h1>
          <p className="muted">Invitation activity for the trips you collaborate on.</p>
        </div>
        <div className="header-actions">
          <button type="button" className="btn btn-ghost" onClick={load} disabled={loading}>
            Refresh
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={handleMarkAllRead}
            disabled={unreadCount === 0}
          >
            Mark all read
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
        <LoadingScreen message="Loading notifications..." />
      ) : items.length === 0 ? (
        <div className="empty-state card">
          <h3>No notifications yet</h3>
          <p className="muted">
            When someone invites you to a trip, or responds to your invitation, it will show up
            here.
          </p>
        </div>
      ) : (
        <div className="stack-md">
          {items.map((n) => (
            <article
              key={n.id}
              className={`card notification ${n.read ? 'is-read' : 'is-unread'}`}
            >
              <div className="notification-top">
                <span className="pill">{TYPE_LABELS[n.type] || n.type}</span>
                <span className="muted-sm">{formatTimestamp(n.createdAt)}</span>
              </div>
              <h3 className="notification-title">{n.title}</h3>
              <p className="muted">{n.message}</p>
              <div className="inline-actions">
                {!n.read && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => handleMarkRead(n)}
                  >
                    Mark as read
                  </button>
                )}
                {n.tripId ? (
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={() => navigate(`/trips/${n.tripId}`)}
                  >
                    Open trip
                  </button>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
