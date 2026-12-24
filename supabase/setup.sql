-- Klinik VN Medic: online booking that stops double bookings.
-- Safe to run more than once.
--
-- FOR THE OWNER, step by step:
-- 1. At supabase.com, create a new project. Region: Southeast Asia (Singapore).
-- 2. In the project, open SQL Editor, paste this whole file and press Run.
--    Run it again whenever this file changes: it keeps every booking and every staff member.
-- 3. Authentication > Sign In / Providers: turn OFF "Allow new users to sign up", and keep "Confirm email" ON
--    (staff are recognised by their email, so nobody may switch their login to another email unchecked).
--    Under Email, set "Minimum password length" to 10 and "Password requirements" to lowercase, uppercase letters and digits.
-- 4. Make yourself the admin (once): Authentication > Users > Add user > Create new user, with your email,
--    a password and "Auto Confirm User" ticked. Then run this line here, with your email (the login first, then this line):
--      insert into public.staff (email, role) values (lower('you@example.com'), 'admin') on conflict (email) do update set role = 'admin', active = true;
-- 5. Switch on the staff manager (once): Edge Functions > Deploy a new function > Via Editor.
--    Name it exactly  staff-admin  , replace the sample code with all of supabase/functions/staff-admin/index.ts,
--    press Deploy. Then open staff-admin > Details, turn OFF "Verify JWT" and Save (the function checks
--    every caller itself). It needs no secrets: Supabase gives it the project URL and secret key.
--    Whenever index.ts changes: open staff-admin > Code, paste the new file over the old one and Deploy again.
-- 6. Everyone else: sign in on staff.html > Staff > Add staff. Give each person their temporary password
--    privately; they change it under "Change my password". When someone leaves, press Deactivate.
--    Leaving the staff page (reload, a link, back, closing the tab) signs out: the next visit asks for the password again.
-- 7. Press Connect at the top of the dashboard. Copy the Project URL and the publishable key
--    (sb_publishable_...; the older "anon" key also works) into assets/js/booking-config.js.
-- 8. Never put the secret key or the service_role key in the website: they get past every lock below.
-- 9. Free plan: Supabase pauses a project after 7 days with too little activity, and emails a warning
--    a week before. While it is paused, the form asks patients to call or WhatsApp.
--    To restore it: Dashboard > the project > Resume project. The bookings are kept.
-- 10. Email notice for each online booking (date, time, doctor and reference only, no patient details):
--     sign up at resend.com with info@vn-medic.com (until a domain is verified there, Resend only delivers to the address
--     the account was made with), create an API key, then run this line here once, with your key in place of re_...:
--       select vault.create_secret('re_...', 'resend_api_key');
--     To change the key later: delete from vault.secrets where name = 'resend_api_key'; then run the line again.
--     No key: bookings still work, just without the email.
--
-- What is stored: everything the booking form asks (name, phone, new or existing patient, appointment type and its
-- details, payment, date, time, doctor) and when the patient ticked consent. Only signed-in staff can read it.
-- The clinic gets a short email for each online booking (date, time, doctor, reference; no patient details).
-- Each booking is deleted 30 days after its date by a daily job at 3 AM (pg_cron, end of this file); book_slot does
-- the same on every booking as a backstop. Passwords are kept only by Supabase Auth, as bcrypt hashes.

-- ---------- Tables ----------

