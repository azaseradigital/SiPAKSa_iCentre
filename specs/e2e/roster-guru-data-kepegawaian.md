# E2E — Roster Guru Pindah ke Data Kepegawaian

- **Sumber kebutuhan:** Permintaan pengguna — "kerjakan opsi tuntas pindahkan
  roster ke data kepegawaian": tab Master Data dihapus dari Panel Admin,
  pengelolaan Guru (Roster) dipindahkan ke halaman Data Kepegawaian
  (`/staff-management`), dan sub-tab Pelanggaran yang duplikat ikut hilang
  (manajemen jenis pelanggaran tetap di tab Poin Pelanggaran).
- **Perilaku yang diuji:** Pengelolaan roster guru (tambah, edit, hapus,
  naik/turun urutan, bulk paste, cari) tersedia di Data Kepegawaian dan tetap
  menulis ke dokumen `roster` lewat `AdminDataService`; Panel Admin tidak lagi
  memiliki tab Master Data; URL lama `?tab=master` jatuh aman ke tab
  `Akun & Hak Akses`; tab Poin Pelanggaran tidak berubah.
- **Rekomendasi:** Recommended — pemindahan UI, penyimpanan data tidak berubah.
- **Status:** Failed (2026-12-19) — 10/11 lulus; Skenario 5 (hapus guru roster) gagal karena cacat produk.
- **Digantikan oleh:** `specs/e2e/roster-guru-satu-sumber.md` — pengelolaan
  roster kini satu sumber dari daftar staf D1 (tanpa tambah/edit/hapus/bulk
  paste sendiri); skenario tambah/edit/hapus/bulk paste di dokumen ini tidak
  berlaku lagi.

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (default port 8080) dengan sesi admin/super admin.
- Browser utama QA (Chrome/CDP atau browser-use).
- Catatan data: hindari meninggalkan data uji permanen di backend produksi.
  Jika `roster` menulis ke Worker produksi, gunakan satu entri uji sementara
  lalu hapus kembali setelah verifikasi; catat entri yang dibuat/dihapus.

## Skenario

1. **Kartu Roster Guru tampil di Data Kepegawaian**
   - Buka `/staff-management` sebagai admin.
   - Di bawah kartu "Daftar Staf yang Diotorisasi" tampil kartu "Roster Guru"
     dengan deskripsi, tombol "Bulk Paste" dan "Tambah Guru", kolom pencarian,
     serta tabel berkolom Urutan, Nama, Jabatan, Aksi.
   - Daftar berisi guru hasil gabungan dokumen `roster` dan staf yang
     diotorisasi, terurut berdasarkan `order`.
2. **Pencarian roster**
   - Ketik nama/jabatan guru di pencarian → baris tersaring; kata yang tidak
     cocok menampilkan pesan kosong netral "Tidak ada guru yang cocok dengan
     pencarian." tanpa error konsol.
3. **Tambah & edit guru roster**
   - Klik "Tambah Guru", isi Nama dan Jabatan, klik "Simpan".
   - Dialog tertutup, toast tidak error, dan baris baru muncul di urutan
     terakhir. Klik tombol Edit baris tersebut, ubah Jabatan, simpan → tampilan
     terbarui.
   - Nama kosong saat simpan → muncul toast validasi, data tidak tersimpan.
4. **Naik/turun urutan**
   - Gunakan dua baris uji yang dibuat lewat "Tambah Guru" / "Bulk Paste"
     (keduanya punya nilai urutan berbeda dan berada di bagian akhir daftar).
   - Klik panah naik pada baris terakhir → nilai urutan bertukar dengan baris
     tetangga dan daftar tersusun ulang; tombol panah nonaktif di baris
     pertama/terakhir. (Baris gabungan dari staf yang diotorisasi tanpa nilai
     urutan tampil "-" dan tidak dijadikan patokan pengujian urutan.)
5. **Hapus guru roster**
   - Klik tombol hapus pada baris uji roster → dialog konfirmasi muncul →
     setujui → baris hilang dari roster. (Baris yang berasal dari staf
     terotorisasi tetap tampil karena sumbernya `authorized_staff`.)
6. **Bulk Paste roster**
   - Klik "Bulk Paste", tempel satu baris format `Nama [TAB] Jabatan`,
     klik "Impor Sekarang" → dialog tertutup, toast "Impor Roster Berhasil",
     baris baru muncul di urutan akhir.
   - Tombol "Impor Sekarang" nonaktif saat textarea kosong.
