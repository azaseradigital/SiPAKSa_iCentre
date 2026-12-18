# E2E — Absensi QR peserta acara

- **Fitur**: Handoff QR absensi di modul Panitia Kegiatan — jadikan pendaftar sebagai peserta massal, kartu QR peserta, dan pencatatan kehadiran lewat pindai QR/ketik kode di tab Absensi.
- **Sumber kebutuhan**: permintaan user 2026-12-08 — rencana pintu masuk Workshop Kepengasuhan 13–16 Desember 2026 dengan 100+ peserta, "lanjut" atas slice QR attendance (bulk promote, kartu QR, scan di pintu).
- **Recommendation**: Required — menulis data kehadiran acara nyata (state transition) dan dipakai di pintu acara.
- **Status**: **Blocked** (sebagian) — dieksekusi 2026-12-09 di production: 10/11 skenario Passed, 0 Failed, 1 Blocked (kamera tidak dapat memulai stream di sesi otomatis).

## Environment

- Setelah deploy Worker + Pages sipaksa, atau dev server yang diarahkan ke Worker (`wrangler dev`).
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` (sesi login panitia/Super Admin).
- Data yang dipakai uji: pembayaran acara sungguhan **jangan** diubah; buat pendaftar uji sendiri.

## Prerequisites

- Acara `workshop-kepengasuhan-2026` ada dengan rentang 13–16 Desember 2026 dan tab Pendaftar/Peserta/Absensi berfungsi.
- Akun Super Admin/panitia (`access.canEdit` = true) untuk tab Pendaftar, Peserta, dan Absensi.
- Dua pendaftar uji dibuat lewat formulir publik `/daftar/workshop-kepengasuhan-2026` sebelum skenario 1, mis. nama `E2E QR Satu` dan `E2E QR Dua` (kode `WKP-D0NN` dicatat).
- Satu pendaftar uji dengan nama kembar bila ingin menguji pesan "ganda" (opsional; bisa diganti dua peserta bernama sama).
- Browser dengan kamera untuk skenario pindai kamera; tanpa kamera, skenario itu dicatat Blocked dan jalur ketik kode tetap wajib lolos.
- Catat jumlah awal `kegiatan_panitia_peserta` untuk acara ini; setelah uji kembalikan ke jumlah semula.

## Scenarios

1. **Jadikan peserta massal**
   - Buka tab Pendaftar; centang dua pendaftar uji; klik "Jadikan peserta (2)" lalu konfirmasi.
   - Harapan: toast jumlah peserta yang dibuat; kedua baris menampilkan "Sudah jadi peserta"; checkbox hilang dari baris itu; rekap pendaftar naik ke `dikonfirmasi`.

2. **Pilihan massal hanya untuk yang belum jadi peserta**
   - Klik checkbox header select-all.
   - Harapan: hanya baris tanpa peserta yang tercentang; baris yang sudah jadi peserta tidak bisa dicentang; tombol menampilkan jumlah yang benar.

3. **Batal pilihan dan konfirmasi batal**
   - Centang beberapa baris → klik "Batalkan pilihan".
   - Harapan: semua centang hilang, tombol massal tidak tampil; dialog konfirmasi yang dibatalkan tidak mengubah data.

4. **Tanda pengenal peserta & panitia**
   - Di tab Peserta klik "Tanda Pengenal".
   - Harapan: dialog memuat seksi Peserta dan Panitia; badge portrait 70×100 mm; peserta menampilkan nama, asal instansi · jabatan, QR berisi ID peserta + kode `WKP-D0NN`; panitia menampilkan nama, peran, lembaga, QR berisi ID anggota (`wkp26-aNN`); tidak ada badge kosong.

5. **Cetak tanda pengenal**
   - Di dialog Tanda Pengenal klik "Siapkan cetak" lalu picu print (boleh lewat emulasi media `print`).
   - Harapan: lembar cetak A4 portrait, grid 2 kolom badge 70×100 mm (4 badge/lembar), kontrol tidak tercetak, badge peserta lalu panitia mengalir berurutan, tanpa chrome aplikasi.

6. **Pindai/ketik kode di tab Absensi**
   - Tab Absensi, tanggal aktif dipilih (mis. tombol "14 Des"); klik "Pindai QR"; ketik kode pendaftaran `WKP-D0NN` peserta uji → klik "Catat" (atau Enter).
   - Harapan: toast "<nama> tercatat hadir" dengan jam WIB dan tanggal; status baris peserta di tabel menjadi Hadir; daftar "Tercatat baru saja" memuat nama + jam; rekap Hadir bertambah.

7. **Ketik ID peserta**
   - Ulangi dengan `id` peserta (nilai di payload QR kartu).
   - Harapan: peserta yang sama tercatat; catatan riwayat "sudah tercatat hadir" (tanpa baris absensi duplikat).

8. **Kode tidak dikenal**
   - Ketik `WKP-D999` atau teks acak → Catat.
   - Harapan: toast "Peserta tidak dikenali" dengan pesan "Kode tidak cocok dengan peserta acara ini."; tidak ada data berubah.

9. **Nama ganda**
   - Siapkan dua peserta bernama identik (atau pakai data yang ada), ketik namanya.
   - Harapan: toast "Peserta tidak dikenali" dengan pesan "Ada lebih dari satu peserta dengan nama itu…"; tidak ada yang tercatat.

10. **Tanggal lain**
    - Pilih tanggal acara lain, ketik kode peserta uji.
    - Harapan: absensi tercatat di tanggal itu; baris tanggal pertama tidak berubah.

11. **Pindai kamera (manual, bila tersedia)**
    - Aktifkan kamera lewat "Mulai Pindai", arahkan ke QR kartu yang dicetak/ditampilkan di layar lain.
    - Harapan: peserta tercatat hadir ≤1,5 detik per kode; pemindai berhenti sebentar (cooldown) sebelum kode berikutnya; tanpa exception konsol.
    - Tanpa kamera: catat Blocked untuk butir ini dan lanjutkan.

## Evidence

Dieksekusi 2026-12-09 (±03.30–03.45 WIB) di **production**: `https://icentresmart.my.id/kegiatan-panitia/workshop-kepengasuhan-2026`, bundel Pages `index-BnW2tHSZ-1796760667453.js` (deployment `bbb7e99b`), Worker `sipaksa` `2005a83a`. Browser Chrome terautentikasi Super Admin lewat CDP (profil `profile-qa`), viewport 1536×730. Data uji: pendaftar `WKP-D031`–`WKP-D034` (`E2E QR Satu`, `E2E QR Dua`, dua `E2E QR Kembar`) dibuat lewat formulir publik. Tidak ada exception konsol selama seluruh sesi.

