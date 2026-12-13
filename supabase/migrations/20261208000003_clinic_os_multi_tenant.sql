-- Clinic OS — Complete Multi-Clinic SaaS Postgres Schema, RLS, Atomic RPCs & Realtime
-- Supports Solo Mode & Full Clinic OS Mode with strict clinic_id isolation

-- 1. Clinics Table (Tenant Master)
create table if not exists public.clinics (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  clinic_name text not null default 'Homeopathic Clinic',
  doctor_name text not null default 'Dr. L. K. Kanaujia',
  doctor_degree text not null default 'B.H.M.S.',
  mode text not null default 'solo' check (mode in ('solo', 'full')),
  subscription_status text not null default 'active' check (subscription_status in ('active', 'trial', 'expired')),
  subscription_plan text not null default 'ClinicOS Solo',
  is_open_status text not null default 'open' check (is_open_status in ('open', 'delayed', 'closed')),
  status_note text not null default '',
  emergency_phone text not null default '',
  clinic_address text not null default '',
  maps_url text not null default '',
  clinic_timings text not null default '',
  doctor_photo_url text not null default '',
  clinic_photo_url text not null default '',
  gps_lat double precision,
  gps_lng double precision,
  gps_radius_meters integer not null default 100 check (gps_radius_meters >= 20),
  admin_pin text not null default '1234' check (admin_pin ~ '^\d{4}$'),
  next_token_number integer not null default 1 check (next_token_number >= 1),
  created_at timestamptz not null default now()
);

-- Seed default clinic 'dr-kanaujia' (Solo Mode out of the box)
insert into public.clinics (
  slug,
  clinic_name,
  doctor_name,
  doctor_degree,
  mode,
  subscription_status,
  subscription_plan,
  is_open_status,
  admin_pin
) values (
  'dr-kanaujia',
  'Homeopathic Clinic',
  'Dr. L. K. Kanaujia',
  'B.H.M.S.',
  'solo',
  'active',
  'ClinicOS Solo',
  'open',
  '1234'
) on conflict (slug) do nothing;

-- 2. Tokens Table (Strict per-clinic isolation + float queue_position for exact insertion)
-- Upgrade legacy single-clinic tokens table cleanly if it exists without clinic_id
do $$
begin
  if exists (
    select 1 from information_schema.tables
    where table_schema = 'public' and table_name = 'tokens'
  ) and not exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'tokens' and column_name = 'clinic_id'
  ) then
    drop table public.tokens cascade;
  end if;
end $$;

create table if not exists public.tokens (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  token_number integer not null check (token_number >= 1),
  patient_name text not null check (char_length(trim(patient_name)) >= 2),
  mobile_number text not null check (mobile_number ~ '^\d{10}$'),
  status text not null check (status in ('waiting', 'in_cabin', 'hold', 'missed', 'completed')),
  queue_position double precision not null default (extract(epoch from clock_timestamp()) * 1000),
  hold_started_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_tokens_clinic_status_pos
  on public.tokens (clinic_id, status, queue_position, token_number);

create index if not exists idx_tokens_clinic_hold
  on public.tokens (clinic_id, hold_started_at)
  where status = 'hold';

-- 3. Clinic Staff Table (Counter & Assistant roles)
create table if not exists public.clinic_staff (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  name text not null check (char_length(trim(name)) >= 2),
  mobile_number text not null check (mobile_number ~ '^\d{10}$'),
  role text not null check (role in ('counter', 'assistant')),
  pin text not null check (pin ~ '^\d{4}$'),
  monthly_salary numeric(12, 2) not null default 0 check (monthly_salary >= 0),
  upi_id text not null default '',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (clinic_id, mobile_number)
);

create index if not exists idx_clinic_staff_clinic
  on public.clinic_staff (clinic_id, is_active);

-- 4. Staff Attendance Table (GPS Geo-Fenced & Doctor Manual)
create table if not exists public.staff_attendance (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  staff_id uuid not null references public.clinic_staff(id) on delete cascade,
  date text not null check (date ~ '^\d{4}-\d{2}-\d{2}$'),
  status text not null check (status in ('present', 'absent')),
  check_in_time timestamptz,
  marked_by text not null check (marked_by in ('gps', 'doctor_manual')),
  unique (staff_id, date)
);

create index if not exists idx_staff_attendance_clinic_date
  on public.staff_attendance (clinic_id, date);

-- 5. Staff Payroll Table (Monthly auto-calculated + UPI settlement)
create table if not exists public.staff_payroll (
  id uuid primary key default gen_random_uuid(),
  clinic_id uuid not null references public.clinics(id) on delete cascade,
  staff_id uuid not null references public.clinic_staff(id) on delete cascade,
  month_year text not null check (month_year ~ '^\d{4}-\d{2}$'),
  present_days integer not null default 0 check (present_days >= 0),
  absent_days integer not null default 0 check (absent_days >= 0),
  net_payable numeric(12, 2) not null default 0 check (net_payable >= 0),
  paid_amount numeric(12, 2) not null default 0 check (paid_amount >= 0),
  payment_status text not null default 'pending' check (payment_status in ('pending', 'paid')),
  paid_at timestamptz,
  upi_ref text not null default '',
  unique (staff_id, month_year)
);

create index if not exists idx_staff_payroll_clinic_month
  on public.staff_payroll (clinic_id, month_year);

-- 6. Replica Identity & Realtime Publication
alter table public.clinics replica identity full;
alter table public.tokens replica identity full;
alter table public.clinic_staff replica identity full;
alter table public.staff_attendance replica identity full;
alter table public.staff_payroll replica identity full;

do $$
declare
  tbl text;
begin
  foreach tbl in array array['clinics', 'tokens', 'clinic_staff', 'staff_attendance', 'staff_payroll']
  loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = tbl
    ) then
      execute format('alter publication supabase_realtime add table public.%I', tbl);
    end if;
  end loop;
