# E2E — Deny List Per Guru di Akses Menu

- **Sumber kebutuhan:** Permintaan pengguna — switch Per Guru pada Admin Control →
  Akses Menu harus bisa **mencabut** akses menu (dan petugas absensi Panitia
  Kegiatan) untuk guru tertentu, meskipun role/menu terbuka untuk semua.
- **Perilaku yang diuji:** `menu_permissions.denied_users` menang atas
  `allowed_roles` (termasuk `all`), `exclude_institutions`, dan `allowed_users`.
  Super Admin kebal. Deny mencabut menu di sidebar, menolak URL langsung, dan
  mencabut hak petugas Pindai QR Panitia Kegiatan.
- **Rekomendasi:** Required — menyangkut otorisasi, visibilitas menu, dan
  penulisan data kehadiran.
- **Status:** **Passed (2026-12-13)** — 7 dari 7 skenario lolos di stack lokal
  (Worker + D1 lokal, Vite 5173, Chrome CDP dengan sesi Google). Tidak ada
  penulisan ke produksi. Temuan non-blokir dicatat di bagian Akhir.

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200, proxy `/api` ke Worker).
- Worker + D1 dengan migrasi `083_menu_permissions_denied_users.sql` diterapkan
  (atau lazy `ALTER` lewat panel Akses Menu).
- Akun uji:
  - Admin/Super Admin — membuka Admin Control → Akses Menu.
  - Guru A — role `guru`, akan dicabut dari menu tertentu (punya akun/email).
  - Guru B — role `guru`, petugas absensi terpilih.
- Minimal 1 menu dengan `allowed_roles = ['all']` (mis. `/home`) dan 1 acara
  `kegiatan_panitia`.

## Skenario

1. **Cabut akses menu yang terbuka untuk semua (role `all`)**
   - Admin → Akses Menu → Per Guru → pilih Guru A.
   - Pada baris menu role `all` (mis. Beranda `/home`), switch awal ON berlabel
     "Otomatis".
   - Matikan switch → label berubah "Dicabut", badge merah "Akses dicabut",
     tombol Simpan muncul. Simpan.
   - Reload panel → status tetap "Dicabut".

2. **Guru A benar-benar kehilangan menu**
   - Login Guru A → menu tersebut hilang dari sidebar.
   - Buka URL langsung (mis. `/hasil-ujian` yang dicabut) → dialihkan ke `/home`.
   - Bila yang dicabut adalah `/home`, Guru A melihat layar "Akses menu dicabut"
     (bukan redirect berputar).

3. **Kembalikan akses**
   - Admin menyalakan lagi switch → deny dihapus; label kembali "Otomatis"
     (atau "Khusus" bila semula tidak terbuka dari role). Simpan.
   - Login ulang Guru A → menu tampil kembali.

4. **Deny menang atas whitelist**
   - Pada menu yang sama, pastikan Guru A sempat ada di whitelist
     (`allowed_users`).
   - Cabut lewat switch → guru tetap tidak melihat menu dan URL langsung ditolak.

5. **Cabut petugas absensi Panitia Kegiatan**
   - Admin → Per Guru → Guru B → baris `/kegiatan-panitia` berlabel "Petugas".
   - Matikan switch → label "Bukan petugas" (whitelist dihapus).
   - Sebagai Admin, cara kedua: pertahankan Guru B di whitelist lalu cabut menu
     `/kegiatan-panitia` (deny) → login Guru B: tombol "Pindai QR" tidak tampil;
     `PUT /api/kegiatan-panitia/{id}/absensi` dengan token Guru B → `403`.

6. **Super Admin tidak bisa dicabut**
   - Pilih akun ber-role `super_admin` di Per Guru; switch pada semua menu
     nonaktif (disabled) dengan tooltip "Super Admin selalu bisa…".
   - Bila `denied_users` berisi email Super Admin (data lama/uji langsung),
     sidebar dan URL tetap dapat diakses.

7. **Simpan Per Menu tidak menghapus deny**
   - Di mode Per Menu, ubah role/kecualian institusi pada menu yang punya deny,
     lalu Simpan.
   - Login guru yang dicabut → tetap tanpa akses (deny tidak tertimpa), dan
     catatan "N guru dicabut aksesnya" tampil di panel Per Menu.

## Bukti

### 2026-12-13 — Eksekusi penuh di stack lokal: Passed (7/7)

**Lingkungan eksekusi**

- Worker lokal: `npx wrangler dev --local --port 8787 --ip 127.0.0.1`
  (wrangler 4.168.0) memakai D1 lokal `cloudflare-worker/.wrangler/state`.
- Frontend: Vite `http://localhost:5173` dengan
  `VITE_SIPAKSA_API_URL=http://127.0.0.1:8787`.
- Browser: Chrome dengan `--remote-debugging-port=9223` (profil temp), sesi
  Google `ponpesic.attauhid@gmail.com` (uid `3G4fAXFMq9coP246huv9XWeSif12`).
  Otomasi lewat CDP murni (tanpa Playwright) karena browser dalam aplikasi
  tidak stabil saat popup OAuth menutup.
