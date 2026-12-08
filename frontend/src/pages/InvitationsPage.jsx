import React, { useState } from 'react';
import { invitationsApi } from '../api/endpoints';
import { Alert } from '../components/Alert';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

/**
 * Standalone invitation responder.
 *
 * Accept/reject both require a tripId in the path plus a `token` query param
 * (see TripInvitationController), so this screen is driven by the link that
 * arrives in the invitation email: /invitations/accept?tripId=12&token=abc...
 * with a manual fallback for pasting the details by hand.
 */
export function InvitationsPage() {
  const { searchParams, navigate } = useRouter();
  const { isAuthenticated } = useAuth();

  const [tripId, setTripId] = useState(searchParams.get('tripId') || '');
  const [token, setToken] = useState(searchParams.get('token') || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const respond = async (action) => {
    setError(null);
    setSuccess('');

    const id = String(tripId).trim();
    const inviteToken = String(token).trim();
    if (!id || !/^\d+$/.test(id)) {
      setError('Enter the Trip ID from your invitation email.');
      return;
    }
    if (!inviteToken) {
      setError('Paste the invitation token from your email.');
      return;
    }

    setBusy(true);
    try {
      if (action === 'accept') {
        await invitationsApi.accept(id, inviteToken);
        setSuccess('Invitation accepted — opening the trip workspace...');
        setTimeout(() => navigate(`/trips/${id}`), 700);
      } else {
        await invitationsApi.reject(id, inviteToken);
        setSuccess('Invitation declined.');
      }
    } catch (err) {
      setError(err);
    } finally {
      setBusy(false);
    }
  };

  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>Invitations</h1>
          <p className="muted">
            Accept or decline a trip invitation using the details from your invite email.
          </p>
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

      <section className="card invite-card">
        <h2 className="card-title">Respond to an invitation</h2>
        <p className="muted">
          Invitation links contain the Trip ID and a token. If you followed the link from your
          email they are filled in below — otherwise paste them here.
        </p>

        <form
          className="form-grid"
          onSubmit={(e) => {
            e.preventDefault();
            respond('accept');
          }}
        >
          <div className="field">
            <label htmlFor="invite-trip-id">Trip ID</label>
            <input
              id="invite-trip-id"
              type="number"
              min="1"
              required
              placeholder="12"
              value={tripId}
              onChange={(e) => setTripId(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="invite-token">Invitation token</label>
            <input
              id="invite-token"
              type="text"
              required
              placeholder="Paste the token from your invitation email"
              value={token}
              onChange={(e) => setToken(e.target.value)}
            />
          </div>

          <div className="field-full form-actions">
            <button
              type="button"
              className="btn btn-ghost"
              disabled={busy}
              onClick={() => respond('reject')}
            >
              Decline
            </button>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? 'Working...' : 'Accept invitation'}
            </button>
          </div>
        </form>
      </section>

      <section className="subcard">
        <h3 className="card-title">Didn&apos;t get the email?</h3>
        <p className="muted">
          Ask the trip owner to resend the invite, or check your spam folder. Invitations expire
          after 48 hours.
        </p>
      </section>
    </div>
  );
}
