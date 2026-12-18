# Tanggal lahir santri selaras antara data ortu, login wali, dan dokumen

## Defect

Wali Yoanza Alkhaziem (ID Santri `26.03.025`) gagal login manual dengan
tanggal lahir `17/06/2011` karena D1 menyimpan `tanggalLahir = 2011-07-17`,
sementara dokumen Keterangan Diri menampilkan `PANGKALPINANG, 17 Juli 2011`.
NIK `1971011706110003` dan data induk ortu mengonfirmasi tanggal benar
`17 Juni 2011`.

## Expected behavior

- Login wali ID Santri + TTL menerima tanggal lahir yang benar dari data
  ortu/NIK, walaupun kolom tersimpan sempat salah; setelah perbaikan data,
  tanggal tersimpan juga benar.
- Dokumen Keterangan Diri menampilkan tempat lahir tanpa tanggal tertanam dan
  tanggal lahir `17 Juni 2011`.
- Penulisan santri (tambah, ubah, bulk) menormalkan tanggal ke ISO dan
  menyelaraskannya dengan NIK; tempat lahir dibersihkan dari tanggal yang
  menempel.
- Sinkronisasi Hijrah memperbarui identitas (tanggal/tempat lahir, alamat,
  nama ortu, HP ortu) dan tidak mengembalikan tingkat TK dari TKTA ke SDITA.

## Recommendation

Recommended — menyangkut login wali dan kebenaran dokumen identitas santri.

## Environment

- Frontend `/login` (mode wali) dan halaman cetak Keterangan Diri.
- Worker `sipaksa`, D1 `sipaksa`.
- Data uji: Yoanza Alkhaziem (`26.03.025`, NIK `1971011706110003`,
  tanggal benar `17-06-2011`).

## Prerequisites

- Worker dengan perbaikan `tanggal-lahir` ter-deploy.
- Migrasi `084_perbaikan_tanggal_lahir_dari_nik.sql` sudah dijalankan di D1.
- Akun wali keluarga Yoanza tersedia untuk login manual.

## Scenarios

1. Buka `/login`, pilih mode wali, isi ID Santri `26.03.025` dan tanggal lahir
   `17/06/2011`.
   - Harapan: login berhasil, dashboard menampilkan anak yang benar.
2. Login dengan tanggal lahir salah `17/07/2011` setelah migrasi.
   - Harapan: ditolak dengan pesan ID Santri dan Tanggal Lahir tidak cocok.
3. Buka dokumen Keterangan Diri Yoanza.
   - Harapan: baris Tempat, Tanggal Lahir menampilkan `PANGKALPINANG, 17 Juni 2011`.
4. Admin mengubah data santri uji dengan tanggal format `17/06/2011` atau
   tanggal berbeda dari NIK, lalu simpan.
   - Harapan: nilai tersimpan menjadi tanggal ISO sesuai NIK; tempat lahir
     tidak lagi memuat tanggal.
5. Regresi: login wali anak lain dengan tanggal tersimpan yang benar tetap
   berhasil; akun wali dengan tautan warisan tetap melihat anaknya.

## Evidence

- 2026-12-14 migrasi 084 diterapkan ke D1 production: 226 query, 224 baris ditulis; Yoanza `26.03.025` kini `tanggalLahir = 2011-06-17`, `tempatLahir = PANGKALPINANG`; 0 baris bertanggal kosong pada NIK 16 digit.
- Worker production `169b8026` (commit `37d2b08`): POST `/api/wali-login-links` `{"id_santri":"26.03.025","ttl":"17/06/2011"}` → HTTP 200, `ok: true`, `studentId: -OvnDqNvgTseIfOnBigm`, `loginToken` tersedia.

**2026-12-14 — E2E browser dev lokal (`localhost:5200` untuk wali, `localhost:5173` untuk staf/admin, proxy ke Worker produksi) + Chrome CDP 9223. Status: Passed (5/5).**

Catatan lingkungan: perubahan frontend (cetak Keterangan Diri + cakupan cache wali) masih di working tree dan belum tayang di Pages produksi, jadi UI diuji dari dev lokal terhadap Worker/D1 produksi yang sudah memuat perbaikan.

1. **Login Yoanza dengan TTL benar — LULUS.** `/login` isi ID `26.03.025`, tanggal `17/06/2011` → `POST /api/wali-login-links` 200, redirect `/ortu-dashboard`, header `Wali Santri Yoanza Alkhaziem`, permintaan data memakai id kanonik `-OvnDqNvgTseIfOnBigm`.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\tanggal-lahir-01-local-form.png`, `tanggal-lahir-01-local-dashboard.png`
2. **TTL salah ditolak — LULUS.** Logout lalu login dengan tanggal `17/07/2011` → `POST /api/wali-login-links` 403, tetap di `/login`, alert "Login Wali Gagal — ID Santri dan Tanggal Lahir tidak cocok dengan data santri resmi."
   - Bukti: `tanggal-lahir-02-local-form-salah.png`, `tanggal-lahir-02-local-ditolak.png`
3. **Keterangan Diri Yoanza — LULUS.** Profil Yoanza menampilkan `TANGGAL LAHIR 17 Juni 2011` dan `TEMPAT LAHIR PANGKALPINANG`; klik "Cetak Keterangan Diri" mengunduh `Keterangan_Diri_Yoanza_Alkhaziem.pdf` dengan baris ke-3 `(PANGKALPINANG, 17 Juni 2011)` dan tanpa `17 Juli 2011`.
   - Bukti: `tanggal-lahir-03-profil-yoanza-5173.png`, `tanggal-lahir-03-keterangan-diri.pdf`
4. **Admin edit santri uji — LULUS.** Santri uji sementara `e2e-tgl-20261214-1` (`26.01.167`, NIK `1971011506110099` → tanggal NIK 15/06/2011) diedit lewat dialog Edit Data: Tempat Lahir `PANGKALPINANG, 17 Juni 2011`, Tanggal Lahir `17/06/2011`, klik Simpan Perubahan → toast sukses; D1 menyimpan `tanggalLahir = 2011-06-15`, `tempatLahir = PANGKALPINANG`. Santri uji lalu dihapus (D1 sisa 0).
   - Bukti: `tanggal-lahir-04-edit-form-sebelum-simpan.png`, `tanggal-lahir-04-setelah-simpan.png`
5. **Regresi anak lain & tautan warisan — LULUS.** Login `26.02.036` + `13/08/2013` (Muhammad Zibran Hasya; akun wali uid `0M1hTmeXamdMxy2OxIEEm1dZXXw1` menyimpan tautan warisan `nis_0132915491`) → sukses, dashboard menampilkan `Muhammad Zibran Hasya`, data diminta dengan id kanonik `QJNNppnieotQCrVVMqrV`, tanpa "Santri Belum Terhubung".
   - Bukti: `tanggal-lahir-05-local-legacy-dashboard.png`
- Temuan: pada Pages produksi lama (`https://icentresmart.my.id`, build `b38f3cfa` sebelum perubahan frontend lokal), logout lalu login Yoanza masih menampilkan Azril Kautsar Syahputra dari `localStorage.sipaksa_offline_students_cache`; ini gejala cache lintas akun yang perbaikannya ada di working tree dan belum dideploy (lihat `specs/e2e/wali-ganti-akun-cache-santri.md`). Error konsol dev lokal non-blocking: `Error fetching holiday tasks: TypeError: Failed to fetch`.
