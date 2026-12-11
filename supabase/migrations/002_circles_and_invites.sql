-- Phase 2: Private circles, memberships, revocable invites, and RLS

create extension if not exists pgcrypto;

create table if not exists public.circles (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(trim(name)) between 2 and 80),
  description text not null default '' check (char_length(description) <= 400),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

drop trigger if exists circles_set_updated_at on public.circles;
create trigger circles_set_updated_at
before update on public.circles
for each row execute function public.set_updated_at();

create table if not exists public.circle_members (
  circle_id uuid not null references public.circles (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null default 'member' check (role in ('owner', 'member')),
  joined_at timestamptz not null default timezone('utc', now()),
  primary key (circle_id, user_id)
);

create index if not exists idx_circle_members_user_id on public.circle_members (user_id);

create table if not exists public.circle_invites (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  token text not null unique default encode(gen_random_bytes(24), 'hex'),
  created_by uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default timezone('utc', now()),
  revoked_at timestamptz
);

create index if not exists idx_circle_invites_circle_id on public.circle_invites (circle_id);
create index if not exists idx_circle_invites_token on public.circle_invites (token);

-- Security-definer membership helpers (prevent RLS recursion)
create or replace function public.is_circle_member(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = p_circle_id
      and cm.user_id = auth.uid()
  );
$$;

create or replace function public.is_circle_owner(p_circle_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = p_circle_id
      and cm.user_id = auth.uid()
      and cm.role = 'owner'
  );
$$;

create or replace function public.shares_circle_with(p_other_user_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.circle_members mine
    join public.circle_members theirs
      on mine.circle_id = theirs.circle_id
    where mine.user_id = auth.uid()
      and theirs.user_id = p_other_user_id
  );
$$;

-- Allow members of the same circle to view each other's display name
drop policy if exists "Users can view profiles in shared circles" on public.profiles;
create policy "Users can view profiles in shared circles"
on public.profiles
for select
to authenticated
using (id = auth.uid() or public.shares_circle_with(id));

-- Automatically add circle creator as owner and create an initial revocable invite
create or replace function public.handle_new_circle()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.circle_members (circle_id, user_id, role)
  values (new.id, new.created_by, 'owner')
  on conflict (circle_id, user_id) do nothing;

  insert into public.circle_invites (circle_id, created_by)
  values (new.id, new.created_by);

  return new;
end;
$$;

drop trigger if exists on_circle_created on public.circles;
create trigger on_circle_created
after insert on public.circles
for each row execute function public.handle_new_circle();

-- Row Level Security: circles
alter table public.circles enable row level security;

drop policy if exists "Members can view their circles" on public.circles;
create policy "Members can view their circles"
on public.circles
for select
to authenticated
using (created_by = auth.uid() or public.is_circle_member(id));

drop policy if exists "Authenticated users can create circles" on public.circles;
create policy "Authenticated users can create circles"
on public.circles
for insert
to authenticated
with check (created_by = auth.uid());

drop policy if exists "Owners can update their circles" on public.circles;
create policy "Owners can update their circles"
on public.circles
for update
to authenticated
using (public.is_circle_owner(id))
with check (public.is_circle_owner(id));

drop policy if exists "Owners can delete their circles" on public.circles;
create policy "Owners can delete their circles"
on public.circles
for delete
to authenticated
using (public.is_circle_owner(id));

-- Row Level Security: circle_members
alter table public.circle_members enable row level security;

drop policy if exists "Members can view members of their circles" on public.circle_members;
create policy "Members can view members of their circles"
on public.circle_members
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can leave or owners can remove members" on public.circle_members;
create policy "Members can leave or owners can remove members"
on public.circle_members
for delete
to authenticated
using (
  (user_id = auth.uid() and role <> 'owner')
  or (public.is_circle_owner(circle_id) and role <> 'owner')
);

-- Row Level Security: circle_invites (owners only)
alter table public.circle_invites enable row level security;

drop policy if exists "Owners can view circle invites" on public.circle_invites;
create policy "Owners can view circle invites"
on public.circle_invites
for select
to authenticated
using (public.is_circle_owner(circle_id));

drop policy if exists "Owners can create circle invites" on public.circle_invites;
create policy "Owners can create circle invites"
on public.circle_invites
for insert
to authenticated
with check (public.is_circle_owner(circle_id) and created_by = auth.uid());

drop policy if exists "Owners can revoke circle invites" on public.circle_invites;
create policy "Owners can revoke circle invites"
on public.circle_invites
for update
to authenticated
using (public.is_circle_owner(circle_id))
with check (public.is_circle_owner(circle_id));

-- RPC: preview an invite without exposing private circle tables directly
create or replace function public.preview_circle_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_invite record;
  v_member_count integer;
  v_is_member boolean := false;
begin
  if p_token is null or trim(p_token) = '' then
    return jsonb_build_object('status', 'invalid');
  end if;

  select
    ci.id,
    ci.circle_id,
    ci.revoked_at,
    c.name as circle_name,
    c.description as circle_description
  into v_invite
  from public.circle_invites ci
  join public.circles c on c.id = ci.circle_id
  where ci.token = trim(p_token)
  limit 1;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;

  if auth.uid() is not null then
    select exists (
      select 1
      from public.circle_members cm
      where cm.circle_id = v_invite.circle_id
        and cm.user_id = auth.uid()
    ) into v_is_member;
  end if;

  if v_invite.revoked_at is not null then
    return jsonb_build_object(
      'status', 'revoked',
      'already_member', v_is_member,
      'circle_id', case when v_is_member then v_invite.circle_id else null end
    );
  end if;

  select count(*)::integer
  into v_member_count
  from public.circle_members cm
  where cm.circle_id = v_invite.circle_id;

  return jsonb_build_object(
    'status', case when v_is_member then 'already_member' else 'valid' end,
    'circle_id', v_invite.circle_id,
    'circle_name', v_invite.circle_name,
    'circle_description', v_invite.circle_description,
    'member_count', v_member_count
  );
end;
$$;

grant execute on function public.preview_circle_invite(text) to anon, authenticated;

-- RPC: accept a valid invite and become a member
create or replace function public.accept_circle_invite(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_invite record;
  v_already_member boolean;
begin
  if v_user_id is null then
    return jsonb_build_object('status', 'unauthenticated');
  end if;

  if p_token is null or trim(p_token) = '' then
    return jsonb_build_object('status', 'invalid');
  end if;

  select ci.id, ci.circle_id, ci.revoked_at, c.name as circle_name
  into v_invite
  from public.circle_invites ci
  join public.circles c on c.id = ci.circle_id
  where ci.token = trim(p_token)
  limit 1;

  if not found then
    return jsonb_build_object('status', 'invalid');
  end if;

  select exists (
    select 1
    from public.circle_members cm
    where cm.circle_id = v_invite.circle_id
      and cm.user_id = v_user_id
  ) into v_already_member;

  if v_already_member then
    return jsonb_build_object(
      'status', 'already_member',
      'circle_id', v_invite.circle_id,
      'circle_name', v_invite.circle_name
    );
  end if;

  if v_invite.revoked_at is not null then
    return jsonb_build_object('status', 'revoked');
  end if;

  insert into public.circle_members (circle_id, user_id, role)
  values (v_invite.circle_id, v_user_id, 'member')
  on conflict (circle_id, user_id) do nothing;

  return jsonb_build_object(
    'status', 'joined',
    'circle_id', v_invite.circle_id,
    'circle_name', v_invite.circle_name
  );
end;
$$;

grant execute on function public.accept_circle_invite(text) to authenticated;

-- RPC: revoke active invites and generate a fresh invite link (owner only)
create or replace function public.rotate_circle_invite(p_circle_id uuid)
returns public.circle_invites
language plpgsql
security definer
set search_path = public
as $$
declare
  v_new_invite public.circle_invites;
begin
  if not public.is_circle_owner(p_circle_id) then
    raise exception 'Only circle owners can manage invite links.';
  end if;

  update public.circle_invites
  set revoked_at = timezone('utc', now())
  where circle_id = p_circle_id
    and revoked_at is null;

  insert into public.circle_invites (circle_id, created_by)
  values (p_circle_id, auth.uid())
  returning * into v_new_invite;

  return v_new_invite;
end;
$$;

grant execute on function public.rotate_circle_invite(uuid) to authenticated;

-- RPC: revoke all active invites without generating a new one (owner only)
create or replace function public.revoke_circle_invites(p_circle_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_circle_owner(p_circle_id) then
    raise exception 'Only circle owners can revoke invite links.';
  end if;

  update public.circle_invites
  set revoked_at = timezone('utc', now())
  where circle_id = p_circle_id
    and revoked_at is null;
end;
$$;

grant execute on function public.revoke_circle_invites(uuid) to authenticated;
