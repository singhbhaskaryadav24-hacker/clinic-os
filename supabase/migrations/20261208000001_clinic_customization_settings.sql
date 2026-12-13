-- Incremental migration: Add customizable clinic profile columns to clinic_settings
alter table public.clinic_settings
  add column if not exists clinic_name text not null default 'Homeopathic Clinic',
  add column if not exists doctor_name text not null default 'Dr. L. K. Kanojia',
  add column if not exists emergency_phone text not null default '',
  add column if not exists clinic_address text not null default '',
  add column if not exists maps_url text not null default '',
  add column if not exists clinic_timings text not null default '';
