-- Phase 3: Skill-sharing sessions, RSVPs, and session ideas

create table if not exists public.ideas (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  details text not null default '' check (char_length(details) <= 800),
  status text not null default 'open' check (status in ('open', 'scheduled')),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_ideas_circle_id on public.ideas (circle_id, created_at desc);

drop trigger if exists ideas_set_updated_at on public.ideas;
create trigger ideas_set_updated_at
before update on public.ideas
for each row execute function public.set_updated_at();

create table if not exists public.sessions (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  topic text not null check (char_length(trim(topic)) between 2 and 240),
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes between 5 and 480),
  status text not null default 'scheduled' check (status in ('scheduled', 'cancelled')),
  source_idea_id uuid references public.ideas (id) on delete set null,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_sessions_circle_starts on public.sessions (circle_id, starts_at asc);

drop trigger if exists sessions_set_updated_at on public.sessions;
create trigger sessions_set_updated_at
before update on public.sessions
for each row execute function public.set_updated_at();

create table if not exists public.session_rsvps (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references public.sessions (id) on delete cascade,
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  status text not null check (status in ('going', 'maybe', 'not_going')),
  updated_at timestamptz not null default timezone('utc', now()),
  unique (session_id, user_id)
);

create index if not exists idx_session_rsvps_session_id on public.session_rsvps (session_id);
create index if not exists idx_session_rsvps_circle_id on public.session_rsvps (circle_id);

drop trigger if exists session_rsvps_set_updated_at on public.session_rsvps;
create trigger session_rsvps_set_updated_at
before update on public.session_rsvps
for each row execute function public.set_updated_at();

-- RLS: ideas
alter table public.ideas enable row level security;

drop policy if exists "Members can view circle ideas" on public.ideas;
create policy "Members can view circle ideas"
on public.ideas
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can suggest ideas" on public.ideas;
create policy "Members can suggest ideas"
on public.ideas
for insert
to authenticated
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Authors or owners can update ideas" on public.ideas;
create policy "Authors or owners can update ideas"
on public.ideas
for update
to authenticated
using (
  (public.is_circle_member(circle_id) and author_id = auth.uid())
  or public.is_circle_owner(circle_id)
)
with check (
  (public.is_circle_member(circle_id) and author_id = auth.uid())
  or public.is_circle_owner(circle_id)
);

drop policy if exists "Authors can delete their own ideas" on public.ideas;
create policy "Authors can delete their own ideas"
on public.ideas
for delete
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid());

-- RLS: sessions
alter table public.sessions enable row level security;

drop policy if exists "Members can view circle sessions" on public.sessions;
create policy "Members can view circle sessions"
on public.sessions
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Owners can schedule sessions" on public.sessions;
create policy "Owners can schedule sessions"
on public.sessions
for insert
to authenticated
with check (public.is_circle_owner(circle_id) and created_by = auth.uid());

drop policy if exists "Owners can edit or cancel sessions" on public.sessions;
create policy "Owners can edit or cancel sessions"
on public.sessions
for update
to authenticated
using (public.is_circle_owner(circle_id))
with check (public.is_circle_owner(circle_id));

drop policy if exists "Owners can delete sessions" on public.sessions;
create policy "Owners can delete sessions"
on public.sessions
for delete
to authenticated
using (public.is_circle_owner(circle_id));

-- RLS: session_rsvps
alter table public.session_rsvps enable row level security;

drop policy if exists "Members can view circle RSVPs" on public.session_rsvps;
create policy "Members can view circle RSVPs"
on public.session_rsvps
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can RSVP to circle sessions" on public.session_rsvps;
create policy "Members can RSVP to circle sessions"
on public.session_rsvps
for insert
to authenticated
with check (
  user_id = auth.uid()
  and public.is_circle_member(circle_id)
  and exists (
    select 1 from public.sessions s
    where s.id = session_id
      and s.circle_id = session_rsvps.circle_id
  )
);

drop policy if exists "Members can update their own RSVP" on public.session_rsvps;
create policy "Members can update their own RSVP"
on public.session_rsvps
for update
to authenticated
using (user_id = auth.uid() and public.is_circle_member(circle_id))
with check (user_id = auth.uid() and public.is_circle_member(circle_id));

drop policy if exists "Members can remove their own RSVP" on public.session_rsvps;
create policy "Members can remove their own RSVP"
on public.session_rsvps
for delete
to authenticated
using (user_id = auth.uid() and public.is_circle_member(circle_id));
