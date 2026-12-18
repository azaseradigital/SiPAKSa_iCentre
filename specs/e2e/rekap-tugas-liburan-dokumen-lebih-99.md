# Rekap Keseluruhan Tugas Liburan menampilkan data setelah >99 dokumen

## Defect

Halaman Tugas Liburan → Rekap Keseluruhan menampilkan semua angka 0 padahal
wali sudah mengisi jurnal. Worker gagal membaca daftar penuh `holiday_tasks`
(HTTP 500 `error code: 1101`) karena `hydrate()` di
`cloudflare-worker/src/routes/app-docs.ts` mengikat seluruh id dokumen dalam
satu query `IN (...)`: D1 membatasi 100 parameter per query, sehingga
`limit=99` sukses dan `limit=100` gagal. Front-end menangkap error itu diam-diam
dan `allStudentsTasks` tetap `{}`.

## Expected behavior

- `GET /api/docs/holiday_tasks` (dan koleksi `app_documents` lain) mengembalikan
  seluruh dokumen walau jumlahnya jauh di atas 100.
- Rekap Keseluruhan menampilkan keaktifan, sholat, tilawah, murojaah, ziyadah,
  bantu ortu, verif wali, dan verif guru sesuai isian wali, serta peringkat
  guru halaqah.
- Koleksi `holiday_tasks` yang melewati 1000 dokumen tetap termuat penuh
  (front-end menarik semua halaman list).

## Recommendation

Recommended — data D1 sudah benar, hanya jalur baca daftar penuh yang gagal;
perbaikannya menyentuh dua sisi (Worker + front-end).

## Environment

- Frontend `/tugas-liburan` tab Rekap Keseluruhan (production Pages).
- Worker `sipaksa`, D1 `sipaksa` (collection `holiday_tasks`).
- Data terverifikasi 2026-12-15: 481 dokumen harian dari 242 santri
  (2026-12: 458, 2027-01: 23), rentang libur 2026-12-13 s.d. 2027-01-06.

## Prerequisites

- Worker dengan perbaikan `hydrate()` (batch ≤90 id per query) sudah di-deploy.
- Frontend dengan paginasi list di `rtdbShim.get()` sudah di-deploy (opsional
  untuk data <1000 dokumen, wajib saat melewati 1000).
- Akun staf yang bisa membuka menu Tugas Liburan.

## Scenarios

1. Admin membuka Tugas Liburan → Rekap Keseluruhan, bulan 2026-12.
   - Harapan: kartu ringkasan tidak nol bila ada isian; baris santri yang
     mengisi (mis. Muhamad Hafizh Al Ayubi, ID `-OqYzc6gbvKiNYqJubUE`)
     menampilkan sholat, tilawah/murojaah, bantu ortu, dan verif wali > 0.
2. Buka panel Peringkat Keaktifan Guru Halaqah.
   - Harapan: daftar guru dengan jumlah verifikasi sesuai isian.
3. Pemantauan Individu santri yang sama untuk 2026-12.
   - Harapan: kalender harian tetap sama seperti sebelumnya (regresi).
4. Panggil `GET https://sipaksa.azaseradigital.workers.dev/api/docs/holiday_tasks?limit=100`.
   - Harapan: HTTP 200, bukan `error code: 1101`.
5. Regresi: koleksi lain yang dibaca lewat `/api/docs` (mis. `settings`,
   `pedoman`) tetap terbaca normal.

## Evidence

- (belum ada — menunggu deploy Worker + Pages)
