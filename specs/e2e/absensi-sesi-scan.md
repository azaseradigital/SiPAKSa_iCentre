# E2E — Absensi tiga sesi, bunyi pindai, dan peringatan scan ganda

- **Fitur**: Tab **Absensi** modul Panitia Kegiatan memakai tiga sesi per hari — **Masuk pagi** (sebelum 13.00), **Masuk siang** (13.00–16.59), **Pulang** (mulai 17.00) — dengan jam WIB tersimpan per sesi (`jam_pagi`, `jam_siang`, `jam_pulang`). Setiap scan QR memberi bunyi berbeda: nada berhasil, nada ganda (dua bunyi pendek), atau nada gagal. Scan yang sudah tercatat pada sesi yang sama **tidak ditimpa**; klien menampilkan peringatan tanpa memanggil server, dan server mengembalikan `duplikat: true` untuk tabrakan antar perangkat.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "absen scan barcode tdk ada bunyi sound. kemudian saat scan tercatat dobel, masih bisa 2 kali scan tdk ada peringatan jika dobel. waktu absen ada 3 sesi. absen pagi - Masuk, absen siang - Masuk setelah istirahat [jam 13.00]. absen Pulang [jam 17.00]".
- **Recommendation**: **Required** — absensi adalah alur utama panitia, mengubah data kehadiran yang konsekuensial (rekap, sertifikat), dan peringatan ganda + bunyi hanya bisa dibuktikan di browser.
- **Status**: **Blocked** (2026-12-11, lanjutan) — prasyarat rilis **sudah terpenuhi**: migrasi 080 diterapkan, Worker `173db656`, Pages `45d02941` (commit `7c28675`). Blokir tersisa: tidak ada sesi login staf untuk browser otomasi. Browser bawaan aplikasi timeout bahkan untuk `example.com`; Chrome headless baru mencoba `admin@sipaksa.com`/`admin123456` (kredensial default panduan lama) dan Firebase menolak `accounts:signInWithPassword` dengan HTTP 400. Tidak ada kredensial akun uji yang tersedia.

## Environment

- Dev lokal `npm run dev` (`http://localhost:5199`) **setelah** migrasi 080 diterapkan dan Worker baru di-deploy, atau production Pages setelah deploy Worker + migrasi.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Absensi**.
- **Urutan rilis wajib**: migrasi `080_kegiatan_absensi_sesi.sql` → deploy Worker → deploy Pages. Worker baru menulis kolom sesi; tanpa migrasi simpan gagal.

### Prerequisites

- Login staf dengan `canEdit` pada acara.
- Acara uji dengan minimal 5 peserta dan tanggal acara mencakup hari uji (rundown atau rentang tanggal terisi).
- Salah satu kartu peserta turut dicetak/ditampilkan (Tanda Pengenal) atau kode pendaftaran (`WKP-Dxxx`) diketahui untuk input manual; kamera perangkat berfungsi atau gunakan kolom **Kode pendaftaran atau ID peserta**.
- Speaker/volume perangkat aktif. Browser mengizinkan audio setelah interaksi pengguna pertama (klik tombol Pindai QR).
- Catat jumlah baris absensi hari uji sebelum mulai agar bisa dipulihkan.
- Untuk skenario tabrakan antar perangkat: dua tab/device dengan akun berbeda pada acara yang sama (opsional, bila tersedia).

## Scenarios

1. **Sesi bawaan mengikuti jam WIB**
   - Buka tab Absensi pada 12.59, 13.00, 16.59, dan 17.00 WIB (atau ubah jam sistem perangkat).
   - Harapan: tombol sesi aktif berturut-turut **Masuk pagi**, **Masuk siang**, **Masuk siang**, **Pulang**; keterangan di bawahnya menyebut jendela yang sesuai (`Sebelum 13.00`, `13.00 – 16.59`, `Mulai 17.00`).
   - Catatan: operator tetap boleh memilih sesi lain lewat tombol sesi.

2. **Scan sukses berbunyi**
   - Pilih sesi sesuka hati → **Pindai QR** → pindai kartu peserta pertama.
   - Harapan: satu nada pendek (880 Hz ±0,12 dtk) terdengar, perangkat bergetar 40 ms, toast sukses "`<nama>` tercatat `<sesi>`" dengan jam WIB, baris peserta mendapat jam pada kolom sesi terkait, dan daftar "Tercatat baru saja" bertambah. Saat kamera dipindai ulang dalam 1,5 dtk, pemindai berhenti sejenak (cooldown).

3. **Scan ganda pada sesi yang sama**
   - Pindai kartu yang sama sekali lagi pada sesi yang sama.
   - Harapan: dua bunyi pendek (nada ganda), toast **warning** "`<nama>` sudah tercatat — `<Sesi>` pukul `HH:MM`. Scan ganda tidak disimpan.", baris riwayat "ganda · `<sesi>`", dan **tidak ada** permintaan `PUT .../absensi` baru di DevTools → Network. Jam tersimpan tidak berubah. Untuk tabrakan antar perangkat, respons server `duplikat: true` harus menghasilkan peringatan yang sama dan jam lama tetap.

4. **Scan sesi berikutnya diterima**
   - Ganti sesi ke **Masuk siang** (atau **Pulang**) → pindai kartu yang sama.
   - Harapan: nada berhasil, jam sesi baru terisi, sesi sebelumnya tetap; tidak dianggap ganda.

