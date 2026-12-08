import React, { useCallback, useEffect, useState } from 'react';
import { tripsApi } from '../api/endpoints';
import { Alert } from '../components/Alert';
import { useRouter } from '../context/RouterContext';

export function TripsPage() {
  const { navigate } = useRouter();
  const [trips, setTrips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');
  const [search, setSearch] = useState('');
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [destination, setDestination] = useState('');
  const [description, setDescription] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [creating, setCreating] = useState(false);

  const loadTrips = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await tripsApi.list();
      setTrips(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTrips();
  }, [loadTrips]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setCreating(true);
    try {
      const created = await tripsApi.create({
        title: title.trim(),
        description: description.trim() || null,
        destination: destination.trim(),
        startDate,
        endDate,
      });
      setTitle('');
      setDestination('');
      setDescription('');
      setStartDate('');
      setEndDate('');
      setShowCreate(false);
      setSuccess(`Trip "${created.title}" created.`);
      await loadTrips();
    } catch (err) {
      setError(err);
    } finally {
      setCreating(false);
    }
  };

  const filteredTrips = trips.filter((trip) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (trip.title || '').toLowerCase().includes(q) ||
      (trip.destination || '').toLowerCase().includes(q) ||
      (trip.ownerName || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="stack-lg">
      <div className="page-header">
        <div>
          <h1>My Trips</h1>
          <p className="muted">Manage itineraries, expenses, balances, documents, and members.</p>
        </div>
        <div className="header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => setShowCreate((v) => !v)}
          >
            {showCreate ? 'Close Form' : '+ New Trip'}
          </button>
        </div>
      </div>

      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      {showCreate && (
        <section className="card">
          <h2 className="card-title">Create New Trip</h2>
          <form onSubmit={handleCreate} className="form-grid">
            <div className="field">
              <label htmlFor="trip-title">Title *</label>
              <input
                id="trip-title"
                type="text"
                required
                maxLength={150}
                placeholder="Summer in Goa"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="trip-destination">Destination *</label>
              <input
                id="trip-destination"
                type="text"
                required
                maxLength={200}
                placeholder="Goa, India"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="trip-start">Start Date *</label>
              <input
                id="trip-start"
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label htmlFor="trip-end">End Date *</label>
              <input
                id="trip-end"
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>

            <div className="field field-full">
              <label htmlFor="trip-desc">Description</label>
              <textarea
                id="trip-desc"
                rows={3}
                maxLength={1000}
                placeholder="Beach getaway, water sports, and group dinners..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>

            <div className="field-full form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={creating}>
                {creating ? 'Creating...' : 'Create Trip'}
              </button>
            </div>
          </form>
        </section>
      )}

      <div className="toolbar">
        <input
          type="search"
          className="search-input"
          placeholder="Search trips by title, destination, or owner..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <button type="button" className="btn btn-ghost" onClick={loadTrips} disabled={loading}>
          Refresh
        </button>
      </div>

      {loading ? (
        <div className="empty-state">Loading your trips...</div>
      ) : filteredTrips.length === 0 ? (
        <div className="empty-state card">
          <h3>{trips.length === 0 ? 'No trips yet' : 'No matching trips'}</h3>
          <p className="muted">
            {trips.length === 0
              ? 'Create your first trip to start planning itineraries and tracking expenses.'
              : 'Try adjusting your search query.'}
          </p>
        </div>
      ) : (
        <div className="card-grid">
          {filteredTrips.map((trip) => (
            <article key={trip.id} className="card trip-card">
              <div className="trip-card-top">
                <span className="pill">{trip.destination}</span>
                <span className="muted-sm">#{trip.id}</span>
              </div>
              <h3 className="trip-card-title">{trip.title}</h3>
              {trip.description && <p className="trip-card-desc">{trip.description}</p>}
              <div className="trip-card-meta">
                <span>
                  {trip.startDate} to {trip.endDate}
                </span>
                <span>Owner: {trip.ownerName}</span>
              </div>
              <div className="trip-card-footer">
                <button
                  type="button"
                  className="btn btn-primary btn-block"
                  onClick={() => navigate(`/trips/${trip.id}`)}
                >
                  Open Trip Workspace
                </button>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