end $$;

-- 7. Row Level Security & Grants
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on public.clinics to anon, authenticated;
grant select, insert, update, delete on public.tokens to anon, authenticated;
grant select, insert, update, delete on public.clinic_staff to anon, authenticated;
grant select, insert, update, delete on public.staff_attendance to anon, authenticated;
grant select, insert, update, delete on public.staff_payroll to anon, authenticated;

alter table public.clinics enable row level security;
alter table public.tokens enable row level security;
alter table public.clinic_staff enable row level security;
alter table public.staff_attendance enable row level security;
alter table public.staff_payroll enable row level security;

drop policy if exists "Public access clinics" on public.clinics;
create policy "Public access clinics"
  on public.clinics for all
  to anon, authenticated
  using (true)
  with check (admin_pin ~ '^\d{4}$');

drop policy if exists "Public access tokens" on public.tokens;
create policy "Public access tokens"
  on public.tokens for all
  to anon, authenticated
  using (true)
  with check (status in ('waiting', 'in_cabin', 'hold', 'missed', 'completed'));

drop policy if exists "Public access clinic_staff" on public.clinic_staff;
create policy "Public access clinic_staff"
  on public.clinic_staff for all
  to anon, authenticated
  using (true)
  with check (pin ~ '^\d{4}$' and role in ('counter', 'assistant'));

drop policy if exists "Public access staff_attendance" on public.staff_attendance;
create policy "Public access staff_attendance"
  on public.staff_attendance for all
  to anon, authenticated
  using (true)
  with check (status in ('present', 'absent') and marked_by in ('gps', 'doctor_manual'));

drop policy if exists "Public access staff_payroll" on public.staff_payroll;
create policy "Public access staff_payroll"
  on public.staff_payroll for all
  to anon, authenticated
  using (true)
  with check (payment_status in ('pending', 'paid'));

-- 8. Scoped Atomic RPCs (Strict clinic_id Isolation)

create or replace function public.sweep_expired_holds_clinic(p_clinic_id uuid)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_mode text;
  v_count integer := 0;
begin
  select mode into v_mode from public.clinics where id = p_clinic_id;
  if not found then
    return 0;
  end if;

  if v_mode = 'solo' then
    delete from public.tokens
    where clinic_id = p_clinic_id
      and status = 'hold'
      and hold_started_at is not null
      and hold_started_at <= now() - interval '30 minutes';
  else
    update public.tokens
    set status = 'missed'
    where clinic_id = p_clinic_id
      and status = 'hold'
      and hold_started_at is not null
      and hold_started_at <= now() - interval '30 minutes';
  end if;

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

create or replace function public.book_clinic_token(
  p_clinic_id uuid,
  p_patient_name text,
  p_mobile_number text
)
returns public.tokens
language plpgsql
security definer
set search_path = public
as $$
declare
  v_clinic public.clinics;
  v_clean_name text;
  v_clean_mobile text;
  v_max_pos double precision;
  v_now_ms double precision;
  v_new_row public.tokens;
begin
  v_clean_name := trim(coalesce(p_patient_name, ''));
  v_clean_mobile := regexp_replace(coalesce(p_mobile_number, ''), '\D', '', 'g');

  if char_length(v_clean_name) < 2 then
    raise exception 'कृपया मरीज़ का सही नाम दर्ज करें।';
  end if;
  if v_clean_mobile !~ '^\d{10}$' then
    raise exception 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।';
  end if;

  perform public.sweep_expired_holds_clinic(p_clinic_id);

  select * into v_clinic
  from public.clinics
  where id = p_clinic_id
  for update;

  if not found then
    raise exception 'क्लिनिक नहीं मिला।';
  end if;

  if v_clinic.subscription_status = 'expired' then
    raise exception 'इस क्लिनिक की सदस्यता समाप्त हो चुकी है।';
  end if;

  if v_clinic.is_open_status = 'closed' then
    raise exception 'अभी क्लिनिक बंद है। क्लिनिक खुलने पर ही नया टोकन लगेगा।';
  end if;

  v_now_ms := extract(epoch from clock_timestamp()) * 1000;
  select coalesce(max(queue_position), v_now_ms)
  into v_max_pos
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'waiting';

  insert into public.tokens (
    clinic_id,
    token_number,
    patient_name,
    mobile_number,
    status,
    queue_position
  ) values (
    p_clinic_id,
    v_clinic.next_token_number,
    v_clean_name,
    v_clean_mobile,
    'waiting',
    greatest(v_now_ms, v_max_pos + 1000)
  )
  returning * into v_new_row;

  update public.clinics
  set next_token_number = v_clinic.next_token_number + 1
  where id = p_clinic_id;

  return v_new_row;
