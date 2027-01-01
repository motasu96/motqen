-- One stored format for booking times, so a slot can only be booked once.
--
-- The booking screens used to save the label they displayed: "4:00 م" from
-- the Arabic site, "4:00 PM" from the English one. The unique index on
-- (teacher_id, session_date, session_time) compares text, so those counted
-- as two different slots and the same hour could be booked twice.
--
-- From here on bookings.session_time is always 24-hour "HH:MM" ("16:00"):
--   * a trigger converts whatever a client sends, so older versions of the
--     app are safe too;
--   * existing bookings are converted once, below. Only the format changes,
--     never the hour.
--
-- It also adds teacher_taken_slots(): students can only read their own
-- bookings (Row Level Security), so the calendar showed hours taken by other
-- students as free. The function returns the taken hours and nothing else.
--
-- If the same hour really was booked twice already, this stops with the
-- message DUPLICATE_BOOKINGS and changes nothing: cancel one of each pair,
-- then run it again. Safe to re-run.
--
-- Run this in the Supabase SQL Editor after 0001-0033. It does not depend on
-- 0034 and can be run before or after it.

create or replace function public.normalize_slot_time(p_time text)
returns text
language plpgsql
immutable
as $$
declare
  m text[] := regexp_match(btrim(coalesce(p_time, '')), '^([0-9]{1,2}):([0-9]{2})\s*(ص|م|am|pm)?$', 'i');
  h int;
  marker text;
begin
  if m is null then
    return p_time;
  end if;
  h := m[1]::int;
  marker := lower(coalesce(m[3], ''));
  if marker in ('م', 'pm') and h < 12 then
    h := h + 12;
  elsif marker in ('ص', 'am') and h = 12 then
    h := 0;
  end if;
  return lpad(h::text, 2, '0') || ':' || m[2];
end;
$$;

do $$
declare
  duplicates int;
begin
  select count(*) into duplicates from (
    select 1 from public.bookings
    where status = 'confirmed'
    group by teacher_id, session_date, public.normalize_slot_time(session_time)
    having count(*) > 1
  ) d;
  if duplicates > 0 then
    raise exception 'DUPLICATE_BOOKINGS: % slot(s) are booked more than once', duplicates;
  end if;
end;
$$;

create or replace function public.bookings_normalize_time()
returns trigger
language plpgsql
as $$
begin
  new.session_time := public.normalize_slot_time(new.session_time);
  return new;
end;
$$;

drop trigger if exists bookings_normalize_time on public.bookings;
create trigger bookings_normalize_time
  before insert or update on public.bookings
  for each row execute function public.bookings_normalize_time();

update public.bookings
set session_time = public.normalize_slot_time(session_time)
where session_time is distinct from public.normalize_slot_time(session_time);

create or replace function public.teacher_taken_slots(p_teacher_id uuid, p_from date, p_to date)
returns table (session_date date, session_time text)
language sql
stable
security definer
set search_path = public
as $$
  select b.session_date, b.session_time
  from public.bookings b
  where b.teacher_id = p_teacher_id
    and b.status = 'confirmed'
    and b.session_date between p_from and least(p_to, p_from + 31);
$$;

revoke all on function public.teacher_taken_slots(uuid, date, date) from public, anon;
grant execute on function public.teacher_taken_slots(uuid, date, date) to authenticated;
