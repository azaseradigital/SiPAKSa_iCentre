# CHANGELOG_FIXES

Riwayat perbaikan bug terstruktur untuk project iCentre At Tauhid. Berlaku sebagai catatan akar masalah + verifikasi agar tidak terulang di sesi berikutnya.

**Cara baca:** grep gejala/komponen sebelum mulai fix:
```bash
grep -n -i "kalender|lembaga|seed|isAdmin" CHANGELOG_FIXES.md
grep -n "^### Fix #" CHANGELOG_FIXES.md | head -5
```

---

### Fix #13 — Kartu panitia yang sudah tercetak tidak dikenali pemindai absensi

| Field | Isi |
|---|---|
| **Tanggal** | 2026-12-12 |
| **File** | [src/utils/kegiatanPanitia.ts](src/utils/kegiatanPanitia.ts), [src/components/kegiatan/AbsensiTab.tsx](src/components/kegiatan/AbsensiTab.tsx), [src/pages/PanitiaKegiatanDetailPage.tsx](src/pages/PanitiaKegiatanDetailPage.tsx), [src/utils/kegiatanPanitia.check.ts](src/utils/kegiatanPanitia.check.ts), [specs/e2e/absensi-kartu-panitia.md](specs/e2e/absensi-kartu-panitia.md) |
| **Masalah** | Memindai kartu **panitia** di tab Absensi acara ditolak dengan pesan kartu tidak dikenali, padahal kartu sudah tercetak dan dibagikan. Kartu tidak boleh dicetak ulang, jadi perbaikan harus di sisi pemindai. |
| **Akar** | QR kartu panitia berisi `pnt_<uuid>` dan teks kartunya `PNT-XXXXXXXX` (hasil `kodePanitiaBadge`), tetapi `AbsensiTab` memakai resolver `cariPesertaScan` yang hanya mencari **peserta** (id → kode pendaftaran `WKP-DNNN` → nama persis). `AbsensiTab` juga tidak menerima daftar anggota panitia sama sekali, sehingga kedua bentuk identitas panitia selalu jatuh ke "tidak ditemukan". |
| **Fix** | 1. Tambah `cariKartuScan(input, peserta, pendaftaran, anggota)` di `kegiatanPanitia.ts`: urutan resolusi peserta dulu, lalu anggota panitia (id → `kodePanitiaBadge` `PNT-XXXXXXXX` → nama persis; nama/kode ganda ditolak sebagai `ganda`).<br>2. Panitia yang `peserta_id`-nya tertaut dicatat sebagai **peserta tertaut** itu (jenis `panitia`); panitia tanpa tautan dikenali lalu diberi toast peringatan `panitia_tanpa_tautan` **tanpa** menulis absensi.<br>3. `AbsensiTab` menerima prop `anggota` dari `PanitiaKegiatanDetailPage`; riwayat dan toast diberi penanda "Kartu panitia"; salinan dialog/judul pemindai menyebut peserta atau panitia. |
| **Verifikasi** | `npm run check:kegiatan-panitia` lolos dengan 11 cek baru (kode `PNT-` huruf kecil, QR panitia tertaut, panitia tanpa tautan via id/nama, peserta tertaut yang sudah dihapus, kode asing, nama ganda, prefiks `PNT-` kembar, input kosong). `npx tsc -p tsconfig.app.json --noEmit` tetap 674 error baseline (0 error di berkas yang diubah). Build produksi sukses ±59 detik. Bundel live memuat marker "Pindai kartu peserta atau panitia", "Kartu panitia:", `panitia_tanpa_tautan`, dan `PNT-1A2B3C4D`. E2E browser belum dijalankan (tanpa sesi login staf/kamera) — spec 8 skenario berstatus Pending. |
| **Pelajaran** | 1. Resolusi pemindaian harus mencakup **semua jenis kartu** yang beredar; menambah jenis kartu baru tanpa memperluas resolver akan gagal di lapangan meski QR-nya benar.<br>2. Absensi tetap berkunci `peserta_id` (tidak ada tabel absensi panitia), jadi panitia hanya bisa dicatat lewat tautan ke peserta — tawarkan tautkan dari tab Peserta, jangan membuat tabel baru.<br>3. Dengan `strictNullChecks=false`, union hasil pencarian tidak ter-narrow; setiap anggota union wajib mendeklarasikan properti opsional (`alasan?: undefined`, `jenis?: undefined`) agar akses properti lolos tsc. |
| **Log Keyword** | `scan kartu panitia`, `PNT-`, `pnt_`, `cariKartuScan`, `kodePanitiaBadge`, `panitia_tanpa_tautan`, `AbsensiTab`, `kegiatan_panitia_absensi`, `peserta_id` |
| **Deploy** | TAYANG 2026-12-12 — komit `1144896`, Pages `302a1654` (bundel `index-CGRo8buH-1797043763512.js`); Worker `173db656` dan migrasi tidak berubah. E2E browser Pending. |

