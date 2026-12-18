# Supabase self-hosted (VPS) untuk mirror santri SiPAKSa

Tujuan: punya instance Supabase sendiri di domain/subdomain yayasan, dengan
halaman login Studio (mirip `rustbase.hijrah-attauhid.or.id/login`), lalu
Worker SiPAKSa menyinkronkan tabel `santri` dari D1 ke sana lewat
`POST /api/sync/rustbase` (lihat `cloudflare-worker/src/routes/sync-rustbase.ts`).

Berbasis rilis resmi Supabase self-hosted `self-hosted/v0.8.6`
(Docker Compose + gateway Envoy + Caddy untuk HTTPS + Studio).

## Prasyarat

- VPS Linux (Ubuntu 22.04/24.04): **min 2 vCPU / 4 GB RAM / 40 GB SSD**
  (8 GB RAM lebih nyaman).
- Subdomain, mis. `rustbase.icentersmart.my.id`, dengan **A record** ke IP VPS.
- Port **80** dan **443** terbuka di firewall VPS.
- Akses `sudo` di VPS.

## Isi folder

| File | Fungsi |
| --- | --- |
| `install.sh` | Skrip utama di VPS: setup resmi Supabase → set domain → start stack → pasang `schema.sql`. |
| `apply-site-env.sh` | Menulis `SUPABASE_PUBLIC_URL`, `API_EXTERNAL_URL`, `SITE_URL`, `PROXY_DOMAIN` ke `.env` dan menyalin `docker-compose.caddy.yml` → `docker-compose.override.yml`. |
| `schema.sql` | Tabel `public.santri` (18 kolom pilot, camelCase dikutip) + index + RLS aktif tanpa policy anon. |
| `site.env.example` | Referensi nilai domain; secret TIDAK di sini (digenerate di VPS). |

## Langkah di VPS

1. Salin folder ini ke VPS (scp/git) lalu masuk ke foldernya:

   ```sh
   cd deploy/supabase
   sudo sh install.sh rustbase.icentersmart.my.id
   ```

   Skrip menjalankan, berurutan:
   - `curl -fsSL https://supabase.link/setup.sh | sh -s -- -y` di `$HOME` →
     membuat `~/supabase-project` (Docker, `.env`, kunci rahasia + API key baru).
   - `apply-site-env.sh` → domain + Caddy override (HTTPS otomatis Let's Encrypt).
   - `sh run.sh start` → menyalakan semua container dan menunggu sehat.
   - `psql` di container `db` → menjalankan `schema.sql`.

   Opsi: `SUPABASE_HOME=/opt/supabase sudo -E sh install.sh <domain>` untuk
   memakai lokasi lain.

2. Lihat kredensial & API key:

   ```sh
   cd ~/supabase-project
   sh run.sh secrets
   ```

   Catat:
   - `DASHBOARD_USERNAME` (default `supabase`) + `DASHBOARD_PASSWORD` → login Studio.
   - `SUPABASE_SECRET_KEY` (`sb_secret_...`) → untuk `RUSTBASE_SERVICE_KEY` Worker.
   - Cek status: `sh run.sh status`.

3. Buka `https://rustbase.icentersmart.my.id/` → muncul prompt login dashboard
   (HTTP Basic Auth dari Caddy), lalu masuk **Supabase Studio**. Semua request
   `/auth/v1/*`, `/rest/v1/*`, `/storage/v1/*`, `/realtime/v1/*` diarahkan ke
   gateway API, sisanya ke Studio.

## Hubungkan ke Worker SiPAKSa

Di `cloudflare-worker/`:

```sh
npx wrangler secret put RUSTBASE_URL
# isi: https://rustbase.icentersmart.my.id

npx wrangler secret put RUSTBASE_SERVICE_KEY
# isi: SUPABASE_SECRET_KEY dari `sh run.sh secrets`
```

Lalu uji dari sesi login staf:

```sh
POST https://app.icentersmart.my.id/api/sync/rustbase
```

Respons sukses berisi `{ ok: true, data: { table: "santri", total, batch, dihapus, timestamp } }`.
Cron harian 20:00 UTC (03:00 WIB) akan menjalankan sync + prune otomatis.

Catatan kompatibilitas kunci: `.env` Supabase baru memakai API key format baru
(`sb_publishable_...` / `sb_secret_...`). Worker mengirim key di header
`apikey` sekaligus `Authorization: Bearer`. Jika endpoint membalas 401 khusus
karena format key, gunakan key JWT `service_role` lama atau sesuaikan header di
`sync-rustbase.ts` (hanya kirim `apikey` untuk `sb_secret_...`).

## Operasional

- Stop / start: `cd ~/supabase-project && sh run.sh stop|start`.
- Backup: `docker compose exec -T db pg_dump -U postgres postgres | gzip > backup-$(date +%F).sql.gz`.
- Upgrade: `cd ~/supabase-project && sh update.sh` (ikuti petunjuk tiga-way merge).
- Hapus total (hati-hati, menghapus data): `sh reset.sh`.
- Jangan commit `~/supabase-project/.env` ke repo — semua secret digenerate di VPS.
