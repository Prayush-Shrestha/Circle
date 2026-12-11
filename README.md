# Circle — Skill & Help Hub

**Circle** is a private web application where friends run short skill-sharing sessions, suggest topics, share useful resources, and help each other through Q&A. Built with **React 18**, **Vite 6**, **React Router 7**, and **Supabase** (Authentication + PostgreSQL with Row Level Security).

---

## Table of Contents

1. [Overview & Features](#overview--features)
2. [Tech Stack](#tech-stack)
3. [Project Structure](#project-structure)
4. [Quick Start & Local Setup](#quick-start--local-setup)
5. [Environment Variables](#environment-variables)
6. [Database Schema, Migrations & RLS](#database-schema-migrations--rls)
7. [Application Routes & User Flows](#application-routes--user-flows)
8. [Available Scripts](#available-scripts)
9. [Manual End-to-End Verification Guide (3 Accounts)](#manual-end-to-end-verification-guide-3-accounts)
10. [Accessibility & Responsive Design](#accessibility--responsive-design)
11. [Deployment](#deployment)
12. [Troubleshooting](#troubleshooting)

---

## Overview & Features

- **Public Landing Page**: Preserves the Circle liquid-glass UI and connects every call-to-action (`Start your circle`, `Join circle`, `+ Add an idea`, `Post a question +`, `Create a circle`) to real authenticated workflows.
- **Accounts & Profiles**: Email/password sign-up, sign-in, sign-out, automatic session restoration across page refreshes, and editable display names.
- **Private Circles**: Any signed-in user can create a private circle (name + optional description) and automatically becomes its **Owner**. Owners can edit or delete their circles.
- **Revocable Invite Links**:
  - Each new circle automatically gets an active invite link.
  - Owners can copy, replace (rotate), or revoke invite links at any time.
  - Invite links preview the circle before sign-in and automatically resume the join flow after sign-in or sign-up.
  - Handles `invalid`, `revoked`, and `already_member` invite states gracefully.
- **Skill-Sharing Sessions & RSVPs**:
  - Owners can schedule, edit, and cancel sessions with title, topic, date, time, and duration (5–480 minutes).
  - Sessions are grouped into **Upcoming** and **Past** and displayed in each user’s local timezone.
  - Members can RSVP (`Going`, `Maybe`, `Can’t go`) and update their response anytime, with strictly one response per member per session.
- **Session Ideas**:
  - Members can suggest, edit, and delete their own session ideas.
  - Owners can click **Schedule session ↗** on any open idea to pre-fill the session scheduler and mark the idea as `scheduled`.
- **Shared Resources**:
  - Members can share web links (`http://` / `https://`) with a title and optional notes.
  - Authors can edit or delete their own resources.
- **Questions & Answers**:
  - Members can post questions and answers, and edit or delete their own posts.
  - Question authors can mark (or unmark) an answer as **Accepted**.
- **Safety & UX**:
  - Styled confirmation dialogs for all destructive actions (cancelling sessions, deleting ideas/resources/questions/answers/circles, revoking/replacing invite links).
  - Clear loading, empty, error, and unconfigured-Supabase setup states.
  - Strict PostgreSQL Row Level Security (RLS) across all tables.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| UI Framework | React 18 (`react`, `react-dom`) |
| Build Tool | Vite 6 (`vite`, `@vitejs/plugin-react`) |
| Routing | React Router 7 (`react-router-dom`) |
| Backend & Auth | Supabase (`@supabase/supabase-js`) |
| Database | PostgreSQL (Supabase) with Row Level Security & SQL RPCs |
| Styling | Custom CSS liquid-glass design system (`src/styles.css`) |
| Testing | Node.js built-in test runner (`node --test`) |

---

## Project Structure

```text
circle-react/
├── .env.example                           # Environment variable template & setup notes
├── .gitignore                             # Ignores node_modules, dist, .env*.local
├── index.html                             # App HTML shell
├── package.json                           # Dependencies & npm scripts
├── vite.config.js                         # Vite + React plugin configuration
├── README.md                              # Full project documentation
├── supabase/
│   └── migrations/
│       ├── 001_profiles.sql               # Profiles table, updated_at & new-user triggers, RLS
│       ├── 002_circles_and_invites.sql    # Circles, members, invites, RLS helpers & invite RPCs
│       ├── 003_sessions_and_ideas.sql     # Ideas, sessions, RSVPs & RLS
│       └── 004_resources_and_questions.sql# Resources, questions, answers, accepted-answer trigger & RLS
├── src/
│   ├── main.jsx                           # Entry point (BrowserRouter + AuthProvider)
│   ├── App.jsx                            # Route definitions
│   ├── styles.css                         # Liquid-glass design system, app UI & responsive styles
│   ├── lib/
│   │   ├── supabase.js                    # Supabase client initialization & config detection
│   │   └── format.js                      # Timezone formatting, URL validation, token & path helpers
│   ├── context/
│   │   └── AuthContext.jsx                # Auth session restore, sign-up/in/out & profile state
│   ├── components/
│   │   ├── Layout.jsx                     # Shared aurora/grain backdrop, nav bar & footer
│   │   ├── ProtectedRoute.jsx             # Auth guard with ?next= redirect & unconfigured fallback
│   │   ├── ConfigNotice.jsx               # Setup notice when Supabase env vars are missing
│   │   ├── ConfirmDialog.jsx              # Accessible confirmation dialog for destructive actions
│   │   └── circle/
│   │       ├── SessionsTab.jsx            # Schedule/edit/cancel sessions, local timezone, RSVPs
│   │       ├── IdeasTab.jsx               # Suggest/edit/delete ideas, owner schedule-from-idea
│   │       ├── ResourcesTab.jsx           # Share/edit/delete resource links with notes
│   │       ├── QuestionsTab.jsx           # Post/edit/delete Q&A, accept answer
│   │       └── MembersTab.jsx             # Member list & owner revocable invite management
│   └── pages/
│       ├── LandingPage.jsx                # Public landing page with connected CTAs
│       ├── AuthPage.jsx                   # Sign-in / Sign-up tabs with ?next= resume
│       ├── DashboardPage.jsx              # Protected dashboard, profile editor, circles & circle picker
│       ├── JoinPage.jsx                   # Invite link input, preview & join flow
│       └── CirclePage.jsx                 # Protected circle workspace & access-denied view
└── tests/
    └── format.test.js                     # Unit tests for helpers + SQL RLS coverage verification
```

---

## Quick Start & Local Setup

### Prerequisites

- **Node.js 18+** (tested on Node 22) and **npm 9+**
- A free [Supabase](https://supabase.com/dashboard) project

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Open `.env.local` and fill in your Supabase **Project URL** and **Anon / Publishable Key** from **Supabase Dashboard → Project Settings → API**.

### 3. Apply database migrations

Run the four SQL migration files in `supabase/migrations/` in exact numerical order:

1. `supabase/migrations/001_profiles.sql`
2. `supabase/migrations/002_circles_and_invites.sql`
3. `supabase/migrations/003_sessions_and_ideas.sql`
4. `supabase/migrations/004_resources_and_questions.sql`

Choose either method:

- **Option A — Supabase SQL Editor (no CLI required)**
  1. Open your project in the Supabase Dashboard → **SQL Editor**.
  2. Paste and run `001_profiles.sql`, then `002_circles_and_invites.sql`, then `003_sessions_and_ideas.sql`, then `004_resources_and_questions.sql`.
- **Option B — Supabase CLI**
  ```bash
  supabase link --project-ref <your-project-ref>
  supabase db push
  ```

### 4. Start the development server

```bash
npm run dev
```

Visit `http://localhost:5173`.

> **Note:** If `.env.local` is not configured yet, the landing page still loads normally, and any authenticated route (`/auth`, `/dashboard`, `/join`, `/circles/:id`) displays a clear setup guide instead of throwing runtime errors.

---

## Environment Variables

| Variable | Required | Where to find it | Notes |
| --- | --- | --- | --- |
| `VITE_SUPABASE_URL` | Yes | Supabase Dashboard → Project Settings → API → Project URL | Example: `https://abcdefghijkl.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Yes | Supabase Dashboard → Project Settings → API → `anon` / publishable key | Safe for browser use when RLS is enabled |

> **Security Warning:** Never put your Supabase `service_role` key in `.env.local`, any `VITE_*` variable, or frontend source code. Only `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` are read by the browser bundle.

---

## Database Schema, Migrations & RLS

Every table in `public` has **Row Level Security (RLS) enabled**. Membership checks use `SECURITY DEFINER` helper functions (`is_circle_member`, `is_circle_owner`, `shares_circle_with`) with `SET search_path = public` to avoid RLS recursion and prevent data leakage.

### Tables

| Table | Purpose | Key Columns & Constraints |
| --- | --- | --- |
| `public.profiles` | User display names | `id` (PK, FK → `auth.users`), `display_name` (1–80 chars) |
| `public.circles` | Private friend groups | `id`, `name` (2–80 chars), `description` (≤400 chars), `created_by` |
| `public.circle_members` | Circle membership & roles | PK `(circle_id, user_id)`, `role` ∈ `('owner', 'member')`, `joined_at` |
| `public.circle_invites` | Revocable invite tokens | `id`, `circle_id`, `token` (unique, 48-char hex), `revoked_at` |
| `public.ideas` | Member session suggestions | `id`, `circle_id`, `author_id`, `title`, `details`, `status` ∈ `('open', 'scheduled')` |
| `public.sessions` | Scheduled skill sessions | `id`, `circle_id`, `created_by`, `title`, `topic`, `starts_at`, `duration_minutes` (5–480), `status` ∈ `('scheduled', 'cancelled')`, `source_idea_id` |
| `public.session_rsvps` | One RSVP per member per session | `unique (session_id, user_id)`, `status` ∈ `('going', 'maybe', 'not_going')` |
| `public.resources` | Shared links & notes | `id`, `circle_id`, `author_id`, `title`, `url` (`^https?://`), `notes` |
| `public.questions` | Member questions | `id`, `circle_id`, `author_id`, `title`, `body`, `accepted_answer_id` |
| `public.answers` | Answers to questions | `id`, `question_id`, `circle_id`, `author_id`, `body` |

### Triggers

- `on_auth_user_created` (`auth.users` → `handle_new_user()`): Automatically creates a `public.profiles` row on sign-up using `display_name` metadata (falling back to the email prefix).
- `on_circle_created` (`public.circles` → `handle_new_circle()`): Automatically adds the creator to `circle_members` as `'owner'` and creates an initial active invite in `circle_invites`.
- `questions_validate_accepted_answer` (`public.questions`): Ensures `accepted_answer_id` belongs to the same `question_id`.
- `*_set_updated_at`: Keeps `updated_at` current on updates across tables.

### RPC Functions (`SECURITY DEFINER`)

| Function | Access | Behavior |
| --- | --- | --- |
| `preview_circle_invite(p_token text)` | `anon`, `authenticated` | Returns minimal invite preview (`status`: `'valid' \| 'invalid' \| 'revoked' \| 'already_member'`, `circle_name`, `circle_description`, `member_count`) without exposing private circle tables directly. |
| `accept_circle_invite(p_token text)` | `authenticated` | Validates token and adds the current user to `circle_members` as `'member'`. Returns `'joined'`, `'already_member'`, `'revoked'`, or `'invalid'`. |
| `rotate_circle_invite(p_circle_id uuid)` | `authenticated` (owner only) | Revokes all active invites for the circle and generates a fresh active invite row. |
| `revoke_circle_invites(p_circle_id uuid)` | `authenticated` (owner only) | Revokes all active invites for the circle without creating a replacement. |

### RLS Permission Matrix

| Resource | Non-member | Member | Owner |
| --- | --- | --- | --- |
| `profiles` | Own profile only | Own + shared-circle members | Own + shared-circle members |
| `circles` | No access (0 rows) | Read | Read, Create, Update, Delete |
| `circle_members` | No access | Read, Leave (self) | Read, Remove non-owner members |
| `circle_invites` | No access | No access | Read, Create, Revoke/Rotate |
| `sessions` | No access | Read | Read, Schedule, Edit, Cancel, Delete |
| `session_rsvps` | No access | Read all; Insert/Update/Delete own | Same as Member |
| `ideas` | No access | Read, Create; Edit/Delete own | Same + mark `scheduled` |
| `resources` | No access | Read, Create; Edit/Delete own | Same as Member |
| `questions` | No access | Read, Create; Edit/Delete/Accept own | Same as Member |
| `answers` | No access | Read, Create; Edit/Delete own | Same as Member |

---

## Application Routes & User Flows

| Route | Access | Description |
| --- | --- | --- |
| `/` | Public | Circle landing page. CTAs route to `/dashboard?action=create`, `/dashboard?action=idea`, `/dashboard?action=ask`, and `/join`. |
| `/auth` | Public | Email sign-in and sign-up. Supports `?mode=signup` and `?next=<internal-path>` (open-redirect protected). |
| `/join` | Public | Paste an invite URL or token to open `/join/:token`. |
| `/join/:token` | Public preview / Auth join | Previews the invite, handles invalid/revoked/already-member states, and resumes join after sign-in. |
| `/dashboard` | Protected | Profile display-name editor, quick invite join, user’s circles list, create-circle modal, and circle picker for landing-page actions. |
| `/circles/:circleId` | Protected (members only) | Circle workspace with **Sessions**, **Ideas**, **Resources**, **Questions**, and **Members** tabs (`?tab=...&compose=1`). Non-members see an access-denied screen. |

### Landing-Page Action Resume Flow

1. A visitor clicks **+ Add an idea** or **Post a question +** on `/`.
2. If signed out, `ProtectedRoute` redirects to `/auth?next=%2Fdashboard%3Faction%3Didea` (or `ask`).
3. After signing in, the user lands on `/dashboard?action=idea`:
   - **0 circles**: Prompts the user to create or join a circle first.
   - **1 circle**: Redirects straight to `/circles/:id?tab=ideas&compose=1` (or `questions`) with the compose form open.
   - **2+ circles**: Opens a **Choose a circle** modal so the user picks the target circle.

---

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Vite development server with HMR (`http://localhost:5173`) |
| `npm run build` | Build optimized production bundle into `dist/` |
| `npm run preview` | Preview the production build locally (`http://localhost:4173`) |
| `npm test` | Run unit tests (`tests/format.test.js`) and verify RLS is enabled on all tables in `supabase/migrations/` |

---

## Manual End-to-End Verification Guide (3 Accounts)

Test with three separate browser profiles or incognito windows: **Owner**, **Member**, and **Outsider**.

### 1. Accounts & Session Persistence
1. Open `/` and click **Start your circle**.
2. Sign up as **Owner** with a display name → verify redirect to `/dashboard`.
3. Refresh the browser → verify the session stays signed in.
4. Click **Edit name**, update your display name, save, and reload → verify the new name persists.

### 2. Create Circle, Invite & Join States
1. As **Owner**, create a circle with a name and description → verify you land in `/circles/<id>` with the **Owner** badge.
2. Copy the invite link from the header or **Members** tab.
3. Open the invite link while signed out in the **Member** window → verify the circle name, description, and member count preview load.
4. Click **Create account & join**, sign up as **Member** → verify the browser returns to `/join/<token>` and clicking **Join** adds **Member** to the circle.
5. Re-open the same invite link as **Member** → verify it displays *You’re already in \<circle\>*.
6. As **Owner**, open **Members** → click **Replace link** (or **Revoke link**) and confirm → open the old invite link in another window → verify it displays *This invite link has been revoked*.
7. Visit `/join/invalid-token-test` → verify it displays *This invite link isn’t valid*.

### 3. Row Level Security Isolation
1. Sign up as **Outsider** (do not join the circle).
2. Navigate directly to `/circles/<circle-id>` as **Outsider**.
3. Verify the page displays *You don’t have access to this circle* and shows zero circle data.

### 4. Ideas, Sessions & RSVPs
1. As **Member**, go to **Ideas** (or click **+ Add an idea** on `/`), submit a session idea, and reload to verify persistence.
2. As **Owner**, click **Schedule session ↗** on that idea, choose a date, time, and duration, and save.
3. Verify the session appears under **Upcoming** in your local timezone and the idea badge changes to **Scheduled**.
4. As **Member**, click **Going**, then change to **Maybe**, then reload → verify only one RSVP response is stored and updated.
5. As **Owner**, edit the session, then cancel it via the confirmation dialog.

### 5. Resources & Questions
1. As **Member**, open **Resources**, share a link with notes, edit it, and reload to verify persistence.
2. As **Member**, open **Questions** (or click **Post a question +** on `/`) and post a question.
3. As **Owner**, post an answer to that question.
4. As **Member** (the question author), click **Accept answer** → verify the **✓ Accepted answer** badge appears and persists after reload.
5. Verify authors can edit/delete their own items (with confirmation dialogs) and cannot edit/delete items authored by others.

---

## Accessibility & Responsive Design

- **Keyboard Navigation**: Includes a `Skip to content` link, visible `:focus-visible` outlines on all interactive elements, semantic `role="tablist"` / `role="tab"` / `role="tabpanel"` controls, and `Escape`-to-close support on dialogs.
- **Dialogs**: Destructive actions use `role="alertdialog"` with focus placed on the Cancel button by default.
- **Reduced Motion**: Respects `prefers-reduced-motion: reduce`.
- **Mobile Layout**: Responsive breakpoints (`@media (max-width: 760px)`) stack grids, forms, and action bars cleanly without horizontal overflow.

---

## Deployment

Circle is a client-side Single Page Application (SPA) built with Vite:

1. Run `npm run build` to output static assets to `dist/`.
2. Configure `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in your hosting provider (Vercel, Netlify, Cloudflare Pages, etc.).
3. Configure SPA fallback routing so all paths (`/auth`, `/dashboard`, `/join/:token`, `/circles/:id`) serve `index.html`.
4. In **Supabase Dashboard → Authentication → URL Configuration**, add your production domain to **Site URL** and **Redirect URLs**.

---

## Troubleshooting

- **“Connect Supabase to enable accounts & circles” banner appears**
  - Ensure `.env.local` exists in the project root, contains valid `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` values (not the placeholder strings), and restart `npm run dev`.
- **Email confirmation required on sign-up**
  - By default, Supabase may require confirming email addresses before creating a session. Either check your inbox (or Supabase Auth logs) to confirm, or disable **Confirm email** under **Supabase Dashboard → Authentication → Providers → Email** during local testing.
- **Database errors like `relation "public.circles" does not exist` or missing RPC**
  - Run all four SQL files in `supabase/migrations/` in order (`001` through `004`).
- **404 on page refresh in production**
  - Ensure your static host is configured to rewrite unknown routes to `/index.html`.