---

### Fix #12 — Menu Manajemen Halaqah tidak tampil untuk Kepala Sekolah meski sudah dibuka di panel Akses Menu

| Field | Isi |
|---|---|
| **Tanggal** | 2026-12-03 |
| **File** | [src/lib/menuVisibility.ts](src/lib/menuVisibility.ts), [src/components/admin/MenuAccessManager.tsx](src/components/admin/MenuAccessManager.tsx) |
| **Masalah** | Akun `kepala_sekolah` tidak melihat / tidak bisa mengakses menu **Manajemen Halaqah** (`/manajemen-halaqah`) meski toggle di panel Akses Menu sudah "Bisa Akses". |
| **Akar** | Izin bawaan menu di `sidebarMenuConfig` adalah `permission: 'admin'`. Panel Akses Menu hanya mengatur rule dinamis D1 yang **hanya bisa menyembunyikan**, tidak bisa menambah hak di luar izin bawaan. Pengecualian kepsek/kesiswaan di `menuVisibility` sebelumnya hanya mencakup `/halaqah`, `/kelola-kelas`, `/generate-qr-santri` — belum `/manajemen-halaqah`. Mode Per Guru juga menampilkan "Bisa Akses" dari rule dinamis saja, sehingga admin terkecoh. |
| **Fix** | 1. Menambahkan `/manajemen-halaqah` ke pengecualian kepsek/kesiswaan di `isMenuItemVisible`.<br>2. Mode Per Guru di `MenuAccessManager` sekarang menghitung visibilitas sidebar sesungguhnya dan menampilkan badge oranye jika rule dinamis bilang boleh tapi izin bawaan tetap menyembunyikan. |
| **Verifikasi** | Pratinjau Sidebar sebagai role `kepala_sekolah` / akun kepsek menampilkan Manajemen Halaqah di grup Pusat Admin. Login sebagai kepsek → menu muncul. Menu admin lain tanpa pengecualian tetap tersembunyi bagi kepsek. |
| **Pelajaran** | Toggle hijau di panel Akses Menu ≠ jaminan tampil di sidebar. Selalu cek `permission` statis + pengecualian di `menuVisibility.ts`. Rule dinamis tidak menggantikan izin bawaan kecuali lewat whitelist `allowed_users`. |
| **Log Keyword** | `Manajemen Halaqah`, `kepala_sekolah`, `menuVisibility`, `permission admin`, `Akses Menu`, `/manajemen-halaqah` |

---

### Fix #11 — Penanganan Error Boundary "s is not iterable" pada Tab Akses Menu di Admin Panel

| Field | Isi |
|---|---|
| **Tanggal** | 2026-11-24 |
| **File** | [src/components/admin/MenuAccessManager.tsx](src/components/admin/MenuAccessManager.tsx), [src/hooks/useAuthorizedStaff.ts](src/hooks/useAuthorizedStaff.ts) |
| **Masalah** | Membuka tab "Akses Menu" di Admin Panel memicu crash Error Boundary dengan pesan: `s is not iterable`. |
| **Akar** | `MenuAccessManager.tsx` mendestrukturisasi `{ staffList }` dari hook `useAuthorizedStaff()`, padahal hook tersebut hanya mengembalikan `{ authorizedStaffList, authorizedEmails, loadingAuthorizedStaff, refetchAuthorizedStaff }`. Akibatnya `staffList` bernilai `undefined`, dan pemanggilan `[...staffList]` pada `useMemo` dievaluasi menjadi `[...undefined]` yang melempar error runtime `s is not iterable` (dalam berkas minified Vite). |
| **Fix** | 1. Menambahkan alias `staffList` dan `loading` pada `return` objek di [src/hooks/useAuthorizedStaff.ts](src/hooks/useAuthorizedStaff.ts) untuk kompatibilitas penuh.<br>2. Di [src/components/admin/MenuAccessManager.tsx](src/components/admin/MenuAccessManager.tsx), menggunakan `authorizedStaffList: staffList = []` dengan fallback array kosong.<br>3. Melindungi semua operasi spread dan loop seperti `[...(staffList || [])]`, filter, dan `allowed_roles`/`exclude_institutions` dengan defensive null/undefined checks. |
| **Verifikasi** | `npm run build` (`tsc && vite build`) sukses 100% tanpa error. |
| **Pelajaran** | Selalu sediakan fallback default `|| []` pada array props/state sebelum dilakukan spread `[...arr]`, dan pastikan hook mengembalikan nama properti yang konsisten atau alias yang lazim dipakai. |
| **Log Keyword** | `s is not iterable`, `MenuAccessManager`, `useAuthorizedStaff`, `staffList`, `Admin Panel Akses` |

---

