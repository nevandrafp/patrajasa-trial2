-- Jalankan seluruh isi file ini di Supabase Dashboard > SQL Editor > New query > Run

-- 1) Lokasi manual dari Field Radar (menggantikan localStorage 'fieldRadarManualTargets')
create table if not exists field_radar_manual_targets (
  id bigint generated always as identity primary key,
  type text not null,
  name text not null,
  lat double precision not null,
  lng double precision not null,
  alamat text,
  telp text,
  status text not null default 'belum',
  created_at timestamptz not null default now()
);

-- 2) Riwayat pengajuan Outbranch Delivery System (menggantikan localStorage 'odsSubmissions')
create table if not exists ods_submissions (
  id bigint generated always as identity primary key,
  session_id text,
  product text,
  nama text,
  nik text,
  kk text,
  telp text,
  email text,
  alamat text,
  waktu text,
  created_at timestamptz not null default now()
);

-- Aktifkan Row Level Security lalu izinkan akses publik (anon key) baca & tulis.
-- Ini cukup untuk demo/internal tanpa login. Jika nanti menambahkan login user,
-- ganti policy ini agar hanya mengizinkan role tertentu.
alter table field_radar_manual_targets enable row level security;
alter table ods_submissions enable row level security;

create policy "public read field_radar_manual_targets" on field_radar_manual_targets
  for select using (true);
create policy "public insert field_radar_manual_targets" on field_radar_manual_targets
  for insert with check (true);
create policy "public update field_radar_manual_targets" on field_radar_manual_targets
  for update using (true);

create policy "public read ods_submissions" on ods_submissions
  for select using (true);
create policy "public insert ods_submissions" on ods_submissions
  for insert with check (true);

-- (Opsional, untuk fitur live-sync realtime dipakai di js/supabase-client.js)
alter publication supabase_realtime add table field_radar_manual_targets;
alter publication supabase_realtime add table ods_submissions;
