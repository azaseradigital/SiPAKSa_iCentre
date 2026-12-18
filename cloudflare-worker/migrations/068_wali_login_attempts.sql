-- 068_wali_login_attempts.sql
-- Pencatatan percobaan login wali (POST /api/wali-login-links).
--
-- KENAPA: endpoint ini harus bisa dipanggil tanpa sesi — wali belum login —
-- dan satu-satunya yang membuktikan identitasnya adalah ID Santri (atau no. HP)
-- plus tanggal lahir anak. Selama GET /api/students masih anonim, pasangan itu
-- bisa diunduh massal dari internet, jadi percobaan tebak-tebakan tidak punya
-- batas sama sekali. Sekarang daftar santri sudah butuh login; tabel ini menutup
-- sisi tebakannya: 10 percobaan per identitas per menit, 40 per IP per menit.
--
-- KENAPA DI D1: binding rate limit wrangler ([[ratelimits]]) baru dikenali
-- wrangler v4, dan proyek ini masih v3 (menolak field itu). Baris lama dibuang
-- oleh cron harian (lihat scheduled() di src/index.ts).

CREATE TABLE IF NOT EXISTS wali_login_attempts (
  kunci     TEXT PRIMARY KEY,          -- 'kunci|<ip>|id:<id_santri>' atau 'ip|<ip>'
  percobaan INTEGER NOT NULL,
  jendela   INTEGER NOT NULL,          -- epoch detik awal jendela 60 detik
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_wali_login_attempts_jendela ON wali_login_attempts(jendela);