- Identitas login hanya satu. Kebutuhan "Guru A/Guru B" dipenuhi dengan:
  - Guru sintetis lokal `e2e-guru-lokal` ("Guru Uji Lokal",
    `e2e.guru@sipaksa-e2e.test`, role `guru`, MTA) untuk sisi switch panel.
  - Untuk skenario yang butuh **login sebagai guru**, role akun login diubah
    sementara menjadi `guru` di **dua** baris D1 lokal (`authorized_staff` dan
    `users` termasuk `raw_json.roles/positions`), lalu dipulihkan. Semua
    perubahan hanya di D1 lokal.

**1. Cabut akses menu role `all` — Passed**

- Per Guru → pilih "Guru Uji Lokal" → matikan switch Beranda.
- Hasil: baris menampilkan "• belum disimpan", badge "Akses dicabut", label
  "Dicabut", tombol Simpan aktif. Setelah Simpan, `GET
  /api/menu-permissions` menunjukkan `/home`
  `denied_users=["e2e.guru@sipaksa-e2e.test"]`, `updated_by=ponpesic.attauhid@gmail.com`.
- Setelah reload penuh panel, status tetap "Akses dicabut"/"Dicabut".
- Bukti: `e2e-skenario1-dicabut-dirty.png`,
  `e2e-skenario1-persist-setelah-reload.png` (folder
  `C:\Users\Asus\AppData\Local\Temp\`).

**2. Guru benar-benar kehilangan menu — Passed**

- Dengan role login `guru` dan `/home` di-deny: buka `/home` → halaman
  "Akses menu dicabut" (bukan redirect berputar): teks "Akses Anda ke halaman
  ini sedang dicabut oleh Admin…".
- Sidebar netral (`/kalender`): grup Utama tidak memuat Beranda; grup Akademik &
  Halaqah memuat Ujian Tahfizh/Bank Soal/Jadwal/Arsip tetapi **bukan** Hasil
  Ujian; grup Kegiatan & Acara tetap memuat Panitia Kegiatan (kontrol positif).
- URL langsung `/hasil-ujian` (di-deny) → `location.pathname` menjadi `/home`.
  Setelah `/home` dipulihkan, redirect mendarat di Beranda yang dirender normal
  tanpa layar blokir.
- Bukti: `e2e-skenario2-block-screen.png`, `e2e-skenario2-sidebar-guru.png`,
  `e2e-skenario2-sidebar-guru-2.png`, `e2e-skenario2-akademik-guru.png`,
  `e2e-skenario2-redirect-bersih.png`.

**3. Kembalikan akses — Passed**

- Nyalakan kembali switch Beranda untuk "Guru Uji Lokal" → label kembali
  "Otomatis" ("terbuka dari role / institusi"), Simpan.
  `GET /api/menu-permissions` `/home` → `denied_users=[]`.
- Sisi login: dengan role `admin` (agar switch akun sendiri tidak terkunci),
  switch Beranda dinyalakan → deny diri sendiri terhapus; setelah role
  dikembalikan ke `guru` dan reload, Beranda tampil lagi di sidebar dan halaman
  dirender normal.
- Bukti: `e2e-skenario3-dinyalakan.png`,
  `e2e-skenario3-guru-beranda-kembali.png`.

**4. Deny menang atas whitelist — Passed**

- `/hasil-ujian` di-set `allowed_users` = `denied_users` =
  `["ponpesic.attauhid@gmail.com","e2e.guru@sipaksa-e2e.test"]`.
- Panel Per Guru menampilkan baris "SiPelta - Hasil Ujian | Akses dicabut |
  /hasil-ujian | Dicabut" meski guru ada di whitelist; sebagai `guru`, URL
  langsung `/hasil-ujian` dialihkan ke `/home`.
- Bukti: `e2e-skenario4-hasil-ujian-dicabut.png`,
  `e2e-skenario4-url-hasil-ujian-ditolak.png`.
  Kartu Per Menu juga menampilkan chip whitelist (Admin Uji Lokal, Guru Uji
  Lokal) **dan** catatan "2 guru dicabut aksesnya" pada menu yang sama:
  `e2e-skenario7-permenu.png`.

**5. Cabut petugas absensi Panitia Kegiatan — Passed (positif & negatif)**

- Positif: `/kegiatan-panitia allowed_users=[self]` → `GET
  /api/kegiatan-panitia` `access.canAbsen=true`; tab Absensi menampilkan
  "Pindai QR" dan "Tandai … hadir". `PUT
  /api/kegiatan-panitia/uji-ruang-lokal/absensi` → `200`
  `{"count":1,"duplikat":false,"sesi":"pagi","waktu":"23:34"}`.
- Negatif (deny menang atas whitelist): whitelist tetap berisi email yang sama,
  lalu `denied_users` diisi email tersebut.
  - `GET /api/kegiatan-panitia` → `access.canAbsen=false`.
  - Tab Absensi tetap dapat dibuka, tetapi tombol "Pindai QR" **tidak** dirender.
  - `PUT /api/kegiatan-panitia/uji-ruang-lokal/absensi` dengan token akun →
    `403` `{"ok":false,"error":"Forbidden: Tidak berhak mencatat absensi acara
    ini","code":403}`.
- Bukti: `e2e-skenario5-absensi-petugas.png`,
  `e2e-skenario5-absensi-tab.png`,
  `e2e-skenario5-negasi-tanpa-pindaiqr.png`; log HTTP di ringkasan eksekusi.

**6. Super Admin tidak bisa dicabut — Passed (a & b)**

- 6a: Per Guru → pilih akun sendiri (SUPER ADMIN) → 83 switch menu disabled
  dengan tooltip "Super Admin selalu bisa membuka menu ini — tidak bisa
  dicabut.".
- 6b: `denied_users` sengaja berisi email Super Admin pada `/home` dan
  `/hasil-ujian` → sidebar tetap menampilkan Beranda dan SiPelta - Hasil Ujian;
  URL langsung `/home` dan `/hasil-ujian` dirender normal (`blocked=false`,
  judul "Beranda"/"SiPelta - Hasil Ujian").
- Bukti: `e2e-skenario6a-superadmin.png`,
  `e2e-skenario6b-superadmin-kebal.png`.

**7. Simpan Per Menu tidak menghapus deny — Passed**

- Rule `/hasil-ujian` berisi deny dua guru. Di mode Per Menu, tombol role
  "Semua" diubah menjadi "Dibatasi" (role eksplisit), lalu "Simpan Semua (1)".
- Toast: "Semua tersimpan — 1 aturan akses diperbarui." Setelah simpan,
  `GET /api/menu-permissions` menunjukkan `allowed_roles=["admin","super_admin"]`
  (role berubah) **dan** `denied_users` tetap
  `["ponpesic.attauhid@gmail.com","e2e.guru@sipaksa-e2e.test"]`.
- Catatan panel "2 guru dicabut aksesnya: … Kelola lewat Mode Per Guru." tetap
  tampil setelah simpan; indikator "belum disimpan" hilang.
- Bukti: `e2e-skenario7-permenu.png`, `e2e-skenario7-permenu-dirty.png`,
  `e2e-skenario7-setelah-simpan.png`.

**Pembersihan setelah uji (semua lokal)**

- `menu_permissions` dikembalikan ke kondisi seed: `/home`, `/hasil-ujian`,
  `/kegiatan-panitia` dengan `allowed_roles=["all"]`,
  `allowed_users=[]`, `denied_users=[]`, `exclude_institutions=[]`.
- Guru sintetis `e2e-guru-lokal` dihapus dari `authorized_staff`.
- Akun `ponpesic.attauhid@gmail.com` kembali `super_admin` / "Super Admin" di
  `authorized_staff` dan `users` (termasuk `raw_json`); chip header
  "SUPER ADMIN" dan Beranda normal diverifikasi ulang.
- Tidak ada penulisan ke D1/Worker/Pages produksi.

**Temuan non-blokir**

1. Judul bagian panel tetap "Akses Menu per Role" saat mode **Per Guru** atau
   **Per Menu** aktif — hanya ketidaksesuaian teks, fungsi benar.
2. Jalur error bulk-upsert: saat `POST /api/menu-permissions/bulk` gagal `500`
   (mis. konflik `UNIQUE constraint failed: menu_permissions.id`), respons
   tidak membawa header CORS sehingga UI hanya menampilkan toast
   "Failed to fetch". Kasus ini tidak dapat dipicu lewat UI normal (muncul saat
   penguji membuat baris uji dengan route tanpa garis miring depan lewat PUT
   langsung); sebaiknya error SQL ditangkap dan dikembalikan sebagai JSON + CORS
   agar pesan terbaca.
3. Catatan alat uji: komponen Radix (Select/Tabs) perlu rangkaian event
   pointer khusus di CDP; bukan cacat produk.

### 2026-12-13 (percobaan sebelumnya) — Blocked: browser otomasi hilang setelah popup Google

Percobaan pertama tidak menghasilkan skenario apa pun: stack lokal sudah siap
dan callback OAuth tercapai, tetapi saat popup Google menutup, halaman
browser dalam aplikasi (browser-use) hancur dan semua tool MCP gagal dengan
`Cannot read properties of undefined (reading 'isDestroyed')`. Tidak ada
perubahan kode produk maupun penulisan produksi. Percobaan ulang dilakukan
dengan Chrome CDP terpisah (lihat bagian di atas) dan berhasil penuh.

- Prasyarat saat itu: buka ulang panel browser aplikasi atau sediakan Chrome
  dengan `--remote-debugging-port` + sesi staf aktif, lalu jalankan ulang
  `/e2e-tester specs/e2e/deny-list-menu.md`.
