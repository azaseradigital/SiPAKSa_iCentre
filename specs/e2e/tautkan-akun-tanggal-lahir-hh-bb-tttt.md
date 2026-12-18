# E2E — Tanggal Lahir Wali Diketik hh/bb/tttt di Modal Tautkan Akun Santri

- **Sumber kebutuhan:** Laporan wali: kolom "Tanggal Lahir Santri" pada modal
  "Tautkan Akun Santri" menampilkan `09/07/2010` (format browser MM/DD/YYYY
  atau terbaca 9 Juli) dan tidak bisa diubah dari browser, padahal TTL anak
  7 September 2010 (`07/09/2010`).
- **Perilaku yang diuji:** Kolom tanggal lahir pada form login wali dan modal
  taut akun Google menerima ketikan angka dengan urutan hari/bulan/tahun
  (`hh/bb/tttt`), menampilkan garis miring otomatis, dan mengirim tanggal yang
  benar ke Worker. Kegagalan jaringan menampilkan pesan berbahasa Indonesia,
  bukan teks mentah "Failed to fetch".
- **Rekomendasi:** Recommended — perubahan ada di input UI dan pesan error;
  logika masker/validasi sudah ditutup `npm run check:tanggal-lahir`.
- **Status:** Passed (5/5) — 2026-12-17 (lingkungan lokal terisolasi;
  percobaan sebelumnya Blocked sebagian tetap dicatat di bawah)

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200) atau build staging terbaru.
- Akun Google uji yang belum tertaut ke santri dan bukan staf.
- ID Santri uji + tanggal lahir yang sah di D1 (mis. `22.04.004`, TTL
  7 September 2010 → diketik `07/09/2010`).
- Browser: Chrome CDP 9223, login Google manual (popup Google merusak
  browser-use).

## Skenario

1. **Ketik tanggal lahir di modal Tautkan Akun Santri**
   - Buka `/login`, klik "Masuk dengan Google", selesaikan popup dengan akun
     uji yang belum tertaut.
   - Di modal "Tautkan Akun Santri", ketik `07092010` pada kolom TANGGAL LAHIR
     SANTRI.
   - Harapan: kolom menampilkan `07/09/2010` (bukan `09/07/2010`), nilai bisa
     dihapus dan diketik ulang, urutan yang terlihat adalah hari/bulan/tahun.
   - Isi ID Santri `22.04.004`, klik "Tautkan Santri & Masuk".
   - Harapan: login berhasil masuk `/ortu-dashboard`; permintaan
     `POST /api/wali-login-links` membawa `ttl: "07/09/2010"` dan dibalas 200.

2. **Tanggal belum lengkap ditolak di klien**
   - Ketik `0709` lalu klik "Tautkan Santri & Masuk".
   - Harapan: banner error "Tanggal lahir belum lengkap. Tulis dengan urutan
     hari/bulan/tahun, contoh 07/09/2010."; tidak ada request jaringan.

3. **Tanggal salah tetap ditolak server**
   - Ketik tanggal lahir yang tidak cocok (mis. `08/09/2010`) dengan ID yang
     benar.
   - Harapan: banner error dari Worker "ID Santri dan Tanggal Lahir tidak cocok
     dengan data santri resmi."; tetap di `/login`.

4. **Form login wali manual (tanpa Google)**
   - Di halaman `/login` mode wali, isi ID Santri `22.04.004` dan ketik
     `07092010` pada TANGGAL LAHIR SANTRI.
   - Harapan: kolom menampilkan `07/09/2010`, login berhasil masuk
     `/ortu-dashboard`.

5. **Tidak bisa mencapai server**
   - Simulasikan jaringan putus (offline atau blokir host Worker di DevTools)
     saat menekan "Tautkan Santri & Masuk".
   - Harapan: banner error "Koneksi ke server gagal. Periksa koneksi internet
     Anda lalu coba lagi." — bukan teks mentah "Failed to fetch".

## Bukti

**2026-12-17 — E2E browser lingkungan lokal terisolasi (Worker lokal
`wrangler dev --local` port 8787 + D1 lokal, Vite port 5210 dengan
`VITE_SIPAKSA_API_URL`/`SIPAKSA_API_TARGET` = `http://127.0.0.1:8787`,
Chrome CDP 9223). Status: Passed (5/5).**

