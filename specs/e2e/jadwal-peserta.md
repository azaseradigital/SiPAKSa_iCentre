# E2E — Jadwal acara untuk peserta terdaftar

- **Fitur**: Halaman publik `/jadwal/:id` — rundown acara hanya bisa dilihat peserta yang sudah mendaftar, diverifikasi dengan kode pendaftaran + nomor WhatsApp.
- **Sumber kebutuhan**: permintaan user 2026-12-08 — "apakah peserta yg terdaftar bisa lihat rundown acara?" lalu "jika untuk peserta saja bagaimana?" dan persetujuan "ya kerjakan jadwal/:id dengan verifikasi kode+WA".
- **Recommendation**: Required
- **Status**: **Passed 10/10** — dijalankan 2026-12-08 di production (Worker `7a309bf9`, Pages `46abaed8`, bundel `index-oAg-o3Bt`), Chrome headless via CDP. Data uji `WKP-D024`/`WKP-D025` dibuat lewat formulir lalu dihapus; total pendaftar kembali 23.

## Environment

- Production setelah deploy Worker + Pages, atau dev server yang diarahkan ke Worker lokal (`wrangler dev`).
- Halaman publik: `https://<domain>/jadwal/workshop-kepengasuhan-2026` (tanpa sesi, jendela incognito).
- Halaman formulir: `https://<domain>/daftar/workshop-kepengasuhan-2026`.
- Prasyarat database: tabel `kegiatan_panitia_pendaftaran` dan `kegiatan_panitia_rundown` sudah terisi (migrasi 074 + 075).

## Prerequisites

- Acara `workshop-kepengasuhan-2026` ada dengan rundown 13–16 Desember 2026.
- Satu baris pendaftar uji yang diketahui kode + nomor WhatsApp-nya (buat lewat formulir publik, lalu hapus kembali setelah E2E).
- Akun Super Admin/panitia untuk skenario penolakan pendaftar (ubah status).

## Scenarios

1. **Halaman jadwal tanpa login**
   - Buka `/jadwal/workshop-kepengasuhan-2026` di jendela incognito.
   - Harapan: header menampilkan nama acara, rentang tanggal, dan lokasi; kartu verifikasi dengan isian "Kode pendaftaran" dan "Nomor WhatsApp"; catatan "Halaman ini khusus peserta terdaftar"; tautan "Belum mendaftar?" ke formulir.
   - Harapan negatif: rundown **tidak** tampil sebelum verifikasi.

2. **Kode + nomor WhatsApp benar**
   - Isi kode pendaftar uji (`WKP-D0NN`) dan nomor WhatsApp yang dipakai saat mendaftar → klik "Lihat jadwal".
   - Harapan: nama peserta + kode tampil; jadwal dikelompokkan per hari (Senin 14, Selasa 15, Rabu 16 Desember 2026; Ahad 13 untuk kedatangan bila ada di rundown); setiap baris menampilkan waktu, agenda, dan pemateri/PIC.
   - Harapan negatif: kolom catatan internal panitia tidak muncul di halaman.

3. **Nomor WhatsApp salah**
   - Kode benar, nomor WhatsApp berbeda → kirim.
   - Harapan: pesan "Kode atau nomor WhatsApp tidak cocok. Periksa kembali, atau hubungi panitia acara."; rundown tidak tampil.

4. **Kode salah**
   - Kode tidak dikenal (`WKP-D999`), nomor benar → kirim.
   - Harapan: pesan yang sama seperti skenario 3 (tidak membocorkan apakah kode terdaftar); rundown tidak tampil.

5. **Nomor bertanda dan awalan 62**
   - Isi nomor dengan spasi/strip dan awalan `+62` (mis. `+62 812-…`) untuk pendaftar yang sama.
   - Harapan: verifikasi tetap lolos (nomor dinormalisasi sama seperti saat pendaftaran).

6. **Tautan dari layar sukses pendaftaran**
   - Daftarkan peserta uji lewat formulir publik; di layar sukses klik "Lihat jadwal acara".
   - Harapan: terbuka `/jadwal/:id?kode=WKP-D0NN` dengan kode sudah terisi; setelah nomor WhatsApp diisi, jadwal tampil.

7. **Tautan dari header formulir**
   - Di halaman `/daftar/:id`, klik "Sudah mendaftar? Lihat jadwal acara".
   - Harapan: halaman `/jadwal/:id` terbuka dengan formulir verifikasi kosong.

