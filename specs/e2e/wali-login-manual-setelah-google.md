# E2E — Login Manual Wali Tetap Jalan Setelah Akun Tertaut Google

- **Sumber kebutuhan:** Keluhan pengguna — login manual wali dengan ID Santri
  `23.04.001` + TTL `21-08-2011` ditolak "Akun wali untuk santri ini sudah
  tertaut dengan Google" karena keluarga juga punya satu akun Gmail tertaut,
  padahal akun `@ortu.icentre.id` keluarganya masih ada.
- **Perilaku yang diuji:** Login manual ID Santri/nomor HP + tanggal lahir
  menerbitkan `loginToken` untuk akun keluarga (mengutamakan `@ortu.icentre.id`),
  termasuk saat ada akun Google tertaut.
- **Rekomendasi:** Required — menyangkut autentikasi wali.
- **Status:** Pending

## Lingkungan & Prasyarat

- Aplikasi: `npm run dev` (port 5200, proxy `/api` ke Worker staging/produksi).
- Worker dengan `FIREBASE_SERVICE_ACCOUNT_KEY` aktif.
- Akun keluarga uji: minimal satu akun `@ortu.icentre.id` tertaut ke santri, dan
  satu akun Gmail tertaut ke keluarga yang sama (mis. santri `23.04.001`,
  TTL `21-08-2011`).

## Skenario

1. **Endpoint menerbitkan token**
   - `POST /api/wali-login-links` dengan `{"id_santri":"23.04.001","ttl":"21-08-2011"}`.
   - Respons `ok: true`, `data.loginToken` terisi, `data.akunTertaut.email`
     memakai akun `@ortu.icentre.id` keluarga (bukan Gmail).
2. **Login manual di browser**
   - Buka halaman login portal wali, isi ID Santri + tanggal lahir.
   - Berhasil masuk ke `/ortu-dashboard` dengan layout/menu wali, bukan toast
     "sudah tertaut dengan Google".
3. **Reload tetap wali**
   - Muat ulang `/ortu-dashboard`; sesi dan menu wali tetap sama.
4. **Keluarga hanya punya akun Google tertaut**
   - Bila tidak ada akun `@ortu`, `loginToken` memakai akun Google tertaut dan
     login manual tetap berhasil.

## Bukti

(Belum dijalankan — diisi oleh `/e2e-tester`.)

Bukti endpoint staging 2026-12-14: `loginToken` terisi (akun
`1901031905160001@ortu.icentre.id`), produksi sebelum deploy `loginToken: null`.