create table if not exists public.staff (
  email text primary key
);
-- Added later; existing rows become active 'staff'. Only the staff-admin function writes this table.
alter table public.staff add column if not exists role text not null default 'staff';
alter table public.staff add column if not exists active boolean not null default true;
alter table public.staff add column if not exists added_at timestamptz default now();
alter table public.staff add column if not exists added_by text;
alter table public.staff drop constraint if exists staff_role_check;
alter table public.staff add constraint staff_role_check check (role in ('admin', 'staff'));
-- Emails are kept in lower case (the function looks them up that way); a row that would clash is left as it is.
update public.staff s set email = lower(btrim(s.email))
where s.email <> lower(btrim(s.email))
  and (select count(*) from public.staff t where lower(btrim(t.email)) = lower(btrim(s.email))) = 1;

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
-- Added later: when the patient ticked the consent box on the website (empty for bookings staff typed in).
alter table public.bookings add column if not exists consented_at timestamptz;
-- Added later: the rest of the booking form (empty for older bookings and for bookings staff typed in).
alter table public.bookings add column if not exists appt_type text check (appt_type in ('general', 'chronic',
  'screeninga', 'screeningb', 'screeningc', 'screening', 'wound', 'preemployment', 'vaccination', 'minor', 'maternity', 'others'));
alter table public.bookings add column if not exists type_detail text check (char_length(type_detail) between 1 and 200);
alter table public.bookings add column if not exists patient_status text check (patient_status in ('new', 'existing'));
alter table public.bookings add column if not exists scan text check (scan in ('ecg', 'usg', 'unsure'));
alter table public.bookings add column if not exists payment text
  check (char_length(payment) <= 80 and (payment in ('self', 'other') or payment like 'Panel: %'));

-- THE guarantee against double booking: one live row per date, time and doctor.
create unique index if not exists bookings_one_per_slot
  on public.bookings (slot_date, slot_time, doctor) where state = 'booked';

-- Retention: deletes bookings more than 30 days past their date (Malaysia time). Run daily by pg_cron (end of this
-- file) and on every online booking as a backstop.
create or replace function public.forget_old_bookings() returns void
language sql volatile set search_path = '' as $$
  delete from public.bookings b where b.slot_date < (now() at time zone 'Asia/Kuala_Lumpur')::date - 30
$$;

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
-- Checked on every request, so a deactivated person loses access at once, even with a token that is still valid.

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff s
    where s.active and lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.staff s
    where s.active and s.role = 'admin' and lower(s.email) = lower(coalesce(auth.jwt() ->> 'email', '')))
$$;

-- ---------- Locks: the public (anon) gets nothing directly; signed-in staff get everything ----------

alter table public.bookings enable row level security;
alter table public.closed_dates enable row level security;
alter table public.staff enable row level security;

revoke all on public.bookings, public.closed_dates, public.staff from public, anon, authenticated;
grant select, insert, update, delete on public.bookings, public.closed_dates to authenticated;
grant select on public.staff to authenticated; -- read only: adding and changing staff goes through the staff-admin function

drop policy if exists "staff manage bookings" on public.bookings;
create policy "staff manage bookings" on public.bookings for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

drop policy if exists "staff manage closed dates" on public.closed_dates;
create policy "staff manage closed dates" on public.closed_dates for all to authenticated
  using ((select public.is_staff())) with check ((select public.is_staff()));

-- An admin reads the whole list; other active staff only their own row.
drop policy if exists "staff read staff" on public.staff;
drop policy if exists "read staff list" on public.staff;
create policy "read staff list" on public.staff for select to authenticated
  using ((select public.is_admin())
    or ((select public.is_staff()) and lower(email) = lower(coalesce((select auth.jwt()) ->> 'email', ''))));

-- ---------- What the public booking form may call ----------

-- Booked or blocked slots in a date range (at most 62 days), with no personal data.
-- A closed date is one row with doctor = 'closed', so the website can say so and never offer a time on it.
create or replace function public.taken_slots(p_from date, p_to date)
returns table (slot_date date, slot_time time, doctor text)
language sql stable security definer set search_path = '' as $$
  select b.slot_date, b.slot_time, b.doctor
  from public.bookings b
  where b.state = 'booked'
    and b.slot_date between p_from and least(p_to, p_from + 62)
  union
  select c.day, time '00:00', 'closed'
  from public.closed_dates c
  where c.day between p_from and least(p_to, p_from + 62)
  order by 1, 2, 3
$$;

