import React, { useCallback, useEffect, useState } from 'react';
import { tripsApi } from '../api/endpoints';
import { Alert } from '../components/Alert';
import { LoadingScreen } from '../components/LoadingScreen';
import { DocumentsTab } from '../components/trip/DocumentsTab';
import { ExpensesTab } from '../components/trip/ExpensesTab';
import { ItineraryTab } from '../components/trip/ItineraryTab';
import { MembersTab } from '../components/trip/MembersTab';
import { OverviewTab } from '../components/trip/OverviewTab';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../context/RouterContext';

const TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'members', label: 'Members' },
  { id: 'itinerary', label: 'Itinerary' },
  { id: 'expenses', label: 'Expenses & Balances' },
  { id: 'documents', label: 'Documents' },
];

export function TripDetailPage({ tripId }) {
  const { navigate } = useRouter();
  const { userEmail } = useAuth();

  const [trip, setTrip] = useState(null);
  const [members, setMembers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState('overview');

  const loadMembers = useCallback(async () => {
    const data = await tripsApi.getMembers(tripId);
    setMembers(Array.isArray(data) ? data : []);
  }, [tripId]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [tripData, memberData] = await Promise.all([
          tripsApi.get(tripId),
          tripsApi.getMembers(tripId),
        ]);
        if (cancelled) return;
        setTrip(tripData);
        setMembers(Array.isArray(memberData) ? memberData : []);
      } catch (err) {
        if (!cancelled) setError(err);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  const handleMembersChanged = useCallback(async () => {
    try {
      await loadMembers();
    } catch (err) {
      setError(err);
    }
  }, [loadMembers]);

  if (loading) {
    return <LoadingScreen message="Opening trip workspace..." />;
  }

  if (error || !trip) {
    return (
      <div className="stack-lg">
        <Alert error={error || 'That trip could not be found.'} />
        <div className="inline-actions">
          <button type="button" className="btn btn-primary" onClick={() => navigate('/')}>
            Back to My Trips
          </button>
        </div>
      </div>
    );
  }

  // The JWT only carries the email, so permissions come from the members list.
  const me = members.find(
    (m) => (m.email || '').toLowerCase() === (userEmail || '').toLowerCase()
  );
  const role = me ? me.role : 'VIEWER';
  const isOwner = role === 'OWNER';
  const canEdit = role === 'OWNER' || role === 'EDITOR';

  return (
    <div className="stack-lg">
      <div className="trip-hero">
        <div className="trip-hero-top">
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => navigate('/')}>
            &larr; All trips
          </button>
          <span className="pill">{trip.destination}</span>
        </div>
        <h1>{trip.title}</h1>
        {trip.description && <p className="muted">{trip.description}</p>}
        <div className="trip-meta-row">
          <span className="trip-dates">
            {trip.startDate} &rarr; {trip.endDate}
          </span>
          <span className="muted-sm">Owner: {trip.ownerName}</span>
          <span className={`role-tag role-${role.toLowerCase()}`}>Your role: {role}</span>
        </div>
      </div>

      <div className="workspace-tabs" role="tablist" aria-label="Trip sections">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            role="tab"
            aria-selected={tab === t.id}
            className={`workspace-tab ${tab === t.id ? 'active' : ''}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="workspace-panel">
        {tab === 'overview' && (
          <OverviewTab
            trip={trip}
            canEdit={canEdit}
            isOwner={isOwner}
            onUpdated={setTrip}
            onDeleted={() => navigate('/')}
          />
        )}
        {tab === 'members' && (
          <MembersTab
            tripId={tripId}
            members={members}
            isOwner={isOwner}
            onMembersChanged={handleMembersChanged}
          />
        )}
        {tab === 'itinerary' && <ItineraryTab tripId={tripId} canEdit={canEdit} />}
        {tab === 'expenses' && <ExpensesTab tripId={tripId} members={members} />}
        {tab === 'documents' && <DocumentsTab tripId={tripId} canEdit={canEdit} />}
      </div>
    </div>
  );
}
