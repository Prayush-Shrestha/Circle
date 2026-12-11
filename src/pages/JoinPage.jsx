import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Layout from '../components/Layout';
import ConfigNotice from '../components/ConfigNotice';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { extractInviteToken } from '../lib/format';

export default function JoinPage() {
  const { token } = useParams();
  const { user, loading: authLoading, isConfigured } = useAuth();
  const navigate = useNavigate();

  const [manualInput, setManualInput] = useState('');
  const [manualError, setManualError] = useState(null);

  const [preview, setPreview] = useState(null);
  const [loadingPreview, setLoadingPreview] = useState(Boolean(token));
  const [previewError, setPreviewError] = useState(null);

  const [joining, setJoining] = useState(false);
  const [joinResult, setJoinResult] = useState(null);

  const loadPreview = useCallback(async () => {
    if (!token || !supabase) {
      setLoadingPreview(false);
      return;
    }

    setLoadingPreview(true);
    setPreviewError(null);
    setJoinResult(null);

    try {
      const { data, error } = await supabase.rpc('preview_circle_invite', {
        p_token: token,
      });

      if (error) throw error;
      setPreview(data);
    } catch (err) {
      setPreviewError(err.message || 'Could not inspect this invite link.');
    } finally {
      setLoadingPreview(false);
    }
  }, [token]);

  useEffect(() => {
    if (!authLoading && isConfigured && token) {
      loadPreview();
    }
  }, [authLoading, isConfigured, token, user?.id, loadPreview]);

  const handleManualSubmit = (event) => {
    event.preventDefault();
    setManualError(null);
    const extracted = extractInviteToken(manualInput);
    if (!extracted) {
      setManualError('Enter a valid Circle invite link or token.');
      return;
    }
    navigate(`/join/${extracted}`);
  };

  const handleAcceptInvite = async () => {
    if (!supabase || !token) return;
    setJoining(true);
    setPreviewError(null);

    try {
      const { data, error } = await supabase.rpc('accept_circle_invite', {
        p_token: token,
      });

      if (error) throw error;

      if (data?.status === 'joined' || data?.status === 'already_member') {
        navigate(`/circles/${data.circle_id}`, { replace: true });
        return;
      }

      setJoinResult(data?.status || 'invalid');
      setPreview(data);
    } catch (err) {
      setPreviewError(err.message || 'Could not join this circle.');
    } finally {
      setJoining(false);
    }
  };

  const nextUrl = token ? `/join/${token}` : '/join';

  return (
    <Layout>
      <div className="page-wrap narrow">
        {!isConfigured ? (
          <ConfigNotice />
        ) : !token ? (
          <section className="glass auth-card">
            <p className="eyebrow small">
              <span />
              PRIVATE INVITE
            </p>
            <h1>Join a circle</h1>
            <p className="muted-copy">
              Ask a circle owner for their private invite link, then paste it below.
            </p>

            {manualError ? (
              <div className="form-error" role="alert">
                {manualError}
              </div>
            ) : null}

            <form className="stack-form" onSubmit={handleManualSubmit}>
              <label className="field">
                <span>Invite link or code</span>
                <input
                  type="text"
                  placeholder="https://…/join/abc123 or invite token"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  autoFocus
                  required
                />
              </label>
              <button type="submit" className="primary-btn full">
                Continue ↗
              </button>
            </form>

            <p className="auth-foot">
              <Link to={user ? '/dashboard' : '/'}>
                ← Back to {user ? 'dashboard' : 'Circle home'}
              </Link>
            </p>
          </section>
        ) : loadingPreview || authLoading ? (
          <section className="glass state-card" aria-busy="true">
            <div className="spinner" aria-hidden="true" />
            <p className="muted-copy">Checking invite link…</p>
          </section>
        ) : previewError ? (
          <section className="glass state-card" role="alert">
            <h2>Could not load invite</h2>
            <p className="muted-copy">{previewError}</p>
            <div className="action-row">
              <button type="button" className="mini-btn" onClick={loadPreview}>
                Try again
              </button>
              <Link className="mini-btn" to={user ? '/dashboard' : '/'}>
                Go back
              </Link>
            </div>
          </section>
        ) : preview?.status === 'invalid' || joinResult === 'invalid' ? (
          <section className="glass state-card">
            <p className="eyebrow small">
              <span />
              INVITE NOT FOUND
            </p>
            <h2>This invite link isn’t valid</h2>
            <p className="muted-copy">
              Double-check the link with the person who invited you, or paste a new link below.
            </p>
            <div className="action-row">
              <Link className="primary-btn" to="/join">
                Try another link
              </Link>
              <Link className="mini-btn" to={user ? '/dashboard' : '/'}>
                Back to {user ? 'dashboard' : 'home'}
              </Link>
            </div>
          </section>
        ) : preview?.status === 'revoked' || joinResult === 'revoked' ? (
          <section className="glass state-card">
            <p className="eyebrow small">
              <span />
              INVITE REVOKED
            </p>
            <h2>This invite link has been revoked</h2>
            <p className="muted-copy">
              The circle owner disabled or replaced this link. Ask them for a fresh invite link to
              join.
            </p>
            <div className="action-row">
              {preview?.already_member && preview?.circle_id ? (
                <Link className="primary-btn" to={`/circles/${preview.circle_id}`}>
                  Open circle ↗
                </Link>
              ) : (
                <Link className="primary-btn" to="/join">
                  Enter a new link
                </Link>
              )}
              <Link className="mini-btn" to={user ? '/dashboard' : '/'}>
                Back to {user ? 'dashboard' : 'home'}
              </Link>
            </div>
          </section>
        ) : preview?.status === 'already_member' ? (
          <section className="glass state-card">
            <p className="eyebrow small">
              <span />
              ALREADY A MEMBER
            </p>
            <h2>You’re already in {preview.circle_name}</h2>
            <p className="muted-copy">
              You have already used an invite for this circle. Jump right in to see sessions,
              resources, and questions.
            </p>
            <div className="action-row">
              <Link className="primary-btn" to={`/circles/${preview.circle_id}`}>
                Open {preview.circle_name} <b>↗</b>
              </Link>
              <Link className="mini-btn" to="/dashboard">
                Dashboard
              </Link>
            </div>
          </section>
        ) : (
          <section className="glass auth-card">
            <p className="eyebrow small">
              <span />
              YOU’RE INVITED
            </p>
            <h1>{preview?.circle_name || 'Private Circle'}</h1>
            {preview?.circle_description ? (
              <p className="muted-copy">{preview.circle_description}</p>
            ) : (
              <p className="muted-copy">
                A private Circle space for small skill-sharing sessions, resources, and Q&amp;A.
              </p>
            )}
            <p className="invite-meta">
              {preview?.member_count || 1}{' '}
              {(preview?.member_count || 1) === 1 ? 'member' : 'members'} currently in this circle
            </p>

            {user ? (
              <div className="stack-actions">
                <button
                  type="button"
                  className="primary-btn full"
                  onClick={handleAcceptInvite}
                  disabled={joining}
                >
                  {joining ? 'Joining circle…' : `Join ${preview?.circle_name || 'circle'} ↗`}
                </button>
                <Link className="mini-btn full-center" to="/dashboard">
                  Not now — go to dashboard
                </Link>
              </div>
            ) : (
              <div className="stack-actions">
                <p className="inline-banner">
                  Sign in or create an account to accept this invite. You’ll come right back here.
                </p>
                <Link
                  className="primary-btn full-center"
                  to={`/auth?mode=signup&next=${encodeURIComponent(nextUrl)}`}
                >
                  Create account &amp; join <b>↗</b>
                </Link>
                <Link
                  className="mini-btn full-center"
                  to={`/auth?mode=signin&next=${encodeURIComponent(nextUrl)}`}
                >
                  Already have an account? Sign in
                </Link>
              </div>
            )}
          </section>
        )}
      </div>
    </Layout>
  );
}
