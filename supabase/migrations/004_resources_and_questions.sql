-- Phase 4: Shared resources, questions, and answers

create table if not exists public.resources (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 2 and 120),
  url text not null check (url ~* '^https?://'),
  notes text not null default '' check (char_length(notes) <= 800),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_resources_circle_id on public.resources (circle_id, created_at desc);

drop trigger if exists resources_set_updated_at on public.resources;
create trigger resources_set_updated_at
before update on public.resources
for each row execute function public.set_updated_at();

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  title text not null check (char_length(trim(title)) between 3 and 160),
  body text not null default '' check (char_length(body) <= 2000),
  accepted_answer_id uuid,
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_questions_circle_id on public.questions (circle_id, created_at desc);

drop trigger if exists questions_set_updated_at on public.questions;
create trigger questions_set_updated_at
before update on public.questions
for each row execute function public.set_updated_at();

create table if not exists public.answers (
  id uuid primary key default gen_random_uuid(),
  question_id uuid not null references public.questions (id) on delete cascade,
  circle_id uuid not null references public.circles (id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default timezone('utc', now()),
  updated_at timestamptz not null default timezone('utc', now())
);

create index if not exists idx_answers_question_id on public.answers (question_id, created_at asc);
create index if not exists idx_answers_circle_id on public.answers (circle_id);

drop trigger if exists answers_set_updated_at on public.answers;
create trigger answers_set_updated_at
before update on public.answers
for each row execute function public.set_updated_at();

alter table public.questions
  drop constraint if exists questions_accepted_answer_id_fkey;

alter table public.questions
  add constraint questions_accepted_answer_id_fkey
  foreign key (accepted_answer_id)
  references public.answers (id)
  on delete set null;

create or replace function public.validate_accepted_answer()
returns trigger
language plpgsql
as $$
begin
  if new.accepted_answer_id is not null then
    if not exists (
      select 1
      from public.answers a
      where a.id = new.accepted_answer_id
        and a.question_id = new.id
    ) then
      raise exception 'Accepted answer must belong to this question.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists questions_validate_accepted_answer on public.questions;
create trigger questions_validate_accepted_answer
before insert or update of accepted_answer_id on public.questions
for each row execute function public.validate_accepted_answer();

-- RLS: resources
alter table public.resources enable row level security;

drop policy if exists "Members can view circle resources" on public.resources;
create policy "Members can view circle resources"
on public.resources
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can share resources" on public.resources;
create policy "Members can share resources"
on public.resources
for insert
to authenticated
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Authors can edit their own resources" on public.resources;
create policy "Authors can edit their own resources"
on public.resources
for update
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid())
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Authors can delete their own resources" on public.resources;
create policy "Authors can delete their own resources"
on public.resources
for delete
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid());

-- RLS: questions
alter table public.questions enable row level security;

drop policy if exists "Members can view circle questions" on public.questions;
create policy "Members can view circle questions"
on public.questions
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can post questions" on public.questions;
create policy "Members can post questions"
on public.questions
for insert
to authenticated
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Question authors can edit or accept answers" on public.questions;
create policy "Question authors can edit or accept answers"
on public.questions
for update
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid())
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Question authors can delete their questions" on public.questions;
create policy "Question authors can delete their questions"
on public.questions
for delete
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid());

-- RLS: answers
alter table public.answers enable row level security;

drop policy if exists "Members can view circle answers" on public.answers;
create policy "Members can view circle answers"
on public.answers
for select
to authenticated
using (public.is_circle_member(circle_id));

drop policy if exists "Members can answer circle questions" on public.answers;
create policy "Members can answer circle questions"
on public.answers
for insert
to authenticated
with check (
  public.is_circle_member(circle_id)
  and author_id = auth.uid()
  and exists (
    select 1 from public.questions q
    where q.id = question_id
      and q.circle_id = answers.circle_id
  )
);

drop policy if exists "Answer authors can edit their answers" on public.answers;
create policy "Answer authors can edit their answers"
on public.answers
for update
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid())
with check (public.is_circle_member(circle_id) and author_id = auth.uid());

drop policy if exists "Answer authors can delete their answers" on public.answers;
create policy "Answer authors can delete their answers"
on public.answers
for delete
to authenticated
using (public.is_circle_member(circle_id) and author_id = auth.uid());
