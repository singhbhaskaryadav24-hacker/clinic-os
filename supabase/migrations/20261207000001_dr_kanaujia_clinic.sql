-- Dr. L. K. Kanaujia (Homeopathic Clinic)
-- Complete Supabase Postgres Schema, RLS, Atomic RPCs & Realtime Publication

-- 1. Clinic Settings Table
create table if not exists public.clinic_settings (
  id text primary key default 'main',
  is_open boolean not null default true,
  next_token_number integer not null default 1 check (next_token_number >= 1),
  admin_pin text not null default '1234' check (admin_pin ~ '^\d{4}$'),
  clinic_name text not null default 'Homeopathic Clinic',
  doctor_name text not null default 'Dr. L. K. Kanojia',
  emergency_phone text not null default '',
  clinic_address text not null default '',
  maps_url text not null default '',
  clinic_timings text not null default '',
  doctor_photo_url text not null default '',
  clinic_photo_url text not null default '',
  updated_at timestamptz not null default now()
);

-- Ensure customization columns exist even if upgrading from an earlier schema
alter table public.clinic_settings
  add column if not exists clinic_name text not null default 'Homeopathic Clinic',
  add column if not exists doctor_name text not null default 'Dr. L. K. Kanojia',
  add column if not exists emergency_phone text not null default '',
  add column if not exists clinic_address text not null default '',
  add column if not exists maps_url text not null default '',
  add column if not exists clinic_timings text not null default '',
  add column if not exists doctor_photo_url text not null default '',
  add column if not exists clinic_photo_url text not null default '';

insert into public.clinic_settings (id, is_open)
values ('main', true)
on conflict (id) do nothing;

create or replace function public.touch_clinic_settings_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_clinic_settings_updated_at on public.clinic_settings;
create trigger trg_clinic_settings_updated_at
  before update on public.clinic_settings
  for each row
  execute function public.touch_clinic_settings_updated_at();

-- 2. Tokens Table (Unlimited daily tokens, uniform 30-min consultation)
create table if not exists public.tokens (
  id uuid primary key default gen_random_uuid(),
  token_number integer not null check (token_number >= 1),
  patient_name text not null check (char_length(trim(patient_name)) >= 2),
  mobile_number text not null check (mobile_number ~ '^\d{10}$'),
  status text not null check (status in ('waiting', 'in_cabin', 'hold', 'completed', 'deleted')),
  queue_order bigint not null default ((extract(epoch from clock_timestamp()) * 1000)::bigint),
  hold_started_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists idx_tokens_status_order
  on public.tokens (status, queue_order, token_number);

create index if not exists idx_tokens_active_hold
  on public.tokens (hold_started_at)
  where status = 'hold';

-- 3. Enable Full Replica Identity & Realtime Publication
alter table public.clinic_settings replica identity full;
alter table public.tokens replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'clinic_settings'
  ) then
    alter publication supabase_realtime add table public.clinic_settings;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'tokens'
  ) then
    alter publication supabase_realtime add table public.tokens;
  end if;
end $$;

-- 4. Row Level Security Policies & Data API Grants
grant usage on schema public to anon, authenticated;
grant select, update on public.clinic_settings to anon, authenticated;
grant select, insert, update, delete on public.tokens to anon, authenticated;

alter table public.clinic_settings enable row level security;
alter table public.tokens enable row level security;

drop policy if exists "Allow public read clinic_settings" on public.clinic_settings;
create policy "Allow public read clinic_settings"
  on public.clinic_settings for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public update clinic_settings" on public.clinic_settings;
create policy "Allow public update clinic_settings"
  on public.clinic_settings for update
  to anon, authenticated
  using (true)
  with check (admin_pin ~ '^\d{4}$');

drop policy if exists "Allow public read tokens" on public.tokens;
create policy "Allow public read tokens"
  on public.tokens for select
  to anon, authenticated
  using (true);

drop policy if exists "Allow public insert tokens" on public.tokens;
create policy "Allow public insert tokens"
  on public.tokens for insert
  to anon, authenticated
  with check (
    status = 'waiting'
    and char_length(trim(patient_name)) >= 2
    and mobile_number ~ '^\d{10}$'
  );

drop policy if exists "Allow public update tokens" on public.tokens;
create policy "Allow public update tokens"
  on public.tokens for update
  to anon, authenticated
  using (true)
  with check (status in ('waiting', 'in_cabin', 'hold', 'completed', 'deleted'));

drop policy if exists "Allow public delete tokens" on public.tokens;
create policy "Allow public delete tokens"
  on public.tokens for delete
  to anon, authenticated
  using (true);

-- 5. Atomic Postgres RPC Functions