Catatan lingkungan: akun Google uji memakai akun yang sudah login di Chrome CDP
9223 (uid `3G4fAXFMq9coP246huv9XWeSif12`) tetapi di D1 **lokal** baris stafnya
dinonaktifkan sementara dan baris `users` lokalnya dihapus sehingga berstatus
belum tertaut & bukan staf; D1 produksi tidak disentuh. Setelah pengujian
server dihentikan, tab uji ditutup, dan D1 lokal dipulihkan ke kondisi semula
(`users` kembali hanya baris staf super_admin, `authorized_staff` aktif,
`students` 1250). Peringatan non-blocking dari snapshot D1 lokal lama: kolom
`emailOrtu` dan tabel `wali_google_links` belum ada di D1 lokal.

1. **Ketik tanggal lahir di modal Tautkan Akun Santri — Passed.** `/login`
   (port 5210) → klik "Lanjutkan dengan Akun Google" → popup akun Google uji →
   modal "Tautkan Akun Santri" terbuka. Ketik `07092010` pada TANGGAL LAHIR
   SANTRI → kolom menampilkan `07/09/2010` (bukan `09/07/2010`), bisa dihapus
   dan diketik ulang. Isi ID Santri `22.04.004`, lembaga MTA, klik "Tautkan
   Santri & Masuk" → `POST /api/wali-login-links` membawa
   `{"id_santri":"2204004","ttl":"07/09/2010","idToken":"<token Google>"}`
   dibalas 200; toast "Taut Akun Berhasil! Alhamdulillah! Akun berhasil
   ditautkan dengan santri ananda Rofif Abqory."; modal tertutup dan URL
   `/ortu-dashboard` (header "Wali Santri Rofif Abqory"). D1 lokal mencatat
   baris `users` uid uji `role='ortu'`, `santri_id='mta_2223_03_0029'`.
   - Bukti: `e2e-tgl-05-modal-terbuka.png`, `e2e-tgl-09-modal-berhasil-dashboard.png`
2. **Tanggal belum lengkap ditolak di klien — Passed.** Di modal yang sama,
   ketik `0709` → kolom menampilkan `07/09`, klik "Tautkan Santri & Masuk" →
   banner error "Tanggal lahir belum lengkap. Tulis dengan urutan
   hari/bulan/tahun, contoh 07/09/2010."; modal tetap terbuka; log Worker tidak
   mencatat `POST /api/wali-login-links` baru.
   - Bukti: `e2e-tgl-06-modal-belum-lengkap.png`
3. **Tanggal salah tetap ditolak server — Passed.** Isi ID `22.04.004` + tanggal
   lahir `17072011` → kolom menampilkan `17/07/2011`, klik "Tautkan Santri &
   Masuk" → `POST /api/wali-login-links` 403; banner "ID Santri dan Tanggal
   Lahir tidak cocok dengan data santri resmi."; tetap di `/login` dengan modal
   terbuka.
   - Bukti: `e2e-tgl-07-modal-ttl-salah.png`
4. **Form login wali manual (tanpa Google) — Passed.** Lihat catatan eksekusi
   sebelumnya di bawah (ID `22.04.004` + `07092010` → tampil `07/09/2010` →
   login sukses `/ortu-dashboard`; pengulangan `26.03.025` + `17062011` juga
   sukses).
   - Bukti: `e2e-tgl-01b-form-22-04-004-07-09-2010.png`,
     `e2e-tgl-04b-dashboard-22-04-004.png`, `e2e-tgl-04-dashboard-login-wali.png`
5. **Tidak bisa mencapai server — Passed.** Di modal terbuka, blokir host
   Worker lewat CDP `Network.setBlockedURLs ["*127.0.0.1:8787*"]`, isi tanggal
   `07092010` (tampil `07/09/2010`), klik "Tautkan Santri & Masuk" → banner
   "Koneksi ke server gagal. Periksa koneksi internet Anda lalu coba lagi." —
   bukan teks mentah "Failed to fetch"; log Worker tidak menerima POST baru
   setelah blokir (entri terakhir tetap 403 dari skenario 3).
   - Bukti: `e2e-tgl-08-modal-offline.png`

