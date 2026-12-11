# Circle — Skill & Help Hub

Circle is a private space where friends run short skill-sharing sessions, swap resources, and help each other through Q&A. Built with **React**, **Vite**, **React Router**, and **Supabase** (Auth + PostgreSQL with Row Level Security).

## Features

- **Accounts & Profiles**: Email sign-up, sign-in, sign-out, session persistence across refreshes, and editable display names.
- **Private Circles & Revocable Invites**: Create private circles (creator becomes owner), copy/replace/revoke invite links, preview invites before signing in, resume joining after sign-in, and view member lists.
- **Skill-Sharing Sessions & Ideas**: Owners schedule, edit, and cancel sessions; upcoming and past sessions display in each member’s local timezone; members RSVP (`Going`, `Maybe`, `Can’t go`) with one response per member per session; members suggest ideas and owners can convert an idea directly into a scheduled session.
- **Resources & Q&A**: Members share links with optional notes, post questions, write answers, accept an answer (question author only), and edit or delete their own content with confirmation dialogs.
- **Database-Enforced Privacy**: Row Level Security (RLS) on every table ensures signed-in non-members cannot read or modify another private circle’s data—even with its direct URL.

---

## Local Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Fill in your Supabase project values from **Supabase Dashboard → Project Settings → API**:

| Variable | Required | Description |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Your Supabase project URL (e.g. `https://xxxx.supabase.co`) |
| `VITE_SUPABASE_ANON_KEY` | Yes | Your Supabase public `anon` / publishable key |

> **Security:** Never place the `service_role` secret key in `.env.local`, any `VITE_*` variable, or frontend code.

### 3. Run database migrations

Apply the SQL migrations in `supabase/migrations/` in order:

1. `supabase/migrations/001_profiles.sql`
2. `supabase/migrations/002_circles_and_invites.sql`
3. `supabase/migrations/003_sessions_and_ideas.sql`
4. `supabase/migrations/004_resources_and_questions.sql`

You can run them either:
- **Supabase SQL Editor**: paste and execute each file in order (`001` → `004`).
- **Supabase CLI**: link your project (`supabase link --project-ref <ref>`) and run `supabase db push`.

### 4. Start the app

```bash
npm run dev
```

Open the local URL shown by Vite (default: `http://localhost:5173`).

### Other commands

- `npm run build` — build production bundle into `dist/`
- `npm run preview` — preview the production build locally
- `npm test` — run unit and SQL RLS migration checks

---

## Manual End-to-End Test Guide (3 Accounts)

Use three separate browser profiles or incognito windows to test with **Owner**, **Member**, and **Outsider**:

1. **Accounts & session restore**
   - Sign up as **Owner** with a display name; verify redirect to `/dashboard`.
   - Refresh the page; verify session restores without logging out.
   - Update display name on the dashboard and confirm it persists after reload.
2. **Create circle & invite flow**
   - Click **Create a circle** (or use **Start your circle** from the landing page).
   - Copy the revocable invite link from the circle header or **Members** tab.
   - Open the invite link while signed out in the **Member** window → verify circle preview loads → click **Create account & join** → verify join resumes automatically after sign-up and adds **Member** to the circle.
   - Re-open the same invite link as **Member** → verify it shows *Already a member*.
   - As **Owner**, click **Replace link** or **Revoke link** in **Members** → open the old link in a new window → verify it shows *This invite link has been revoked*.
   - Open `/join/nonexistent-token` → verify it shows *This invite link isn’t valid*.
3. **Privacy / RLS isolation**
   - Sign up as **Outsider** (do not join the circle).
   - Paste the direct URL `/circles/<circle-id>` into **Outsider**’s browser → verify it shows *You don’t have access to this circle* and displays no circle data.
4. **Ideas, sessions, and RSVPs**
   - As **Member**, add an idea in the **Ideas** tab (or via `+ Add an idea` on the landing page).
   - As **Owner**, click **Schedule session ↗** on that idea, pick a date/time/duration, and save → verify the session appears under **Upcoming** in local timezone and the idea is marked *Scheduled*.
   - As **Member**, RSVP `Going`, then switch to `Maybe` → reload → verify only one response is stored and updated.
   - As **Owner**, edit the session, then cancel it (confirming the dialog).
5. **Resources & Q&A**
   - As **Member**, share a resource link with notes, edit it, and verify persistence after reload.
   - As **Member**, post a question (or use `Post a question +` on the landing page).
   - As **Owner**, post an answer.
   - As **Member** (question author), click **Accept answer** → verify the accepted badge appears and persists after reload.
   - Verify authors can edit/delete their own content (with confirmation dialogs) and cannot edit/delete other members’ content.

---

## Project Structure

- `src/pages/LandingPage.jsx` — Public landing page with Circle glass UI and connected CTAs.
- `src/pages/AuthPage.jsx` — Email sign-in / sign-up with `?next=` redirect resume.
- `src/pages/DashboardPage.jsx` — Protected dashboard, profile editor, circle list, circle creation, and circle picker.
- `src/pages/JoinPage.jsx` — Invite preview and join flow (`/join` and `/join/:token`).
- `src/pages/CirclePage.jsx` — Protected circle workspace with Sessions, Ideas, Resources, Questions, and Members tabs.
- `supabase/migrations/` — Ordered PostgreSQL schema, triggers, RPCs, and RLS policies.
