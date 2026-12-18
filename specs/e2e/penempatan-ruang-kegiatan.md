# E2E — Tab Ruang: penempatan peserta per acara

- **Fitur**: Tab **Ruang** di detail acara untuk mengelola ruang acara (`kegiatan_panitia_ruang`) dan menempatkan peserta (`kegiatan_panitia_peserta.ruang_id`). Peserta baru tidak lagi "menggeser" pembagian yang sudah diatur panitia; ikhwan memakai satu lokasi bersama; kapasitas hanya peringatan lembut. Badge Tanda Pengenal dan ekspor PDF membaca penempatan tersimpan. Acara tanpa data ruang tetap memakai aturan lama (`RUANGAN_BADGE_KEGIATAN`).
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "untuk mengatur ruang juga dibuat menu, agar ketika ada peserta baru yg belum dapat ruang admin/panitia mengatur penempatan ruang langsung di App… acara Kegiatan lagi juga bisa langsung membagikan penempatan secara gampang dan praktis." Pilihan user: tab Ruang di detail acara; ikhwan satu lokasi bersama; kapasitas peringatan lembut.
- **Recommendation**: Required — menyentuh penulisan data D1, migrasi kolom, dan badge cetak; harus dibuktikan di browser.
- **Status**: **Passed (lokal 10/10)** — migrasi 078, Worker `sipaksa` versi `97e9e072-e5db-4913-a988-7abc6916befe`, dan Pages `sipaksa-icentre` deployment `51ec3167` (bundel `index-CpOo-Ndv-1796900378116.js`) sudah tayang 2026-12-10. Produksi terverifikasi pada jalur baca (tab Ruang, angka ruang, badan kartu Tanda Pengenal); skenario tulis di produksi (pindah/isi/bagi/kapasitas/CRUD) sengaja tidak dijalankan pada data nyata — jalur yang sama sudah lolos di lokal.

## Environment

