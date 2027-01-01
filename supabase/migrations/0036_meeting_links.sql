-- Lessons on the teacher's own Google Meet or Zoom.
--
-- A teacher saves one link and it is used for all their lessons and circles;
-- a circle can have its own link instead. Students never read these tables:
-- lesson_meeting_url() hands the link to someone who belongs in that lesson,
-- and to nobody else. Teachers who have not saved a link keep using the
-- built-in room.
--
-- It also lets the members of a teacher's circle see the WhatsApp number that
-- teacher chose to share, as students with a private booking already can.
--
-- Run this in the Supabase SQL Editor after 0001-0033. It does not depend on
-- 0034 or 0035. Safe to re-run.

-- Meet and Zoom only, so a link shown to students can't lead anywhere else.
create or replace function public.is_meeting_url(p_url text)
returns boolean
language sql
immutable
as $$
  select p_url ~* '^https://(meet\.google\.com|([a-z0-9-]+\.)*zoom\.(us|com))/[^[:space:]]+$' and length(p_url) <= 500;
$$;

create table if not exists public.teacher_meeting_links (
  teacher_id uuid primary key references public.teachers (id) on delete cascade,
  url text not null check (public.is_meeting_url(url)),
  updated_at timestamptz not null default now()
);

create table if not exists public.group_meeting_links (
  group_id uuid primary key references public.group_sessions (id) on delete cascade,
  url text not null check (public.is_meeting_url(url)),
  updated_at timestamptz not null default now()
);

alter table public.teacher_meeting_links enable row level security;
alter table public.group_meeting_links enable row level security;

drop policy if exists "teacher_meeting_links: teachers manage own" on public.teacher_meeting_links;
create policy "teacher_meeting_links: teachers manage own" on public.teacher_meeting_links
  for all using (
    exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid())
  ) with check (
    exists (select 1 from public.teachers t where t.id = teacher_id and t.profile_id = auth.uid())
  );

drop policy if exists "teacher_meeting_links: admins manage" on public.teacher_meeting_links;
create policy "teacher_meeting_links: admins manage" on public.teacher_meeting_links
  for all using (public.is_admin()) with check (public.is_admin());

drop policy if exists "group_meeting_links: teachers manage own" on public.group_meeting_links;
create policy "group_meeting_links: teachers manage own" on public.group_meeting_links
  for all using (
    exists (
      select 1 from public.group_sessions g join public.teachers t on t.id = g.teacher_id
      where g.id = group_id and t.profile_id = auth.uid()
    )
  ) with check (
    exists (
      select 1 from public.group_sessions g join public.teachers t on t.id = g.teacher_id
      where g.id = group_id and t.profile_id = auth.uid()
    )
  );

drop policy if exists "group_meeting_links: admins manage" on public.group_meeting_links;
create policy "group_meeting_links: admins manage" on public.group_meeting_links
  for all using (public.is_admin()) with check (public.is_admin());

grant select, insert, update, delete on public.teacher_meeting_links, public.group_meeting_links to authenticated;

-- The link for a room, if the caller belongs in it; null otherwise. Rooms are
-- named as the app names them: a booking id, a circle id, or "teacher-<id>"
-- for the teacher's open reception.
create or replace function public.lesson_meeting_url(p_room text)
returns text
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  reception boolean := p_room like 'teacher-%';
  raw text := case when reception then substr(p_room, 9) else p_room end;
  room uuid;
  found_teacher uuid;
begin
  if auth.uid() is null or raw !~* '^[0-9a-f]{8}-([0-9a-f]{4}-){3}[0-9a-f]{12}$' then
    return null;
  end if;
  room := raw::uuid;

  if reception then
    select t.id into found_teacher from teachers t
    where t.id = room
      and (t.profile_id = auth.uid()
           or exists (select 1 from bookings b
                      where b.teacher_id = t.id and b.student_id = auth.uid() and b.status = 'confirmed'));
    return (select l.url from teacher_meeting_links l where l.teacher_id = found_teacher);
  end if;

  -- A private lesson: its student (until the day after) or its teacher.
  select b.teacher_id into found_teacher
  from bookings b join teachers t on t.id = b.teacher_id
  where b.id = room and b.status = 'confirmed'
    and (t.profile_id = auth.uid()
         or (b.student_id = auth.uid() and b.session_date >= (now() at time zone 'Asia/Gaza')::date - 1));
  if found then
    return (select l.url from teacher_meeting_links l where l.teacher_id = found_teacher);
  end if;

  -- A circle: its members or its teacher. Its own link, else the teacher's.
  select g.teacher_id into found_teacher
  from group_sessions g join teachers t on t.id = g.teacher_id
  where g.id = room
    and (t.profile_id = auth.uid()
         or exists (select 1 from group_enrollments e where e.group_id = g.id and e.student_id = auth.uid()));
  if found then
    return coalesce(
      (select l.url from group_meeting_links l where l.group_id = room),
      (select l.url from teacher_meeting_links l where l.teacher_id = found_teacher)
    );
  end if;
  return null;
end;
$$;

revoke all on function public.lesson_meeting_url(text) from public, anon;
grant execute on function public.lesson_meeting_url(text) to authenticated;

-- WhatsApp: the same rule as 0030, plus members of the teacher's circles.
drop policy if exists "teacher_contacts: connected students read" on public.teacher_contacts;
create policy "teacher_contacts: connected students read" on public.teacher_contacts
  for select using (
    exists (
      select 1 from public.bookings b
      where b.teacher_id = teacher_contacts.teacher_id
        and b.student_id = auth.uid()
        and b.status = 'confirmed'
    )
    or exists (
      select 1 from public.students s
      where s.id = auth.uid() and s.preferred_teacher_id = teacher_contacts.teacher_id
    )
    or exists (
      select 1 from public.group_enrollments e
      join public.group_sessions g on g.id = e.group_id
      where e.student_id = auth.uid() and g.teacher_id = teacher_contacts.teacher_id
    )
  );
