# SiPAKSa iCentre — Integration API v1 Documentation

Dokumentasi resmi API baca dan update untuk integrasi *backend-to-backend* aplikasi pihak ketiga (Hijrah At-Tauhid, Mesin Presensi, Sistem Keuangan, Bot Notifikasi, dll) dengan platform **SiPAKSa iCentre**.

---

## 1. Base URL & Protokol

```http
Production: https://sipaksa.azaseradigital.workers.dev/api
Custom Domain: https://app.icentresmart.my.id/api
```

- Protokol: **HTTPS only**
- Format data: **JSON** (`Content-Type: application/json`)
- Arsitektur: **RESTful**

---

## 2. Autentikasi & Keamanan

Setiap request ke endpoint terproteksi wajib menyertakan salah satu dari metode autentikasi berikut:

### Opsi A: Bearer Token (Firebase Auth Token)
```http
Authorization: Bearer <id_token>
```

### Opsi B: API Secret Key (Server-to-Server)
```http
x-api-key: <api_secret_key>
```

> [!WARNING]
> Jangan pernah mengekspos `api_secret_key` pada aplikasi client-side publik (browser, APK/aplikasi mobile, repositori git publik). Gunakan hanya pada server backend yang aman.

---

## 3. Scope Izin Akses

| Scope | Hak Akses | Deskripsi |
|---|---|---|
| `santri:read` | Read | Mengambil data santri, NIS, rombel kelas, dan wali |
| `santri:write` | Write | Menambah atau memperbarui biodata santri |
| `spmb:read` | Read | Mengambil data calon santri dan berkas pendaftaran |
| `spmb:milestone:update` | Write | Memperbarui tahapan status SPMB (Tes, Lulus, Tidak Lulus) |
| `ujian:read` | Read | Riwayat sesi ujian tahfizh santri dan bank soal |
| `ujian:write` | Write | Membuat sesi ujian baru atau input penilaian |
| `presensi:read` | Read | Membaca riwayat presensi santri, staf, dan piket |
| `pelanggaran:read` | Read | Catatan kedisiplinan dan sanksi santri |
| `raport:read` | Read | Mengambil data capaian raport tahfizh dan kurikulum |
| `kalender:read` | Read | Membaca agenda kegiatan dan kalender akademik |

---

## 4. Endpoint Utama

### A. Modul Santri & Siswa (`/api/students`)
- `GET /api/students` — Daftar santri aktif, lulus, keluar (filter: `search`, `lembaga`, `kelas`, `status`, `limit`, `offset`)
- `GET /api/students/{id}` — Detail santri berdasarkan ID
- `GET /api/students/nfc/{uid}` — Cari santri berdasarkan UID Kartu NFC
- `GET /api/students/phone/{no_hp}` — Cari santri berdasarkan nomor telepon orang tua
- `GET /api/students/summary/lembaga` — Rekapitulasi jumlah santri per lembaga (SDITA, SMPITA, SMAITA, MTA)

### B. Modul SPMB & Milestone (`/api/spmb`)
- `GET /api/spmb` — Daftar pendaftar calon santri baru SPMB
- `GET /api/spmb/{id}` — Detail pendaftar calon santri
- `POST /api/spmb/{id}/milestone` — Update status tahapan seleksi santri:
  ```json
  {
    "action": "tes", // pilihan: "tes" | "lulus" | "tidak_lulus"
    "catatan": "Lulus seleksi tes tahfidz juz 30"
  }
  ```

### C. Modul Akademik & Rombel (`/api/classrooms`, `/api/halaqah`)
- `GET /api/classrooms` — Daftar rombongan belajar (kelas)
- `GET /api/classrooms/{id}/members` — Daftar santri dalam kelas tersebut
- `GET /api/halaqah` — Daftar kelompok halaqah Al-Qur'an
- `GET /api/halaqah/{id}` — Detail halaqah dan anggotanya

### D. Modul Ujian Tahfizh & Bank Soal (`/api/sesi-ujian`, `/api/bank-soal`)
- `GET /api/sesi-ujian` — Riwayat sesi ujian tahfizh santri (filter: `santri_id`, `juz`, `status`, `limit`)
- `GET /api/sesi-ujian/{id}` — Detail sesi ujian, daftar soal, skor hafalan & tajwid
- `GET /api/bank-soal` — Bank soal Qur'an per juz, surah, dan tingkat kesulitan

### E. Modul Presensi & Kehadiran (`/api/attendance`)
- `GET /api/attendance/santri` — Riwayat absensi santri (filter: `student_id`, `lembaga`, `kelas`, `date`, `limit`)
- `GET /api/attendance/staff` — Riwayat presensi guru & staf
- `GET /api/attendance/piket` — Kehadiran tugas piket guru

### F. Modul Kedisiplinan (`/api/pelanggaran`, `/api/sanksi`)
- `GET /api/pelanggaran` — Catatan pelanggaran santri
- `GET /api/sanksi` — Status tindak lanjut sanksi kedisiplinan

### G. Modul Raport & Kalender (`/api/raport`, `/api/calendar`)
- `GET /api/raport/all` — Paket komprehensif pengaturan, kurikulum, dan data raport
- `GET /api/calendar` — Agenda kegiatan & kalender pendidikan (filter: `tp`, `cat`, `lembaga`)

---

## 5. Standar Format Respons

### Respons Berhasil (HTTP 200 / 201)
```json
{
  "ok": true,
  "total": 1,
  "data": { ... }
}
```

### Respons Gagal (HTTP 400 / 401 / 404 / 500)
```json
{
  "error": "Pesan deskripsi kesalahan"
}
```
