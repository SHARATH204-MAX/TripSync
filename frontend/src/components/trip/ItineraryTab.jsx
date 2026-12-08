import React, { useCallback, useEffect, useState } from 'react';
import { itinerariesApi } from '../../api/endpoints';
import { Alert } from '../Alert';

function emptyActivity(nextOrder = 0) {
  return {
    title: '',
    description: '',
    location: '',
    startTime: '09:00',
    endTime: '11:00',
    estimatedCost: '0',
    displayOrder: String(nextOrder),
  };
}

export function ItineraryTab({ tripId, canEdit }) {
  const [itineraries, setItineraries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState('');

  const [newDate, setNewDate] = useState('');
  const [newNote, setNewNote] = useState('');
  const [creatingDay, setCreatingDay] = useState(false);

  const [editingDayId, setEditingDayId] = useState(null);
  const [editDayDate, setEditDayDate] = useState('');
  const [editDayNote, setEditDayNote] = useState('');

  const [addingActivityForDay, setAddingActivityForDay] = useState(null);
  const [activityForm, setActivityForm] = useState(emptyActivity(0));
  const [editingActivity, setEditingActivity] = useState(null); // { itineraryId, activityId }

  const loadItineraries = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await itinerariesApi.list(tripId);
      const sorted = Array.isArray(data)
        ? [...data].sort((a, b) => (a.date || '').localeCompare(b.date || ''))
        : [];
      setItineraries(sorted);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, [tripId]);

  useEffect(() => {
    loadItineraries();
  }, [loadItineraries]);

  const handleCreateDay = async (e) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    setCreatingDay(true);
    try {
      await itinerariesApi.create(tripId, {
        date: newDate,
        note: newNote.trim() || null,
      });
      setNewDate('');
      setNewNote('');
      setSuccess('Itinerary day added.');
      await loadItineraries();
    } catch (err) {
      setError(err);
    } finally {
      setCreatingDay(false);
    }
  };

  const handleStartEditDay = (day) => {
    setEditingDayId(day.id);
    setEditDayDate(day.date || '');
    setEditDayNote(day.notes || '');
  };

  const handleSaveDay = async (e, itineraryId) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    try {
      await itinerariesApi.update(tripId, itineraryId, {
        date: editDayDate,
        note: editDayNote.trim() || null,
      });
      setEditingDayId(null);
      setSuccess('Itinerary day updated.');
      await loadItineraries();
    } catch (err) {
      setError(err);
    }
  };

  const handleDeleteDay = async (itineraryId) => {
    setError(null);
    setSuccess('');
    try {
      await itinerariesApi.remove(tripId, itineraryId);
      setSuccess('Itinerary day removed.');
      await loadItineraries();
    } catch (err) {
      setError(err);
    }
  };

  const handleOpenAddActivity = (day) => {
    setEditingActivity(null);
    setAddingActivityForDay(day.id);
    const nextOrder = Array.isArray(day.activities) ? day.activities.length : 0;
    setActivityForm(emptyActivity(nextOrder));
  };

  const handleOpenEditActivity = (itineraryId, act) => {
    setAddingActivityForDay(null);
    setEditingActivity({ itineraryId, activityId: act.id });
    setActivityForm({
      title: act.title || '',
      description: act.description || '',
      location: act.location || '',
      startTime: (act.startTime || '09:00').slice(0, 5),
      endTime: (act.endTime || '11:00').slice(0, 5),
      estimatedCost: act.estimatedCost != null ? String(act.estimatedCost) : '0',
      displayOrder: act.displayOrder != null ? String(act.displayOrder) : '0',
    });
  };

  const handleSubmitActivity = async (e, itineraryId) => {
    e.preventDefault();
    setError(null);
    setSuccess('');
    const payload = {
      title: activityForm.title.trim(),
      description: activityForm.description.trim() || null,
      location: activityForm.location.trim() || null,
      startTime: activityForm.startTime,
      endTime: activityForm.endTime,
      estimatedCost:
        activityForm.estimatedCost === '' ? null : Number(activityForm.estimatedCost),
      displayOrder:
        activityForm.displayOrder === '' ? 0 : Number(activityForm.displayOrder),
    };

    try {
      if (editingActivity) {
        await itinerariesApi.updateActivity(
          tripId,
          editingActivity.itineraryId,
          editingActivity.activityId,
          payload
        );
        setEditingActivity(null);
        setSuccess('Activity updated.');
      } else {
        await itinerariesApi.createActivity(tripId, itineraryId, payload);
        setAddingActivityForDay(null);
        setSuccess('Activity added.');
      }
      await loadItineraries();
    } catch (err) {
      setError(err);
    }
  };

  const handleDeleteActivity = async (itineraryId, activityId) => {
    setError(null);
    setSuccess('');
    try {
      await itinerariesApi.removeActivity(tripId, itineraryId, activityId);
      setSuccess('Activity deleted.');
      await loadItineraries();
    } catch (err) {
      setError(err);
    }
  };

  const renderActivityForm = (itineraryId) => (
    <form onSubmit={(e) => handleSubmitActivity(e, itineraryId)} className="subcard form-grid">
      <div className="field">
        <label>Activity Title *</label>
        <input
          type="text"
          required
          maxLength={150}
          placeholder="Beach kayaking"
          value={activityForm.title}
          onChange={(e) => setActivityForm({ ...activityForm, title: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Location</label>
        <input
          type="text"
          maxLength={200}
          placeholder="Palolem Beach"
          value={activityForm.location}
          onChange={(e) => setActivityForm({ ...activityForm, location: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Start Time *</label>
        <input
          type="time"
          required
          value={activityForm.startTime}
          onChange={(e) => setActivityForm({ ...activityForm, startTime: e.target.value })}
        />
      </div>
      <div className="field">
        <label>End Time *</label>
        <input
          type="time"
          required
          value={activityForm.endTime}
          onChange={(e) => setActivityForm({ ...activityForm, endTime: e.target.value })}
        />
      </div>
      <div className="field">
        <label>Estimated Cost</label>
        <input
          type="number"
          min="0"
          step="0.01"
          value={activityForm.estimatedCost}
          onChange={(e) =>
            setActivityForm({ ...activityForm, estimatedCost: e.target.value })
          }
        />
      </div>
      <div className="field">
        <label>Display Order</label>
        <input
          type="number"
          min="0"
          step="1"
          value={activityForm.displayOrder}
          onChange={(e) =>
            setActivityForm({ ...activityForm, displayOrder: e.target.value })
          }
        />
      </div>
      <div className="field field-full">
        <label>Description</label>
        <textarea
          rows={2}
          maxLength={1000}
          value={activityForm.description}
          onChange={(e) =>
            setActivityForm({ ...activityForm, description: e.target.value })
          }
        />
      </div>
      <div className="field-full form-actions">
        <button
          type="button"
          className="btn btn-ghost btn-sm"
          onClick={() => {
            setAddingActivityForDay(null);
            setEditingActivity(null);
          }}
        >
          Cancel
        </button>
        <button type="submit" className="btn btn-primary btn-sm">
          {editingActivity ? 'Update Activity' : 'Add Activity'}
        </button>
      </div>
    </form>
  );

  return (
    <div className="stack-lg">
      <Alert error={error} success={success} onDismiss={() => { setError(null); setSuccess(''); }} />

      {canEdit && (
        <section className="card">
          <h2 className="card-title">Add Itinerary Day</h2>
          <form onSubmit={handleCreateDay} className="form-grid">
            <div className="field">
              <label htmlFor="itin-date">Date *</label>
              <input
                id="itin-date"
                type="date"
                required
                value={newDate}
                onChange={(e) => setNewDate(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="itin-note">Day Note</label>
              <input
                id="itin-note"
                type="text"
                maxLength={500}
                placeholder="Arrival & coastal drive"
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
              />
            </div>
            <div className="field-full form-actions">
              <button type="submit" className="btn btn-primary" disabled={creatingDay}>
                {creatingDay ? 'Adding...' : '+ Add Day'}
              </button>
            </div>
          </form>
        </section>
      )}

      {loading ? (
        <div className="empty-state">Loading itinerary...</div>
      ) : itineraries.length === 0 ? (
        <div className="empty-state card">
          <h3>No itinerary days yet</h3>
          <p className="muted">Add a day above to organize daily activities and timings.</p>
        </div>
      ) : (
        <div className="stack-md">
          {itineraries.map((day) => {
            const activities = Array.isArray(day.activities)
              ? [...day.activities].sort(
                  (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0)
                )
              : [];

            return (
              <section key={day.id} className="card stack-md">
                {editingDayId === day.id ? (
                  <form onSubmit={(e) => handleSaveDay(e, day.id)} className="form-grid">
                    <div className="field">
                      <label>Date *</label>
                      <input
                        type="date"
                        required
                        value={editDayDate}
                        onChange={(e) => setEditDayDate(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>Notes</label>
                      <input
                        type="text"
                        maxLength={500}
                        value={editDayNote}
                        onChange={(e) => setEditDayNote(e.target.value)}
                      />
                    </div>
                    <div className="field-full form-actions">
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        onClick={() => setEditingDayId(null)}
                      >
                        Cancel
                      </button>
                      <button type="submit" className="btn btn-primary btn-sm">
                        Save Day
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="section-header">
                    <div>
                      <h3 className="card-title">{day.date}</h3>
                      {day.notes && <p className="muted-sm">{day.notes}</p>}
                    </div>
                    {canEdit && (
                      <div className="inline-actions">
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={() => handleOpenAddActivity(day)}
                        >
                          + Activity
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost btn-sm"
                          onClick={() => handleStartEditDay(day)}
                        >
                          Edit Day
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-sm"
                          onClick={() => handleDeleteDay(day.id)}
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                )}

                {addingActivityForDay === day.id && renderActivityForm(day.id)}

                {activities.length === 0 ? (
                  <p className="muted-sm">No activities scheduled for this day.</p>
                ) : (
                  <div className="activity-list">
                    {activities.map((act) => (
                      <div key={act.id} className="activity-item">
                        {editingActivity?.itineraryId === day.id &&
                        editingActivity?.activityId === act.id ? (
                          renderActivityForm(day.id)
                        ) : (
                          <div className="activity-row">
                            <div className="activity-time">
                              {(act.startTime || '').slice(0, 5)} –{' '}
                              {(act.endTime || '').slice(0, 5)}
                            </div>
                            <div className="activity-main">
                              <div className="activity-title">{act.title}</div>
                              <div className="activity-meta">
                                {act.location && <span>Location: {act.location}</span>}
                                {act.estimatedCost != null && (
                                  <span>Est. Cost: {Number(act.estimatedCost).toFixed(2)}</span>
                                )}
                              </div>
                              {act.description && (
                                <p className="muted-sm">{act.description}</p>
                              )}
                            </div>
                            {canEdit && (
                              <div className="inline-actions">
                                <button
                                  type="button"
                                  className="btn btn-ghost btn-sm"
                                  onClick={() => handleOpenEditActivity(day.id, act)}
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-danger btn-sm"
                                  onClick={() => handleDeleteActivity(day.id, act.id)}
                                >
                                  Delete
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