8. **Acara tidak dikenal**
   - Buka `/jadwal/tidak-ada`.
   - Harapan: "Tautan tidak dapat dibuka" dengan pesan "Acara tidak ditemukan".

9. **Pendaftar berstatus ditolak**
   - Ubah status pendaftar uji menjadi **Ditolak** di tab Pendaftar, lalu coba verifikasi kode + nomor yang benar.
   - Harapan: pesan "Kode atau nomor WhatsApp tidak cocok…"; rundown tidak tampil. Kembalikan status setelah uji.

10. **Batas percobaan**
    - Kirim 11 kali kode+nomor yang salah dalam satu menit dari jaringan/IP yang sama.
    - Harapan: percobaan ke-11 ditolak dengan pesan "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi."

## Evidence

### 2026-12-08 — production, Chrome headless CDP (Passed 10/10)

Lingkungan: `https://icentresmart.my.id`, tanpa sesi login, ukuran jendela 1280×1700. Pendaftar uji `WKP-D024` ("E2E Jadwal Uji", WA 081200000123) dan `WKP-D025` ("E2E Jadwal Uji Dua", WA 081200000124) dibuat lewat formulir publik. Tidak ada exception `Runtime.exceptionThrown` di seluruh run.

- [x] 1. Halaman jadwal tanpa login — PASS: nama acara, "13 – 16 Desember 2026", lokasi "Bangka Belitung", form `#jadwal-kode` + `#jadwal-kontak`, catatan "khusus peserta terdaftar", tautan formulir; rundown tidak tampil sebelum verifikasi; bundel `index-oAg-o3Bt`. Screenshot `e2e-jadwal-01.png`.
- [x] 2. Kode + WA benar — PASS: nama "E2E Jadwal Uji Dua" + kode tampil; 4 header hari (Ahad 13, Senin 14, Selasa 15, Rabu 16 Desember 2026); 30 baris agenda, 30 baris PIC; tidak ada catatan internal. Screenshot `e2e-jadwal-02.png`.
- [x] 3. WA salah — PASS: pesan "Kode atau nomor WhatsApp tidak cocok. Periksa kembali, atau hubungi panitia acara."; rundown tetap tersembunyi. Screenshot `e2e-jadwal-03.png`.
- [x] 4. Kode salah (`WKP-D999`) — PASS: pesan identik, rundown tersembunyi. Screenshot `e2e-jadwal-04.png`.
- [x] 5. Nomor +62 dengan spasi/strip (`+62 812-0000-0124`) — PASS: verifikasi lolos, jadwal tampil. Screenshot `e2e-jadwal-05.png`.
- [x] 6. Tautan layar sukses — PASS: kartu sukses menautkan `/jadwal/workshop-kepengasuhan-2026?kode=WKP-D025`; kode terisi otomatis; setelah WA diisi, jadwal tampil. Screenshot `e2e-jadwal-06a-sukses.png`, `e2e-jadwal-06b-jadwal.png`.
- [x] 7. Tautan header formulir — PASS: membuka `/jadwal/workshop-kepengasuhan-2026` dengan isian kode kosong. Screenshot `e2e-jadwal-07.png`.
- [x] 8. Acara tidak dikenal (`/jadwal/tidak-ada`) — PASS: "Tautan tidak dapat dibuka" + "Acara tidak ditemukan". Screenshot `e2e-jadwal-08.png`.
- [x] 9. Pendaftar ditolak — PASS: status `WKP-D025` diubah ke `ditolak` di D1, verifikasi kode + WA benar ditolak dengan pesan yang sama dan rundown tersembunyi; status dikembalikan ke `baru`. Screenshot `e2e-jadwal-09.png`.
- [x] 10. Batas percobaan — PASS: setelah jendela 60 detik bersih, 11 permintaan salah berturut-turut menghasilkan 10×404 lalu ke-11 **429** "Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi."; submit lewat UI pada jendela yang sama juga menampilkan pesan 429. Log `e2e-jadwal-10-burst.json`, screenshot `e2e-jadwal-10.png`.

Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

Catatan eksekusi: run pertama memakai selector yang salah untuk tautan "Lihat jadwal acara" (terpilih tautan header, bukan kartu sukses) sehingga skenario 6/2 gagal di skrip, bukan di aplikasi; run ulang dengan `main a[href*="?kode="]` lolos.

Catatan kebersihan: `WKP-D024` dan `WKP-D025` dihapus setelah uji; `kegiatan_panitia_pendaftaran` kembali 23 baris milik pengguna. Tidak ada baris peserta yang tercipta (promote tidak diuji di spec ini).