7. **Tab Master Data hilang dari Panel Admin**
   - Buka `/admin-panel`. Navigasi tab (desktop dan drawer mobile) tidak lagi
     memuat "Master Data"; tab yang tersedia: Akun & Hak Akses, Muroqobah,
     Statistik, Template Kartu, Piket (PiSAH), Kajian & Dakwah, Akses Menu,
     Slides Kegiatan, Poin Pelanggaran, Pengaturan Absensi.
8. **URL lama `?tab=master` aman**
   - Buka `/admin-panel?tab=master` → tidak blank/error; tab yang aktif jatuh
     ke "Akun & Hak Akses".
9. **Regresi tab Poin Pelanggaran**
   - Buka `/admin-panel?tab=poin` → manajemen jenis pelanggaran tetap tampil
     dan dapat menambah/mengubah jenis pelanggaran seperti sebelumnya.
10. **Regresi Data Kepegawaian & konsumen roster**
    - Kartu "Kelola Staf" dan "Daftar Staf yang Diotorisasi" tetap berfungsi.
    - Halaman konsumen roster (mis. `/piket-weekend`, `/jadwal-piket`,
      `/piket-report`) terbuka tanpa error dan tetap memuat daftar guru.
11. **Kebersihan konsol**
    - Tidak ada `Runtime.exceptionThrown`, `console.error`, atau error jaringan
      tak terduga selama seluruh skenario.

## Bukti

### 2026-12-19 — Eksekusi `/e2e-tester`

- **Lingkungan:** dev lokal `http://localhost:8080` (Vite), Chrome CDP 9223,
  sesi admin `Azali Abdul Ghani` (SUPER ADMIN MTA). Panggilan tulis `/api/docs`
  mencapai Worker produksi `sipaksa.azaseradigital.workers.dev`.
- **Hasil keseluruhan:** Failed — 11 skenario wajib, 10 lulus, 1 gagal (Skenario 5), 0 blocked.
- **Artefak:** `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-roster-evidence.json`
  dan tangkapan layar `e2e-roster-01-kartu.png` s.d. `e2e-roster-12-konsumen-jadwal-piket.png`
  di folder yang sama.
- **Data uji sementara:** dibuat lewat UI saat E2E
  `NEW_1797643083781` ("E2E ROSTER A 1797643071608") dan
  `IM_1797643094109_0` ("E2E ROSTER B 1797643071608"); keduanya dihapus lewat
  `rtdbShim.remove` setelah pengujian dan diverifikasi `GET /api/docs/roster`
  tidak menyisakan baris uji (`remain: []`). Data roster asli tidak diubah.

1. **Kartu Roster Guru tampil di Data Kepegawaian** — Passed.
   `/staff-management`: kartu "Roster Guru" + deskripsi + tombol "Bulk Paste"
   dan "Tambah Guru" + pencarian + kolom Urutan/Nama/Jabatan/Aksi tampil;
   130 baris gabungan roster + staf otorisasi; kartu "Kelola Staf" dan
   "Daftar Staf yang Diotorisasi" tetap ada. Bukti: `e2e-roster-01-kartu.png`.
2. **Pencarian roster** — Passed. Kata tak cocok menampilkan pesan kosong
   netral "Tidak ada guru yang cocok dengan pencarian."; filter "Achmad"
   memberi 1 baris yang cocok; tanpa error konsol. Bukti: `e2e-roster-02-cari-kosong.png`.
3. **Tambah & edit guru roster** — Passed. Nama kosong → toast
   "Nama guru wajib diisi" dan dialog tetap terbuka; tambah baris A → dialog
   tertutup, baris `#131` muncul di urutan akhir; edit prefilled nama, ubah
   jabatan menjadi "Wali Kelas Uji" tersimpan dan tampil. Bukti:
   `e2e-roster-03-setelah-tambah.png`.
4. **Naik/turun urutan** — Passed. Sebelum: A index 130 `#131`, B index 131
   `#132`; panah naik nonaktif di baris pertama dan panah turun nonaktif di
   baris terakhir. Klik naik pada baris B → B index 130 `#131`, A index 131
   `#132`. Bukti: `e2e-roster-05-reorder.png`.