1. **Jadikan peserta massal** — Passed. Centang D031+D032 → "Jadikan peserta (2)" → konfirmasi. Toast membuat 2 peserta; kedua baris "Dikonfirmasi | Sudah jadi peserta"; checkbox baris hilang; tab Peserta (2). Bukti: `e2e-qr-a02-terpilih.png`, `e2e-qr-a03-konfirmasi.png`, `e2e-qr-a03-setelah-promote.png`.
2. **Pilihan massal hanya yang belum jadi peserta** — Passed. Setelah 4 pendaftar uji jadi peserta, checkbox header disabled dan tidak ada checkbox baris. Bukti: `e2e-qr-a05-semua-sudah-peserta.png`.
3. **Batal pilihan** — Passed. Baris `Nur Azizah` (WKP-D001, data pengguna) dicentang lalu "Batalkan pilihan": centang hilang, tombol massal hilang, tidak ada data berubah. Bukti: `e2e-qr-a06-pilih-satu.png`, `e2e-qr-a07-batal-pilihan.png`.
4. **Kartu QR peserta** — Passed. Dialog preview 4 kartu, 4 `<img>` QR, kode WKP-D031–D034 tampil benar, tanpa kartu kosong. Bukti: `e2e-qr-a04-kartu-dialog.png`, `e2e-qr-a08-kartu-dialog.png`.
5. **Cetak kartu** — Passed. "Siapkan cetak" menutup dialog lalu menampilkan overlay cetak; emulasi media `print` menunjukkan grid 3 kolom kartu 88×50 mm, kontrol disembunyikan, tanpa chrome aplikasi. Bukti: `e2e-qr-a09-cetak-layar.png`, `e2e-qr-a10-cetak-print.png`.
6. **Ketik kode di tab Absensi** — Passed. Tanggal 13 Des aktif; `WKP-D031` → toast "E2E QR Satu tercatat hadir / Pukul 03.35 · Ahad, 13 Desember 2026"; baris Hadir; riwayat "Tercatat baru saja". Bukti: `e2e-qr-b01-dialog-scan.png`, `e2e-qr-b02-scan-kode.png`.
7. **Ketik ID peserta** — Passed. ID `psrt_5f63…` (Dua) tercatat hadir; pindai ulang ID Satu → riwayat "sudah tercatat hadir" tanpa baris duplikat. Bukti: `e2e-qr-b03-scan-id.png`, `e2e-qr-b04-scan-ulang.png`.
8. **Kode tidak dikenal** — Passed. `WKP-D999` → toast "Peserta tidak dikenali / Kode tidak cocok dengan peserta acara ini."; tidak ada perubahan data. Bukti: `e2e-qr-b05-tidak-dikenal.png`.
9. **Nama ganda** — Passed. Ketik "E2E QR Kembar" → toast "…Ada lebih dari satu peserta dengan nama itu. Pilih lewat daftar absensi."; tidak ada yang tercatat. Bukti: `e2e-qr-b06-nama-ganda.png`.
10. **Tanggal lain** — Passed. Pindah ke 14 Des (judul "Senin, 14 Desember 2026") → `WKP-D033` tercatat "E2E QR Kembar · 03.40 · hadir". Di 14 Des: satu Kembar Hadir, Kembar lain + Satu + Dua "Belum dicatat"; kembali ke 13 Des: Satu/Dua tetap Hadir, kedua Kembar "Belum dicatat". Bukti: `e2e-qr-c10a-13des.png`, `e2e-qr-c10b-14des.png`.
11. **Pindai kamera** — **Blocked**. Klik "Mulai Pindai" mengubah tombol menjadi "Hentikan Pindai", tetapi `<video>` pemindai tidak pernah muncul: `getUserMedia` menunggu prompt izin kamera yang tidak dapat dijawab pada sesi otomasi (izin tetap `prompt` walau `Browser.grantPermissions`/`setPermission` dipanggil; panggilan `getUserMedia` langsung menggantung). Perangkat `videoinput` terdeteksi tetapi tanpa label. Ini batasan lingkungan, bukan kegagalan kode — jalur ketik kode (skenario 6–10) sudah membuktikan pipeline pencatatan yang sama. Bukti: `e2e-qr-c11-kamera.png`.

Catatan lingkungan: pada sesi otomasi jendela Chrome yang tidak tampil, animasi keluar dialog Radix tidak memicu `animationend` sehingga overlay/dialog tetap ter-mount dan `body` tetap `pointer-events:none`; klik berikutnya tertelan. Dipulihkan dengan mendispatch `animationend` pada elemen dialog/overlay. Di browser yang terlihat normal animasi selesai sendiri; bukan bug produk.

Bersih-bersih: 4 peserta uji dan 4 pendaftar uji dihapus lewat UI (tab Peserta dan Pendaftar). Verifikasi D1 sesudahnya: `kegiatan_panitia_pendaftaran` = 30, `kegiatan_panitia_peserta` = 0, `kegiatan_panitia_absensi` = 0 — kembali ke baseline sebelum uji.

## Clean-Up

- Hapus peserta uji hasil promote (dan absensinya) lewat tombol Hapus di tab Peserta; hapus pendaftar uji di tab Pendaftar.
- Pastikan jumlah `kegiatan_panitia_peserta` dan `kegiatan_panitia_pendaftaran` kembali seperti sebelum uji; data pendaftar/panitia milik pengguna tidak boleh dihapus.