### Fix #10 — Resiliensi Bank Soal & Riwayat Ujian Tahfizh saat Kuota D1 Throttled / Limit Exceeded

| Field | Isi |
|---|---|
| **Tanggal** | 2026-11-23 |
| **File** | [src/pages/BankSoalPage.tsx](src/pages/BankSoalPage.tsx) |
| **Masalah** | Tab **Bank Soal** dan **Riwayat** di menu Pelaksanaan Ujian Tahfizh menampilkan "0 ayat / 0 sesi" dan "Tidak ada data ditemukan." |
| **Akar** | Worker Cloudflare D1 mengalami pembatasan kuota baca harian (`D1_ERROR: Your account has exceeded D1's free tier daily row read limit. HTTP 500`). Akibatnya pemanggilan `bankSoalApi.list({ limit: 10000 })`, `/api/sesi-ujian?limit=500`, dan `/api/students?limit=5000` ditolak dengan error 500, dan frontend sebelumnya langsung mengosongkan state menjadi array kosong `[]` tanpa fallback lokal. |
| **Fix** | 1. Menambahkan multi-layer offline fallback: memanfaatkan data Mushaf Al-Qur'an lengkap (604 halaman JSON lokal di `public/mushaf/`) via `fetchJuzVersesFromMushaf` jika D1 API gagal/kosong.<br>2. Menyimpan dan membaca cache riwayat sesi ujian dan daftar santri di `localStorage` saat D1 error 500.<br>3. Mengurangi query limit ke batas aman.<br>4. Memuat ayat dinamis saat filter Juz dipilih (`ensureJuzInBankSoal`).<br>5. Menampilkan banner informatif saat kuota D1 gratis tercapai tanpa memutus fungsi ujian & penelusuran bank soal. |
| **Verifikasi** | Verifikasi query endpoint D1 secara live (terkonfirmasi error kuota 500). Verifikasi pembacaan file lokal `public/mushaf/page-001.json` sukses. `npm run build` sukses (1m 7s, 0 error). |
| **Pelajaran** | Query bank soal tidak boleh bergantung mutlak 100% pada D1 jarak jauh untuk teks ayat statis Al-Qur'an; gunakan data Mushaf lokal yang sudah tersedia di frontend sebagai sumber primer/cadangan tangguh. |
| **Log Keyword** | `bank_soal_quran`, `Bank Soal (0)`, `daily row read limit`, `Mushaf lokal`, `fetchJuzVersesFromMushaf` |

---

### Fix #9 — ID Santri Baru 3 Digit dan Otomatis

| Field | Isi |
|---|---|
| **Tanggal** | 2026-10-03 |
| **File** | [src/utils/idSantriGenerator.ts](src/utils/idSantriGenerator.ts), [src/services/globalStudentCache.ts](src/services/globalStudentCache.ts), [src/pages/AddStudentPage.tsx](src/pages/AddStudentPage.tsx), [src/pages/StudentDatabasePage.tsx](src/pages/StudentDatabasePage.tsx), [src/components/EditStudentDialog.tsx](src/components/EditStudentDialog.tsx), [cloudflare-worker/migrations/021_normalize_id_santri_3_digits.sql](cloudflare-worker/migrations/021_normalize_id_santri_3_digits.sql) |
| **Masalah** | ID baru masih memakai urutan 4 digit; tambah santri tunggal tidak mengisi `id_santri` atau primary key yang diwajibkan Worker; generate massal menghitung tiap ID dari daftar lama yang sama. |
| **Akar** | Generator belum dipanggil di jalur simpan santri baru dan nomor massal tidak menambahkan hasil sebelumnya ke sumber urutan berikutnya. |
| **Fix** | ID baru memakai urutan minimal 3 digit (`25.04.001`). Tambah tunggal dan impor santri baru otomatis mengisi ID D1 serta ID Santri; generator massal berjalan berurutan. ID lama standar 4 digit dengan nomor 001–999 dinormalisasi; format tahun khusus dan nilai nonstandar dibiarkan. Cache fallback Firebase juga menampilkan ID standar dalam 3 digit. |
| **Verifikasi** | Runtime assertions dan dry-run SQL lokal lulus. Backup D1 tabel `students` tersimpan di `%TEMP%` (976.557 byte). Preflight: 1.311 baris, 1.041 dapat dikonversi, 0 benturan target, 0 nomor >999, 3 format khusus. Pasca-migrasi: 1.041 ID tiga digit, 0 ID standar empat digit tersisa, 0 duplikasi; tiga format khusus tidak berubah. API produksi mengembalikan `25.04.001`; build dan deploy frontend sukses (exit code 0). |
| **Pelajaran** | ID sequential harus dihitung dari data eksisting ditambah hasil yang baru dialokasikan dalam batch; penulisan baru harus mengirim primary key yang diminta endpoint D1. |
| **Log Keyword** | `id_santri`, `25.04.001`, `generateNextIdSantri`, `AddStudentPage`, `bulk import`, `auto ID` |
| **Deploy** | `https://sipaksa-frontend.pages.dev` |

