import { Link } from 'react-router-dom';
import Layout from '../components/Layout';
import { useAuth } from '../context/AuthContext';

function ActivityCard({ tone, icon, label, title, children }) {
  return (
    <article className={`activity-card glass ${tone || ''}`}>
      <div className={`card-icon ${tone}`}>{icon}</div>
      <p className="card-overline">{label}</p>
      <h3>{title}</h3>
      {children}
    </article>
  );
}

export default function LandingPage() {
  const { user } = useAuth();

  return (
    <Layout showLandingLinks>
      <section className="hero" id="top">
        <div className="hero-copy reveal">
          <p className="eyebrow">
            <span />A SMALL SPACE FOR BIG ENERGY
          </p>
          <h1>
            Learn a little.
            <br />
            <em>Help a lot.</em>
          </h1>
          <p className="hero-text">
            A weekly hangout where friends share useful skills, swap resources, and leave with
            something brighter than they arrived with.
          </p>
          <div className="hero-actions">
            <Link className="primary-btn" to={user ? '/dashboard?action=create' : '/dashboard?action=create'}>
              Start your circle <b>↗</b>
            </Link>
            <a className="play-link" href="#how-it-works">
              <span className="play">▶</span> See how it works
            </a>
          </div>
          <div className="faces">
            <div className="avatars" aria-hidden="true">
              <i>AR</i>
              <i>MS</i>
              <i>KP</i>
              <i>+</i>
            </div>
            <span>Made for you + your people</span>
          </div>
        </div>

        <div className="hero-art reveal delay-1" aria-hidden="true">
          <div className="float-chip chip-one">✦ &nbsp; Learn together</div>
          <div className="float-chip chip-two">♡ &nbsp; Be useful</div>
          <div className="orbital-ring" />
          <div className="orbital-ring inner" />
          <div className="central-card glass">
            <span className="spark spark-a">✦</span>
            <span className="spark spark-b">✦</span>
            <div className="circle-mark">
              <div />
            </div>
            <p>
              good things
              <br />
              <strong>multiply.</strong>
            </p>
          </div>
          <div className="schedule-card glass">
            <span className="tiny-label">NEXT CIRCLE</span>
            <strong>Canva crash course</strong>
            <div>
              <span className="live-dot" /> Sunday · 5:30 PM
            </div>
          </div>
        </div>
      </section>

      <section className="dashboard reveal delay-2" id="sessions">
        <div className="dash-heading">
          <div>
            <p className="eyebrow small">
              <span />
              THIS WEEK
            </p>
            <h2>What feels good to share?</h2>
          </div>
          <Link className="text-btn" to="/dashboard?action=idea">
            + Add an idea
          </Link>
        </div>

        <div className="cards">
          <ActivityCard tone="peach" icon="✦" label="LEARN" title="Mini skill session">
            <p>One friend shares one useful thing in 20 minutes.</p>
            <div className="meter">
              <span />
            </div>
            <div className="card-foot">
              <span>Canva basics</span>
              <b>74%</b>
            </div>
          </ActivityCard>

          <ActivityCard tone="lilac" icon="⌁" label="SHARE" title="Resource drop">
            <p>Notes, tools, opportunities, and things worth saving.</p>
            <div className="mini-stack">
              <span>Scholarship list</span>
              <span>Editing apps</span>
            </div>
          </ActivityCard>

          <ActivityCard tone="mint highlight" icon="♡" label="HELP" title="Ask the circle">
            <p>Need a hand? Ask without making it a big thing.</p>
            <Link className="ask-btn" to="/dashboard?action=ask">
              Post a question <b>+</b>
            </Link>
          </ActivityCard>
        </div>
      </section>

      <section className="how reveal" id="how-it-works">
        <div className="how-copy">
          <p className="eyebrow">
            <span />
            EASY ON PURPOSE
          </p>
          <h2>How your circle works</h2>
          <p>
            There is no pressure to be perfect or productive. Show up, bring what you know, and make
            the next person’s day a little easier.
          </p>
        </div>
        <ol className="steps">
          <li className="glass active">
            <b>01</b>
            <div>
              <h3>Pick a tiny topic</h3>
              <p>Something you can share, learn, or ask for help with.</p>
            </div>
            <span aria-hidden="true">↘</span>
          </li>
          <li className="glass">
            <b>02</b>
            <div>
              <h3>Meet for one hour</h3>
              <p>Play a quick game, swap ideas, help each other.</p>
            </div>
            <span aria-hidden="true">↘</span>
          </li>
          <li className="glass">
            <b>03</b>
            <div>
              <h3>Leave with a win</h3>
              <p>A useful skill, a connection, or a small next step.</p>
            </div>
            <span aria-hidden="true">↘</span>
          </li>
        </ol>
      </section>

      <section className="cta glass reveal">
        <div>
          <p className="eyebrow">
            <span />
            YOUR PEOPLE ARE WAITING
          </p>
          <h2>
            Make the group chat
            <br />
            mean something.
          </h2>
        </div>
        <Link className="primary-btn light" to="/dashboard?action=create">
          Create a circle <b>↗</b>
        </Link>
      </section>
    </Layout>
  );
}
