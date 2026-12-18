# Arsitektur Database SiPAKSa iCentre

## ⚠️ ATURAN UTAMA — WAJIB DIIKUTI SELALU

### SiPAKSa TIDAK menggunakan Firebase lagi.

Database utama adalah **Cloudflare D1** (SQLite), diakses melalui **Cloudflare Worker API** di:
```
https://sipaksa.azaseradigital.workers.dev
```

Setiap kali membuat perubahan kode, menyarankan solusi, atau menjawab pertanyaan tentang data — **jangan pernah menyebut atau menulis kode Firebase** (Firestore, RTDB, Firebase Storage, Firebase Auth) sebagai solusi atau target penyimpanan data.

---

## Stack Database yang Benar

| Komponen | Teknologi | Keterangan |
|---|---|---|
| Database utama | **Cloudflare D1** (SQLite) | Tabel: students, spmb_students, authorized_staff, dll. |
| API backend | **Cloudflare Worker** | `sipaksa.azaseradigital.workers.dev` |
| Deployment frontend | **Cloudflare Pages** | Project: `sipaksa-frontend` |
| SPMB (calon santri) | **Cloudflare D1** + **Supabase** (legacy fallback) | Primary: D1 |
| Source data eksternal | **Hijrah At-Tauhid API** | `app.hijrah-attauhid.or.id` |

---

## Cara Akses Data yang Benar

### Baca data santri
```
GET https://sipaksa.azaseradigital.workers.dev/api/students
GET https://sipaksa.azaseradigital.workers.dev/api/students/{id}
```

### Sync dari Hijrah
```
POST https://sipaksa.azaseradigital.workers.dev/api/sync/hijrah
Body: { "type": "spmb" | "students" | "staff" | "nis_only" | "all" }
```

- `spmb` → calon santri baru dari endpoint `/pendaftaran` Hijrah → tabel `spmb_students`
- `students` → santri aktif/lama dari endpoint `/siswa` Hijrah → tabel `students`
- `staff` → pegawai dari endpoint `/pegawai` Hijrah → tabel `authorized_staff`

---

## Catatan Penting Sinkronisasi Hijrah

- **Calon santri baru** → endpoint Hijrah `/api/v1/pendaftaran` → disimpan ke `spmb_students`
- **Santri aktif/lama** → endpoint Hijrah `/api/v1/siswa` → disimpan ke `students`
- Tombol sync di UI (`/add-student`) hanya memanggil `type: 'spmb'` — hanya tarik calon santri baru
- Untuk sync santri aktif/lama dari Hijrah: gunakan `type: 'students'`
- Kedua jalur ini **terpisah** dan **disengaja** — bukan bug

---

## File Konfigurasi Cloudflare

- Worker config: `cloudflare-worker/wrangler.toml`
- Worker source: `cloudflare-worker/src/`
- Deploy frontend: `npm run deploy` (= `tsc && vite build && wrangler pages deploy dist`)
- Deploy worker: dari folder `cloudflare-worker/`
