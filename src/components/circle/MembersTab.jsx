import { useState } from 'react';
import ConfirmDialog from '../ConfirmDialog';
import { supabase } from '../../lib/supabase';
import { formatShortDate, getInitials } from '../../lib/format';

export default function MembersTab({
  circleId,
  members,
  isOwner,
  activeInvite,
  currentUserId,
  onInviteUpdated,
}) {
  const [copied, setCopied] = useState(false);
  const [busyAction, setBusyAction] = useState(null);
  const [inviteError, setInviteError] = useState(null);
  const [confirmMode, setConfirmMode] = useState(null); // 'rotate' | 'revoke'

  const inviteUrl = activeInvite?.token
    ? `${window.location.origin}/join/${activeInvite.token}`
    : '';

  const handleCopy = async () => {
    if (!inviteUrl) return;
    setInviteError(null);
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      setInviteError('Could not copy automatically. Select and copy the link manually.');
    }
  };

  const handleRotate = async () => {
    setBusyAction('rotate');
    setInviteError(null);
    try {
      const { data, error } = await supabase.rpc('rotate_circle_invite', {
        p_circle_id: circleId,
      });
      if (error) throw error;
      onInviteUpdated(data);
      setConfirmMode(null);
    } catch (err) {
      setInviteError(err.message || 'Could not generate a new invite link.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleRevoke = async () => {
    setBusyAction('revoke');
    setInviteError(null);
    try {
      const { error } = await supabase.rpc('revoke_circle_invites', {
        p_circle_id: circleId,
      });
      if (error) throw error;
      onInviteUpdated(null);
      setConfirmMode(null);
    } catch (err) {
      setInviteError(err.message || 'Could not revoke invite link.');
    } finally {
      setBusyAction(null);
    }
  };

  return (
    <div className="tab-stack">
      {isOwner ? (
        <section className="glass panel-card" aria-labelledby="invite-panel-title">
          <div className="panel-head">
            <div>
              <p className="card-overline">OWNER CONTROLS</p>
              <h2 id="invite-panel-title">Revocable invite link</h2>
            </div>
          </div>

          <p className="muted-copy">
            Anyone with an active link can sign in and join this circle. Revoke or replace the link
            anytime to stop new joins from old links.
          </p>

          {inviteError ? (
            <div className="form-error" role="alert">
              {inviteError}
            </div>
          ) : null}

          {activeInvite ? (
            <>
              <div className="invite-link-box">
                <input
                  type="text"
                  readOnly
                  value={inviteUrl}
                  aria-label="Active invite link"
                  onFocus={(e) => e.target.select()}
                />
                <button type="button" className="primary-btn" onClick={handleCopy}>
                  {copied ? 'Copied ✓' : 'Copy link'}
                </button>
              </div>
              <div className="action-row">
                <button
                  type="button"
                  className="mini-btn"
                  onClick={() => setConfirmMode('rotate')}
                  disabled={Boolean(busyAction)}
                >
                  Replace link
                </button>
                <button
                  type="button"
                  className="ghost-danger-btn"
                  onClick={() => setConfirmMode('revoke')}
                  disabled={Boolean(busyAction)}
                >
                  Revoke link
                </button>
              </div>
            </>
          ) : (
            <div className="empty-inline">
              <p className="muted-small">
                Invite links are currently disabled. Generate a new link when you want to invite
                more friends.
              </p>
              <button
                type="button"
                className="primary-btn"
                onClick={handleRotate}
                disabled={Boolean(busyAction)}
              >
                {busyAction === 'rotate' ? 'Generating…' : 'Create invite link ↗'}
              </button>
            </div>
          )}
        </section>
      ) : null}

      <section className="glass panel-card" aria-labelledby="members-list-title">
        <div className="panel-head">
          <div>
            <p className="card-overline">PEOPLE</p>
            <h2 id="members-list-title">
              Members ({members.length})
            </h2>
          </div>
        </div>

        <ul className="member-list">
          {members.map((member) => {
            const name = member.profile?.display_name || 'Circle member';
            const isYou = member.user_id === currentUserId;
            return (
              <li key={member.user_id} className="member-row">
                <div className="member-info">
                  <span className="avatar-sm" aria-hidden="true">
                    {getInitials(name)}
                  </span>
                  <div>
                    <strong>
                      {name} {isYou ? <span className="you-tag">(you)</span> : null}
                    </strong>
                    <span className="muted-small">Joined {formatShortDate(member.joined_at)}</span>
                  </div>
                </div>
                <span className={`role-badge ${member.role}`}>
                  {member.role === 'owner' ? 'Owner' : 'Member'}
                </span>
              </li>
            );
          })}
        </ul>
      </section>

      <ConfirmDialog
        open={confirmMode === 'rotate'}
        title="Replace invite link?"
        message="The current invite link will stop working immediately and a brand-new link will be generated."
        confirmLabel="Replace link"
        tone="primary"
        busy={busyAction === 'rotate'}
        error={inviteError}
        onConfirm={handleRotate}
        onCancel={() => setConfirmMode(null)}
      />

      <ConfirmDialog
        open={confirmMode === 'revoke'}
        title="Revoke invite link?"
        message="No one will be able to join using the current link until you create a new one. Current members stay in the circle."
        confirmLabel="Revoke link"
        tone="danger"
        busy={busyAction === 'revoke'}
        error={inviteError}
        onConfirm={handleRevoke}
        onCancel={() => setConfirmMode(null)}
      />
    </div>
  );
}