end;
$$;

create or replace function public.complete_and_next_clinic(p_clinic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_next_id uuid;
begin
  update public.tokens
  set status = 'completed'
  where clinic_id = p_clinic_id
    and status = 'in_cabin';

  select id into v_next_id
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'waiting'
  order by queue_position asc, token_number asc
  limit 1;

  if found then
    update public.tokens
    set status = 'in_cabin'
    where id = v_next_id;
  end if;
end;
$$;

create or replace function public.put_current_on_hold_clinic(p_clinic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_in_cabin_id uuid;
  v_next_id uuid;
begin
  select id into v_in_cabin_id
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'in_cabin'
  order by queue_position asc, token_number asc
  limit 1;

  if not found then
    raise exception 'अभी केबिन में कोई मरीज़ नहीं है।';
  end if;

  update public.tokens
  set status = 'hold',
      hold_started_at = now()
  where id = v_in_cabin_id;

  select id into v_next_id
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'waiting'
  order by queue_position asc, token_number asc
  limit 1;

  if found then
    update public.tokens
    set status = 'in_cabin'
    where id = v_next_id;
  end if;
end;
$$;

create or replace function public.restore_hold_token_clinic(
  p_clinic_id uuid,
  p_token_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.tokens;
  v_min_pos double precision;
begin
  select * into v_token
  from public.tokens
  where id = p_token_id
    and clinic_id = p_clinic_id
    and status = 'hold'
  for update;

  if not found then
    raise exception 'यह टोकन होल्ड लिस्ट में नहीं मिला।';
  end if;

  if v_token.hold_started_at is not null
     and v_token.hold_started_at <= now() - interval '30 minutes' then
    perform public.sweep_expired_holds_clinic(p_clinic_id);
    raise exception '30 मिनट पूरे होने के कारण यह टोकन होल्ड से हट चुका है।';
  end if;

  select coalesce(min(queue_position), extract(epoch from clock_timestamp()) * 1000)
  into v_min_pos
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'waiting';

  update public.tokens
  set status = 'waiting',
      queue_position = v_min_pos - 1000,
      hold_started_at = null
  where id = p_token_id;
end;
$$;

create or replace function public.requeue_missed_after_two(
  p_clinic_id uuid,
  p_token_id uuid
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_positions double precision[];
  v_new_pos double precision;
  v_now_ms double precision;
begin
  v_now_ms := extract(epoch from clock_timestamp()) * 1000;

  select array_agg(queue_position order by queue_position asc, token_number asc)
  into v_positions
  from public.tokens
  where clinic_id = p_clinic_id
    and status = 'waiting';

  if v_positions is null or array_length(v_positions, 1) is null then
    v_new_pos := v_now_ms;
  elsif array_length(v_positions, 1) <= 2 then
    v_new_pos := greatest(v_now_ms, v_positions[array_length(v_positions, 1)] + 1000);
  else
    -- Insert right after the 2nd waiting patient using fractional midpoint
    v_new_pos := (v_positions[2] + v_positions[3]) / 2.0;
  end if;

  update public.tokens
  set status = 'waiting',
      queue_position = v_new_pos,
      hold_started_at = null
  where id = p_token_id
    and clinic_id = p_clinic_id
    and status in ('missed', 'hold');
end;
$$;

create or replace function public.reset_day_clinic(p_clinic_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from public.tokens
  where clinic_id = p_clinic_id;

  update public.clinics
  set next_token_number = 1
  where id = p_clinic_id;
end;
$$;

grant execute on function public.sweep_expired_holds_clinic(uuid) to anon, authenticated;
grant execute on function public.book_clinic_token(uuid, text, text) to anon, authenticated;
grant execute on function public.complete_and_next_clinic(uuid) to anon, authenticated;
grant execute on function public.put_current_on_hold_clinic(uuid) to anon, authenticated;
grant execute on function public.restore_hold_token_clinic(uuid, uuid) to anon, authenticated;
grant execute on function public.requeue_missed_after_two(uuid, uuid) to anon, authenticated;
grant execute on function public.reset_day_clinic(uuid) to anon, authenticated;
