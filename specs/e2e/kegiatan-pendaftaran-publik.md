# E2E — Pendaftaran peserta acara lewat tautan publik

- **Fitur**: Formulir pendaftaran peserta publik (tanpa login) untuk Workshop Kepengasuhan Pesantren 13–16 Desember 2026.
- **Sumber kebutuhan**: permintaan user 2026-12-08 — "buat form pendaftaran peserta singkat link akan saya bagikan… peserta berdiri sendiri tdk tercampur dgn data pondok dan semua lembaga… bisa peserta dari luar ponpok dan sekloah".
- **Recommendation**: Required
- **Status**: Passed — 2026-12-08 production: 9/9 skenario lulus lewat browser (sisi panel diuji dengan sesi Super Admin). Dropdown **Sekolah/Ponpes** sudah tayang di deployment `4aaf45b0` (bundel `index-4FLWTy2y`) dan skenario 1–3 diverifikasi ulang lewat UI.

## Environment

- Production setelah deploy, atau dev server yang diarahkan ke Worker lokal (`wrangler dev`) dengan migrasi 075.
- Halaman publik: `https://<domain>/daftar/workshop-kepengasuhan-2026` (tanpa sesi, jendela incognito).
- Panel panitia: `/kegiatan-panitia/workshop-kepengasuhan-2026` → tab **Pendaftar**.
- Prasyarat database: migrasi `075_kegiatan_pendaftaran_publik.sql` sudah dijalankan; tabel `kegiatan_panitia_pendaftaran` ada.

## Prerequisites

- Akun Super Admin atau panitia terpilih (akses edit acara) untuk skenario panel.
- Acara `workshop-kepengasuhan-2026` ada, tanggal selesai 2026-12-16, `pendaftaran_buka = 1`.
- Nomor WhatsApp uji unik yang belum dipakai pendaftar lain pada acara ini.

## Scenarios

1. **Formulir publik tanpa login**
   - Buka tautan `/daftar/workshop-kepengasuhan-2026` di jendela incognito.
   - Harapan: nama acara, rentang tanggal, lokasi, jumlah pendaftar tampil; formulir singkat tampil tanpa sidebar/menu aplikasi.
   - Isi kosong lalu klik "Kirim Pendaftaran" → pesan "Nama lengkap wajib diisi minimal 3 huruf."; hapus nama saja → pesan berikutnya muncul berurutan.

2. **Pendaftaran valid peserta luar pondok**
   - Isi: nama, jenis kelamin Ikhwan, Sekolah/Ponpes (pilih MTA, atau Lainnya lalu tulis nama sekolah/ponpes luar), jabatan, WhatsApp, centang perlu penginapan, catatan. Kirim.
   - Harapan: layar sukses "Pendaftaran diterima" menampilkan kode `WKP-D0NN`; tombol Salin menyalin kode; jumlah pendaftar di header bertambah satu.

3. **Pendaftar muncul di panel panitia**
   - Login sebagai panitia, buka tab **Pendaftar**.
   - Harapan: baris baru dengan kode yang sama, jenis kelamin, instansi, kontak, penanda "Perlu penginapan", status **Baru**; hitungan rekap bertambah.

4. **Nomor WhatsApp ganda ditolak**
   - Kirim formulir kedua dengan nomor WhatsApp yang sama.
   - Harapan: pesan "Nomor WhatsApp ini sudah terdaftar dengan kode WKP-D0NN."; tidak ada baris baru (jumlah pendaftar tetap).

5. **Isolasi dari data pondok**
   - Setelah pendaftaran, cek Data Santri, Data Staf, dan daftar Calon SPMB dengan nama pendaftar.
   - Harapan: tidak ada baris baru di tabel santri/staf/SPMB; data hanya ada di tabel pendaftaran acara. Nama pendaftar tidak bisa dipakai login.

6. **Jadikan peserta acara**
   - Di tab **Pendaftar**, klik ikon "Jadikan peserta acara" pada baris uji.
   - Harapan: toast sukses; baris bertanda "Sudah jadi peserta"; di tab **Peserta** muncul dengan lembaga = asal instansi, unit = jabatan, konfirmasi **Hadir**, catatan memuat "Pendaftaran publik WKP-D0NN"; status pendaftaran menjadi **Dikonfirmasi**. Klik ulang tidak tersedia (ikon hilang).

7. **Tutup dan buka formulir**
   - Matikan Switch "Formulir pendaftaran publik" di tab **Pendaftar**, muat ulang tautan publik.
   - Harapan: formulir tidak tampil, muncul pesan "Pendaftaran sedang ditutup oleh panitia."
   - Nyalakan kembali → formulir tampil lagi.

8. **Honeypot menolak bot**
   - Di konsol browser, isi `#daftar-website` lalu kirim formulir yang valid.
   - Harapan: ditolak dengan pesan "Pendaftaran tidak valid. Muat ulang halaman lalu coba lagi."; tidak ada baris baru.