---

### Fix #8 — Batasi Portal Wali untuk Akun Wali Terverifikasi

| Field | Isi |
|---|---|
| **Tanggal** | 2026-10-03 |
| **File** | [src/pages/LoginPage.tsx](src/pages/LoginPage.tsx), [src/components/ProtectedRoute.tsx](src/components/ProtectedRoute.tsx), [src/App.tsx](src/App.tsx) |
| **Masalah** | Akun guru dapat diautentikasi dari tombol Google di portal wali dan rute dashboard/profil wali hanya memeriksa status login, bukan role wali. Placeholder login guru masih menyebut ID/NIS dan footer mengulang ajakan login Google. |
| **Akar** | Handler Google langsung mengarahkan akun staf ke `/home` tanpa membedakan konteks portal, sementara rute wali hanya dibungkus `ProtectedRoute` autentikasi umum. |
| **Fix** | Di portal wali, akun staf ditolak dan sesi Google dikeluarkan; role primer dan `roles[]` dinormalisasi agar alias staf ikut terdeteksi. Dashboard, profil, dan pedoman wali kini mensyaratkan role `ortu`. Login staf memakai label dan placeholder `Email Resmi`; panel Google duplikat di footer dihapus. |
| **Verifikasi** | Build dan deploy produksi sukses. Akses tanpa login ke `/ortu-dashboard` dialihkan ke `/login`; halaman guru live terverifikasi menampilkan `EMAIL RESMI`, placeholder `Email Resmi`, satu tombol Google, dan tautan bantuan. **Uji memilih akun Google guru di browser produksi masih menunggu uji pengguna.** |
| **Pelajaran** | Sembunyikan pilihan UI saja tidak cukup; alur autentikasi perlu menghormati konteks portal dan setiap rute privat perlu guard role yang sesuai. |
| **Log Keyword** | `portal wali`, `akun guru`, `Google sign-in`, `ProtectedRoute`, `ortu-dashboard`, `authorized domains` |
| **Deploy** | `https://sipaksa-frontend.pages.dev` |

---

### Fix #7 — Login Wali Santri dipindahkan ke Google + validasi ID Santri & Tanggal Lahir

| Field | Isi |
|---|---|
| **Tanggal** | 2026-10-03 |
| **File** | [src/services/googleAuthService.ts](src/services/googleAuthService.ts), [src/pages/LoginPage.tsx](src/pages/LoginPage.tsx), [src/services/accountService.ts](src/services/accountService.ts) |
| **Masalah** | Alur wali santri masih mengandalkan asumsi identitas lama berbasis NIK/HP serta validasi yang kurang eksplisit. Meskipun login Google sudah tersedia, mekanisme tautan akun santri belum sepenuhnya menempatkan ID Santri dan tanggal lahir sebagai kunci utama, sehingga ada peluang kebingungan saat user masuk dengan akun Google yang belum sesuai dengan data santri. |
| **Akar** | (a) backend dan UI lama menganggap NIK/HP adalah identitas login utama; (b) kode tautan santri mengecek value NIS/ID secara longgar tanpa prioritas ID Santri sebagai key utama; (c) pesan UI tetap membingungkan karena menampilkan format lama yang terkesan masih menggunakan NIK sebagai identitas utama. |
| **Fix** | (a) Memprioritaskan validasi Google parent terhadap `id_santri` lalu fallback ke `nis`/`nisn` agar sesuai data santri resmi; (b) memperjelas flow login wali santri di UI sebagai Google-first dengan catatan bahwa validasi utama adalah `ID Santri + Tanggal Lahir`; (c) tetap mempertahankan fallback kompatibilitas lama agar akun lama tidak rusak secara tiba-tiba. |
| **Verifikasi** | `cd "d:\DATA\PROJEK\SiPAKSa iCentre" && npm run build` dipanggil setelah perubahan. Build berjalan hingga tahap produksi dan selesai tanpa error TypeScript/Vite pada blok yang diubah. |
| **Pelajaran** | Identi tas login untuk wali santri sebaiknya berbasis akun Google yang sah, sementara mapping ke santri tetap di-otorisasi oleh data santri internal (`id_santri` + `tanggalLahir`) di backend/UI. Jangan menggunakan NIK/HP sebagai identitas aktif karena bersifat sensitif dan tidak cocok untuk akun login publik. |
| **Log Keyword** | `wali santri`, `google auth`, `id_santri`, `tanggalLahir`, `NIK`, `login`, `parent login`, `Google-first`, `verifyAndLinkStudent` |
| **Deploy** | PENDING live deployment; perubahan sudah diverifikasi melalui build lokal. |

---

