import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import ConfirmDialog from '../components/ConfirmDialog';
import SessionsTab from '../components/circle/SessionsTab';
import IdeasTab from '../components/circle/IdeasTab';
import ResourcesTab from '../components/circle/ResourcesTab';
import QuestionsTab from '../components/circle/QuestionsTab';
import MembersTab from '../components/circle/MembersTab';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const TABS = [
  { id: 'sessions', label: 'Sessions' },
  { id: 'ideas', label: 'Ideas' },
  { id: 'resources', label: 'Resources' },
  { id: 'questions', label: 'Questions' },
  { id: 'members', label: 'Members' },
];

export default function CirclePage() {
  const { circleId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialTab = TABS.some((t) => t.id === searchParams.get('tab'))
    ? searchParams.get('tab')
    : 'sessions';

  const [activeTab, setActiveTab] = useState(initialTab);
  const [composeFlag, setComposeFlag] = useState(searchParams.get('compose') === '1');

  const [circle, setCircle] = useState(null);
  const [members, setMembers] = useState([]);
  const [activeInvite, setActiveInvite] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [rsvps, setRsvps] = useState([]);
  const [ideas, setIdeas] = useState([]);
  const [resources, setResources] = useState([]);
  const [questions, setQuestions] = useState([]);
  const [answers, setAnswers] = useState([]);

  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [loadError, setLoadError] = useState(null);

  const [draftIdea, setDraftIdea] = useState(null);
  const [copiedQuick, setCopiedQuick] = useState(false);

  // Owner edit/delete circle state
  const [editingCircle, setEditingCircle] = useState(false);
  const [editName, setEditName] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [savingCircle, setSavingCircle] = useState(false);
  const [circleFormError, setCircleFormError] = useState(null);

  const [confirmDeleteCircle, setConfirmDeleteCircle] = useState(false);
  const [deletingCircle, setDeletingCircle] = useState(false);
  const [deleteCircleError, setDeleteCircleError] = useState(null);

  useEffect(() => {
    const paramTab = searchParams.get('tab');
    if (paramTab && TABS.some((t) => t.id === paramTab)) {
      setActiveTab(paramTab);
    }
    if (searchParams.get('compose') === '1') {
      setComposeFlag(true);
    }
  }, [searchParams]);

  const loadCircleData = useCallback(async () => {
    if (!supabase || !user || !circleId) return;
    setLoading(true);
    setLoadError(null);
    setAccessDenied(false);

    try {
      const { data: circleRow, error: circleErr } = await supabase
        .from('circles')
        .select('id, name, description, created_by, created_at')
        .eq('id', circleId)
        .maybeSingle();

      if (circleErr) throw circleErr;

      if (!circleRow) {
        setCircle(null);
        setAccessDenied(true);
        return;
      }

      const [
        { data: memberRows, error: memErr },
        { data: sessionRows, error: sesErr },
        { data: rsvpRows, error: rsvpErr },
        { data: ideaRows, error: ideaErr },
        { data: resourceRows, error: resErr },
        { data: questionRows, error: qErr },
        { data: answerRows, error: aErr },
      ] = await Promise.all([
        supabase
          .from('circle_members')
          .select('user_id, role, joined_at, profile:profiles ( id, display_name )')
          .eq('circle_id', circleId)
          .order('joined_at', { ascending: true }),
        supabase
          .from('sessions')
          .select('*')
          .eq('circle_id', circleId)
          .order('starts_at', { ascending: true }),
        supabase.from('session_rsvps').select('*').eq('circle_id', circleId),
        supabase
          .from('ideas')
          .select('*')
          .eq('circle_id', circleId)
          .order('created_at', { ascending: false }),
        supabase
          .from('resources')
          .select('*')
          .eq('circle_id', circleId)
          .order('created_at', { ascending: false }),
        supabase
          .from('questions')
          .select('*')
          .eq('circle_id', circleId)
          .order('created_at', { ascending: false }),
        supabase
          .from('answers')
          .select('*')
          .eq('circle_id', circleId)
          .order('created_at', { ascending: true }),
      ]);

      if (memErr) throw memErr;
      if (sesErr) throw sesErr;
      if (rsvpErr) throw rsvpErr;
      if (ideaErr) throw ideaErr;
      if (resErr) throw resErr;
      if (qErr) throw qErr;
      if (aErr) throw aErr;

      const myMembership = (memberRows || []).find((m) => m.user_id === user.id);
      if (!myMembership) {
        setCircle(null);
        setAccessDenied(true);
        return;
      }

      setCircle(circleRow);
      setEditName(circleRow.name);
      setEditDescription(circleRow.description || '');
      setMembers(memberRows || []);
      setSessions(sessionRows || []);
      setRsvps(rsvpRows || []);
      setIdeas(ideaRows || []);
      setResources(resourceRows || []);
      setQuestions(questionRows || []);
      setAnswers(answerRows || []);

      if (myMembership.role === 'owner') {
        const { data: invites } = await supabase
          .from('circle_invites')
          .select('*')
          .eq('circle_id', circleId)
          .is('revoked_at', null)
          .order('created_at', { ascending: false })
          .limit(1);

        setActiveInvite(invites?.[0] || null);
      } else {
        setActiveInvite(null);
      }
    } catch (err) {
      setLoadError(err.message || 'Could not load this circle.');
    } finally {
      setLoading(false);
    }
  }, [circleId, user]);

  useEffect(() => {
    loadCircleData();
  }, [loadCircleData]);

  const myRole = useMemo(
    () => members.find((m) => m.user_id === user?.id)?.role || 'member',
    [members, user?.id],
  );
  const isOwner = myRole === 'owner';

  const memberLookup = useMemo(() => {
    const map = new Map();
    for (const m of members) {
      map.set(m.user_id, m.profile?.display_name || 'Circle member');
    }
    return map;
  }, [members]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tabId);
    next.delete('compose');
    setSearchParams(next, { replace: true });
  };

  const handleConsumeCompose = useCallback(() => {
    setComposeFlag(false);
    const next = new URLSearchParams(searchParams);
    next.delete('compose');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const handleQuickCopyInvite = async () => {
    if (!activeInvite?.token) {
      handleTabChange('members');
      return;
    }
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/join/${activeInvite.token}`);
      setCopiedQuick(true);
      setTimeout(() => setCopiedQuick(false), 2500);
    } catch {
      handleTabChange('members');
    }
  };

  const handleSaveCircleSettings = async (event) => {
    event.preventDefault();
    setCircleFormError(null);
    const cleanName = editName.trim();
    if (cleanName.length < 2) {
      setCircleFormError('Circle name must be at least 2 characters.');
      return;
    }

    setSavingCircle(true);
    try {
      const { error } = await supabase
        .from('circles')
        .update({ name: cleanName, description: editDescription.trim() })
        .eq('id', circleId);
      if (error) throw error;
      setEditingCircle(false);
      await loadCircleData();
    } catch (err) {
      setCircleFormError(err.message || 'Could not update circle.');
    } finally {
      setSavingCircle(false);
    }
  };

  const handleDeleteCircle = async () => {
    setDeletingCircle(true);
    setDeleteCircleError(null);
    try {
      const { error } = await supabase.from('circles').delete().eq('id', circleId);
      if (error) throw error;
      navigate('/dashboard', { replace: true });
    } catch (err) {
      setDeleteCircleError(err.message || 'Could not delete circle.');
    } finally {
      setDeletingCircle(false);
    }
  };

  const counts = {
    sessions: sessions.length,
    ideas: ideas.length,
    resources: resources.length,
    questions: questions.length,
    members: members.length,
  };

  return (
    <Layout>
      <div className="page-wrap">
        <div className="breadcrumb">
          <Link to="/dashboard">← Back to your circles</Link>
        </div>

        {loading ? (
          <section className="glass state-card" aria-busy="true">
            <div className="spinner" aria-hidden="true" />
            <p className="muted-copy">Loading circle…</p>
          </section>
        ) : accessDenied ? (
          <section className="glass state-card">
            <p className="eyebrow small">
              <span />
              PRIVATE CIRCLE
            </p>
            <h1>You don’t have access to this circle</h1>
            <p className="muted-copy">
              This circle is private or doesn’t exist. Ask the circle owner for an invite link to
              join.
            </p>
            <div className="action-row">
              <Link className="primary-btn" to="/dashboard">
                Back to dashboard
              </Link>
              <Link className="mini-btn" to="/join">
                Join with an invite link
              </Link>
            </div>
          </section>
        ) : loadError ? (
          <section className="glass state-card" role="alert">
            <h1>Could not load circle</h1>
            <p className="muted-copy">{loadError}</p>
            <button type="button" className="mini-btn" onClick={loadCircleData}>
              Try again
            </button>
          </section>
        ) : (
          <>
            <header className="glass circle-hero">
              <div className="circle-hero-copy">
                <div className="item-badges">
                  <span className={`role-badge ${myRole}`}>
                    {isOwner ? 'Owner' : 'Member'}
                  </span>
                  <span className="muted-small">
                    {members.length} {members.length === 1 ? 'member' : 'members'}
                  </span>
                </div>
                <h1>{circle.name}</h1>
                <p className="muted-copy">
                  {circle.description ||
                    'A private space for small skill-sharing sessions, saved resources, and helpful Q&A.'}
                </p>
              </div>

              {isOwner ? (
                <div className="circle-hero-actions">
                  <button
                    type="button"
                    className="primary-btn"
                    onClick={handleQuickCopyInvite}
                  >
                    {copiedQuick
                      ? 'Invite link copied ✓'
                      : activeInvite
                        ? 'Copy invite link ↗'
                        : 'Manage invite link'}
                  </button>
                  <button
                    type="button"
                    className="mini-btn"
                    onClick={() => {
                      setCircleFormError(null);
                      setEditingCircle((v) => !v);
                    }}
                  >
                    {editingCircle ? 'Close edit' : 'Edit circle'}
                  </button>
                </div>
              ) : null}
            </header>

            {editingCircle && isOwner ? (
              <section className="glass panel-card" aria-labelledby="edit-circle-heading">
                <div className="panel-head">
                  <div>
                    <p className="card-overline">CIRCLE SETTINGS</p>
                    <h2 id="edit-circle-heading">Edit circle details</h2>
                  </div>
                </div>

                {circleFormError ? (
                  <div className="form-error" role="alert">
                    {circleFormError}
                  </div>
                ) : null}

                <form className="stack-form" onSubmit={handleSaveCircleSettings}>
                  <label className="field">
                    <span>Circle name</span>
                    <input
                      type="text"
                      maxLength={80}
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </label>
                  <label className="field">
                    <span>Description</span>
                    <textarea
                      rows={2}
                      maxLength={400}
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                    />
                  </label>
                  <div className="settings-foot">
                    <div className="action-row">
                      <button type="submit" className="primary-btn" disabled={savingCircle}>
                        {savingCircle ? 'Saving…' : 'Save changes'}
                      </button>
                      <button
                        type="button"
                        className="mini-btn"
                        onClick={() => setEditingCircle(false)}
                      >
                        Cancel
                      </button>
                    </div>
                    <button
                      type="button"
                      className="ghost-danger-btn"
                      onClick={() => {
                        setDeleteCircleError(null);
                        setConfirmDeleteCircle(true);
                      }}
                    >
                      Delete circle
                    </button>
                  </div>
                </form>
              </section>
            ) : null}

            <div className="workspace-tabs glass" role="tablist" aria-label="Circle sections">
              {TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  id={`tab-${tab.id}`}
                  aria-selected={activeTab === tab.id}
                  aria-controls={`panel-${tab.id}`}
                  className={activeTab === tab.id ? 'active' : ''}
                  onClick={() => handleTabChange(tab.id)}
                >
                  <span>{tab.label}</span>
                  <span className="tab-count">{counts[tab.id]}</span>
                </button>
              ))}
            </div>

            <div
              id={`panel-${activeTab}`}
              role="tabpanel"
              aria-labelledby={`tab-${activeTab}`}
            >
              {activeTab === 'sessions' ? (
                <SessionsTab
                  circleId={circleId}
                  sessions={sessions}
                  rsvps={rsvps}
                  memberLookup={memberLookup}
                  isOwner={isOwner}
                  currentUserId={user.id}
                  draftIdea={draftIdea}
                  onClearDraftIdea={() => setDraftIdea(null)}
                  onRefresh={loadCircleData}
                />
              ) : activeTab === 'ideas' ? (
                <IdeasTab
                  circleId={circleId}
                  ideas={ideas}
                  memberLookup={memberLookup}
                  isOwner={isOwner}
                  currentUserId={user.id}
                  autoOpenCompose={composeFlag}
                  onConsumeCompose={handleConsumeCompose}
                  onUseIdeaToSchedule={(idea) => {
                    setDraftIdea(idea);
                    handleTabChange('sessions');
                  }}
                  onRefresh={loadCircleData}
                />
              ) : activeTab === 'resources' ? (
                <ResourcesTab
                  circleId={circleId}
                  resources={resources}
                  memberLookup={memberLookup}
                  currentUserId={user.id}
                  onRefresh={loadCircleData}
                />
              ) : activeTab === 'questions' ? (
                <QuestionsTab
                  circleId={circleId}
                  questions={questions}
                  answers={answers}
                  memberLookup={memberLookup}
                  currentUserId={user.id}
                  autoOpenCompose={composeFlag}
                  onConsumeCompose={handleConsumeCompose}
                  onRefresh={loadCircleData}
                />
              ) : (
                <MembersTab
                  circleId={circleId}
                  members={members}
                  isOwner={isOwner}
                  activeInvite={activeInvite}
                  currentUserId={user.id}
                  onInviteUpdated={(nextInvite) => setActiveInvite(nextInvite)}
                />
              )}
            </div>
          </>
        )}
      </div>

      <ConfirmDialog
        open={confirmDeleteCircle}
        title="Delete this circle?"
        message={`This permanently deletes “${circle?.name || 'this circle'}” along with its sessions, ideas, resources, and questions.`}
        confirmLabel="Delete circle"
        tone="danger"
        busy={deletingCircle}
        error={deleteCircleError}
        onConfirm={handleDeleteCircle}
        onCancel={() => setConfirmDeleteCircle(false)}
      />
    </Layout>
  );
}