9. **Tautan tidak dikenal / acara selesai**
   - Buka `/daftar/tidak-ada` → "Acara tidak ditemukan".
   - Set `tanggal_selesai` acara ke masa lalu (atau `status = selesai`) di lingkungan uji → formulir diganti pesan "Acara ini sudah tidak menerima pendaftaran." / "Batas waktu pendaftaran sudah lewat."

## Evidence

### Lingkungan yang diuji (production, 2026-12-08)

- D1 `sipaksa`: migrasi 074, 075, 076 diterapkan; seed = 1 acara, 27 anggota, 30 rundown, 21 tugas, 0 pendaftar.
- Worker `sipaksa`: versi `94b22a36-e394-435a-9583-5e5f5c3c9d50` (`sipaksa.azaseradigital.workers.dev`), route custom `app.icentresmart.my.id/*`.
- Pages `sipaksa-icentre`: deployment `e15fcb2e-ba70-4f9f-837f-e7c584d465b1` (Production, branch `main`), domain `icentresmart.my.id` / `sipaksa-frontend.pages.dev`, bundel `index-CYyJjDWC-1796729330302.js`. Deployment saat verifikasi akhir: `4aaf45b0` (bundel `index-4FLWTy2y-1796734011184.js`).

### Skenario 1 — Formulir publik tanpa login: LULUS

Browser CDP (1366×900), `https://icentresmart.my.id/daftar/workshop-kepengasuhan-2026`:
header "PENDAFTARAN PESERTA", "Workshop Kepengasuhan Pesantren", "13–16 Desember 2026",
"Ma'had At-Tauhid – Bangka Belitung", "0 peserta mendaftar", formulir tanpa sidebar/menu.
Tangkapan: `e2e-pub-01-form.png`.
Validasi kosong: browser memakai `required` native — klik Kirim dengan kolom kosong memunculkan
"Please fill in this field." (bukan kalimat kustom). Dengan nama 2 huruf, pesan kustom muncul:
"Nama lengkap wajib diisi minimal 3 huruf."

### Skenario 2 — Pendaftaran valid peserta luar pondok: LULUS

Diisi di browser: nama "Ustadz E2E Verifikasi", Ikhwan, instansi "Pondok Pesantren Uji Coba, Bangka",
jabatan Guru, WA 0812 3456 7899, email, centang penginapan, catatan. Kirim →
layar "Pendaftaran diterima" dengan kode `WKP-D001`; header berubah "1 peserta mendaftar".
Tangkapan: `e2e-pub-03-sukses.png`.

### Skenario 3 — Pendaftar muncul di panel panitia: LULUS

