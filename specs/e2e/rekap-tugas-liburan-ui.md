# Rekap Tugas Liburan: navigasi bulan, partisipasi, dan periode juara

Status: **Blocked** (2026-12-15) — perubahan sudah lokal dan server dev berjalan,
tetapi tidak ada sesi/akun staf yang tersedia untuk membuka tab Rekap.

## Defect

Tab Rekap Keseluruhan menampilkan angka yang menyesatkan dan tidak dapat
dipakai lintas bulan:

- Rerata sholat/bantu ortu dihitung atas seluruh santri, termasuk yang belum
  pernah mengisi jurnal, sehingga angka tampak rendah.
- Kartu "Verif Wali (Hari)" dan "Verif Guru (Hari)" diberi label hari tetapi
  menampilkan persen.
- Tidak ada indikator berapa santri yang sudah mengisi dari total santri.
- Tombol Juara Excel/PDF dan Sertifikat Juara memakai rentang tetap
  `19 Juni - 12 Juli 2026`, padahal libur berjalan `13 Des 2026 - 6 Jan 2027`.
- Pemilih bulan tidak tersedia di tab Rekap; pengguna harus pindah ke tab
  Pemantauan Individu untuk mengganti bulan.

## Expected behavior

- Rerata sholat dan bantu ortu hanya dihitung dari santri yang sudah mengisi
  jurnal bulan terpilih; kartu menjelaskan hal ini.
- Kartu partisipasi menampilkan `jumlah mengisi / total santri` beserta persen.
- Kartu verifikasi menampilkan persen terhadap hari terisi, dengan rincian
  `hari terverifikasi / hari terisi`.
- Periode juara mengikuti `settings/holiday_tasks` dan tampil sebagai label
  rentang (mis. `13 Des 2026 – 6 Jan 2027`); bila pengaturan kosong, dipakai
  sebulan penuh sesuai bulan terpilih.
- Tab Rekap memiliki navigasi bulan sendiri (sebelumnya/berikutnya/Bulan Ini)
  yang juga mengubah bulan pada tab Pemantauan Individu.
- Pencarian menjangkau nama, NIS, dan NISN; tersedia filter status
  "Sudah mengisi"/"Belum mengisi".
- Tabel memiliki kolom Verif Guru, header sticky saat digulir, dan subteks
  sholat memakai satuan "kali" (bukan "check").

## Recommendation

Recommended — halaman staf, berdampak pada laporan dan unduhan juara.

## Environment

- Frontend staging/production SiPAKSa (halaman `/tugas-liburan`).
- Data `holiday_tasks` Desember 2026 dan `settings/holiday_tasks`
  (`startDate 2026-12-13`, `endDate 2027-01-06`).

## Prerequisites

- Akun staf (role bukan `ortu`) yang dapat membuka `/tugas-liburan`.
- Minimal satu santri dengan jurnal Desember 2026 terisi dan satu santri tanpa
  jurnal, agar perbedaan rerata terlihat.

## Scenarios

1. Buka `/tugas-liburan`, pilih tab Rekap Keseluruhan.
   - Harapan: header bulan Desember 2026 tampil, kartu Partisipasi menampilkan
     jumlah santri mengisi dari total, bukan hanya total santri.
2. Tekan panah kiri/kanan dan tombol Bulan Ini.
   - Harapan: label bulan berubah (Nov 2026/Jan 2027) dan rekap menghitung
     ulang; pindah ke tab Pemantauan Individu memakai bulan yang sama.
3. Periksa kartu Verif Wali dan Verif Guru.
   - Harapan: nilai persen dengan subteks `X/Y hari terisi`; label tidak lagi
     menyiratkan satuan hari pada angka persen.
4. Periksa teks "Periode juara".
   - Harapan: menampilkan `13 Des 2026 – 6 Jan 2027` dari pengaturan libur.
5. Unduh Juara (Excel), Juara (PDF), dan Sertifikat Juara.
   - Harapan: daftar juara memakai rentang 13 Des 2026 - 6 Jan 2027, judul
     dokumen memuat rentang yang sama.
6. Kosongkan `settings/holiday_tasks` (staging saja), muat ulang tab Rekap.
   - Harapan: periode juara jatuh ke sebulan penuh bulan terpilih tanpa error.
7. Cari santri SD/SMP/SMA memakai NISN.
   - Harapan: santri ditemukan walau kolom NIS kosong; placeholder menunjukkan
     "Cari nama / NIS / NISN".
8. Pilih filter status "Belum mengisi", lalu "Sudah mengisi".
   - Harapan: hanya santri tanpa entri / dengan entri yang tampil; kartu
     partisipasi ikut menyesuaikan filter.
9. Gulir tabel ke bawah dan periksa kolom.
   - Harapan: header tabel tetap terlihat (sticky); ada kolom Verif Guru di
     samping Verif Wali; subteks sholat memakai satuan "kali", bukan "check".

## Evidence

### 2026-12-15 — Blocked di akses staf

- Perubahan UI belum di-deploy; E2E diarahkan ke dev lokal `http://localhost:8080`
  (`npm run dev`, proxy `/api` ke Worker produksi).
- Sesi browser otomasi hanya memiliki akun **Wali Santri** (Yoanza Alkhaziem).
  Login manual wali di localhost berhasil (`26.03.025` + `17/06/2011`) dan
  `/tugas-liburan` versi baru termuat tanpa error console — smoke regresi wali
  lulus, tetapi tab Rekap hanya dirender untuk `role !== 'ortu'`.
- Tidak ada akun staf/kredensial uji yang tersedia; percobaan kredensial panduan
  lama (`admin@sipaksa.com`) sebelumnya sudah ditolak Firebase
  (lihat `specs/e2e/absensi-sesi-scan.md`). Chrome CDP 9223 dengan sesi staf
  juga tidak aktif.
- Skenario 1–9 belum dijalankan; tidak ada data production yang diubah.

Prasyarat untuk menjalankan ulang: akun/sesi staf SiPAKSa (role bukan `ortu`)
yang dapat membuka tab Rekap, atau Chrome dengan `--remote-debugging-port=9223`
dan sesi staf aktif. Lalu jalankan `/e2e-tester specs/e2e/rekap-tugas-liburan-ui.md`
saat dev server menyala; gunakan `settings/holiday_tasks` staging untuk skenario 6.