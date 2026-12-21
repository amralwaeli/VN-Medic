-- Klinik VN Medic: online booking that stops double bookings.
-- Safe to run more than once.
--
-- FOR THE OWNER, step by step:
-- 1. At supabase.com, create a new project. Region: Southeast Asia (Singapore).
-- 2. In the project, open SQL Editor, paste this whole file and press Run.
-- 3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up".
-- 4. For each staff member: Authentication > Users > Add user > Create new user, with their email,
--    a password and "Auto Confirm User" ticked. Then run this line here, with their email:
--      insert into public.staff (email) values ('name@example.com') on conflict do nothing;
--    When someone leaves: delete them under Authentication > Users, then run:
--      delete from public.staff where email = 'name@example.com';
-- 5. Press Connect at the top of the dashboard. Copy the Project URL and the publishable key
--    (sb_publishable_...; the older "anon" key also works) into assets/js/booking-config.js.
-- 6. Never put the secret key or the service_role key in the website: they get past every lock below.
-- 7. Free plan: Supabase pauses a project after 7 days with too little activity, and emails a warning
--    a week before. While it is paused, the form asks patients to call or WhatsApp.
--    To restore it: Dashboard > the project > Resume project. The bookings are kept.
--
-- What is stored: name, phone, date, time and doctor only. Nothing about health.
-- Each booking is deleted 30 days after its date (done by book_slot, so no scheduled job is needed).

-- ---------- Tables ----------

create table if not exists public.staff (
  email text primary key
);

create table if not exists public.closed_dates (
  day date primary key
);
-- Keep in step with CLOSED_DATES in assets/js/status.js. Staff can add and remove dates on staff.html.
insert into public.closed_dates (day) values ('2027-10-28'), ('2027-10-29') on conflict do nothing;

-- 6 letters/digits without look-alikes (no I, L, O, 0, 1). Not secret: it only helps staff find a booking.
create or replace function public.new_ref() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('ABCDEFGHJKMNPQRSTUVWXYZ23456789', 1 + floor(random() * 31)::int, 1), '')
  from generate_series(1, 6)
$$;

create table if not exists public.bookings (
  id uuid primary key default gen_random_uuid(),
  slot_date date not null,
  slot_time time not null,
  doctor text not null check (doctor in ('vinothan', 'neesshalini')),
  kind text not null default 'patient' check (kind in ('patient', 'block')),
  name text,
  phone text,
  state text not null default 'booked' check (state in ('booked', 'cancelled')),
  ref text not null default public.new_ref(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by text,
  -- Every row is a real slot: on the hour or half hour, 9:00 AM to 9:30 PM, never in the 2-3 PM break.
  constraint real_slot check (
    slot_time between time '09:00' and time '21:30'
    and extract(minute from slot_time) in (0, 30)
    and extract(second from slot_time) = 0
    and slot_time not in (time '14:00', time '14:30')),
  -- A patient booking has a name and phone; a blocked slot has neither.
  constraint patient_or_block check (
    (kind = 'patient' and name is not null and phone is not null)
    or (kind = 'block' and name is null and phone is null))
);

-- THE guarantee against double booking: one live row per date, time and doctor.
create unique index if not exists bookings_one_per_slot
  on public.bookings (slot_date, slot_time, doctor) where state = 'booked';

create or replace function public.bookings_stamp() returns trigger
language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  new.updated_by := coalesce(auth.jwt() ->> 'email', 'website');
  return new;
end
$$;
drop trigger if exists bookings_stamp on public.bookings;
create trigger bookings_stamp before insert or update on public.bookings
  for each row execute function public.bookings_stamp();

-- ---------- Who is staff ----------

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff s
    where lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;

-- ---------- Locks: the public (anon) gets nothing directly; signed-in staff get everything ----------

alter table public.bookings enable row level security;
alter table public.closed_dates enable row level security;
alter table public.staff enable row level security;

revoke all on public.bookings, public.closed_dates, public.staff from public, anon, authenticated;
grant select, insert, update, delete on public.bookings, public.closed_dates to authenticated;
grant select on public.staff to authenticated;

drop policy if exists "staff manage bookings" on public.bookings;
create policy "staff manage bookings" on public.bookings for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff manage closed dates" on public.closed_dates;
create policy "staff manage closed dates" on public.closed_dates for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff read staff" on public.staff;
create policy "staff read staff" on public.staff for select to authenticated
  using ((select public.is_staff()));

-- ---------- What the public booking form may call ----------

-- Booked or blocked slots in a date range (at most 62 days), with no personal data.
create or replace function public.taken_slots(p_from date, p_to date)
returns table (slot_date date, slot_time time, doctor text)
language sql stable security definer set search_path = '' as $$
  select b.slot_date, b.slot_time, b.doctor
  from public.bookings b
  where b.state = 'booked'
    and b.slot_date between p_from and least(p_to, p_from + 62)
  order by 1, 2, 3
$$;

-- Books one slot for a patient. Errors are short codes the website turns into messages.
create or replace function public.book_slot(p_date date, p_time time, p_doctor text, p_name text, p_phone text)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Asia/Kuala_Lumpur';
  v_today date := v_now::date;
  v_name text := regexp_replace(coalesce(p_name, ''), '^\s+|\s+$', '', 'g');
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s()+-]', '', 'g');
  v_ref text := public.new_ref();
  v_doc text;
