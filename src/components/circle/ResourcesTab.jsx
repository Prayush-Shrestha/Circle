import { useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import { supabase } from '../../lib/supabase';
import { formatShortDate, isValidHttpUrl, normalizeUrl } from '../../lib/format';

export default function ResourcesTab({
  circleId,
  resources,
  memberLookup,
  currentUserId,
  onRefresh,
}) {
  const [showForm, setShowForm] = useState(false);
  const [editingResource, setEditingResource] = useState(null);
  const [title, setTitle] = useState('');
  const [url, setUrl] = useState('');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);

  const openNewForm = () => {
    setEditingResource(null);
    setTitle('');
    setUrl('');
    setNotes('');
    setFormError(null);
    setShowForm(true);
  };

  const openEditForm = (resource) => {
    setEditingResource(resource);
    setTitle(resource.title);
    setUrl(resource.url);
    setNotes(resource.notes || '');
    setFormError(null);
    setShowForm(true);
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setFormError(null);

    const cleanTitle = title.trim();
    const normalizedUrl = normalizeUrl(url);

    if (cleanTitle.length < 2) {
      setFormError('Add a title (at least 2 characters).');
      return;
    }

    if (!isValidHttpUrl(normalizedUrl)) {
      setFormError('Enter a valid web link (starting with https:// or http://).');
      return;
    }

    setSaving(true);
    try {
      if (editingResource) {
        const { error } = await supabase
          .from('resources')
          .update({
            title: cleanTitle,
            url: normalizedUrl,
            notes: notes.trim(),
          })
          .eq('id', editingResource.id);
        if (error) throw error;
      } else {
        const { error } = await supabase.from('resources').insert({
          circle_id: circleId,
          author_id: currentUserId,
          title: cleanTitle,
          url: normalizedUrl,
          notes: notes.trim(),
        });
        if (error) throw error;
      }

      setShowForm(false);
      setEditingResource(null);
      setTitle('');
      setUrl('');
      setNotes('');
      await onRefresh();
    } catch (err) {
      setFormError(err.message || 'Could not save resource.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const { error } = await supabase.from('resources').delete().eq('id', deleteTarget.id);
      if (error) throw error;
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      setDeleteError(err.message || 'Could not delete resource.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="tab-stack">
      <div className="tab-toolbar">
        <div>
          <p className="card-overline">RESOURCE DROP</p>
          <p className="muted-small">Notes, tools, opportunities, and links worth saving.</p>
        </div>
        {!showForm ? (
          <button type="button" className="primary-btn" onClick={openNewForm}>
            Share a resource <b>+</b>
          </button>
        ) : null}
      </div>

      {showForm ? (
        <section className="glass panel-card" aria-labelledby="resource-form-title">
          <div className="panel-head">
            <div>
              <p className="card-overline">
                {editingResource ? 'EDIT RESOURCE' : 'NEW RESOURCE'}
              </p>
              <h2 id="resource-form-title">
                {editingResource ? 'Update resource link' : 'Share a useful link'}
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
              <span>Title</span>
              <input
                type="text"
                placeholder="e.g. Free scholarship tracker template"
                maxLength={120}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                autoFocus
                required
              />
            </label>

            <label className="field">
              <span>Link URL</span>
              <input
                type="url"
                placeholder="https://example.com/resource"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                required
              />
            </label>

            <label className="field">
              <span>Notes (optional)</span>
              <textarea
                rows={3}
                placeholder="Why is this helpful?"
                maxLength={800}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
              />
            </label>

            <div className="action-row">
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingResource ? 'Save changes' : 'Share resource ↗'}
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

      {resources.length === 0 ? (
        <div className="glass empty-card">
          <p className="muted-copy">
            No resources shared yet. Drop a link to an app, guide, or opportunity your friends would
            love.
          </p>
        </div>
      ) : (
        <div className="cards-stack">
          {resources.map((resource) => {
            const isAuthor = resource.author_id === currentUserId;
            const authorName = memberLookup.get(resource.author_id) || 'Member';
            return (
              <article key={resource.id} className="glass item-card">
                <div className="item-top">
                  <span className="muted-small">
                    Shared by <strong>{authorName}</strong> · {formatShortDate(resource.created_at)}
                  </span>

                  {isAuthor ? (
                    <div className="item-actions">
                      <button
                        type="button"
                        className="tiny-action-btn"
                        onClick={() => openEditForm(resource)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="tiny-action-btn danger"
                        onClick={() => {
                          setDeleteError(null);
                          setDeleteTarget(resource);
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  ) : null}
                </div>

                <h3>
                  <a
                    className="resource-link"
                    href={resource.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    {resource.title} <span aria-hidden="true">↗</span>
                  </a>
                </h3>
                <p className="resource-url">{resource.url}</p>
                {resource.notes ? <p className="item-body">{resource.notes}</p> : null}
              </article>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete this resource?"
        message={deleteTarget ? `Remove “${deleteTarget.title}” from the circle?` : ''}
        confirmLabel="Delete resource"
        tone="danger"
        busy={deleting}
        error={deleteError}
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