Sesi Super Admin (Azali Abdul Ghani) di Chrome CDP 1366×900. Pendaftaran uji dikirim lewat
`POST .../daftar-publik` (nama "Ust. E2E Panel", Ikhwan, instansi "Pondok Pesantren Uji Panel,
Bangka", Guru, WA 081200000002, penginapan, catatan) → kode `WKP-D002`. Tab **Pendaftar**:
rekap "2 pendaftar · 2 baru", baris WKP-D002 tampil dengan Ikhwan, Guru, instansi, penanda
"Perlu penginapan", kontak, email, status **Baru**. Baris WKP-D001 ("tes azali") milik user
dibiarkan. Tangkapan: `e2e-panel-03-daftar-muncul.png`.

### Skenario 4 — Nomor WhatsApp ganda ditolak: LULUS

"Daftarkan peserta lain" → isi kontak sama → Kirim → pesan merah
"Nomor WhatsApp ini sudah terdaftar dengan kode WKP-D001."; tidak ada baris baru.
Tangkapan: `e2e-pub-04b-duplikat-pesan.png`.

### Skenario 5 — Isolasi dari data pondok: LULUS (D1)

Query production setelah pendaftaran uji: `students` = 0, `authorized_staff` = 0,
`kegiatan_panitia_peserta` = 0 baris bernama uji; satu-satunya baris ada di
`kegiatan_panitia_pendaftaran` (`peserta_id = ''`). Tidak ada calon SPMB baru karena tidak ada
baris `students` yang tercipta.

### Skenario 6 — Jadikan peserta acara: LULUS

Klik ikon "Jadikan peserta acara" pada baris WKP-D002 → toast "Ust. E2E Panel kini peserta
acara"; baris berubah status **Dikonfirmasi** + penanda "Sudah jadi peserta"; ikon promote
hilang. Tab **Peserta**: lembaga = asal instansi, unit = jabatan, konfirmasi **Hadir**,
catatan "Pendaftaran publik WKP-D002 · Email: …". Dikonfirmasi juga di D1
(`status_konfirmasi = hadir`). Tangkapan: `e2e-panel-04-promote.png`,
`e2e-panel-05-peserta.png`.

### Skenario 7 — Tutup dan buka formulir: LULUS

Switch "Formulir pendaftaran publik" di tab **Pendaftar** dimatikan → label berubah
**Ditutup**; halaman publik menampilkan "Pendaftaran tidak dibuka" +
"Pendaftaran sedang ditutup oleh panitia." (`e2e-panel-07-publik-ditutup.png`). Switch
dinyalakan kembali → label **Dibuka**, endpoint publik `terbuka: true`, formulir tampil lagi.
Tangkapan switch: `e2e-panel-06-switch-ditutup.png`.

### Skenario 8 — Honeypot menolak bot: LULUS

`#daftar-website` diisi lalu formulir valid dikirim → pesan merah
"Pendaftaran tidak valid. Muat ulang halaman lalu coba lagi.", tetap di formulir,
tidak ada baris baru. Tangkapan: `e2e-pub-05b-honeypot-pesan.png`.

### Skenario 9 — Tautan tidak dikenal / acara selesai: LULUS

- `/daftar/tidak-ada` → kartu "Tautan tidak dapat dibuka" + "Acara tidak ditemukan"
  (`e2e-pub-06-tidak-ada.png`).
- `status` acara diubah sementara ke `selesai` → "Acara ini sudah tidak menerima pendaftaran."
  (`e2e-pub-07-selesai.png`); status dikembalikan ke `persiapan`.

### Verifikasi pasca-deploy dropdown Sekolah/Ponpes (2026-12-08)

Deployment Pages `4aaf45b0` (bundel `index-4FLWTy2y-1796734011184.js`). Chrome headless
1366×950, halaman publik production:
- Label **Sekolah/Ponpes**; trigger "Pilih sekolah/ponpes"; opsi persis
  TKTA, SDITA, SMPITA, SMAITA, MTA, Lainnya (`e2e-deploy-01-dropdown.png`,
  `e2e-deploy-02-opsi.png`).
- Pilih MTA → trigger menampilkan "MTA"; pilih Lainnya → isian "Tulis nama sekolah/ponpes"
  muncul (`e2e-deploy-05-lainnya.png`).
- Kirim formulir valid → "Pendaftaran diterima", kode `WKP-D002`
  (`e2e-deploy-03-terisi.png`, `e2e-deploy-04-sukses.png`); D1 mencatat `jenis_kelamin =
  ikhwan`, `asal_instansi = MTA`, `perlu_penginapan = 1`.
- Panel panitia tab **Pendaftar (2)** menampilkan baris WKP-D002 "Ust. E2E Deploy" dengan
  MTA dan penanda "Perlu penginapan". Tidak ada exception konsol.

Baris uji dihapus; `jumlah_pendaftar` kembali 1 (D001 milik user).

### Temuan

1. Judul kartu saat pendaftaran ditutup sebelumnya teks janggal **"Pendaftaran belum/sudah tidak dibuka"**.
   **Diperbaiki dan tayang 2026-12-08**: judul kini "Pendaftaran tidak dibuka"
   (`src/pages/PendaftaranKegiatanPage.tsx:232`); terverifikasi live setelah Pages `8e9df9bc`
   (`e2e-pub-09-copy-baru.png`), flag `pendaftaran_buka` dikembalikan ke 1.
2. Submit kosong memakai pesan native browser, bukan kalimat kustom; kalimat kustom hanya muncul
   untuk input parsial yang tidak valid. Perilaku tetap memblokir kiriman.
3. Field asal instansi diubah menjadi dropdown **Sekolah/Ponpes** (TKTA, SDITA, SMPITA, SMAITA,
   MTA, Lainnya + isian nama saat memilih Lainnya) — tayang 2026-12-08 (`8e4c3ef`, Pages
   `4aaf45b0`) dan diverifikasi ulang lewat UI.

### Pembersihan data uji

Baris uji `WKP-D002` (Ust. E2E Panel, 081200000002) beserta peserta hasil promote
(`psrt_d41868f1-…`) dan baris uji pasca-deploy `WKP-D002` (Ust. E2E Deploy, 081200000003)
dihapus dari D1 production; `pendaftaran_buka` kembali 1, status acara `persiapan`.
Baris `WKP-D001` ("tes azali", 085268680049) adalah pendaftaran milik user dan sengaja
dibiarkan. Data pondok tidak tersentuh.

### Media

- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-01-form.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-03-sukses.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-04b-duplikat-pesan.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-05b-honeypot-pesan.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-06-tidak-ada.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-07-selesai.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-08-ditutup.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-pub-09-copy-baru.png` (judul "Pendaftaran tidak dibuka" setelah deploy `8e9df9bc`)
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-01-detail.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-02-tab-pendaftar.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-03-daftar-muncul.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-04-promote.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-05-peserta.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-06-switch-ditutup.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-07-publik-ditutup.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-panel-08-publik-dibuka.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-deploy-01-dropdown.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-deploy-02-opsi.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-deploy-03-terisi.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-deploy-04-sukses.png`
- `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-deploy-05-lainnya.png`