### Fix #6 — Modul Supervisi Membaca dan Menulis ke Cloudflare D1

| Field | Isi |
|---|---|
| **Tanggal** | 2026-09-28 |
| **File** | [src/services/sipaksaApi.ts](src/services/sipaksaApi.ts), [src/services/generalSupervisionService.ts](src/services/generalSupervisionService.ts), [src/services/tahfidzSupervisionService.ts](src/services/tahfidzSupervisionService.ts), [cloudflare-worker/src/routes/supervision-data.ts](cloudflare-worker/src/routes/supervision-data.ts), [cloudflare-worker/migrations/016_tahfidz_supervision_data.sql](cloudflare-worker/migrations/016_tahfidz_supervision_data.sql), [cloudflare-worker/src/index.ts](cloudflare-worker/src/index.ts) |
| **Masalah** | Halaman daftar supervisi tahfidz terlihat kosong karena service membaca Firestore, sedangkan 4 evaluasi berada di D1. CRUD evaluasi serta lookup staf/santri dan data jadwal/template tahfidz juga masih langsung mengakses Firebase. |
| **Akar** | Migrasi backup hanya memindahkan data dan membuat API D1; service frontend untuk halaman supervisi belum dialihkan ke API tersebut. |
| **Fix** | Alihkan daftar/detail/simpan/edit/hapus evaluasi guru umum dan tahfidz ke Worker; lookup guru/santri memakai API D1 yang ada. Tambahkan tabel dan endpoint D1 untuk jadwal supervisi, jadwal tahunan, dan template pertanyaan. Firebase Auth tetap digunakan hanya untuk token autentikasi request yang memutasi data. |
| **Verifikasi** | Build root dan Worker dry-run lulus. Migration lokal dan remote berhasil. API produksi mengembalikan `4` record tahfidz; endpoint jadwal mengembalikan `0` (tidak ada backup lokal untuk data pendukung) dan template mengembalikan fallback default. D1 tetap berisi `15` evaluasi umum + `4` tahfidz. Worker version `268bbc7f-dbb2-4346-a452-43e95ace7816`; frontend Pages deploy selesai dan domain `https://icentresmart.my.id` berhasil dibaca. |
| **Batas Scope** | Audit seluruh `src` masih menemukan sekitar 101 referensi Firebase database di 30 file lain. Jadi migrasi semua database aplikasi ke Cloudflare **belum selesai**; entry ini hanya memverifikasi modul supervisi. Data jadwal/template lama tidak ditemukan dalam backup sehingga tabel D1 pendukung dimulai kosong. |
| **Log Keyword** | `supervision`, `Firestore`, `Cloudflare D1`, `tahfidz-supervisions`, `tahfidz-supervision-schedules`, `tahfidz annual schedules`, `template`, `101 Firebase references` |
| **Deploy** | Worker dan frontend Pages terdeploy pada 2026-09-28. |

---

### Fix #5 — Restore Supervisi ke D1 Gagal karena Payload Foto Terlalu Besar

| Field | Isi |
|---|---|
| **Tanggal** | 2026-09-28 |
| **File** | [cloudflare-worker/scripts/import-supervisions.cjs](cloudflare-worker/scripts/import-supervisions.cjs) |
| **Masalah** | Restore backup supervisi berhenti dengan `SQLITE_TOOBIG`; data belum masuk ke D1. |
| **Akar** | Tiap dokumen membawa foto dokumentasi sebagai string gambar tertanam hingga ratusan KB. Memecah file ke beberapa batch saja tidak mengatasi batas ukuran satu statement D1. |
| **Fix** | Import menyimpan metadata supervisi dan seluruh array rubric/interview, mempertahankan satu foto bila berupa URL biasa, mengosongkan string/data URL gambar besar, lalu mengirim SQL dalam batch lima statement. Mode dry-run menampilkan ukuran statement terbesar. |
| **Verifikasi** | Restore remote selesai: 15 record `general_supervisions` dengan 603 item rubric dan 4 record `tahfidz_supervisions` dengan 188 item rubric. Query D1 mengonfirmasi jumlah record dan item. Ukuran statement terbesar 13.420 byte. Foto tertanam besar tidak dipulihkan; record supervisi, metadata, dan item lengkap tersedia. |
| **Pelajaran** | Batching hanya membatasi ukuran berkas/batch; setiap row juga perlu diperiksa terhadap batas ukuran SQL, terutama saat backup menyertakan data media inline. |
| **Log Keyword** | `supervision`, `SQLITE_TOOBIG`, `D1`, `documentation_photos`, `import-supervisions`, `15 general`, `4 tahfidz` |
| **Deploy** | Worker terdeploy ke `https://sipaksa.azaseradigital.workers.dev` pada 2026-09-28, version `63c773d9-400b-43bd-af2e-b12f247962e0`; `/api/health` merespons `ok: true`, environment `production`. Frontend Pages terdeploy ke `https://4c8c77eb.sipaksa-frontend.pages.dev` dan diverifikasi HTTP `200` dengan title SiPAKSa. |

