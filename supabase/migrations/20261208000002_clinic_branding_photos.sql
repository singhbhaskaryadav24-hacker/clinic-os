-- Incremental migration: Add visual branding photo columns to clinic_settings
alter table public.clinic_settings
  add column if not exists doctor_photo_url text not null default '',
  add column if not exists clinic_photo_url text not null default '';
