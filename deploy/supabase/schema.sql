-- Tabel pilot cermin D1 `students` → Supabase self-hosted (dipakai Worker
-- POST /api/sync/rustbase). Nama kolom camelCase WAJIB dikutip agar sama
-- persis dengan payload Worker (Postgres melipat identifier tanpa kutip
-- menjadi huruf kecil).
create table if not exists public.santri (
  id text primary key,
  id_santri text,
  nama text not null,
  nis text,
  nisn text,
  "jenisKelamin" text,
  kelas text,
  tingkat text,
  angkatan text,
  "namaHalaqah" text,
  "guruHalaqah" text,
  "totalHafalan" double precision,
  "targetJuz" double precision,
  dormitory text,
  points double precision,
  status text,
  "createdAt" text,
  "updatedAt" text
);

create index if not exists santri_status_idx on public.santri (status);
create index if not exists santri_tingkat_idx on public.santri (tingkat);

-- RLS aktif tanpa policy: anon/publishable key tertolak; service key dari
-- Worker menembus RLS. Jangan tambahkan policy SELECT untuk anon.
alter table public.santri enable row level security;
