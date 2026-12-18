# 📌 PERBEDAAN SIPAKSA vs SIPELTA

> ⚠️ **PENTING:** SIPAKSA dan SIPELTA adalah **dua aplikasi yang BERBEDA dan terpisah**.  
> Jangan mencampurkan kode, data, atau konfigurasi keduanya.

> 📛 **SIPAKSA** = **Sistem Informasi Pembinaan Santri**  
> 🏫 **Pondok Pesantren IC At-Tauhid Bangka Belitung**

---

## 🟢 SIPAKSA — Sistem Informasi Pembinaan Santri

| Item | Keterangan |
|---|---|
| **Nama Lengkap** | SIPAKSA (Sistem Informasi Pembinaan Santri) |
| **Instansi** | Pondok Pesantren IC At-Tauhid Bangka Belitung |
| **Lokasi Folder** | `d:\DATA\PROJEK\icentre attauhid\` (root / folder utama) |
| **Teknologi** | React + TypeScript + Vite |
| **Styling** | Tailwind CSS |
| **Database** | **Firebase** (Firestore + Realtime Database) |
| **Autentikasi** | **Firebase Auth** |
| **Status** | ✅ **Proyek Utama — Aktif Dikembangkan** |
| **Deploy** | Firebase Hosting (`icentre-attauhid`) |

### Struktur Folder SIPAKSA
```
icentre attauhid/          ← ROOT SIPAKSA
├── src/
│   ├── pages/             ← Semua halaman React
│   ├── contexts/          ← AuthContext, dll
│   ├── components/        ← Komponen UI
│   ├── firebase-config.ts ← Konfigurasi Firebase
│   └── lib/
├── public/
├── firebase.json
├── firestore.rules
├── .firebaserc
├── .env                   ← API Key Firebase
├── package.json
└── vite.config.ts
```

### Daftar Halaman Utama SIPAKSA

| Halaman | File | Keterangan |
|---|---|---|
| Login | `LoginPage.tsx` | Login via Firebase Auth |
| Beranda | `HomePage.tsx` | Dashboard utama |
| Profil Staf | `ProfilePage.tsx` | Profil guru/admin — **ada NIY** |
| Profil Wali Santri | `OrtuProfilePage.tsx` | Profil wali — **tanpa NIY** |
| Dashboard Wali | `OrtuDashboardPage.tsx` | Khusus wali santri |
| Data Santri | `StudentDatabasePage.tsx` | Manajemen data santri |
| Halaqah | `HalaqahPage.tsx` | Data halaqah |
| Absensi | `AbsenPage.tsx` | Absensi santri |
| Pelanggaran | `PelanggaranPage.tsx` | Catatan pelanggaran |
| Bank Soal | `BankSoalPage.tsx` | Soal ujian |
| Hasil Ujian | `HasilUjianPage.tsx` | Hasil ujian santri |
| Sertifikat | `CertificatePage.tsx` | Sertifikat tahfizh |
| Ijazah | `IjazahPage.tsx` | Ijazah santri |
| Kurikulum | `CurriculumPage.tsx` | Kurikulum pembelajaran |
| Admin Panel | `AdminPanelPage.tsx` | Panel administrator |
| Manajemen User | `UserManagementPage.tsx` | Kelola akun pengguna |

### Sistem Role SIPAKSA

```
admin           → Akses penuh
kepala_sekolah  → Akses manajemen tingkat tinggi
guru            → Akses data santri & absensi
guru_tahfidz    → Akses data santri & absensi
petugas_monitor → Akses monitoring
wali_santri     → Hanya data anak sendiri (Read Only)
viewer          → Read-only
```

### Cara Menjalankan SIPAKSA

```bash
# Di folder: d:\DATA\PROJEK\icentre attauhid\
npm run dev       # Development
npm run build     # Build production
firebase deploy   # Deploy ke Firebase Hosting
```

---

## 🔵 SIPELTA — Sistem Penilaian Tahfizh

| Item | Keterangan |
|---|---|
| **Nama Lengkap** | SIPELTA (Sistem Penilaian Tahfizh) |
| **Lokasi Folder** | `d:\DATA\PROJEK\icentre attauhid\sipelta\` |
| **Teknologi** | HTML + CSS + JavaScript murni (Vanilla JS) |
| **Database** | **Supabase** (PostgreSQL) |
| **Autentikasi** | **Supabase Auth** |
| **Status** | 🔵 **Referensi saja — Dapat dihapus sewaktu-waktu** |

### Struktur Folder SIPELTA

```
sipelta/                   ← FOLDER SIPELTA (hanya referensi)
├── profil.html
├── dashboard.html
├── admin.html
├── login.html
├── AuthManager.js
├── SupabaseClient.js
├── config.js              ← Konfigurasi Supabase (BUKAN Firebase)
└── ...
```

### Tabel Database SIPELTA (Supabase — bukan Firebase)

```
examiners     → Data guru/penguji (NIY, jabatan, dll)
students      → Data santri
exam_results  → Hasil ujian
raport_data   → Data raport
kurikulum     → Kurikulum
```

---

## ⚡ Perbandingan Cepat

| Aspek | SIPAKSA | SIPELTA |
|---|---|---|
| **Tujuan** | Sistem informasi pondok pesantren lengkap | Sistem penilaian tahfizh |
| **Framework** | React + TypeScript | Vanilla HTML/JS |
| **Database** | **Firebase** | **Supabase** |
| **Auth** | Firebase Auth | Supabase Auth |
| **Status** | ✅ Aktif dikembangkan | 🔵 Referensi saja |
| **Folder** | Root (`icentre attauhid/`) | Subfolder (`sipelta/`) |
| **Deploy** | Firebase Hosting | Vercel / cPanel |
| **Config** | `.env`, `firebase.json` | `.env.local`, `config.js` |
| **Bahasa** | TypeScript + JSX | JavaScript + HTML |
| **Bisa dihapus?** | ❌ Tidak | ✅ Ya, kapan saja |

---

## 🚫 Yang TIDAK Boleh Dilakukan

1. ❌ Jangan gunakan `SupabaseClient.js` atau `config.js` SIPELTA di dalam SIPAKSA
2. ❌ Jangan gunakan `firebase-config.ts` SIPAKSA di dalam SIPELTA
3. ❌ Jangan edit file di folder `sipelta/` dengan asumsi itu akan mempengaruhi SIPAKSA
4. ❌ Jangan campurkan kode HTML murni SIPELTA ke dalam komponen React SIPAKSA
5. ❌ Jangan simpan data ke Supabase dari SIPAKSA — semua data SIPAKSA wajib ke **Firebase**
6. ❌ Jangan menyebut "Firebase" saat mengerjakan SIPELTA (pakai Supabase)
7. ❌ Jangan menyebut "Supabase" saat mengerjakan SIPAKSA (pakai Firebase)

---

## ✅ Panduan Kerja yang Benar

### Jika ingin menambah/mengubah fitur:
→ **Edit di `src/pages/` SIPAKSA** — bukan di folder `sipelta/`

### Jika ingin melihat referensi logika dari SIPELTA:
→ Buka file di `sipelta/` hanya untuk **membaca logikanya**,  
→ lalu **implementasikan ulang di SIPAKSA** menggunakan **Firebase**

### Jika ingin mengambil desain/tampilan dari SIPELTA:
→ Salin hanya HTML/CSS-nya sebagai referensi visual,  
→ konversi ke komponen React (`.tsx`),  
→ hubungkan ke **Firebase** (bukan Supabase)

### Alur data di SIPAKSA:
```
Firebase Auth  →  Autentikasi login/logout pengguna
Firestore      →  Data utama (profil users, settings, dll)
Realtime DB    →  Data real-time (santri, absensi, dll)
```

---

## 📋 Tabel Perbedaan Field Profil

| Field | ProfilePage (Staf) | OrtuProfilePage (Wali) |
|---|---|---|
| Nama Lengkap | ✅ | ✅ |
| No. HP | ✅ | ✅ |
| NIY | ✅ **Ada** | ❌ Tidak ada |
| Jabatan | ✅ (dropdown) | ❌ Tidak ada |
| Lembaga | ✅ (dropdown) | ❌ Tidak ada |
| Hubungan dengan Santri | ❌ | ✅ **Ada** |
| Email | ✅ Read-only | ✅ Read-only |
| Ganti Password | ✅ | ✅ |
| Daftar Santri Terhubung | ❌ | ✅ **Ada** |
| **Disimpan ke** | **Firebase** | **Firebase** |

---

## 📞 Dokumen Referensi Teknis SIPAKSA

| Dokumen | Lokasi |
|---|---|
| Sistem Role | `SIPAKSA_ROLE_SYSTEM.md` |
| Panduan Deployment | `PANDUAN_DEPLOYMENT_PTK.md` |
| Panduan Setup Firestore | `PANDUAN_SETUP_FIRESTORE_PTK.md` |
| Panduan Backup Firebase | `PANDUAN_BACKUP_FIREBASE_CONSOLE.md` |
| Panduan Auth | `PANDUAN_INTEGRASI_AUTH_PTK.md` |
| Security Rules | `FIREBASE_SECURITY_RULES_FIX.md` |

---

*Dokumen dibuat: 27 Juni 2026*  
*Terakhir diperbarui: 27 Juni 2026*