create or replace function public.book_token(
  p_patient_name text,
  p_mobile_number text
)
returns public.tokens
language plpgsql
security definer
set search_path = public
as $$
declare
  v_settings public.clinic_settings;
  v_clean_name text;
  v_clean_mobile text;
  v_new_row public.tokens;
  v_now_ms bigint;
begin
  v_clean_name := trim(coalesce(p_patient_name, ''));
  v_clean_mobile := regexp_replace(coalesce(p_mobile_number, ''), '\D', '', 'g');

  if char_length(v_clean_name) < 2 then
    raise exception 'कृपया मरीज़ का सही नाम दर्ज करें।';
  end if;

  if v_clean_mobile !~ '^\d{10}$' then
    raise exception 'कृपया 10 अंकों का सही मोबाइल नंबर दर्ज करें।';
  end if;

  -- Sweep any expired hold tokens (30+ minutes elapsed)
  update public.tokens
  set status = 'deleted'
  where status = 'hold'
    and hold_started_at is not null
    and hold_started_at <= now() - interval '30 minutes';

  -- Lock settings row for atomic sequential token numbering
  select * into v_settings
  from public.clinic_settings
  where id = 'main'
  for update;

  if not found then
    insert into public.clinic_settings (id, is_open)
    values ('main', true)
    returning * into v_settings;
  end if;

  if not v_settings.is_open then
    raise exception 'अभी क्लिनिक बंद है। क्लिनिक खुलने पर ही नया टोकन लगेगा।';
  end if;

  v_now_ms := (extract(epoch from clock_timestamp()) * 1000)::bigint;

  insert into public.tokens (
    token_number,
    patient_name,
    mobile_number,
    status,
    queue_order
  ) values (
    v_settings.next_token_number,
    v_clean_name,
    v_clean_mobile,
    'waiting',
    v_now_ms
  )
  returning * into v_new_row;

  update public.clinic_settings
  set next_token_number = v_settings.next_token_number + 1,
      updated_at = now()
  where id = 'main';

  return v_new_row;
end;
$$;

create or replace function public.complete_and_next()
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
  where status = 'in_cabin';

  select id into v_next_id
  from public.tokens
  where status = 'waiting'
  order by queue_order asc, token_number asc
  limit 1;

  if found then
    update public.tokens
    set status = 'in_cabin'
    where id = v_next_id;
  end if;
end;
$$;

create or replace function public.put_current_on_hold()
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
  where status = 'in_cabin'
  order by queue_order asc, token_number asc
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
  where status = 'waiting'
  order by queue_order asc, token_number asc
  limit 1;

  if found then
    update public.tokens
    set status = 'in_cabin'
    where id = v_next_id;
  end if;
end;
$$;

create or replace function public.restore_hold_token(p_token_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_token public.tokens;
  v_min_order bigint;
begin
  select * into v_token
  from public.tokens
  where id = p_token_id
    and status = 'hold'
  for update;

  if not found then
    raise exception 'यह टोकन होल्ड लिस्ट में नहीं मिला।';
  end if;

  if v_token.hold_started_at is not null
     and v_token.hold_started_at <= now() - interval '30 minutes' then
    update public.tokens
    set status = 'deleted'
    where id = p_token_id;
    raise exception '30 मिनट पूरे होने के कारण यह टोकन ऑटो-डिलीट हो चुका है।';
  end if;

  select coalesce(min(queue_order), (extract(epoch from clock_timestamp()) * 1000)::bigint)
  into v_min_order
  from public.tokens
  where status = 'waiting';

  update public.tokens
  set status = 'waiting',
      queue_order = v_min_order - 1000,
      hold_started_at = null
  where id = p_token_id;
end;
$$;

create or replace function public.sweep_expired_hold_tokens()
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_updated integer;
begin
  update public.tokens
  set status = 'deleted'
  where status = 'hold'
    and hold_started_at is not null
    and hold_started_at <= now() - interval '30 minutes';
  get diagnostics v_updated = row_count;
  return v_updated;
end;
$$;

create or replace function public.reset_day_tokens()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  update public.tokens
  set status = 'deleted'
  where status <> 'deleted';

  update public.clinic_settings
  set next_token_number = 1,
      updated_at = now()
  where id = 'main';
end;
$$;

grant execute on function public.book_token(text, text) to anon, authenticated;
grant execute on function public.complete_and_next() to anon, authenticated;
grant execute on function public.put_current_on_hold() to anon, authenticated;
grant execute on function public.restore_hold_token(uuid) to anon, authenticated;
grant execute on function public.sweep_expired_hold_tokens() to anon, authenticated;
grant execute on function public.reset_day_tokens() to anon, authenticated;