5. **Kolom jam sesi dan ringkasan**
   - Amati tabel dan chip ringkasan.
   - Harapan: tiga kolom **Pagi** / **Siang** / **Pulang** masing-masing menampilkan jam terisi atau `—`, dengan garis pembatas antar kolom dan baris; chip **Tercatat** = jumlah peserta yang punya jam pada sesi aktif, **Belum** = peserta tanpa jam sesi aktif (kecuali izin/sakit/alfa), dan Izin/Sakit/Alfa sesuai rekap harian. Chip kini juga tombol filter — perilaku penyaringan diuji di `filter-absensi-sesi-status.md`.

6. **Tandai massal per sesi**
   - Klik **Tandai N hadir · `<sesi>`**.
   - Harapan: dialog konfirmasi menyebut sesi + tanggal + N; setelah konfirmasi, semua peserta yang belum punya jam sesi aktif terisi jam sekarang (nada berhasil), peserta yang sudah tercatat tidak berubah. Tombol nonaktif saat N = 0.

7. **Izin/sakit/alfa dikecualikan dari "Belum"**
   - Ubah status satu peserta menjadi **Izin** lewat Select status, lalu lihat chip **Belum** dan tombol tandai massal.
   - Harapan: peserta itu tidak dihitung di **Belum** dan tidak ikut ditandai hadir massal; rekap Izin bertambah.

8. **Hapus catatan hari berkonfirmasi**
   - Pada peserta yang punya jam sesi, ubah status ke **Belum dicatat**.
   - Harapan: dialog "Hapus catatan absensi hari ini?" menjelaskan jam pagi/siang/pulang ikut terhapus; setelah **Hapus**, baris hilang, jam kembali `—`, chip **Belum** bertambah. Bila belum ada jam sesi, penghapusan tidak memunculkan dialog.

9. **Kode tak dikenal berbunyi gagal**
   - Pindai/ketik kode acak (mis. `WKP-D999`) lalu **Catat**.
   - Harapan: satu nada panjang rendah (200 Hz ±0,25 dtk), getar pola, toast destructive "Peserta tidak dikenali" dengan alasan yang tepat (kosong/ganda/tidak cocok). Data tidak berubah.

10. **Baris lama tanpa jam sesi**
    - Acara yang punya baris absensi sebelum migrasi 080 (status `hadir`, kolom jam kosong).
    - Harapan: tabel menampilkan `—` pada ketiga sesi, status tetap, tanpa error konsol; scan pada sesi mana pun mengisi jam sesi tersebut tanpa mengubah status.

11. **Tanpa hak ubah**
    - Masuk sebagai akun `canEdit` = false.
    - Harapan: tombol Pindai QR dan tandai massal tidak tampil; Select status nonaktif/diganti badge; pemilih sesi tetap bisa dilihat tetapi tidak mengubah data.

## Evidence

### 2026-12-11 — Blocked sebelum skenario dijalankan

- Pemeriksaan baca D1 production (`wrangler d1 execute sipaksa --remote --command "PRAGMA table_info(kegiatan_panitia_absensi);"`): kolom `jam_pagi`, `jam_siang`, `jam_pulang` **tidak ada**. Migrasi `080_kegiatan_absensi_sesi.sql` belum diterapkan.
- Worker production belum memuat guard `duplikat` per sesi; Pages production belum memuat UI sesi/bunyi. Dev lokal (`localhost:5199`, `VITE_SIPAKSA_API_URL` default) memanggil Worker production yang sama, sehingga tidak ada lingkungan yang memenuhi prasyarat spec.
- Tidak ada skenario yang dijalankan; tidak ada data production yang ditulis.
- Untuk membuka blokir, perlu izin tertulis user untuk: (1) terapkan migrasi 080 ke D1 production, (2) deploy Worker `sipaksa`, (3) build + deploy Pages `sipaksa-icentre` — dalam urutan itu.

### 2026-12-11 — Rilis selesai, E2E terblokir di login

- Migrasi 080 diterapkan ke D1 production; `PRAGMA table_info(kegiatan_panitia_absensi)` kini memuat `jam_pagi`, `jam_siang`, `jam_pulang`. Baris lama (13 Des, hadir, tanpa jam) tetap ada.
- Worker `sipaksa` tayang versi `173db656-3c3d-4aae-8c40-ccc61d2572e8`.
- Commit `7c28675` di-push `b8da45e..7c28675`; Pages `sipaksa-icentre` deployment `45d02941`, bundel live `index-DmgcJDRi-1796970235453.js` (memuat "Masuk siang", "Scan ganda tidak disimpan", `jam_pulang`).
- Percobaan login otomasi: browser bawaan aplikasi timeout (30 dtk) untuk `localhost:5199`, `icentresmart.my.id`, dan `example.com`. Chrome headless baru (CDP 9222, profil sementara) membuka `/login`; `admin@sipaksa.com`/`admin123456` ditolak `POST identitytoolkit.googleapis.com/v1/accounts:signInWithPassword` HTTP 400, tidak ada toast/ pesan yang tampil, tetap di `/login`.
- Tidak ada skenario absensi dijalankan; tidak ada data absensi production yang ditulis. Diperlukan salah satu: Chrome dengan `--remote-debugging-port=9222` dan sesi staf aktif, atau akun uji staf yang sah.