---

### Fix #4 — Persiapan Migrasi Data SPMB ke Cloudflare D1

| Field | Isi |
|---|---|
| **Tanggal** | 2026-09-23 |
| **File** | [cloudflare-worker/migrations/004_spmb_students.sql](cloudflare-worker/migrations/004_spmb_students.sql), [cloudflare-worker/scripts/export-spmb-from-supabase.js](cloudflare-worker/scripts/export-spmb-from-supabase.js), [cloudflare-worker/scripts/insert-spmb-students.sql](cloudflare-worker/scripts/insert-spmb-students.sql), [cloudflare-worker/package.json](cloudflare-worker/package.json), [cloudflare-worker/DEPLOY.md](cloudflare-worker/DEPLOY.md) |
| **Masalah** | Data SPMB masih berada di Supabase dan belum memiliki tabel tujuan di Cloudflare D1. Backup lama berisi 271 record, sedangkan sumber Supabase aktif awalnya hanya berisi 33 record dari total 49 pendaftar Hijrah. |
| **Akar** | SPMB memakai model data khusus dengan objek `data`, penilaian anak/orang tua, nilai tes, dan status kelulusan; model ini tidak cocok dimasukkan langsung ke tabel `students` operasional atau `sesi_ujian`. |
| **Fix** | Menambah tabel `spmb_students`, exporter Supabase → SQL, command migrasi/push lokal dan remote, serta dokumentasi target verifikasi. |
| **Verifikasi** | Mode `npm run sync:hijrah:pull` mengambil 49 pendaftar, menambah 16 record dan memperbarui 33 record di Supabase. Verifikasi Supabase: `49` total, seluruhnya `BELUM DIUJI`. Export dan import D1 lokal berhasil: `total=49`, `unique_ids=49`, `belum_diuji=49`. Polling halaman SPMB 60 detik dan `npx tsc --noEmit` berhasil tanpa error. |
| **Status** | Data aktif sudah masuk Supabase dan D1 lokal. Remote D1 **PENDING** sampai login Wrangler aktif; halaman React tetap memakai Supabase dengan refresh otomatis 60 detik. |
| **Log Keyword** | `SPMB`, `spmb_students`, `export-spmb-from-supabase`, `sync:hijrah:pull`, `Supabase`, `Cloudflare D1`, `49 calon`, `BELUM DIUJI`, `polling 60 detik` |

---

### Fix #3 — Firebase Cost Optimization: listener non-live dipindahkan ke one-time fetch + guard mounted-state

| Field | Isi |
|---|---|
| **Tanggal** | 2026-09-21 |
| **File** | [src/pages/OrtuProfilePage.tsx](src/pages/OrtuProfilePage.tsx), [src/pages/OrtuDashboardPage.tsx](src/pages/OrtuDashboardPage.tsx), [src/pages/LeaderboardTvPage.tsx](src/pages/LeaderboardTvPage.tsx), [src/pages/TugasLiburanPage.tsx](src/pages/TugasLiburanPage.tsx), [src/pages/DashboardPage.tsx](src/pages/DashboardPage.tsx), [src/pages/ArsipUjianPage.tsx](src/pages/ArsipUjianPage.tsx), [src/hooks/useFirebaseOptimized.ts](src/hooks/useFirebaseOptimized.ts), [src/services/cacheService.ts](src/services/cacheService.ts), [src/utils/paginationHelper.ts](src/utils/paginationHelper.ts) |
| **Masalah** | Penggunaan RTDB `onValue` berlebihan pada halaman yang tidak butuh update real-time, misalnya profil orang tua, dashboard ringkasan, arsip, tugas liburan, dan leaderboard. Hal ini meningkatkan bandwidth RTDB dan biaya tanpa manfaat fungsional. |
| **Akar** | (a) beberapa halaman memakai listener permanen untuk data yang diakses sekali atau saat buka halaman saja; (b) banyak query data besar (`students`, `holiday_tasks`, `users`, `sesi_ujian`) dipasang sebagai listener daripada `get()`; (c) saat data dipanggil satu kali, pola listener mengaktifkan subscription terus-menerus dan membuat banyak traffic. |
| **Fix** | (a) Mengganti listener non-live yang bersifat satu-shot menjadi `get(ref(...))` dari RTDB; (b) menjaga agar hanya fitur benar-benar live yang tetap memakai `onValue`; (c) menambahkan TTL cache dan helper paginasi untuk menurunkan beban ulang data besar; (d) menjaga mounted guard untuk `useEffect` agar state tidak update setelah unmount. |
| **Verifikasi** | (1) `npm run build` di root project → berhasil menyelesaikan build production. (2) Output akhir menampilkan `✓ built in 1m 20s`. (3) Tidak ada error TypeScript/Vite pada blok yang diubah. |
| **Pelajaran** | Data yang hanya dibuka saat render halaman, saat login, atau saat pilih filter harus memakai fetch satu kali, bukan listener permanen. Listener hanya layak dipakai untuk data yang benar-benar berubah real-time seperti presensi live, monitoring, atau live stream. |
| **Log Keyword** | `firebase cost optimization`, `onValue`, `get(ref`, `useFirebaseOptimized`, `cacheService`, `paginationHelper`, `one-time fetch`, `mounted guard`, `OrtuProfilePage` |
| **Deploy** | VERIFIED via local build; warning Vite tentang chunk size dan baseline mapping adalah non-blocking dan bukan error build. |

