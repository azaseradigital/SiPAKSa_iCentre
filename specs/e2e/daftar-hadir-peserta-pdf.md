# E2E — Unduh PDF Daftar Hadir Peserta (Absensi Panitia Kegiatan)

- **Sumber kebutuhan:** Permintaan pengguna — "daftar absen peserta hadir saya
  mau download PDF-nya" pada tab Absensi acara Panitia Kegiatan.
- **Perilaku yang diuji:** Tombol **Unduh PDF** di kepala kartu "Absensi harian"
  mengunduh `Daftar_Hadir_Peserta_<event>_<tanggal>_<stempel>.pdf` berisi
  peserta yang **tercatat hadir pada sesi dan tanggal aktif**, urut A–Z, dengan
  kolom No, No. Peserta, Nama, Lembaga · Unit, Ruangan, jam Pagi/Siang/Pulang,
  dan Tanda Tangan. Tombol nonaktif bila belum ada peserta tercatat pada sesi
  aktif.
- **Rekomendasi:** Recommended — fitur ekspor terlihat pengguna (non-kritis,
  tidak mengubah data).
- **Status:** **Done (2026-12-14)** — dicek di browser lokal dan check script.

## Lingkungan & Prasyarat

- Aplikasi lokal (`npm run dev`, port 5200) dengan Worker/D1 lokal yang berisi
  minimal 1 acara `kegiatan_panitia` dengan beberapa peserta dan absensi
  tercatat pada satu tanggal.
- Akun yang dapat membuka menu Panitia Kegiatan → tab Absensi (canAbsen tidak
  wajib untuk mengunduh).
- Minimal satu peserta tercatat pada sesi yang dipilih (jam pagi/siang/pulang
  terisi) dan satu peserta berstatus izin/sakit/alfa atau belum tercatat.

## Skenario

1. **Unduh daftar hadir sesi aktif**
   - Buka acara → tab Absensi → pilih tanggal dengan data → pilih sesi (mis.
     Masuk pagi).
   - Klik tombol "Unduh PDF" pada kepala kartu.
   - File `Daftar_Hadir_Peserta_<event>_<tanggal>_<stempel>.pdf` terunduh.
   - Toast sukses: "Daftar hadir peserta diunduh" dengan jumlah peserta, label
     sesi, tanggal, dan jumlah halaman A4.

2. **Isi PDF sesuai sesi dan tanggal terpilih**
   - Buka PDF: kop "DAFTAR HADIR PESERTA", nama acara, rentang tanggal & lokasi,
     baris tanggal + label sesi + "N peserta hadir", tanggal cetak.
   - Hanya peserta yang tercatat pada sesi terpilih yang tercetak (jumlah sama
     dengan badge "Tercatat"); peserta sesi lain/tanggal lain tidak ikut.
   - Nama urut A–Z, kode peserta, lembaga · unit, ruangan, jam sesi, dan kolom
     Tanda Tangan tampil; kontak peserta tidak tercetak.

3. **Ganti sesi mengubah daftar**
   - Pilih sesi lain (mis. Masuk siang) → Unduh PDF → isi daftar mengikuti sesi
     tersebut (label sesi dan jumlah berubah).

4. **Tidak ada peserta hadir pada sesi**
   - Pilih sesi/tanggal yang belum punya catatan → tombol "Unduh PDF" nonaktif.

5. **Banyak peserta (halaman lanjutan)**
   - Bila peserta hadir > 1 halaman, halaman kedua memakai judul
     "DAFTAR HADIR PESERTA (lanjutan)", kepala tabel terulang, nomor peserta
     berlanjut, dan footer "halaman / total" benar.

## Bukti

### 2026-12-14 — Browser lokal + check script

- **Lingkungan:** Vite `http://localhost:5173`, Chrome CDP (login Super Admin,
  Akun Azali Abdul Ghani), data acara Workshop Kepengasuhan Pesantren
  (234 peserta, acara 13–16 Desember 2026). Hanya baca data; tidak ada
  penulisan ke server.
- **Skenario 1 — lolos:** Tab Absensi tanggal 14 Des 2026 sesi Pulang (203
  tercatat). Klik "Unduh PDF" → terunduh
  `Daftar_Hadir_Peserta_workshop_kepengasuhan_2026_2026_12_14_1797247810155.pdf`
  (242 KB, 11 halaman). Toast: "Daftar hadir peserta diunduh — 203 peserta
  hadir · Pulang · Senin, 14 Desember 2026 · 11 halaman A4."
  Bukti: `sipaksa-absensi-tab.png`, `sipaksa-absensi-toast.png` (temp).
- **Skenario 2 — lolos:** PDF dibuka di Chrome PDF viewer: kop "DAFTAR HADIR
  PESERTA", nama acara, rentang tanggal & lokasi, baris "Senin, 14 Desember
  2026 · Pulang (Mulai 17.00 WIB) · 203 peserta hadir", tanggal cetak, kolom
  No / No. Peserta / Nama / Lembaga / Ruangan / Pagi / Siang / Pulang /
  Tanda Tangan; urut A–Z; kontak tidak tercetak. Bukti:
  `sipaksa-pdf-preview.png` (temp).
- **Skenario 3–5 — terverifikasi lewat `npm run check:daftar-hadir-pdf`**
  (40 cek lolos: filter sesi/tanggal, sesi siang berbeda, daftar kosong,
  halaman lanjutan 90 peserta, nama berkas).
- **Regresi:** `npm run check:daftar-peserta-ruang-pdf` 34 cek lolos;
  `tsc -p tsconfig.app.json` tidak ada error pada file yang diubah.

