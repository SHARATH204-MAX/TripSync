import React, { useState } from 'react';
import { invitationsApi, tripsApi } from '../../api/endpoints';
import { Alert } from '../Alert';

export function MembersTab({ tripId, members, isOwner, onMembersChanged }) {
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('EDITOR');
  const [inviting, setInviting] = useState(false);
  const [inviteLink, setInviteLink] = useState('');

  const [tokenInput, setTokenInput] = useState('');
  const [responding, setResponding] = useState(false);

  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const handleInvite = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setInviting(true);
    try {
      const res = await invitationsApi.invite(tripId, {
        email: inviteEmail.trim(),
        role: inviteRole,
      });
      setInviteEmail('');
      // The API serialises the field as `inviteLink`; reading `invitationLink`
      // here previously left this blank and the share box never rendered.
      setInviteLink(res.inviteLink || '');
      setSuccess(
        res.emailSent === false
          ? `Invitation created for ${res.inviteeEmail} (${res.proposedRole}) — the e-mail could not be delivered, so share the invite link below with them directly.`
          : `Invitation #${res.invitationId} created for ${res.inviteeEmail} (${res.proposedRole}).`
      );
    } catch (err) {
      setError(err);
    } finally {
      setInviting(false);
    }
  };

  const handleRoleChange = async (userId, newRole) => {
    setError(null);
    setSuccess('');
    try {
      await tripsApi.updateMemberRole(tripId, userId, newRole);
      setSuccess('Member role updated.');
      await onMembersChanged();
    } catch (err) {
      setError(err);
    }
  };

  const handleRemoveMember = async (userId, fullName) => {
    setError(null);
    setSuccess('');
    try {
      await tripsApi.removeMember(tripId, userId);
      setSuccess(`Removed ${fullName} from trip.`);
      await onMembersChanged();
    } catch (err) {
      setError(err);
    }
  };

  const handleRespondToken = async (action) => {
    if (!tokenInput.trim()) return;
    setError(null);
    setSuccess('');
    setResponding(true);
    try {
      const res =
        action === 'accept'
          ? await invitationsApi.accept(tripId, tokenInput.trim())
          : await invitationsApi.reject(tripId, tokenInput.trim());
      setTokenInput('');
      setSuccess(`Invitation ${res.status.toLowerCase()}.`);
      await onMembersChanged();
    } catch (err) {
      setError(err);
    } finally {
      setResponding(false);
    }
  };

  return (
    <div className="stack-lg">
      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      <section className="card">
        <h2 className="card-title">Trip Members ({members.length})</h2>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Joined</th>
                {isOwner && <th>Actions</th>}
              </tr>
            </thead>
            <tbody>
              {members.map((m) => (
                <tr key={m.userId}>
                  <td>
                    <strong>{m.fullName}</strong>
                  </td>
                  <td>{m.email}</td>
                  <td>
                    {isOwner && m.role !== 'OWNER' ? (
                      <select
                        value={m.role}
                        onChange={(e) => handleRoleChange(m.userId, e.target.value)}
                      >
                        <option value="EDITOR">EDITOR</option>
                        <option value="VIEWER">VIEWER</option>
                        <option value="OWNER">OWNER</option>
                      </select>
                    ) : (
                      <span className="pill">{m.role}</span>
                    )}
                  </td>
                  <td className="muted-sm">
                    {m.joinedAt ? new Date(m.joinedAt).toLocaleDateString() : '-'}
                  </td>
                  {isOwner && (
                    <td>
                      {m.role !== 'OWNER' && (
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleRemoveMember(m.userId, m.fullName)}
                        >
                          Remove
                        </button>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="two-col">
        {isOwner && (
          <section className="card">
            <h2 className="card-title">Invite Collaborator</h2>
            <p className="muted-sm">
              Only trip owners can send invitations (EDITOR or VIEWER).
            </p>
            <form onSubmit={handleInvite} className="stack-md">
              <div className="field">
                <label htmlFor="invite-email">Invitee Email *</label>
                <input
                  id="invite-email"
                  type="email"
                  required
                  placeholder="friend@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="invite-role">Role *</label>
                <select
                  id="invite-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value)}
                >
                  <option value="EDITOR">EDITOR</option>
                  <option value="VIEWER">VIEWER</option>
                </select>
              </div>
              <button type="submit" className="btn btn-primary" disabled={inviting}>
                {inviting ? 'Sending...' : 'Send Invitation'}
              </button>
            </form>

            {inviteLink && (
              <div className="subcard invite-link-box">
                <p className="muted-sm">
                  Share this link with the invitee — it works even if the invitation e-mail
                  could not be delivered:
                </p>
                <div className="inline-form">
                  <input
                    type="text"
                    readOnly
                    aria-label="Invitation link"
                    value={inviteLink}
                    onFocus={(e) => e.target.select()}
                  />
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(inviteLink);
                        setSuccess('Invitation link copied to clipboard.');
                      } catch {
                        setSuccess('Select the link above and copy it manually.');
                      }
                    }}
                  >
                    Copy
                  </button>
                </div>
              </div>
            )}
          </section>
        )}

        <section className="card">
          <h2 className="card-title">Respond With Token</h2>
          <p className="muted-sm">
            Have an invitation token for trip #{tripId}? Paste it below to accept or decline.
          </p>
          <div className="stack-md">
            <div className="field">
              <label htmlFor="trip-invite-token">Invitation Token</label>
              <input
                id="trip-invite-token"
                type="text"
                placeholder="Paste invitation token..."
                value={tokenInput}
                onChange={(e) => setTokenInput(e.target.value)}
              />
            </div>
            <div className="inline-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={!tokenInput.trim() || responding}
                onClick={() => handleRespondToken('accept')}
              >
                Accept
              </button>
              <button
                type="button"
                className="btn btn-danger"
                disabled={!tokenInput.trim() || responding}
                onClick={() => handleRespondToken('reject')}
              >
                Decline
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
