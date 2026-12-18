# 🚀 Cara Deploy SiPAKSa Worker ke Cloudflare

## Prasyarat
- Node.js sudah terinstall
- Akun Cloudflare (sudah login di browser)

---

## Langkah 1 — Login Wrangler

Buka terminal di folder `cloudflare-worker`, lalu jalankan:

```bash
npx wrangler login
```

Browser akan terbuka → authorize Wrangler → kembali ke terminal.

---

## Langkah 2 — Jalankan Migration ke D1 Production

```bash
npx wrangler d1 execute sipaksa --remote --file=./migrations/001_init.sql
```

Ketik `Y` saat diminta konfirmasi.

Output yang diharapkan:
```
🌀 Executing on remote database sipaksa ...
🚣 11 commands executed successfully.
```

---

## Langkah 3 — Deploy Worker

```bash
npm run deploy
```

Output yang diharapkan:
```
✅ Worker deployed to: https://sipaksa.azaseradigital.workers.dev
```

---

## Langkah 4 — Test Production

```bash
curl https://sipaksa.azaseradigital.workers.dev/api/health
```

Respons yang diharapkan:
```json
{
  "ok": true,
  "data": {
    "service": "SiPAKSa API",
    "version": "1.0.0",
    "environment": "production",
    "timestamp": "..."
  }
}
```

---

## Langkah 5 — Set ENV di React App

Tambahkan ke file `.env` di root project React:

```env
VITE_SIPAKSA_API_URL=https://sipaksa.azaseradigital.workers.dev
```

---

## Development Lokal

```bash
# Jalankan migration lokal
npm run db:migrate:local

# Start dev server (http://localhost:8787)
npm run dev
```

---

## Struktur Endpoint

| Method | Path | Keterangan |
|--------|------|-----------|
| GET | `/` | Health check |
| GET | `/api/health` | Health check detail |
| GET | `/api/sesi-ujian` | List semua sesi ujian |
| GET | `/api/sesi-ujian?santri_id=xxx` | Filter per santri |
| GET | `/api/sesi-ujian?deleted=1` | Lihat arsip |
| GET | `/api/sesi-ujian/:id` | Detail satu sesi |
| POST | `/api/sesi-ujian` | Buat sesi baru *(auth required)* |
| PATCH | `/api/sesi-ujian/:id` | Update sesi *(auth required)* |
| DELETE | `/api/sesi-ujian/:id` | Soft delete *(auth required)* |
| POST | `/api/sesi-ujian/:id/restore` | Restore arsip *(auth required)* |
| GET | `/api/bank-soal` | List bank soal |
| GET | `/api/bank-soal?juz=30` | Filter per juz |
| GET | `/api/bank-soal/:id` | Detail soal |
| POST | `/api/bank-soal` | Tambah soal *(auth required)* |
| PUT | `/api/bank-soal/:id` | Update soal *(auth required)* |
| DELETE | `/api/bank-soal/:id` | Hapus soal *(auth required)* |
| POST | `/api/students/backfill-id-santri` | Isi otomatis ID Santri yang masih kosong (idempoten) |
| POST | `/api/admin/migrate` | Jalankan migration *(API key required)* |

---

## ID Santri Otomatis

ID Santri berformat `[TAHUN_MASUK].[KODE_LEMBAGA].[NO_URUT]` (contoh `26.02.072`) dibuat
otomatis oleh Worker pada setiap penambahan santri — baik lewat `POST /api/students`,
`POST /api/students/bulk`, `POST /api/students/bulk-upsert`, maupun sinkronisasi Hijrah.
Generator-nya ada di `src/lib/id-santri.ts` dan identik dengan
`src/utils/idSantriGenerator.ts` di frontend.

### Mengisi ID Santri untuk data lama (backfill)

Satu kali setelah deploy, jalankan backfill untuk seluruh santri yang `id_santri`-nya
masih kosong. Aman diulang (hanya menyentuh baris yang kosong):

```bash
# 1. Lihat rencana tanpa menulis apa pun
curl -sS -X POST https://sipaksa.azaseradigital.workers.dev/api/students/backfill-id-santri \
  -H "Content-Type: application/json" -d "{\"dryRun\":true}"

# 2. Jalankan (tanpa body = eksekusi)
curl -sS -X POST https://sipaksa.azaseradigital.workers.dev/api/students/backfill-id-santri
```

