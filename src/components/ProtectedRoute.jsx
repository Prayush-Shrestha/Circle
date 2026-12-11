import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Layout from './Layout';
import ConfigNotice from './ConfigNotice';

export default function ProtectedRoute({ children }) {
  const { user, loading, isConfigured } = useAuth();
  const location = useLocation();

  if (!isConfigured) {
    return (
      <Layout>
        <div className="page-wrap">
          <ConfigNotice />
        </div>
      </Layout>
    );
  }

  if (loading) {
    return (
      <Layout>
        <div className="page-wrap">
          <section className="glass state-card" aria-busy="true">
            <div className="spinner" aria-hidden="true" />
            <p className="muted-copy">Restoring your session…</p>
          </section>
        </div>
      </Layout>
    );
  }

  if (!user) {
    const nextPath = `${location.pathname}${location.search}`;
    return <Navigate to={`/auth?next=${encodeURIComponent(nextPath)}`} replace />;
  }

  return children;
}