-- Email notice to the clinic for each online booking: date, time, doctor and reference only, never patient details.
-- pg_net sends it after the booking is saved. No Resend key in Vault, or any problem here: the booking goes ahead without it.
create or replace function public.notify_booking(p_date date, p_time time, p_doctor text, p_ref text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_key text;
  v_doc text := case p_doctor when 'vinothan' then 'Dr. Vinothan' else 'Dr. Neesshalini' end;
  v_when text := to_char(p_date, 'YYYY-MM-DD') || ' ' || to_char(p_time, 'HH24:MI');
begin
  select s.decrypted_secret into v_key from vault.decrypted_secrets s where s.name = 'resend_api_key' limit 1;
  if coalesce(v_key, '') = '' then
    return;
  end if;
  perform net.http_post(
    url := 'https://api.resend.com/emails',
    headers := jsonb_build_object('Authorization', 'Bearer ' || v_key, 'Content-Type', 'application/json'),
    body := jsonb_build_object(
      'from', 'Klinik VN Medic <onboarding@resend.dev>',
      'to', jsonb_build_array('info@vn-medic.com'),
      'subject', 'New booking / Tempahan baharu: ' || v_when || ', ' || v_doc || ' (' || p_ref || ')',
      'text', 'New online booking / Tempahan dalam talian baharu' || E'\n\n'
        || 'Date / Tarikh: ' || to_char(p_date, 'YYYY-MM-DD') || E'\n'
        || 'Time / Masa: ' || to_char(p_time, 'HH24:MI') || E'\n'
        || 'Doctor / Doktor: ' || v_doc || E'\n'
        || 'Reference / Rujukan: ' || p_ref || E'\n\n'
        || 'Open the staff page to see the patient''s details.' || E'\n'
        || 'Buka halaman kakitangan untuk melihat butiran pesakit.'),
    timeout_milliseconds := 5000);
exception when others then
  raise warning 'booking email not queued: %', sqlerrm; -- the booking itself is kept
end
$$;

-- Books one slot for a patient, who must have ticked the consent box. Errors are short codes the website turns into messages.
drop function if exists public.book_slot(date, time, text, text, text); -- the version before the consent tick
drop function if exists public.book_slot(date, time, text, text, text, boolean); -- the version before the full form
create or replace function public.book_slot(p_date date, p_time time, p_doctor text, p_name text, p_phone text, p_consent boolean,
  p_type text, p_status text, p_detail text default null, p_scan text default null, p_payment text default null)
returns json
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_now timestamp := now() at time zone 'Asia/Kuala_Lumpur';
  v_today date := v_now::date;
  v_name text := regexp_replace(coalesce(p_name, ''), '^\s+|\s+$', '', 'g');
  v_phone text := regexp_replace(coalesce(p_phone, ''), '[\s()+-]', '', 'g');
  v_ref text := public.new_ref();
  v_detail text := nullif(regexp_replace(coalesce(p_detail, ''), '^\s+|\s+$', '', 'g'), '');
  v_payment text := nullif(p_payment, '');
  v_doc text;
begin
  if p_consent is not true then
    raise exception using errcode = 'P0001', message = 'no_consent';
  end if;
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
  if p_status is null or p_status not in ('new', 'existing') then
    raise exception using errcode = 'P0001', message = 'bad_status';
  end if;
  if p_type is null or p_type not in ('general', 'chronic', 'screeninga', 'screeningb', 'screeningc', 'screening', 'wound',
      'preemployment', 'vaccination', 'minor', 'maternity', 'others') then
    raise exception using errcode = 'P0001', message = 'bad_type';
  end if;
  -- Asked only for some types (as on the form); kept only for those.
  if p_type in ('vaccination', 'others') then
    if v_detail is null or char_length(v_detail) > 200 then
      raise exception using errcode = 'P0001', message = 'bad_detail';
    end if;
  else
    v_detail := null;
  end if;
  if p_type = 'screeningb' and (p_scan is null or p_scan not in ('ecg', 'usg', 'unsure')) then
    raise exception using errcode = 'P0001', message = 'bad_scan';
  end if;
  if v_payment is not null and (char_length(v_payment) > 80 or not (v_payment in ('self', 'other') or v_payment like 'Panel: %')) then
    raise exception using errcode = 'P0001', message = 'bad_payment';
  end if;

  perform public.forget_old_bookings(); -- retention backstop for the daily job

  -- At most 20 online bookings an hour for the whole site, so a script cannot fill the diary with made-up names.
  -- shortcut: two bookings in the same instant can both pass at 19; add a lock here if that ever matters.
  if (select count(*) from public.bookings b
      where b.updated_by = 'website' and b.created_at > now() - interval '1 hour') >= 20 then
    raise exception using errcode = 'P0001', message = 'busy';
  end if;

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
      insert into public.bookings (slot_date, slot_time, doctor, kind, name, phone, ref, consented_at,
        appt_type, type_detail, patient_status, scan, payment)
      values (p_date, p_time, v_doc, 'patient', v_name, v_phone, v_ref, now(),
        p_type, v_detail, p_status, case when p_type = 'screeningb' then p_scan end, v_payment);
      perform public.notify_booking(p_date, p_time, v_doc, v_ref);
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
revoke all on function public.book_slot(date, time, text, text, text, boolean, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.taken_slots(date, date) to anon, authenticated;
grant execute on function public.book_slot(date, time, text, text, text, boolean, text, text, text, text, text) to anon, authenticated;
revoke all on function public.notify_booking(date, time, text, text) from public, anon, authenticated;

revoke all on function public.is_staff() from public, anon, authenticated;
grant execute on function public.is_staff() to authenticated;
revoke all on function public.is_admin() from public, anon, authenticated;
grant execute on function public.is_admin() to authenticated;
-- Staff inserts use new_ref() as the column default.
revoke all on function public.new_ref() from public, anon, authenticated;
grant execute on function public.new_ref() to authenticated;
revoke all on function public.bookings_stamp() from public, anon, authenticated;
revoke all on function public.forget_old_bookings() from public, anon, authenticated;

-- ---------- Phone codes (MFA) are not used ----------
-- A phone-code sign-in was tried and dropped. A phone code left on a login would stop that person changing their
-- own password ("AAL2 session is required"), so any left from the trial are removed. Nothing else uses them.
do $mfa$
begin
  delete from auth.mfa_factors;
exception when undefined_table or insufficient_privilege then
  raise notice 'Old phone codes not removed (%). If "Change my password" says the session expired, ask for help.', sqlerrm;
end
$mfa$;

-- ---------- Email notice: pg_net (sends web requests from the database after each commit) ----------
do $net$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_net') then
    begin
      create extension if not exists pg_net with schema extensions;
    exception when others then -- Supabase can refuse this from the SQL Editor; it must not stop the rest of the file
      raise notice 'pg_net not switched on (%). Bookings still work; for the email notice, turn on pg_net under Database > Extensions and run this file again.', sqlerrm;
    end;
  end if;
end
$net$;

-- ---------- Daily retention job ----------
-- Every day at 3:00 AM Malaysia time (19:00 GMT, pg_cron's clock). The same job name replaces the job on a re-run.
-- If pg_cron cannot be switched on here, book_slot still removes old bookings each time someone books.
do $cron$
begin
  if not exists (select 1 from pg_extension where extname = 'pg_cron')
     and exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    begin
      create extension pg_cron with schema pg_catalog;
    exception when others then -- seen on Supabase: "dependent privileges exist"
      raise notice 'pg_cron not switched on (%). Turn on Cron under Integrations (or pg_cron under Database > Extensions) and run this file again.', sqlerrm;
    end;
  end if;
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    begin
      perform cron.schedule('vn-forget-old-bookings', '0 19 * * *', 'select public.forget_old_bookings()');
    exception when others then
      raise notice 'Daily clean-up not scheduled (%). book_slot still removes old bookings.', sqlerrm;
    end;
  end if;
end
$cron$;
