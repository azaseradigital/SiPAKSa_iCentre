# E2E — Tab Anggota (panitia + peserta) di detail acara

- **Fitur**: Detail acara Panitia Kegiatan mendapat tab **Anggota** berisi satu daftar baca-saja gabungan **panitia + peserta**. Setiap baris menampilkan nama, badge jenis (Panitia/Peserta), peran panitia atau status konfirmasi peserta, lembaga/unit, dan kontak (email akun panitia atau kontak peserta). Tersedia pencarian dan filter **Semua / Panitia / Peserta** dengan hitungan. Tidak ada tombol tambah/ubah/hapus di tab ini.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "buat menu daftar Anggota : untuk dilihat setiap"; pilihan user lewat pertanyaan klarifikasi: isi **panitia + peserta**, akses **semua staf login**, penempatan **tab di detail acara**.
- **Recommendation**: Recommended — fitur baca-saja tanpa perubahan data, tetapi menambah alur yang dilihat staf di browser.
- **Status**: **Pending** — QA visual lokal 2026-12-10 sudah mencakup skenario 1–6 dan 8; tab juga terverifikasi di produksi (skenario 1–5). Skenario 7 (akses staf non-admin) masih perlu dijalankan formal lewat `/e2e-tester`.

## Environment

- Dev server lokal (`npm run dev`, `http://localhost:5199`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` → tab **Anggota**.
- Data D1 acara (2026-12-10): 210 peserta (semuanya berstatus hadir) + 34 panitia; 211 pendaftar.

## Prerequisites

- Login staf. Untuk skenario akses, siapkan satu akun **staf non-admin** yang bisa membuka detail acara (bukan pemilik `access.canEdit`).
- Jangan mengubah data peserta/panitia selama uji; tab ini hanya membaca.
- Data live dapat bertambah; angka di spec adalah kondisi 2026-12-10.

## Scenarios

1. **Tab Anggota tampil dengan hitungan**
   - Buka detail acara → klik tab **Anggota**.
   - Harapan: label tab `Anggota (N)` dengan N = jumlah peserta + panitia (244 pada data 2026-12-10); deskripsi kartu "244 anggota · 34 panitia · 210 peserta".

2. **Baris panitia**
   - Periksa baris-baris pertama.
   - Harapan: 34 baris pertama berbadge **Panitia**; kolom Peran menampilkan jabatan (mis. Ketua, Penanggung Jawab, MC Hari 3); kontak menampilkan email akun bila ditautkan, "—" bila tidak.

3. **Baris peserta**
   - Gulir melewati 34 baris panitia.
   - Harapan: baris berikutnya berbadge **Peserta**; kolom Peran/Keterangan menampilkan status konfirmasi (Hadir/Izin/Tidak hadir/Belum konfirmasi); Lembaga/Unit dan Kontak terisi sesuai data peserta.

4. **Pencarian**
   - Ketik "monica" pada kotak cari.
   - Harapan: tersisa 1 baris (Monica Fachreni, Peserta, Hadir, Ma'had Tahfizh Al-Quran Assunnah / Bendahara Sekolah, 081959378424). Kata kunci yang tidak cocok (mis. "zzz") menampilkan "Tidak ada anggota yang cocok dengan pencarian." Pencarian juga cocok pada peran, lembaga, unit, dan kontak.

5. **Filter jenis**
   - Klik **Panitia (34)**, lalu **Peserta (210)**, lalu **Semua (244)**.
   - Harapan: jumlah baris mengikuti filter dan tidak ada baris dengan jenis lain; tombol aktif ditandai `data-state=on`.

6. **Pencarian + filter digabung**
   - Pilih filter **Peserta**, cari "ustadz".
   - Harapan: 0 baris karena panitia dikecualikan filter; pesan kosong tampil.

7. **Baca-saja untuk semua staf login**
   - Buka tab dengan akun staf non-admin yang diizinkan melihat acara.
   - Harapan: tab **Anggota** tetap terlihat dan terisi; tidak ada tombol tambah/ubah/hapus maupun kontrol yang mengubah data di dalam tab (tombol Ubah/Hapus acara di header tetap mengikuti `access.canEdit`).

8. **Lebar 390 px**
   - Kecilkan viewport ke 390 px.
   - Harapan: baris tab dapat digulir horizontal tanpa memecah halaman; tabel tidak membuat halaman melebar (`document.scrollWidth ≤ innerWidth`); kolom tetap terbaca.

## Evidence

QA visual lokal **2026-12-10** (WIB) di `http://localhost:5199/kegiatan-panitia/workshop-kepengasuhan-2026`, sesi Super Admin, data D1 production dibaca saja. Artefak di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\`.

1. **Tab Anggota tampil** — Passed (QA lokal)
   - Tab `Anggota (244)`; deskripsi "244 anggota · 34 panitia · 210 peserta"; 244 baris tabel. Bukti: `anggota-desktop.png`.

2. **Baris panitia** — Passed (QA lokal)
   - 34 baris pertama berbadge `Panitia`; contoh: Ustadz Ali Agustian, LC / Penanggung Jawab / Ponpes IC- at-tauhid / —; Azali / Ketua / MTA / ponpesic.attauhid@gmail.com.

3. **Baris peserta** — Passed (QA lokal)
   - Baris ke-35 dst. berbadge `Peserta`; contoh Nurul Khairina / Hadir / SMPITA · Guru Mupel / 085158080417; Hafidz Nuzril Ilham / Hadir / MTA · Santri / 083176743982.

4. **Pencarian** — Passed (QA lokal)
   - "monica" → 1 baris (Monica Fachreni); "zzz" → 0 baris + pesan "Tidak ada anggota yang cocok dengan pencarian."

5. **Filter jenis** — Passed (QA lokal)
   - Panitia → 34 baris (semua `Panitia`); Peserta → 210 baris (semua `Peserta`); Semua → 244 baris.

6. **Pencarian + filter** — Passed (QA lokal)
   - Filter Peserta + kata kunci "ustadz" → 0 baris (dijelaskan oleh uji unit `saring filter dan kata kunci digabung`).

7. **Baca-saja untuk staf non-admin** — Belum dijalankan
   - Di sesi Super Admin, tab tidak merender tombol tambah/ubah/hapus. Akses akun staf non-admin perlu diuji formal.

8. **Lebar 390 px** — Passed (QA lokal)
   - `innerWidth 390`, `document.scrollWidth 375`; tab bar digulir, tabel terbaca. Bukti: `anggota-390-head.png`, `anggota-390.png`.

**Unit**: `npm run check:kegiatan-panitia` — **57 cek lolos**, 15 di antaranya baru untuk `gabungAnggotaKegiatan`, `saringAnggota`, dan `rekapAnggota` (urutan panitia→peserta, email panitia sebagai kontak, pencarian nama/peran/unit, filter+kueri, daftar kosong). `tsc -p tsconfig.app.json`: 674 error baseline lama, **0 error** di berkas terkait.

### 2026-12-10 — produksi Pages `496595be` (commit `c48a9e5`)

`https://icentresmart.my.id/kegiatan-panitia/workshop-kepengasuhan-2026`, Super Admin, data D1 live (211 peserta, 33 panitia):

- Tab `Anggota (244)`; deskripsi "244 anggota · 33 panitia · 211 peserta". Bukti: `prod-anggota-tab.png`.
- Ringkasan tautan: "11 peserta juga tercatat sebagai panitia — … Peserta tanpa panitia: 200."; 11 baris "Juga peserta: <nama>" pada baris panitia tertaut.
- Tombol tambah/ubah/hapus tetap tidak ada di tab ini; tab hanya membaca data.
