import React, { useEffect, useState } from 'react';
import { tripsApi } from '../../api/endpoints';
import { Alert } from '../Alert';

export function OverviewTab({ trip, canEdit, isOwner, onUpdated, onDeleted }) {
  const [title, setTitle] = useState(trip.title || '');
  const [destination, setDestination] = useState(trip.destination || '');
  const [description, setDescription] = useState(trip.description || '');
  const [startDate, setStartDate] = useState(trip.startDate || '');
  const [endDate, setEndDate] = useState(trip.endDate || '');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setTitle(trip.title || '');
    setDestination(trip.destination || '');
    setDescription(trip.description || '');
    setStartDate(trip.startDate || '');
    setEndDate(trip.endDate || '');
  }, [trip]);

  const handleSave = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setSaving(true);
    try {
      const updated = await tripsApi.update(trip.id, {
        title: title.trim(),
        description: description.trim() || null,
        destination: destination.trim(),
        startDate,
        endDate,
      });
      setSuccess('Trip details updated.');
      onUpdated(updated);
    } catch (err) {
      setError(err);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setError(null);
    setDeleting(true);
    try {
      await tripsApi.remove(trip.id);
      onDeleted();
    } catch (err) {
      setError(err);
      setDeleting(false);
    }
  };

  return (
    <div className="stack-lg">
      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      <section className="card">
        <div className="section-header">
          <div>
            <h2 className="card-title">Trip Details</h2>
            <p className="muted-sm">
              Created by <strong>{trip.ownerName}</strong> · Trip #{trip.id}
            </p>
          </div>
          <span className="pill">{trip.destination}</span>
        </div>

        <form onSubmit={handleSave} className="form-grid">
          <div className="field">
            <label htmlFor="edit-title">Title *</label>
            <input
              id="edit-title"
              type="text"
              required
              maxLength={150}
              disabled={!canEdit}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-destination">Destination *</label>
            <input
              id="edit-destination"
              type="text"
              required
              maxLength={200}
              disabled={!canEdit}
              value={destination}
              onChange={(e) => setDestination(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-start">Start Date *</label>
            <input
              id="edit-start"
              type="date"
              required
              disabled={!canEdit}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
            />
          </div>

          <div className="field">
            <label htmlFor="edit-end">End Date *</label>
            <input
              id="edit-end"
              type="date"
              required
              disabled={!canEdit}
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
            />
          </div>

          <div className="field field-full">
            <label htmlFor="edit-desc">Description</label>
            <textarea
              id="edit-desc"
              rows={3}
              maxLength={1000}
              disabled={!canEdit}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          {canEdit && (
            <div className="field-full form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          )}
        </form>
      </section>

      {isOwner && (
        <section className="card danger-zone">
          <h3 className="card-title">Danger Zone</h3>
          <p className="muted-sm">
            Deleting this trip permanently removes its itineraries, expenses, balances, and documents.
          </p>
          {!confirmDelete ? (
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirmDelete(true)}
            >
              Delete Trip
            </button>
          ) : (
            <div className="inline-actions">
              <button
                type="button"
                className="btn btn-danger"
                onClick={handleDelete}
                disabled={deleting}
              >
                {deleting ? 'Deleting...' : 'Confirm Permanent Delete'}
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setConfirmDelete(false)}
                disabled={deleting}
              >
                Cancel
              </button>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