---

### Fix #2 — Kas Santri: Tab Dompet Slow / Tidak Bisa Diklik (NFC Scanner Restart Loop)

| Field | Isi |
|---|---|
| **Tanggal** | 2026-07-29 |
| **File** | [src/pages/KasSantriPage.tsx](src/pages/KasSantriPage.tsx) |
| **Masalah** | Tab "Dompet Santri" lambat merespon bahkan tidak bisa diklik. Scanner NFC restart berulang kali saat tab berganti, menyebabkan browser lag/freeze. |
| **Akar** | (a) `handleNfcTap` menggunakan `students`, `nfcUidMap`, `toast` sebagai dependency useCallback → setiap data santri berubah (fetch baru), callback di-invoke ulang → `useNfcScanner` menerima callback baru → useEffect di hook restart scanner (stop → start ulang). (b) Auto-start scanner useEffect bergantung pada `[isNfcScanning, nfcMode, startNfcScan]` → restart loop karena `startNfcScan` berubah tiap callback ganti. (c) Tab click handler dibuat inline di JSX → TabButton memo invalid setiap render → re-render seluruh tab bar. |
| **Fix** | (a) Stabilkan `handleNfcTap` dengan `useRef` untuk `students`, `nfcUidMap`, `toast`, `activeTab` — callback sekarang stabil (empty deps array). (b) Auto-start scanner gunakan flag `hasStartedRef` & `prevSupportedRef` agar hanya start sekali saat mounted dan mode supported, stop sekali saat unsupported. (c) Stabilkan tab handlers pakai `useMemo` (`handleWalletClick`, dll) agar referential equality tetap stabil. (d) Perbaiki key list siswa di wallet tab jadi `${stId}-${wallet.saldoUtama}` agar React.memo pada row bisa bekerja optimal. |
| **Verifikasi** | (1) `npx tsc --noEmit -p tsconfig.app.json` → 0 error baru, tetap 292 (2 pre-existing di KasSantriPage:144 `user` property & :435 `institution` property — keduanya pre-existing). (2) Buka halaman `/kas` → klik tab "Dompet Santri" → harus responsif instan tanpa delay. (3) NFC scanner harus tetap berjalan setelah switch tab (tidak mati/hidup berulang). (4) Klik tab POS, Tabungan, Mutasi → harus lancar tanpa lag. |
| **Pelajaran** | useCallback dengan dependencies yang sering berubah (data array, map) adalah penyebab umum "stuttering" di React. Solusi: gunakan ref untuk nilai dinamis, stabilkan callback, hanya trigger re-subscribe saat benar-benar perlu. Pattern yang sama berlaku untuk hook yang menerima callback eksternal (NFC, WebSocket, SSE). |
| **Log Keyword** | `kas_santri`, `dompet`, `NFC`, `scanner`, `restart`, `useCallback`, `useRef`, `useMemo`, `handleNfcTap`, `useNfcScanner`, `isNfcScanning`, `startNfcScan` |
| **Deploy** | PENDING verifikasi end-to-end. Commit: `fix(kas): stabilkan NFC scanner & tab handlers di KasSantriPage` |

---

### Fix #1 — Kalender Pendidikan: Filter Lembaga Missing + UX Seed Aman + Konsistensi isAdmin

