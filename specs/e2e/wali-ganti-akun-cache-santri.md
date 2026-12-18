# Wali ganti akun tidak boleh menampilkan anak keluarga lain

## Defect

Setelah login manual wali dengan ID Santri `23.04.001` + TTL `21-08-2011` di
perangkat yang sebelumnya dipakai akun wali lain (Anindya Izza Utami), dashboard
`/ortu-dashboard` menampilkan Anindya sebagai "Profil Santri Aktif" padahal akun
yang login adalah `1901031905160001@ortu.icentre.id` (keluarga Khoiri Ramdhani /
Hanif Isnaini).

## Expected behavior

- Dashboard hanya menampilkan anak yang tertaut ke akun yang sedang login.
- Daftar santri cache (`globalStudentCache` memori + `localStorage`) tidak boleh
  terbaca lintas akun setelah logout/login akun berbeda.
- Cadangan offline hanya berlaku untuk uid pemilik cache yang sama.

## Recommendation

Required — menyangkut kebocoran data anak keluarga lain di perangkat bersama.

## Environment

- Frontend: halaman `/login` mode wali (ID Santri + tanggal lahir) dan
  `/ortu-dashboard`.
- Worker produksi `sipaksa` / D1 `sipaksa`; data uji: keluarga Khoiri/Hanif
  (`23.04.001` / `21-08-2011`) dan akun keluarga Anindya
  (`26.02.051`, `Nd3jxas3IqGA7qwdigCL`).
- Build lokal dengan perbaikan cache per uid; jika perlu staging, pakai
  `SIPAKSA_API_TARGET`.

## Prerequisites

- Browser dengan localStorage kosong kecuali cache santri milik akun keluarga
  Anindya (simulasikan dengan login akun Anindya lebih dulu, atau isi
  `sipaksa_offline_students_cache` dengan `{uid: uidAnindya, data:[...]}`).
- Akun wali keluarga Khoiri/Hanif dapat login manual via ID Santri + TTL.
- Untuk skenario cache basi: jangan reload penuh di antara logout/login agar
  cache memori modul masih hidup.

## Scenarios

1. Login manual wali `23.04.001` + `21-08-2011` setelah sesi akun Anindya
   (tanpa reload penuh).
   - Harapan: header menampilkan akun `1901031905160001@ortu.icentre.id`, daftar
     profil santri menampilkan Khoiri Ramdhani dan/atau Hanif Isnaini, tidak ada
     Anindya Izza Utami di kartu profil maupun Informasi Santri.
2. Reload halaman `/ortu-dashboard` sebagai akun yang sama.
   - Harapan: anak yang tampil tetap keluarga Khoiri/Hanif dan tidak kembali ke
     Anindya.
3. Logout lalu login akun keluarga Anindya.
   - Harapan: dashboard menampilkan anak keluarga Anindya; data keluarga
     Khoiri/Hanif tidak muncul.
4. Cache offline lintas uid: `localStorage['sipaksa_offline_students_cache']`
   berisi data uid lain lalu sesi wali dibuka saat API tidak tersedia.
   - Harapan: cache milik uid lain dihapus/tidak dipakai; dashboard tidak
     menampilkan anak keluarga lain.
5. Regresi positif: akun wali dengan kunci tautan warisan (NIK/NIS berprefiks)
   tetap melihat anaknya setelah cache segar dari API.

## Status

Passed (Skenario 1–2; 3–5 diuji lewat unit check, belum lewat browser)

## Evidence

- 2026-12-14 — `npm run check:santri-cache`: 11/11 lulus;
  `npm run check:santri-link`: 12/12 lulus; `tsc -p tsconfig.app.json --noEmit`
  tidak memunculkan error baru di berkas yang diubah.
- 2026-12-14 — Dev server lokal port 5200 (API produksi via proxy), browser-use:
  1. Login manual `26.02.051` + TTL `2013-05-17` → `/ortu-dashboard` header
     "Wali Santri Anindya Izza Utami (+1)" / `1904025705130001@ortu.icentre.id`,
     kartu aktif Anindya Izza Utami.
  2. Logout lewat tombol "KELUAR DARI AKUN" + konfirmasi "Keluar" → kembali ke
     `/login?redirect=%2Fortu-dashboard` (navigasi SPA tanpa reload penuh).
  3. Login manual `23.04.001` + TTL `2011-08-21` → header "Wali Santri Hanif
     Isnaini" / `1901031905160001@ortu.icentre.id`, tombol anak "Khoiri Ramdhani
     MTA 4" dan "Hanif Isnaini 5B", kartu aktif Khoiri Ramdhani — Anindya tidak
     muncul.
  4. Reload penuh `/ortu-dashboard` → tetap Khoiri Ramdhani + Hanif Isnaini.
- Skenario 4–5: perilaku cache lintas uid dan tautan warisan diverifikasi lewat
  `src/utils/santriCacheScope.check.ts` dan `src/utils/santri-link.check.ts`,
  belum dijalankan ulang di browser.
