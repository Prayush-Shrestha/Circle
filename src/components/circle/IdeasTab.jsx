import { useEffect, useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import { supabase } from '../../lib/supabase';
import { formatShortDate } from '../../lib/format';

export default function IdeasTab({
  circleId,
  ideas,
  memberLookup,
  isOwner,
  currentUserId,
  autoOpenCompose,
  onConsumeCompose,
  onUseIdeaToSchedule,
  onRefresh,
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingIdea, setEditingIdea] = useState(null);
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => {
    if (autoOpenCompose) {
      setEditingIdea(null);
      setTitle('');
      setDetails('');
      setFormError(null);
      setShowForm(true);
      onConsumeCompose();
    }
  }, [autoOpenCompose, onConsumeCompose]);

  const openNewForm = () => {
    setEditingIdea(null);
    setTitle('');
    setDetails('');
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (idea) => {
    setEditingIdea(idea);
    setTitle(idea.title);
    setDetails(idea.details || '');
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    if (cleanTitle.length < 2) {
      setFormError('Give your idea a title (at least 2 characters).');
      return;
    }

    setSaving(true);
    try {
      if (editingIdea) {
        const { error } = await supabase
          .from('ideas')
          .update({ title: cleanTitle, details: details.trim() })
          .eq('id', editingIdea.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('ideas').insert({
          circle_id: circleId,
          author_id: currentUserId,
          title: cleanTitle,
          details: details.trim(),
        });
        if (error) throw error;
      }

      setShowForm(false);
      setEditingIdea(null);
      setTitle('');
      setDetails('');
      await onRefresh();
    } catch (err) {
      setFormError(err.message || 'Could not save idea.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('ideas').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setDeleteError(err.message || 'Could not delete idea.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="tab-stack">
      <div className="tab-toolbar">
        <div>
          <p className="card-overline">SESSION IDEAS</p>
          <p className="muted-small">
            Suggest a tiny 20-minute topic you’d love to learn or teach.
          </p>
        </div>
        {!showForm ? (
          <button type="button" className="primary-btn" onClick={openNewForm}>
            + Add an idea
          </button>
        ) : null}
      </div>

      {showForm ? (
        <section className="glass panel-card" aria-labelledby="idea-form-title">
          <div className="panel-head">
            <div>
              <p className="card-overline">{editingIdea ? 'EDIT IDEA' : 'NEW IDEA'}</p>
              <h2 id="idea-form-title">
                {editingIdea ? 'Update your suggestion' : 'Suggest a session idea'}
              </h2>
            </div>
            <button type="button" className="mini-btn" onClick={() => setShowForm(false)}>
              Close
            </button>
          </div>

          {formError ? (
            <div className="form-error" role="alert">
              {formError}
            </div>
          ) : null}

          <form className="stack-form" onSubmit={handleSave}>
            <label className="field">
              <span>Idea title</span>
              <input
                type="text"
                placeholder="e.g. 20-minute CV refresh or budget meal prep tips"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                required
              />
            </label>

            <label className="field">
              <span>Details (optional)</span>
              <textarea
                rows={3}
                placeholder="What should we cover or bring?"
                maxLength={800}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
              />
            </label>

            <div className="action-row">
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingIdea ? 'Save changes' : 'Save idea ↗'}
              </button>
              <button
                type="button"
                className="mini-btn"
                onClick={() => setShowForm(false)}
                disabled={saving}
              >
                Cancel
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {ideas.length === 0 ? (
        <div className="glass empty-card">
          <p className="muted-copy">
            No session ideas yet. Add a suggestion—like “favourite study apps” or “portfolio review”.
          </p>
        </div>
      ) : (
        <div className="cards-stack">
          {ideas.map((idea) => {
            const isAuthor = idea.author_id === currentUserId;
            const authorName = memberLookup.get(idea.author_id) || 'Member';
            return (
              <article key={idea.id} className="glass item-card">
                <div className="item-top">
                  <div className="item-badges">
                    <span className={`status-pill ${idea.status === 'scheduled' ? 'live' : 'open'}`}>
                      {idea.status === 'scheduled' ? 'Scheduled' : 'Open idea'}
                    </span>
                    <span className="muted-small">
                      by {authorName} · {formatShortDate(idea.created_at)}
                    </span>
                  </div>

                  <div className="item-actions">
                    {isOwner && idea.status !== 'scheduled' ? (
                      <button
                        type="button"
                        className="tiny-action-btn accent"
                        onClick={() => onUseIdeaToSchedule(idea)}
                      >
                        Schedule session ↗
                      </button>
                    ) : null}
                    {isAuthor ? (
                      <>
                        <button
                          type="button"
                          className="tiny-action-btn"
                          onClick={() => openEditForm(idea)}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="tiny-action-btn danger"
                          onClick={() => {
                            setDeleteError(null);
                            setDeleteTarget(idea);
                          }}
                        >
                          Delete
                        </button>
                      </>
                    ) : null}
                  </div>
                </div>

                <h3>{idea.title}</h3>
                {idea.details ? <p className="item-body">{idea.details}</p> : null}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this idea?"
        message={deleteTarget ? `Remove “${deleteTarget.title}” from this circle?` : ''}
        confirmLabel="Delete idea"
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
