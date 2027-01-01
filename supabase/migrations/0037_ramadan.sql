-- Ramadan: circles on several days a week, the khatma challenge, the daily
-- reminder and the completion certificate.
--
--   * group_sessions  — days_of_week (several days), season ('ramadan' or
--                       'last_ten') and the dates the circle runs between.
--   * seats           — a full circle now refuses new members, and students
--                       see how many seats are really taken.
--   * khatma_challenges — how far each student has read this Ramadan.
--   * certificates    — a 'ramadan' scope.
--   * students.email_reminders, reminder_log — for the morning email.
--
-- Run this in the Supabase SQL Editor after 0001-0033. It does not depend on
-- 0034-0036. Safe to re-run.

-- 1. Circles ------------------------------------------------------------------

alter table public.group_sessions
  add column if not exists days_of_week smallint[],
  add column if not exists season text check (season in ('ramadan', 'last_ten')),
  add column if not exists starts_on date,
  add column if not exists ends_on date;

-- day_of_week stays as the first of the days, for older versions of the app;
-- a circle created with only day_of_week gets a one-day list.
create or replace function public.group_sessions_sync_days()
returns trigger
language plpgsql
as $$
begin
  if coalesce(cardinality(new.days_of_week), 0) = 0
     or (tg_op = 'UPDATE' and new.day_of_week is distinct from old.day_of_week
         and new.days_of_week is not distinct from old.days_of_week) then
    new.days_of_week := array[new.day_of_week];
  end if;
  select array_agg(distinct d order by d) into new.days_of_week from unnest(new.days_of_week) d;
  if new.days_of_week[1] < 0 or new.days_of_week[cardinality(new.days_of_week)] > 6 then
    raise exception 'INVALID_DAYS' using errcode = '23514';
  end if;
  new.day_of_week := new.days_of_week[1];
  return new;
end;
$$;

drop trigger if exists group_sessions_sync_days on public.group_sessions;
create trigger group_sessions_sync_days
  before insert or update on public.group_sessions
  for each row execute function public.group_sessions_sync_days();

update public.group_sessions set days_of_week = array[day_of_week] where days_of_week is null;

-- 2. Seats --------------------------------------------------------------------

create or replace function public.group_enrollments_check_seats()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  seats int;
begin
  -- The lock makes two students going for the last seat take turns.
  select capacity into seats from group_sessions where id = new.group_id for update;
  if not exists (select 1 from group_enrollments where group_id = new.group_id and student_id = new.student_id)
     and (select count(*) from group_enrollments where group_id = new.group_id) >= seats then
    raise exception 'GROUP_FULL' using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists group_enrollments_check_seats on public.group_enrollments;
create trigger group_enrollments_check_seats
  before insert on public.group_enrollments
  for each row execute function public.group_enrollments_check_seats();

-- Students can only read their own enrollment (and someone signing up, none),
-- so the number of taken seats comes from here: numbers only, no names.
create or replace function public.group_seats()
returns table (group_id uuid, taken int)
language sql
stable
security definer
set search_path = public
as $$
  select e.group_id, count(*)::int from group_enrollments e group by e.group_id;
$$;

revoke all on function public.group_seats() from public;
grant execute on function public.group_seats() to anon, authenticated;

-- The Ramadan circles for the public page, with their seats.
create or replace function public.ramadan_circles()
returns table (
  id uuid, title text, title_en text, season text, teacher_name text, teacher_name_en text,
  days_of_week smallint[], session_time text, starts_on date, ends_on date, capacity int, taken int
)
language sql
stable
security definer
set search_path = public
as $$
  select g.id, g.title, g.title_en, g.season, t.name, t.name_en,
         g.days_of_week, g.session_time, g.starts_on, g.ends_on, g.capacity,
         (select count(*)::int from group_enrollments e where e.group_id = g.id)
  from group_sessions g join teachers t on t.id = g.teacher_id
  where g.season is not null and t.status = 'active'
    and (g.ends_on is null or g.ends_on >= (now() at time zone 'Asia/Gaza')::date)
  order by g.season desc, g.created_at;
$$;

revoke all on function public.ramadan_circles() from public;
grant execute on function public.ramadan_circles() to anon, authenticated;

-- 3. Khatma challenge -----------------------------------------------------------

create table if not exists public.khatma_challenges (
  student_id uuid not null references public.profiles (id) on delete cascade,
  season smallint not null, -- Hijri year, e.g. 1448
  goal smallint not null check (goal between 1 and 5), -- khatmas, so also juz' a day
  juz_done smallint not null default 0,
  last_read_on date,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (student_id, season),
  constraint khatma_challenges_range check (juz_done between 0 and goal * 30)
);

alter table public.khatma_challenges enable row level security;

drop policy if exists "khatma_challenges: students manage own" on public.khatma_challenges;
create policy "khatma_challenges: students manage own" on public.khatma_challenges
  for all using (auth.uid() = student_id) with check (auth.uid() = student_id);

drop policy if exists "khatma_challenges: admins manage" on public.khatma_challenges;
create policy "khatma_challenges: admins manage" on public.khatma_challenges
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.khatma_challenges to authenticated;

-- 4. Certificate ------------------------------------------------------------------
-- course_slug says what for: 'khatma' or 'circle'.

alter table public.certificates drop constraint if exists certificates_scope_check;
alter table public.certificates
  add constraint certificates_scope_check check (scope in ('parts', 'khatm', 'course', 'ramadan'));

-- 5. Morning reminder ---------------------------------------------------------------

alter table public.students add column if not exists email_reminders boolean not null default true;

-- One row per student per day, so a repeated run never emails twice. Only the
-- server writes it.
create table if not exists public.reminder_log (
  day date not null,
  student_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (day, student_id)
);
alter table public.reminder_log enable row level security;