| Field | Isi |
|---|---|
| **Tanggal** | 2026-07-29 |
| **File** | [src/pages/KalenderPage.tsx](src/pages/KalenderPage.tsx) |
| **Masalah** | 3 isu teridentifikasi: (a) Tab **Kalender Pendidikan** tidak punya UI filter Lembaga sama sekali — field `lembaga` di `AcademicEvent` & form di-save ke RTDB tapi diabaikan saat render, sehingga wali SD tidak bisa menyaring agenda pesantren yang hanya untuk SMA; (b) Konfirmasi seed "Muat Ulang Kaldik" hanya teks generik tanpa menyebut jumlah existing, admin baru bingung bedanya "load pertama" vs "replace semua"; (c) `isAdmin` tidak mengecek `roles[]`/`positions[]` dari `useAuth()`, inkonsisten dengan pola authoritative di [src/components/AppSidebar.tsx](src/components/AppSidebar.tsx) — risiko user tertentu punya hak edit di menu lain tapi tidak bisa edit KalenderPage. |
| **Akar** | (a) Pembuat awal fokus ke weekly schedule (yang sudah ada UI Lembaga), lalu tambah tab Academic tapi lupa replikasi pola filter lembaga ke sana. (b) Inline `window.confirm('Apakah Anda yakin…')` tanpa informasi jumlah existing, ditambah tidak ada toast before/after. (c) `useAuth()` punya 4 sumber role/position (`role`, `position`, `roles[]`, `positions[]`) tapi tiap page mendefinisikan `isAdmin` inline dan sering hanya cek 1-2 dari 4 — `KalenderPage` versi lama hanya cek `role` (single string) + `posLower.includes()` substring; `AppSidebar` lebih lengkap termasuk `roles.includes()` & `positions.includes()`. Tidak ada helper `usePermissions()` terpusat. |
| **Fix** | (a) Tambah `academicLembagaFilter` state + `filteredAcademicEvents` `useMemo` dengan logika paralel weekly (`lembaga='all'` lolos untuk semua filter, spesifik harus match atau ada di list koma-separated). Tambah Select Lembaga di Academic filter bar dengan opsi `all/SDITA/SMPITA/SMAITA/MTA`. Auto-detect ortu di-extend agar menyetel juga filter Academic. Ganti 3 penggunaan `academicEvents` di `renderAcademicCalendar()` (baris 1070, 1146, 1266) ke `filteredAcademicEvents`. (b) `handleSeedPresets` & `handleSeedAcademicPresets` dipecah: jika `existingCount > 0`, tampilkan `⚠️ PERHATIAN: MENIMPA N kegiatan…` + jumlah; jika kosong, pesan berbeda. Toast sukses menyebut before/after: `"Berhasil memuat X (sebelumnya Y)"`. (c) Destrukturisasi `roles = []`, `positions = []` dari `useAuth()`, tambah cek `rolesLower.includes()` & `positionsLower.includes()` di `isAdmin` untuk menyelaraskan dengan pola `AppSidebar` — tanpa menghilangkan role-string check existing (kepala_sekolah, kesiswaan, tu). |
| **Verifikasi** | `npx tsc --noEmit -p tsconfig.app.json` → total 229 error di project, **0 error baru** dari perubahan Fix #1. Hanya 1 error pre-existing di KalenderPage.tsx:2054 (`formCat` typeconflict `'admin'` di Select) yang sudah ada sebelum fix ini dan di luar scope. Manual smoke test (perlu dijalankan sebelum dianggap sepenuhnya terverifikasi): login admin → buka `/kalender` → tab Academic → dropdown Lembaga baru muncul di samping TP selector → pilih `SDITA` → preset全校 (lembaga=`'all'`) tetap tampil, agenda admin-created `lembaga='SMAITA'` tersembunyi. Klik "Muat Ulang Kaldik" dengan data kosong vs dengan data existing → pesan `window.confirm` berbeda. Login ortu → lembaga filter auto-set sesuai lembaga anak di kedua tab. |
| **Pelajaran** | (1) Saat menambah tab/fitur baru yang paralel dengan fitur existing, **replikasi SEMUA pola filter + state + UX** — bukan hanya data shape. Field di interface ≠ field dipakai di render. (2) Inline `window.confirm` untuk aksi destruktif harus informatif: tampilkan jumlah existing agar admin tidak salah klik. (3) Definisi role-check di project ini **tidak konsisten lintas halaman** (3 varian berbeda ditemukan) — solusi jangka panjang: ekstrak `usePermissions()` ke `src/hooks/usePermissions.ts` atau `src/lib/auth.ts`. Di luar scope Fix #1. |
| **Log Keyword** | `kalender`, `lembaga`, `academic_calendar_events`, `isAdmin`, `isAdmin roles[]`, `useAuth positions`, `Muat Ulang Kaldik`, `handleSeedPresets`, `handleSeedAcademicPresets`, `filteredAcademicEvents`, `academicLembagaFilter`, `KalenderPage`, `academicEvents lembaga='all'` |
| **Deploy** | PENDING verifikasi end-to-end via skill `run` atau local dev server. Setelah lulus verifikasi, commit dengan pesan: `fix(kalender): tambah filter lembaga di academic + perbaiki UX seed + selaraskan isAdmin` |

---

**Catatan maintenance:**エントリ baru SELALU ditambahkan di paling ATAS file ini (terbaru → terlama). Hanya tulis setelah terverifikasi; jika masih dugaan, tandai `PENDING verifikasi`. Catat juga kesalahan sendiri: jika Fix #1 menimbulkan regresi, buat entri baru `#1a` yang menyebutnya.
