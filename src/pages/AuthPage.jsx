import { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Layout from '../components/Layout';
import ConfigNotice from '../components/ConfigNotice';
import { useAuth } from '../context/AuthContext';
import { getSafeNextPath } from '../lib/format';

export default function AuthPage() {
  const { user, loading, isConfigured, signIn, signUp } = useAuth();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'signin';
  const nextPath = getSafeNextPath(searchParams.get('next'), '/dashboard');

  const [mode, setMode] = useState(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [infoMessage, setInfoMessage] = useState(null);

  useEffect(() => {
    if (!loading && user) {
      navigate(nextPath, { replace: true });
    }
  }, [loading, user, navigate, nextPath]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError(null);
    setInfoMessage(null);

    if (mode === 'signup' && !displayName.trim()) {
      setError('Please enter a display name so friends know who you are.');
      return;
    }

    if (!email.trim() || !password) {
      setError('Please enter both your email and password.');
      return;
    }

    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'signup') {
        const { data, error: signUpError } = await signUp({ email, password, displayName });
        if (signUpError) {
          setError(signUpError.message);
          return;
        }
        if (data?.session) {
          navigate(nextPath, { replace: true });
        } else {
          setInfoMessage(
            'Account created! Check your email to confirm your address, then sign in to continue.',
          );
          setMode('signin');
        }
      } else {
        const { error: signInError } = await signIn({ email, password });
        if (signInError) {
          setError(signInError.message);
          return;
        }
        navigate(nextPath, { replace: true });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const isInviteReturn = nextPath.startsWith('/join/');

  return (
    <Layout>
      <div className="page-wrap narrow">
        {!isConfigured ? (
          <ConfigNotice />
        ) : (
          <section className="glass auth-card">
            <p className="eyebrow small">
              <span />
              {mode === 'signup' ? 'WELCOME TO CIRCLE' : 'WELCOME BACK'}
            </p>
            <h1>{mode === 'signup' ? 'Create your account' : 'Sign in to Circle'}</h1>
            {isInviteReturn ? (
              <p className="inline-banner">
                Sign in or create an account to finish joining your invited circle.
              </p>
            ) : (
              <p className="muted-copy">
                Private spaces for small skill-sharing sessions, saved resources, and helpful Q&amp;A.
              </p>
            )}

            <div className="segmented-tabs" role="tablist" aria-label="Authentication mode">
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                className={mode === 'signin' ? 'active' : ''}
                onClick={() => {
                  setMode('signin');
                  setError(null);
                }}
              >
                Sign in
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                className={mode === 'signup' ? 'active' : ''}
                onClick={() => {
                  setMode('signup');
                  setError(null);
                }}
              >
                Create account
              </button>
            </div>

            {infoMessage ? (
              <div className="form-success" role="status">
                {infoMessage}
              </div>
            ) : null}

            {error ? (
              <div className="form-error" role="alert">
                {error}
              </div>
            ) : null}

            <form className="stack-form" onSubmit={handleSubmit} noValidate>
              {mode === 'signup' ? (
                <label className="field">
                  <span>Display name</span>
                  <input
                    type="text"
                    name="displayName"
                    autoComplete="name"
                    placeholder="e.g. Maya Patel"
                    maxLength={80}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    required
                  />
                </label>
              ) : null}

              <label className="field">
                <span>Email</span>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>

              <label className="field">
                <span>Password</span>
                <input
                  type="password"
                  name="password"
                  autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                  placeholder={mode === 'signup' ? 'At least 6 characters' : 'Your password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                />
              </label>

              <button type="submit" className="primary-btn full" disabled={submitting}>
                {submitting
                  ? mode === 'signup'
                    ? 'Creating account…'
                    : 'Signing in…'
                  : mode === 'signup'
                    ? 'Create account ↗'
                    : 'Sign in ↗'}
              </button>
            </form>

            <p className="auth-foot">
              <Link to="/">← Back to Circle home</Link>
            </p>
          </section>
        )}
      </div>
    </Layout>
  );
}