Respons berisi `total`, `updated`, dan `errors`. Tahun ajaran bisa ditimpa lewat
`{"academicYear": 2026}` bila perlu. Setelah backfill, tunggu TTL cache frontend
(10 menit) atau muat ulang halaman agar ID tampil.

---

## Sync Data Students dari Firebase

### Langkah 1 — Generate SQL dari JSON export

```bash
# Otomatis cari reverted_students_2025.json di project root
npm run sync:students:sql

# Atau tunjuk file spesifik
node scripts/generate-sql-from-json.js path/to/export.json
```

### Langkah 2 — Push ke D1

```bash
# Local (test dulu)
npm run db:push:students:local

# Remote (production)
npm run db:push:students:remote
```

### Verifikasi

```bash
# Cek total
curl "https://sipaksa.azaseradigital.workers.dev/api/students?status=all&limit=1"

# Filter SMPITA kelas 8A
curl "https://sipaksa.azaseradigital.workers.dev/api/students?tingkat=SMPITA&kelas=8A"

# Search by nama
curl "https://sipaksa.azaseradigital.workers.dev/api/students?search=Ahmad"
```

---

## Status Database (23 September 2026)

| Tabel | Records | Status |
|-------|---------|--------|
| `students` | **1,088** | ✅ Synced dari Firebase |
| `sesi_ujian` | 6,365 di export Firebase | ⏳ Import remote belum diverifikasi |
| `bank_soal_quran` | 0 | ⏳ Perlu sync |

### Catatan lanjutan migrasi `sesi_ujian`

- Sumber export terbaru: `rtdb-export-2026-09-22T10-24-15-982Z/sesi_ujian.json` dengan 6.365 record.
- Gunakan satu sumber SQL saja. `scripts/insert-sesi-ujian.sql` berisi seluruh 6.365 INSERT; file `insert-sesi-ujian-1.sql` sampai `-32.sql` adalah salinan batch, bukan tambahan data.
- File SQL lengkap sudah tidak memakai `BEGIN TRANSACTION`/`COMMIT` berulang karena D1 membungkus eksekusi dalam transaksinya sendiri.
- Sebelum import remote, login ulang Wrangler dengan `npx wrangler login`, lalu jalankan `npm run db:push:sesi-ujian:remote`.
- Setelah import, verifikasi di D1 Studio atau Wrangler dengan query:

```sql
SELECT COUNT(*) AS total,
       COUNT(DISTINCT id) AS unique_ids,
       SUM(CASE WHEN deleted = 1 THEN 1 ELSE 0 END) AS deleted_total
FROM sesi_ujian;
```

Target verifikasi: `total = 6365` dan `unique_ids = 6365`. Import remote belum boleh dianggap selesai sebelum angka tersebut terlihat di database Cloudflare.

## Migrasi Data SPMB dari Supabase

SPMB memakai sumber berbeda dari data santri dan ujian: tabel Supabase `students` berisi data calon, penilaian, nilai tes, dan status kelulusan. Data aktif yang diverifikasi pada 23 September 2026 berjumlah **49 calon**.

### Generate dan uji lokal

```bash
# SUPABASE_ANON_KEY harus diisi dari environment lokal
npm run export:spmb
npm run db:migrate:spmb:local
npm run db:push:spmb:local
```

Verifikasi lokal atau remote:

```sql
SELECT COUNT(*) AS total,
       COUNT(DISTINCT id) AS unique_ids,
       SUM(CASE WHEN status = 'BELUM DIUJI' THEN 1 ELSE 0 END) AS belum_diuji
FROM spmb_students;
```

Target dari export 23 September: `total = 49`, `unique_ids = 49`, `belum_diuji = 49`.

### Push ke Cloudflare D1

```bash
npx wrangler login
npm run db:migrate:spmb:remote
npm run db:push:spmb:remote
```

Import remote belum dianggap selesai sebelum query verifikasi di atas menunjukkan target tersebut. Halaman SPMB React masih membaca dan menulis Supabase sampai adapter API Worker untuk `spmb_students` dibuat; migrasi ini menjaga data di D1 tanpa mengubah sumber aplikasi secara prematur.