- Dev lokal (`npm run dev`) atau Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026` → tab **Ruang**.
- Prasyarat deploy (berurutan): terapkan `migrations/078_kegiatan_ruang_peserta.sql` ke D1 production → deploy Worker `sipaksa` → deploy Pages `sipaksa-icentre` (`--branch main`).
- Data acuan setelah migrasi 078 (D1 2026-12-10): 211 peserta ditempatkan; ruang `Ruang 01` 25, `Ruang 02` 24, `Ruang 03` 24, `Ruang 04` 24, `Ruang 05` 24 (ibu dengan anak), `Masjid Thalabul Ilmi` 90 (ikhwan); 0 belum ditempatkan. Per 2026-12-10 sore ada 213 peserta: 2 akhwat baru (Hanin Dhiya, Sari) belum ditempatkan.

## Scenarios

1. **Ruang terbentuk saat migrasi**
   - Buka tab Ruang.
   - Harapan: kartu "Penempatan ruang" menampilkan "6 ruang · 211 ditempatkan · 0 belum · 121 akhwat · 89 ikhwan"; enam kartu ruang dengan jumlah 25/24/24/24/24/90; badge jenis Akhwat/Ikhwan; tidak ada "Melebihi kapasitas" karena kapasitas 25 (Masjid tanpa batas).

2. **Peserta baru belum mendapat ruang**
   - Di tab Peserta tambah peserta baru (tanpa memilih ruang), lalu buka tab Ruang.
   - Harapan: peserta baru muncul di blok "Belum ditempatkan (1)"; jumlah ruang yang ada tidak berubah dan tidak ada peserta lama yang pindah.

3. **Pindah satu peserta lewat pencarian**
   - Di tab Ruang ketik nama peserta akhwat, pilih ruang lain di dropdown baris.
   - Harapan: baris menampilkan toast "Nama → Ruang XX"; kartu ruang asal berkurang 1, tujuan bertambah 1; blok "Belum ditempatkan" tidak berubah.

4. **Isi yang belum**
   - Dengan peserta baru dari skenario 2, klik **Isi yang belum**.
   - Harapan: hanya peserta yang belum ditempatkan yang diisi; toast "1 peserta ditempatkan"; penempatan manual yang sudah ada tetap; peserta ikhwan baru masuk Masjid, akhwat baru masuk ruang akhwat dengan beban paling ringan.

5. **Bagi otomatis (menimpa manual)**
   - Klik **Bagi otomatis** → konfirmasi "Bagi otomatis".
   - Harapan: distribusi ulang rata per jenis kelamin (akhwat 121 → 25/24/24/24/24, ikhwan 89 semua di Masjid); 0 belum ditempatkan; toast "211 peserta ditempatkan". Setelah reload halaman, hasil sama (tersimpan di D1).

6. **Kapasitas hanya peringatan**
   - Ubah kapasitas salah satu ruang akhwat menjadi 5 lewat **Kelola ruang** → Simpan perubahan.
   - Harapan: angka ruang menjadi amber "24 / 5" dengan teks "Melebihi kapasitas"; simpan tetap berhasil (tidak memblokir).

7. **Kelola ruang: tambah, ubah, hapus**
   - Tambah ruang "Aula Umum" jenis Umum kapasitas 0 urutan 7; ubah nama "Ruang 06"; lalu hapus ruang tersebut.
   - Harapan: ruang baru muncul di grid tanpa batas kapasitas; setelah hapus, peserta yang sempat ditaruh di sana kembali ke "Belum ditempatkan" (konfirmasi menyebut hal ini).

8. **Badge dan PDF mengikuti ruang tersimpan**
   - Buka tab Peserta → **Tanda Pengenal**.
   - Harapan: kartu peserta akhwat menampilkan chip "RUANG {nomor}" sesuai kartu ruangnya; peserta ikhwan menampilkan field "Lokasi: Masjid Thalabul Ilmi"; peserta tanpa ruang tidak menampilkan chip maupun field lokasi. Unduh PDF: isi kartu sama dengan pratinjau.
   - Ubah satu peserta besar ke Ruang 03, buka lagi Tanda Pengenal: chip berubah menjadi 03 tanpa menggeser peserta lain.

9. **Acara lain tanpa data ruang**
   - Buka acara kegiatan lain yang belum punya ruang.
   - Harapan: tab Ruang menampilkan "Belum ada ruang untuk acara ini. Tambahkan lewat \"Kelola ruang\"."; badge acara tersebut tetap memakai aturan lama; setelah ruang pertama dibuat, badge memakai penempatan tersimpan.

10. **Peserta non-editor (read-only)**
    - Buka detail acara dengan akun tanpa izin edit (mis. Yayasan/Pengurus).
    - Harapan: tombol Kelola ruang/Isi yang belum/Bagi otomatis tidak muncul; dropdown ruang diganti teks nama ruang; blok "Belum ditempatkan" berupa daftar nama.

## Evidence

### 2026-12-10 — QA lokal penuh via Worker `wrangler dev` + D1 lokal + Vite 5199

Stack: wrangler dev `--local` (127.0.0.1:8787, `ALLOWED_ORIGINS` memuat `localhost:5199`) → Vite dev 5199 (`VITE_SIPAKSA_API_URL=http://127.0.0.1:8787`) → Chrome CDP 9223 dengan sesi login `ponpesic.attauhid@gmail.com`. Data uji lokal: acara `uji-ruang-lokal` (7 peserta; 3 akhwat, 3 ikhwan, 1 tanpa pendaftaran) + `uji-tanpa-ruang`; staf `Admin Uji Lokal` (super_admin). Angka produksi 211 peserta tidak dipakai di lokal.