begin
  if p_time is null or p_time not between time '09:00' and time '21:30'
     or extract(minute from p_time) not in (0, 30) or extract(second from p_time) <> 0
     or p_time in (time '14:00', time '14:30') then
    raise exception using errcode = 'P0001', message = 'bad_time';
  end if;
  if p_doctor is null or p_doctor not in ('vinothan', 'neesshalini', 'any') then
    raise exception using errcode = 'P0001', message = 'bad_doctor';
  end if;
  if p_date is null or p_date < v_today or p_date > v_today + 60 then
    raise exception using errcode = 'P0001', message = 'bad_date';
  end if;
  if p_date = v_today and p_time <= v_now::time then
    raise exception using errcode = 'P0001', message = 'past';
  end if;
  if exists (select 1 from public.closed_dates c where c.day = p_date) then
    raise exception using errcode = 'P0001', message = 'closed';
  end if;
  if char_length(v_name) not between 2 and 80 then
    raise exception using errcode = 'P0001', message = 'bad_name';
  end if;
  if v_phone !~ '^[0-9]{9,13}$' then
    raise exception using errcode = 'P0001', message = 'bad_phone';
  end if;

  -- Retention: forget bookings more than 30 days after their date.
  delete from public.bookings b where b.slot_date < v_today - 30;

  -- At most 2 upcoming bookings per phone number (the lock stops two tabs racing past the count).
  perform pg_advisory_xact_lock(hashtext(v_phone));
  if (select count(*) from public.bookings b
      where b.phone = v_phone and b.kind = 'patient' and b.state = 'booked'
        and (b.slot_date > v_today or (b.slot_date = v_today and b.slot_time > v_now::time))) >= 2 then
    raise exception using errcode = 'P0001', message = 'too_many';
  end if;

  -- 'any' takes the first doctor who is free; the unique index decides, so two patients can never get the same slot.
  foreach v_doc in array case when p_doctor = 'any' then array['vinothan', 'neesshalini'] else array[p_doctor] end loop
    begin
      insert into public.bookings (slot_date, slot_time, doctor, kind, name, phone, ref)
      values (p_date, p_time, v_doc, 'patient', v_name, v_phone, v_ref);
      return json_build_object('ref', v_ref, 'doctor', v_doc, 'time', to_char(p_time, 'HH24:MI'));
    exception when unique_violation then
      null; -- taken: try the next doctor
    end;
  end loop;
  raise exception using errcode = 'P0001', message = 'taken';
end
$$;

-- ---------- Who may call which function ----------

revoke all on function public.taken_slots(date, date) from public, anon, authenticated;
revoke all on function public.book_slot(date, time, text, text, text) from public, anon, authenticated;
grant execute on function public.taken_slots(date, date) to anon, authenticated;
grant execute on function public.book_slot(date, time, text, text, text) to anon, authenticated;

revoke all on function public.is_staff() from public, anon, authenticated;
grant execute on function public.is_staff() to authenticated;
-- Staff inserts use new_ref() as the column default.
revoke all on function public.new_ref() from public, anon, authenticated;
grant execute on function public.new_ref() to authenticated;
revoke all on function public.bookings_stamp() from public, anon, authenticated;
