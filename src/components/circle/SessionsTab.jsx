import { useEffect, useMemo, useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import { supabase } from '../../lib/supabase';
import {
  formatSessionDateTime,
  fromLocalDateTimeInputs,
  getLocalTimeZoneName,
  isUpcomingSession,
  toLocalDateTimeInputs,
} from '../../lib/format';

const RSVP_OPTIONS = [
  { value: 'going', label: 'Going' },
  { value: 'maybe', label: 'Maybe' },
  { value: 'not_going', label: 'Can’t go' },
];

export default function SessionsTab({
  circleId,
  sessions,
  rsvps,
  memberLookup,
  isOwner,
  currentUserId,
  draftIdea,
  onClearDraftIdea,
  onRefresh,
}) {
  const localTz = useMemo(() => getLocalTimeZoneName(), []);

  const [showForm, setShowForm] = useState(false);
  const [editingSession, setEditingSession] = useState(null);
  const [sourceIdeaId, setSourceIdeaId] = useState(null);

  const [title, setTitle] = useState('');
  const [topic, setTopic] = useState('');
  const [dateValue, setDateValue] = useState('');
  const [timeValue, setTimeValue] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('45');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [rsvpBusyId, setRsvpBusyId] = useState(null);
  const [rsvpError, setRsvpError] = useState(null);

  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState(null);

  // Open scheduler pre-filled when owner clicks "Schedule session" on an idea
  useEffect(() => {
    if (!draftIdea || !isOwner) return;
    const defaults = toLocalDateTimeInputs();
    setEditingSession(null);
    setSourceIdeaId(draftIdea.id);
    setTitle(draftIdea.title || '');
    setTopic(draftIdea.details || draftIdea.title || '');
    setDateValue(defaults.dateValue);
    setTimeValue(defaults.timeValue);
    setDurationMinutes('45');
    setFormError(null);
    setShowForm(true);
  }, [draftIdea, isOwner]);

  const openNewForm = () => {
    const defaults = toLocalDateTimeInputs();
    setEditingSession(null);
    setSourceIdeaId(null);
    setTitle('');
    setTopic('');
    setDateValue(defaults.dateValue);
    setTimeValue(defaults.timeValue);
    setDurationMinutes('45');
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (session) => {
    const localInputs = toLocalDateTimeInputs(session.starts_at);
    setEditingSession(session);
    setSourceIdeaId(session.source_idea_id || null);
    setTitle(session.title);
    setTopic(session.topic);
    setDateValue(localInputs.dateValue);
    setTimeValue(localInputs.timeValue);
    setDurationMinutes(String(session.duration_minutes));
    setFormError(null);
    setShowForm(true);
  };

  const closeForm = () => {
    setShowForm(false);
    setEditingSession(null);
    setSourceIdeaId(null);
    setFormError(null);
    if (draftIdea) onClearDraftIdea();
  };

  const handleSaveSession = async (event) => {
    event.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    const cleanTopic = topic.trim();
    const startsAtIso = fromLocalDateTimeInputs(dateValue, timeValue);
    const duration = Number.parseInt(durationMinutes, 10);

    if (cleanTitle.length < 2) {
      setFormError('Session title must be at least 2 characters.');
      return;
    }
    if (cleanTopic.length < 2) {
      setFormError('Add a short topic (at least 2 characters).');
      return;
    }
    if (!startsAtIso) {
      setFormError('Choose a valid date and time.');
      return;
    }
    if (!Number.isFinite(duration) || duration < 5 || duration > 480) {
      setFormError('Duration must be between 5 and 480 minutes.');
      return;
    }

    setSaving(true);
    try {
      if (editingSession) {
        const { error } = await supabase
          .from('sessions')
          .update({
            title: cleanTitle,
            topic: cleanTopic,
            starts_at: startsAtIso,
            duration_minutes: duration,
          })
          .eq('id', editingSession.id);

        if (error) throw error;
      } else {
        const { error } = await supabase.from('sessions').insert({
          circle_id: circleId,
          created_by: currentUserId,
          title: cleanTitle,
          topic: cleanTopic,
          starts_at: startsAtIso,
          duration_minutes: duration,
          source_idea_id: sourceIdeaId,
        });

        if (error) throw error;

        if (sourceIdeaId) {
          await supabase.from('ideas').update({ status: 'scheduled' }).eq('id', sourceIdeaId);
        }
      }

      closeForm();
      await onRefresh();
    } catch (err) {
      setFormError(err.message || 'Could not save session.');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    setCancelError(null);

    try {
      const { error } = await supabase
        .from('sessions')
        .update({ status: 'cancelled' })
        .eq('id', cancelTarget.id);

      if (error) throw error;
      setCancelTarget(null);
      await onRefresh();
    } catch (err) {
      setCancelError(err.message || 'Could not cancel session.');
    } finally {
      setCancelling(false);
    }
  };

  const handleRsvp = async (sessionId, status) => {
    setRsvpBusyId(sessionId);
    setRsvpError(null);
    try {
      const { error } = await supabase.from('session_rsvps').upsert(
        {
          session_id: sessionId,
          circle_id: circleId,
          user_id: currentUserId,
          status,
        },
        { onConflict: 'session_id,user_id' },
      );

      if (error) throw error;
      await onRefresh();
    } catch (err) {
      setRsvpError(err.message || 'Could not save your RSVP.');
    } finally {
      setRsvpBusyId(null);
    }
  };

  const rsvpsBySession = useMemo(() => {
    const map = new Map();
    for (const r of rsvps) {
      const list = map.get(r.session_id) || [];
      list.push(r);
      map.set(r.session_id, list);
    }
    return map;
  }, [rsvps]);

  const { upcoming, past } = useMemo(() => {
    const now = Date.now();
    const up = [];
    const old = [];
    for (const s of sessions) {
      if (isUpcomingSession(s, now)) {
        up.push(s);
      } else {
        old.push(s);
      }
    }
    up.sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
    old.sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at));
    return { upcoming: up, past: old };
  }, [sessions]);

  const renderSessionCard = (session, isPast) => {
    const list = rsvpsBySession.get(session.id) || [];
    const myRsvp = list.find((item) => item.user_id === currentUserId)?.status || null;
    const goingList = list.filter((item) => item.status === 'going');
    const maybeList = list.filter((item) => item.status === 'maybe');
    const isCancelled = session.status === 'cancelled';

    return (
      <article
        key={session.id}
        className={`glass item-card ${isCancelled ? 'is-cancelled' : ''}`}
      >
        <div className="item-top">
          <div className="item-badges">
            <span className={`status-pill ${isCancelled ? 'cancelled' : isPast ? 'past' : 'live'}`}>
              {isCancelled ? 'Cancelled' : isPast ? 'Past' : 'Upcoming'}
            </span>
            <span className="muted-small">{session.duration_minutes} min</span>
          </div>

          {isOwner && !isCancelled ? (
            <div className="item-actions">
              <button
                type="button"
                className="tiny-action-btn"
                onClick={() => openEditForm(session)}
              >
                Edit
              </button>
              <button
                type="button"
                className="tiny-action-btn danger"
                onClick={() => {
                  setCancelError(null);
                  setCancelTarget(session);
                }}
              >
                Cancel session
              </button>
            </div>
          ) : null}
        </div>

        <h3>{session.title}</h3>
        <p className="item-body">{session.topic}</p>
        <p className="session-time">
          <span className="live-dot" aria-hidden="true" />
          {formatSessionDateTime(session.starts_at)}
        </p>

        <div className="rsvp-bar">
          <div className="rsvp-summary">
            <span>
              <strong>{goingList.length}</strong> going
            </span>
            <span>
              <strong>{maybeList.length}</strong> maybe
            </span>
            {goingList.length > 0 ? (
              <span className="muted-small">
                ({goingList
                  .map((r) => memberLookup.get(r.user_id) || 'Member')
                  .slice(0, 4)
                  .join(', ')}
                {goingList.length > 4 ? ` +${goingList.length - 4}` : ''})
              </span>
            ) : null}
          </div>

          {!isCancelled && !isPast ? (
            <div className="rsvp-group" role="group" aria-label={`RSVP for ${session.title}`}>
              {RSVP_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`rsvp-btn ${myRsvp === opt.value ? `active ${opt.value}` : ''}`}
                  aria-pressed={myRsvp === opt.value}
                  disabled={rsvpBusyId === session.id}
                  onClick={() => handleRsvp(session.id, opt.value)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </article>
    );
  };

  return (
    <div className="tab-stack">
      <div className="tab-toolbar">
        <div>
          <p className="card-overline">SKILL-SHARING SESSIONS</p>
          <p className="muted-small">All times shown in your local timezone ({localTz}).</p>
        </div>
        {isOwner && !showForm ? (
          <button type="button" className="primary-btn" onClick={openNewForm}>
            Schedule session <b>+</b>
          </button>
        ) : null}
      </div>

      {rsvpError ? (
        <div className="form-error" role="alert">
          {rsvpError}
        </div>
      ) : null}

      {showForm && isOwner ? (
        <section className="glass panel-card" aria-labelledby="session-form-title">
          <div className="panel-head">
            <div>
              <p className="card-overline">
                {editingSession
                  ? 'EDIT SESSION'
                  : sourceIdeaId
                    ? 'FROM MEMBER IDEA'
                    : 'NEW SESSION'}
              </p>
              <h2 id="session-form-title">
                {editingSession ? 'Update session details' : 'Schedule a mini skill session'}
              </h2>
            </div>
            <button type="button" className="mini-btn" onClick={closeForm}>
              Close
            </button>
          </div>

          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <form className="stack-form" onSubmit={handleSaveSession}>
            <label className="field">
              <span>Session title</span>
              <input
                type="text"
                placeholder="e.g. Canva crash course"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Topic / what we’ll cover</span>
              <input
                type="text"
                placeholder="e.g. 20-minute walkthrough of layouts, templates, and shortcuts"
                maxLength={240}
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                required
              />
            </label>

            <div className="form-row-3">
              <label className="field">
                <span>Date</span>
                <input
                  type="date"
                  value={dateValue}
                  onChange={(e) => setDateValue(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>Time ({localTz})</span>
                <input
                  type="time"
                  value={timeValue}
                  onChange={(e) => setTimeValue(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>Duration (minutes)</span>
                <input
                  type="number"
                  min={5}
                  max={480}
                  step={5}
                  value={durationMinutes}
                  onChange={(e) => setDurationMinutes(e.target.value)}
                  required
                />
              </label>
            </div>

            <div className="action-row">
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : editingSession
                    ? 'Save changes'
                    : 'Schedule session ↗'}
              </button>
              <button type="button" className="mini-btn" onClick={closeForm} disabled={saving}>
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className="list-group" aria-labelledby="upcoming-sessions-heading">
        <h2 id="upcoming-sessions-heading" className="sub-heading">
          Upcoming ({upcoming.length})
        </h2>
        {upcoming.length === 0 ? (
          <div className="glass empty-card">
            <p className="muted-copy">
              {isOwner
                ? 'No upcoming sessions scheduled yet. Pick a small topic and set a time!'
                : 'No upcoming sessions yet. Suggest a topic in the Ideas tab!'}
            </p>
          </div>
        ) : (
          <div className="cards-stack">
            {upcoming.map((session) => renderSessionCard(session, false))}
          </div>
        )}
      </section>

      {past.length > 0 ? (
        <section className="list-group" aria-labelledby="past-sessions-heading">
          <h2 id="past-sessions-heading" className="sub-heading">
            Past sessions ({past.length})
          </h2>
          <div className="cards-stack">
            {past.map((session) => renderSessionCard(session, true))}
          </div>
        </section>
      ) : null}

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        title="Cancel this session?"
        message={
          cancelTarget
            ? `“${cancelTarget.title}” will be marked as cancelled so members know not to attend.`
            : ''
        }
        confirmLabel="Cancel session"
        tone="danger"
        busy={cancelling}
        error={cancelError}
        onConfirm={handleConfirmCancel}
        onCancel={() => setCancelTarget(null)}
      />
    </div>
  );
}