**2026-12-17 — E2E browser dev lokal `http://localhost:5173` (working tree
`ae40281`, proxy `/api` ke Worker produksi) + browser-use MCP. Status:
Blocked (sebagian lulus: skenario 4 Passed; skenario modal 1, 2, 3, 5
Blocked).**

Catatan lingkungan: form manual berhasil diuji penuh. Skenario yang mewajibkan
modal "Tautkan Akun Santri" butuh login Google dengan akun yang belum tertaut
ke santri dan bukan staf; tidak ada kredensial akun Google uji yang tersedia.
Sesi Google di Chrome CDP 9223 adalah akun staf produksi dan dev lokal
memproksi tulisan ke D1 produksi, sehingga menautkan akun di sana tidak
dilakukan tanpa izin eksplisit.

1. **Ketik tanggal lahir di modal Tautkan Akun Santri — Blocked.** Belum
   dijalankan: tidak ada akun Google uji belum tertaut (popup Google tidak
   bisa diselesaikan dari browser-use; prasyarat spec tidak tersedia).
2. **Tanggal belum lengkap ditolak di klien — Blocked (varian modal).** Varian
   form login wali manual lulus: ketik `0709` di kolom TANGGAL LAHIR SANTRI →
   tampil `07/09`, klik "Masuk ke Sistem" → toast "Tanggal Lahir Belum Lengkap
   / Tulis tanggal lahir dengan urutan hari/bulan/tahun, contoh 07/09/2010.",
   tetap di `/login`, tanpa request `POST /api/wali-login-links` baru. Varian
   modal belum dijalankan karena modal tidak bisa dibuka tanpa akun Google uji.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-tgl-02-form-belum-lengkap.png`
3. **Tanggal salah tetap ditolak server — Blocked (varian modal).** Varian form
   manual lulus: ID `26.03.025` + tanggal `17/07/2011` → `POST
   /api/wali-login-links` 403, tetap di `/login`, toast "Login Wali Gagal / ID
   Santri dan Tanggal Lahir tidak cocok dengan data santri resmi." Varian modal
   belum dijalankan.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-tgl-03-ttl-salah-ditolak.png`
4. **Form login wali manual (tanpa Google) — Passed.** `/login` mode wali, isi
   ID Santri `22.04.004`, ketik `07092010` → kolom menampilkan `07/09/2010`;
   klik "Masuk ke Sistem" → `POST /api/wali-login-links` 200, redirect
   `/ortu-dashboard`, dashboard akun keluarga Rofif Abqory
   (`1901010709100004@ortu.icentre.id`) tampil. Pengulangan dengan ID
   `26.03.025` + `17062011` → tampil `17/06/2011`, login sukses ke
   `/ortu-dashboard` (header keluarga Yozaldhi Alwan; data ananda Yoanza
   Alkhaziem — perilaku akun keluarga yang sudah ada, bukan akibat perubahan
   ini).
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-tgl-01b-form-22-04-004-07-09-2010.png`,
     `e2e-tgl-04b-dashboard-22-04-004.png`, `e2e-tgl-04-dashboard-login-wali.png`,
     `e2e-tgl-01-form-mask-07092010.png`
5. **Tidak bisa mencapai server — Blocked.** Hanya bisa dipicu dari dalam modal
   "Tautkan Akun Santri"; modal tidak dapat dibuka tanpa akun Google uji. Pesan
   pengganti "Koneksi ke server gagal. Periksa koneksi internet Anda lalu coba
   lagi." di `googleAuthService.verifyAndLinkStudent` sudah terpasang
   (commit `ae40281`) dan lolos typecheck/build, tetapi belum diverifikasi di
   browser.
- Catatan lain (di luar spec): input tanggal lahir modal "Tautkan Anak Lain"
  di `/ortu-dashboard` masih memakai `<input type="date">` bawaan
  (`src/pages/OrtuDashboardPage.tsx:3570`); belum diubah karena di luar
  permintaan.
