import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { getInitials } from '../lib/format';

export default function Layout({ children, showLandingLinks = false }) {
  const { user, profile, signOut, isConfigured } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleSignOut = async () => {
    await signOut();
    navigate('/');
  };

  const displayName = profile?.display_name || user?.email?.split('@')[0] || 'Account';

  return (
    <>
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <div className="aurora aurora-one" aria-hidden="true" />
      <div className="aurora aurora-two" aria-hidden="true" />
      <div className="grain" aria-hidden="true" />

      <div className="shell">
        <nav className="nav glass" aria-label="Main navigation">
          <Link className="brand" to="/">
            <span className="brand-orb">C</span>circle<span className="brand-dot">.</span>
          </Link>

          <div className="nav-links">
            {showLandingLinks ? (
              <>
                <a href="#how-it-works">How it works</a>
                <a href="#sessions">Sessions</a>
              </>
            ) : (
              <>
                <Link
                  to="/dashboard"
                  className={location.pathname === '/dashboard' ? 'nav-active' : ''}
                >
                  Dashboard
                </Link>
                <Link to="/join" className={location.pathname.startsWith('/join') ? 'nav-active' : ''}>
                  Join circle
                </Link>
              </>
            )}
          </div>

          <div className="nav-actions">
            {user ? (
              <>
                <Link className="user-pill" to="/dashboard" title={`Signed in as ${displayName}`}>
                  <span className="user-pill-avatar">{getInitials(displayName)}</span>
                  <span className="user-pill-name">{displayName}</span>
                </Link>
                <button type="button" className="mini-btn" onClick={handleSignOut}>
                  Sign out
                </button>
              </>
            ) : (
              <>
                {showLandingLinks ? (
                  <Link className="text-nav-link" to="/auth">
                    Sign in
                  </Link>
                ) : null}
                <Link className="mini-btn" to={isConfigured ? '/join' : '/auth'}>
                  Join circle
                </Link>
              </>
            )}
          </div>
        </nav>

        <main id="main-content">{children}</main>

        <footer>
          <Link className="brand" to="/">
            <span className="brand-orb">C</span>circle<span className="brand-dot">.</span>
          </Link>
          <span>small sessions, real support</span>
        </footer>
      </div>
    </>
  );
}