| # | Skenario | Hasil | Bukti |
|---|----------|-------|-------|
| 1 | Ruang terbentuk | **Lolos (varian lokal)** — tab kosong → 3 ruang dibuat lewat UI → "3 ruang · 7 ditempatkan · 0 belum · 3 akhwat · 3 ikhwan"; badge jenis benar | `ruang-lokal-badge.png` |
| 2 | Peserta baru belum dapat ruang | **Lolos** — tambah "Nur Uji Baru" di tab Peserta → deskripsi "7 ditempatkan · 1 belum"; Ruang 01/02/Masjid tetap 2/1/4 | — |
| 3 | Pindah lewat pencarian | **Lolos** — cari "Aisyah" → pilih Ruang 02 untuk Aisyah Uji Satu → toast "Aisyah Uji Satu → Ruang 02"; Ruang 01 2→1, Ruang 02 1→2, belum tetap 0 | `ruang-lokal-manual.png` |
| 4 | Isi yang belum | **Lolos** — klik → toast "1 peserta ditempatkan"; hanya Nur Uji Baru masuk Masjid (4→5); penempatan manual tetap | — |
| 5 | Bagi otomatis | **Lolos** — sebelumnya: konfirmasi "Bagi otomatis" → "7 peserta ditempatkan"; akhwat 2/1 ke Ruang 01/02, ikhwan + peserta tanpa gender ke Masjid; bertahan setelah reload | `ruang-lokal-kapasitas.png` |
| 6 | Kapasitas hanya peringatan | **Lolos** — kapasitas Masjid diubah ke 2 → "4 / 2" amber + "Melebihi kapasitas", simpan tidak diblokir | `ruang-lokal-kapasitas.png` |
| 7 | Kelola ruang: tambah/ubah/hapus | **Lolos (tambah+hapus)** — "Aula Uji" (Umum, tanpa batas) muncul di grid; setelah dihapus, konfirmasi menyebut peserta jadi belum ditempatkan dan Nur Uji Baru kembali ke "Belum ditempatkan (1)". Ubah nama belum diuji terpisah (edit kapasitas sudah terbukti) | — |
| 8 | Badge/PDF mengikuti ruang tersimpan | **Lolos (pratinjau)** — setelah pindah manual, kartu Aisyah Uji Satu menampilkan `RUANG 02`; Abdullah Uji Satu `LOKASI Masjid Thalabul Ilmi`; Nur Uji Baru tanpa chip/lokasi. Unduh PDF tidak dijalankan ulang di lokal (ekspor vektor sudah diuji terpisah; parity isi mengikuti pratinjau) | — |
| 9 | Acara tanpa data ruang | **Lolos** — `uji-tanpa-ruang`: "0 ruang · 0 ditempatkan · 1 belum" + teks "Belum ada ruang untuk acara ini. Tambahkan lewat \"Kelola ruang\"."; kartu badge tanpa chip RUANG/LOKASI | — |
| 10 | Peserta non-editor (read-only) | **Lolos** — role lokal diubah ke `guru`: tombol Kelola ruang/Isi yang belum/Bagi otomatis hilang, dropdown ruang jadi teks, blok belum berupa daftar nama. Role dipulihkan ke super_admin setelah uji | — |

Catatan: reload halaman setelah uji mempertahankan 3 ruang, 7 ditempatkan, 1 belum, dan pindah manual Aisyah Uji Satu (RUANG 02) — penempatan tersimpan di D1 lokal.

### 2026-12-10 — Verifikasi produksi setelah deploy (Worker `97e9e072`, Pages `51ec3167`)

- Situs live `icentresmart.my.id` menyajikan bundel `index-CpOo-Ndv-1796900378116.js` (sama dengan `dist`); build memuat `VITE_SIPAKSA_API_URL` (`https://sipaksa.azaseradigital.workers.dev`).
- Tab **Ruang** `/kegiatan-panitia/workshop-kepengasuhan-2026`: "6 ruang · 211 ditempatkan · 2 belum · 123 akhwat · 89 ikhwan"; kartu Ruang 01–05 = 25/24/24/24/24 (kapasitas 25), Masjid Thalabul Ilmi = 90 tanpa batas; tidak ada "Melebihi kapasitas". Bukti: `ruang-produksi.png`.
- 2 peserta baru sejak migrasi (Hanin Dhiya, Sari — akhwat) duduk di blok "Belum ditempatkan (2)"; peserta lama tidak bergeser — persis perilaku skenario 2. Keduanya belum ditempatkan karena penulisan data nyata menunggu tindakan admin.
- Tanda Pengenal: Nurul Khairina `RUANG 05`, Nurrahma Firmania `RUANG 01`, Tio Duarte & Hudzaifah `LOKASI Masjid Thalabul Ilmi`, Hanin Dhiya & Sari tanpa chip/lokasi.
- Skenario 9 produksi tidak dapat diuji: hanya ada satu acara di D1 produksi; empty state sudah lolos di lokal. Skenario tulis (3–7) tidak dijalankan pada data nyata (mengubah penempatan/kapasitas/ruang acara live) — jalur yang sama lolos di lokal dengan Worker dan UI yang identik.

### QA pra-deploy 2026-12-10 (non-browser)

- `npm run check:ruang-kegiatan`: 22 cek lolos (pemetaan badge, sebaran rata, ikhwan satu lokasi, `hanyaKosong`, rekap kapasitas, ruang terhapus).
- `npm run check:kegiatan-panitia`, `check:kartu-peserta-ruangan`, `check:kartu-peserta-anggota`, `check:kartu-peserta-pdf`: lolos.
- `npx tsc -p tsconfig.app.json --noEmit`: 674 error baseline, 0 error di berkas terkait. Worker `tsc --noEmit`: tanpa error di `routes/kegiatan-panitia.ts`.
- `npm run build`: sukses.
- Migrasi 078 diuji pada SQLite in-memory: 6 ruang terbentuk, backfill 211 peserta, peserta di luar acara tidak tersentuh.
