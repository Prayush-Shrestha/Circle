import { Link } from 'react-router-dom';

export default function ConfigNotice({ compact = false }) {
  return (
    <section className={`glass notice-card ${compact ? 'compact' : ''}`} role="alert">
      <p className="eyebrow small">
        <span />
        SETUP NEEDED
      </p>
      <h2>Connect Supabase to enable accounts &amp; circles</h2>
      <p className="muted-copy">
        Circle needs a Supabase project URL and publishable/anon key to sign in, store circles, and
        enforce Row Level Security.
      </p>
      <ol className="setup-list">
        <li>
          Copy <code>.env.example</code> to <code>.env.local</code> in the project root.
        </li>
        <li>
          Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> from your
          Supabase dashboard (Project Settings → API).
        </li>
        <li>
          Run the SQL migrations in <code>supabase/migrations/001_*.sql</code> through{' '}
          <code>004_*.sql</code>.
        </li>
        <li>Restart the Vite dev server.</li>
      </ol>
      <div className="action-row">
        <Link className="mini-btn" to="/">
          ← Back to landing page
        </Link>
      </div>
    </section>
  );
}
