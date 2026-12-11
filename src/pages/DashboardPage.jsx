import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { extractInviteToken, getInitials, isUpcomingSession } from '../lib/format';

export default function DashboardPage() {
  const { user, profile, profileError, updateDisplayName } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const [circles, setCircles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(null);

  // Profile editor state
  const [editingProfile, setEditingProfile] = useState(false);
  const [displayNameInput, setDisplayNameInput] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileSaveMsg, setProfileSaveMsg] = useState(null);
  const [profileSaveErr, setProfileSaveErr] = useState(null);

  // Create circle modal state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [circleName, setCircleName] = useState('');
  const [circleDescription, setCircleDescription] = useState('');
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState(null);

  // Quick join state
  const [inviteInput, setInviteInput] = useState('');
  const [joinInputError, setJoinInputError] = useState(null);

  // Circle picker for landing-page actions (?action=idea or ?action=ask)
  const [pickerAction, setPickerAction] = useState(null);
  const [actionBanner, setActionBanner] = useState(null);

  useEffect(() => {
    setDisplayNameInput(profile?.display_name || '');
  }, [profile]);

  const loadCircles = useCallback(async () => {
    if (!supabase || !user) return;
    setLoading(true);
    setLoadError(null);

    try {
      const { data: memberships, error: memError } = await supabase
        .from('circle_members')
        .select('role, joined_at, circles ( id, name, description, created_at )')
        .eq('user_id', user.id)
        .order('joined_at', { ascending: false });

      if (memError) throw memError;

      const baseCircles = (memberships || [])
        .filter((row) => row.circles)
        .map((row) => ({
          ...row.circles,
          role: row.role,
          joined_at: row.joined_at,
          memberCount: 1,
          upcomingCount: 0,
        }));

      const circleIds = baseCircles.map((c) => c.id);

      if (circleIds.length > 0) {
        const [{ data: allMembers }, { data: allSessions }] = await Promise.all([
          supabase.from('circle_members').select('circle_id').in('circle_id', circleIds),
          supabase
            .from('sessions')
            .select('circle_id, starts_at, duration_minutes, status')
            .in('circle_id', circleIds)
            .eq('status', 'scheduled'),
        ]);

        const memberCounts = new Map();
        for (const m of allMembers || []) {
          memberCounts.set(m.circle_id, (memberCounts.get(m.circle_id) || 0) + 1);
        }

        const now = Date.now();
        const upcomingCounts = new Map();
        for (const s of allSessions || []) {
          if (isUpcomingSession(s, now)) {
            upcomingCounts.set(s.circle_id, (upcomingCounts.get(s.circle_id) || 0) + 1);
          }
        }

        for (const c of baseCircles) {
          c.memberCount = memberCounts.get(c.id) || 1;
          c.upcomingCount = upcomingCounts.get(c.id) || 0;
        }
      }

      setCircles(baseCircles);
    } catch (err) {
      setLoadError(err.message || 'Could not load your circles.');
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    loadCircles();
  }, [loadCircles]);

  // Handle landing-page intent query param (?action=create | idea | ask)
  useEffect(() => {
    const action = searchParams.get('action');
    if (!action || loading) return;

    const clearAction = () => {
      const next = new URLSearchParams(searchParams);
      next.delete('action');
      setSearchParams(next, { replace: true });
    };

    if (action === 'create') {
      setShowCreateModal(true);
      clearAction();
      return;
    }

    if (action === 'idea' || action === 'ask') {
      clearAction();
      const targetTab = action === 'idea' ? 'ideas' : 'questions';

      if (circles.length === 0) {
        setActionBanner(
          action === 'idea'
            ? 'Create or join a circle first so you can share your session idea with friends.'
            : 'Create or join a circle first so you can post a question to your group.',
        );
        return;
      }

      if (circles.length === 1) {
        navigate(`/circles/${circles[0].id}?tab=${targetTab}&compose=1`, { replace: true });
        return;
      }

      setPickerAction(action);
    }
  }, [searchParams, setSearchParams, loading, circles, navigate]);

  const handleSaveProfile = async (event) => {
    event.preventDefault();
    setProfileSaveErr(null);
    setProfileSaveMsg(null);
    setProfileSaving(true);
    try {
      const { error } = await updateDisplayName(displayNameInput);
      if (error) {
        setProfileSaveErr(error.message);
        return;
      }
      setEditingProfile(false);
      setProfileSaveMsg('Display name updated.');
    } finally {
      setProfileSaving(false);
    }
  };

  const handleCreateCircle = async (event) => {
    event.preventDefault();
    setCreateError(null);

    const trimmedName = circleName.trim();
    if (trimmedName.length < 2) {
      setCreateError('Give your circle a name (at least 2 characters).');
      return;
    }

    setCreating(true);
    try {
      const { data, error } = await supabase
        .from('circles')
        .insert({
          name: trimmedName,
          description: circleDescription.trim(),
          created_by: user.id,
        })
        .select('id')
        .single();

      if (error) throw error;

      setCircleName('');
      setCircleDescription('');
      setShowCreateModal(false);
      navigate(`/circles/${data.id}`);
    } catch (err) {
      setCreateError(err.message || 'Could not create circle.');
    } finally {
      setCreating(false);
    }
  };

  const handleQuickJoin = (event) => {
    event.preventDefault();
    setJoinInputError(null);
    const token = extractInviteToken(inviteInput);
    if (!token) {
      setJoinInputError('Paste a Circle invite link or token.');
      return;
    }
    navigate(`/join/${token}`);
  };

  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Friend';

  return (
    <Layout>
      <div className="page-wrap">
        <header className="page-header">
          <div>
            <p className="eyebrow small">
              <span />
              YOUR SPACE
            </p>
            <h1>Hi, {displayName}.</h1>
            <p className="muted-copy">
              Your private circles for mini skill sessions, saved resources, and helpful Q&amp;A.
            </p>
          </div>
          <div className="header-actions">
            <button
              type="button"
              className="primary-btn"
              onClick={() => {
                setCreateError(null);
                setShowCreateModal(true);
              }}
            >
              Create a circle <b>↗</b>
            </button>
          </div>
        </header>

        {actionBanner ? (
          <div className="glass inline-banner-card" role="status">
            <span>{actionBanner}</span>
            <button
              type="button"
              className="text-btn"
              onClick={() => {
                setActionBanner(null);
                setShowCreateModal(true);
              }}
            >
              + Create a circle
            </button>
          </div>
        ) : null}

        <div className="dashboard-grid">
          <section className="glass profile-card" aria-labelledby="profile-heading">
            <div className="profile-top">
              <div className="avatar-lg" aria-hidden="true">
                {getInitials(displayName)}
              </div>
              <div className="profile-meta">
                <p className="card-overline">PROFILE</p>
                <h2 id="profile-heading">{displayName}</h2>
                <p className="muted-small">{user?.email}</p>
              </div>
              {!editingProfile ? (
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => {
                    setEditingProfile(true);
                    setProfileSaveMsg(null);
                    setProfileSaveErr(null);
                  }}
                >
                  Edit name
                </button>
              ) : null}
            </div>

            {profileError ? (
              <div className="form-error" role="alert">
                {profileError}
              </div>
            ) : null}

            {profileSaveMsg ? (
              <div className="form-success" role="status">
                {profileSaveMsg}
              </div>
            ) : null}

            {editingProfile ? (
              <form className="inline-edit-form" onSubmit={handleSaveProfile}>
                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    value={displayNameInput}
                    onChange={(e) => setDisplayNameInput(e.target.value)}
                    maxLength={80}
                    required
                  />
                </label>
                {profileSaveErr ? (
                  <div className="form-error" role="alert">
                    {profileSaveErr}
                  </div>
                ) : null}
                <div className="action-row">
                  <button type="submit" className="primary-btn" disabled={profileSaving}>
                    {profileSaving ? 'Saving…' : 'Save name'}
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => {
                      setEditingProfile(false);
                      setDisplayNameInput(profile?.display_name || '');
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}
          </section>

          <section className="glass join-quick-card" aria-labelledby="quick-join-heading">
            <p className="card-overline">HAVE AN INVITE?</p>
            <h2 id="quick-join-heading">Join a friend’s circle</h2>
            <p className="muted-small">
              Paste a private invite link or code to preview and join the circle.
            </p>
            <form className="quick-join-form" onSubmit={handleQuickJoin}>
              <input
                type="text"
                aria-label="Invite link or code"
                placeholder="Paste invite link or code…"
                value={inviteInput}
                onChange={(e) => {
                  setInviteInput(e.target.value);
                  setJoinInputError(null);
                }}
              />
              <button type="submit" className="mini-btn">
                Open invite
              </button>
            </form>
            {joinInputError ? (
              <div className="form-error" role="alert">
                {joinInputError}
              </div>
            ) : null}
          </section>
        </div>

        <section className="circles-section" aria-labelledby="your-circles-heading">
          <div className="section-head">
            <div>
              <p className="eyebrow small">
                <span />
                PRIVATE GROUPS
              </p>
              <h2 id="your-circles-heading">Your circles</h2>
            </div>
            {circles.length > 0 ? (
              <span className="pill-count">
                {circles.length} {circles.length === 1 ? 'circle' : 'circles'}
              </span>
            ) : null}
          </div>

          {loading ? (
            <div className="glass state-card" aria-busy="true">
              <div className="spinner" aria-hidden="true" />
              <p className="muted-copy">Loading your circles…</p>
            </div>
          ) : loadError ? (
            <div className="glass state-card" role="alert">
              <h3>Could not load circles</h3>
              <p className="muted-copy">{loadError}</p>
              <button type="button" className="mini-btn" onClick={loadCircles}>
                Try again
              </button>
            </div>
          ) : circles.length === 0 ? (
            <div className="glass state-card">
              <h3>No circles yet</h3>
              <p className="muted-copy">
                Start a private circle for your friends, or paste an invite link above to join one.
              </p>
              <div className="action-row">
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => setShowCreateModal(true)}
                >
                  Create your first circle <b>↗</b>
                </button>
                <Link className="mini-btn" to="/join">
                  Join with a link
                </Link>
              </div>
            </div>
          ) : (
            <div className="circle-cards-grid">
              {circles.map((circle) => (
                <Link key={circle.id} to={`/circles/${circle.id}`} className="glass circle-card">
                  <div className="circle-card-top">
                    <span className={`role-badge ${circle.role}`}>
                      {circle.role === 'owner' ? 'Owner' : 'Member'}
                    </span>
                    <span className="muted-small">
                      {circle.memberCount} {circle.memberCount === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <h3>{circle.name}</h3>
                  <p className="muted-copy">
                    {circle.description || 'A private space to learn, share, and help each other.'}
                  </p>
                  <div className="circle-card-foot">
                    <span>
                      {circle.upcomingCount > 0
                        ? `${circle.upcomingCount} upcoming ${circle.upcomingCount === 1 ? 'session' : 'sessions'}`
                        : 'No upcoming sessions yet'}
                    </span>
                    <span className="link-arrow" aria-hidden="true">
                      Open →
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      {showCreateModal ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => {
            if (!creating) setShowCreateModal(false);
          }}
        >
          <section
            className="modal glass"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-circle-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close"
              onClick={() => setShowCreateModal(false)}
              disabled={creating}
              aria-label="Close"
            >
              ×
            </button>
            <p className="eyebrow small">
              <span />
              NEW PRIVATE CIRCLE
            </p>
            <h2 id="create-circle-title">Start your circle</h2>
            <p className="muted-copy">
              You’ll become the owner and get a revocable invite link to share with friends.
            </p>

            {createError ? (
              <div className="form-error" role="alert">
                {createError}
              </div>
            ) : null}

            <form className="stack-form" onSubmit={handleCreateCircle}>
              <label className="field">
                <span>Circle name</span>
                <input
                  type="text"
                  placeholder="e.g. Sunday Skill Club"
                  maxLength={80}
                  value={circleName}
                  onChange={(e) => setCircleName(e.target.value)}
                  autoFocus
                  required
                />
              </label>

              <label className="field">
                <span>Description (optional)</span>
                <textarea
                  rows={3}
                  placeholder="What do you want to learn, share, or help each other with?"
                  maxLength={400}
                  value={circleDescription}
                  onChange={(e) => setCircleDescription(e.target.value)}
                />
              </label>

              <div className="modal-actions">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setShowCreateModal(false)}
                  disabled={creating}
                >
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={creating}>
                  {creating ? 'Creating…' : 'Create circle ↗'}
                </button>
              </div>
            </form>
          </section>
        </div>
      ) : null}

      {pickerAction ? (
        <div
          className="modal-backdrop"
          role="presentation"
          onMouseDown={() => setPickerAction(null)}
        >
          <section
            className="modal glass"
            role="dialog"
            aria-modal="true"
            aria-labelledby="picker-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <button
              type="button"
              className="close"
              onClick={() => setPickerAction(null)}
              aria-label="Close"
            >
              ×
            </button>
            <p className="eyebrow small">
              <span />
              CHOOSE A CIRCLE
            </p>
            <h2 id="picker-title">
              {pickerAction === 'idea'
                ? 'Where do you want to add an idea?'
                : 'Which circle do you want to ask?'}
            </h2>
            <div className="picker-list">
              {circles.map((circle) => (
                <button
                  key={circle.id}
                  type="button"
                  className="glass picker-item"
                  onClick={() => {
                    const tab = pickerAction === 'idea' ? 'ideas' : 'questions';
                    setPickerAction(null);
                    navigate(`/circles/${circle.id}?tab=${tab}&compose=1`);
                  }}
                >
                  <div>
                    <strong>{circle.name}</strong>
                    <span>
                      {circle.memberCount} {circle.memberCount === 1 ? 'member' : 'members'}
                    </span>
                  </div>
                  <span aria-hidden="true">→</span>
                </button>
              ))}
            </div>
          </section>
        </div>
      ) : null}
    </Layout>
  );
}