5. **Hapus guru roster** — **Failed.** Dialog konfirmasi muncul ("Hapus guru
   dari roster? / Data akan dihapus dari urutan roster dan tidak dapat
   dikembalikan. / Batal / Hapus"); setelah klik "Hapus", baris uji B tetap
   tampil di roster (`stillPresent: true`). Cacat produk: jalur hapus
   `GuruRosterManager.handleDeleteItem` →
   `AdminDataService.bulkUpdate({ 'roster/<id>': null })` →
   `rtdbShim.update` → `docsApi.update` mengirim PATCH berisi `{}` →
   Worker `mergeShallow(current, {})` menulis ulang dokumen yang sama, bukan
   menghapus. Perilaku sama sudah ada di `MasterDatabaseManager` lama sebelum
   dipindah. Bukti: `e2e-roster-06-konfirmasi-hapus.png`,
   `e2e-roster-07-setelah-hapus.png`; temuan lengkap di bagian Catatan Temuan.
6. **Bulk Paste roster** — Passed. Tombol "Impor Sekarang" nonaktif saat
   textarea kosong; setelah diisi 1 baris format Nama [TAB] Jabatan dan klik
   impor → dialog tertutup, toast "Impor Roster Berhasil", baris B muncul di
   urutan akhir `#132`. Bukti: `e2e-roster-04-bulk-paste.png`.
7. **Tab Master Data hilang dari Panel Admin** — Passed. Desktop dan drawer
   mobile "Menu Admin" menampilkan 10 tab (Akun & Hak Akses hingga Pengaturan
   Absensi), tanpa "Master Data". Bukti: `e2e-roster-08-admin-desktop.png`,
   `e2e-roster-09-admin-mobile-drawer.png`.
8. **URL lama `?tab=master` aman** — Passed. `/admin-panel?tab=master`
   menampilkan tepat 1 tab aktif dan panel "Akun Login & Hak Akses"; tidak
   blank/error; tidak ada teks Master Data. Bukti:
   `e2e-roster-10-admin-tab-master-fallback.png`.
9. **Regresi tab Poin Pelanggaran** — Passed. `/admin-panel?tab=poin` tetap
   memuat manajemen jenis pelanggaran ("Tambah Jenis Pelanggaran Baru", dll.).
   Bukti: `e2e-roster-11-admin-tab-poin.png`.
10. **Regresi Data Kepegawaian & konsumen roster** — Passed dengan catatan
    observasi. Ketiga halaman konsumen terbuka tanpa error boundary:
    `/jadwal-piket` menampilkan "145 penugasan · hari ini Sabtu · 28 tit…"
    dan memuat nama guru dari roster; `/piket-weekend` (406 karakter) dan
    `/piket` (873 karakter) menampilkan keadaan kosong berbasis jadwal hari
    ini ("Tidak ada jadwal untuk hari ini." / "Tidak ada piket terjadwal hari
    ini. Atur di menu Piket Guru agar muncul di sini.") karena Sabtu
    2026-12-19 tidak memiliki jadwal piket aktif di data, sehingga nama guru
    tidak muncul di halaman tersebut murni karena alasan data — bukan karena
    roster tidak terbaca (bukan error, tanpa error konsol). Bukti:
    `e2e-roster-12-konsumen-piket-weekend.png`,
    `e2e-roster-12-konsumen-piket-report.png`,
    `e2e-roster-12-konsumen-jadwal-piket.png`.
11. **Kebersihan konsol** — Passed. Tidak ada `Runtime.exceptionThrown`,
    `console.error`, atau error jaringan tak terduga selama seluruh skenario
    (`consoleErrors: []`).

### Catatan Temuan (2026-12-19)

- **Defect — hapus guru roster tidak menghapus (Skenario 5).**
  - Reproduksi: Data Kepegawaian → Roster Guru → klik ikon Hapus pada baris
    roster → dialog konfirmasi → klik "Hapus" → baris tetap ada setelah
    sinkronisasi.
  - Rantai penyebab: `src/components/admin/GuruRosterManager.tsx:128`
    memanggil `AdminDataService.bulkUpdate({ 'roster/<id>': null })` →
    `src/services/adminDataService.ts:444-446` → `src/services/d1/rtdbShim.ts:407`
    (`update` → `docsApi.update` dengan `resolved` berisi `null`) →
    `src/services/d1/docStore.ts` (`PATCH` dengan body `{}` atau `null` →
    `JSON.stringify(patch ?? {})`) → `cloudflare-worker/src/routes/app-docs.ts:264`
    (`mergeShallow(current ?? {}, body ?? {})`) menulis ulang dokumen lama;
    PATCH tidak menghapus dokumen. Perbaikan sebaiknya memakai jalur hapus
    sungguhan (`remove(ref(null, 'roster/<id>'))` / `docsApi.remove`) —
    rekomendasi `/bug`.
- **Catatan residual (bukan blocker):** baris roster yang berasal dari
  `authorized_staff` tanpa nilai `order` tampil "-", sehingga tombol
  naik/turun hanya bermakna untuk baris yang lahir dari dokumen roster
  (sesuai ruang lingkup UI sebelumnya).
