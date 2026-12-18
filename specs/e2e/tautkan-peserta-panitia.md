# E2E — Tautan peserta ↔ panitia mengatur kartu dan sertifikat

- **Fitur**: Admin dapat menetapkan bahwa seorang **peserta terdaftar** juga panitia lewat tautan eksplisit di data kepanitiaan (`kegiatan_panitia_anggota.peserta_id`), diatur dari tab **Peserta** → tombol **Atur status panitia**. Setelah tertaut: (a) **Tanda Pengenal** hanya mencetak kartu **PANITIA** untuk orang itu; (b) jenis sertifikat **Peserta** tidak lagi menawarkannya, ia masuk daftar penerima jenis **Panitia**; (c) jenis **Narasumber** tetap semua peserta; (d) sertifikat yang sudah terbit tidak diubah. Migrasi `077_kegiatan_anggota_peserta.sql` mem-backfill tautan dari nama yang identik (huruf kecil, spasi tepi) agar 11 pasangan yang sudah ada langsung berlaku.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "buat admin bisa atur, peserta yg terdaftar jadi panitia. dan kartu dan sertifikat auto mengikuti."
- **Recommendation**: **Required** — operasi admin ini menentukan kartu yang dicetak dan penerbitan sertifikat (state konsekuensial); harus dibuktikan lewat UI pada Worker + D1 sebenarnya.
- **Status**: **Pending** — inti alur sudah terverifikasi di produksi (migrasi 077, Worker, Pages; tautkan/lepas/ubah peran nyata tersimpan di D1). Skenario 9 (hapus peserta, destruktif di acara operasional) dan 10 (akun non-admin) belum dijalankan.

## Environment

- Dev lokal (`npm run dev`, `http://localhost:5199`) **setelah** migrasi 077 diterapkan ke D1 dan Worker baru di-deploy, atau production Pages setelah deploy.
- Detail acara: `/kegiatan-panitia/workshop-kepengasuhan-2026`.
- Data acuan saat spec dibuat (D1): 211 peserta, 33 panitia; backfill nama menautkan 11 pasangan → 200 tanpa panitia, 233 kartu.

## Prerequisites

- **Urutan rilis**: terapkan migrasi 077 lebih dulu, baru deploy Worker. Worker baru mem-`SELECT peserta_id`; bila Worker naik sebelum kolom ada, simpan anggota gagal.
- Sesi staf login dengan `canEdit` pada acara (Super Admin).
- Akun uji kedua dengan akses baca saja (mis. Petugas Monitor) untuk skenario non-admin.
- Browser tab aktif saat mengunduh PDF (tab background men-throttle ekspor).
- Catat jumlah tautan awal (`peserta_id` tidak kosong) agar bisa dipulihkan.

## Scenarios

1. **Backfill migrasi**
   - Terapkan `077_kegiatan_anggota_peserta.sql`, muat ulang detail acara.
   - Harapan: baris panitia yang namanya sama dengan peserta mendapat `peserta_id`; tab Peserta menampilkan badge `Panitia · <peran>` pada mereka (data acuan: 11). Panitia tanpa peserta bernama sama (mis. "Tim CS", "TU semua lembaga") tetap tanpa tautan dan tetap muncul sebagai kartu PANITIA.

2. **Tautkan manual**
   - Tab Peserta, cari peserta tanpa badge, klik ikon **Atur status panitia**.
   - Harapan: dialog menampilkan nama peserta dan Select berisi "Tidak sebagai panitia" + semua panitia; opsi milik peserta lain diberi akhiran "(tertaut peserta lain)" dan nonaktif. Pilih satu panitia → Simpan → toast sukses, dialog tertutup, badge muncul setelah reload, dan baris panitia itu tidak lagi ditawarkan ke peserta lain.

3. **Lepas tautan**
   - Pada peserta yang tertaut, buka dialog → pilih "Tidak sebagai panitia" → Simpan.
   - Harapan: badge hilang setelah reload; data panitia tetap ada di tab Anggota; peserta kembali muncul di daftar penerima jenis **Peserta**.

4. **Saran nama (opsional)**
   - Peserta dengan nama persis sama dengan panitia yang belum tertaut → buka dialog.
   - Harapan: Select langsung menyorot panitia yang namanya cocok; admin tetap bisa mengganti sebelum menyimpan.

5. **Kartu Tanda Pengenal mengikuti**
   - Buka tab Peserta → Tanda Pengenal.
   - Harapan: deskripsi "N peserta tanpa panitia + 33 panitia (M kartu)" dengan N = peserta − tertaut, M = N + 33; teks "K peserta juga tercatat panitia — hanya kartu panitia yang dicetak." Nama tertaut hanya muncul di seksi Panitia (satu kartu `PANITIA`), tidak ada kartu `PESERTA` untuk mereka. Nomor ruang peserta lain tidak bergeser.

6. **Sertifikat mengikuti**
   - Tab Sertifikat, jenis **Peserta**.
   - Harapan: hint "K peserta panitia tidak dicantumkan di sini…" (hanya muncul bila K > 0); daftar penerima = peserta tak tertaut yang belum punya sertifikat jenis itu. Jenis **Panitia**: hint "K peserta ditandai panitia…" dan daftar = tepat K peserta tertaut. Jenis **Narasumber**: semua peserta. Sertifikat yang sudah terbit tetap ada dan tidak berubah jenis.

7. **Tab Anggota (direktori)**
   - Buka tab Anggota.
   - Harapan: baris panitia tertaut menampilkan "Juga peserta: <nama>"; ringkasan "K peserta juga tercatat sebagai panitia — … Peserta tanpa panitia: N."; jumlah baris = panitia + peserta.

8. **Ubah peran tidak menghapus tautan**
   - Dari tab Ringkasan (kelola Panitia & akses), ubah peran seorang panitia tertaut tanpa menyentuh peserta.
   - Harapan: setelah muat ulang, badge dan `peserta_id` tetap; kartu dan sertifikat tetap mengikuti.

9. **Hapus peserta**
   - Hapus satu peserta yang tertaut (uji di event uji, bukan acara operasional).
   - Harapan: baris panitia tetap ada dengan tautan dilepas (`peserta_id` kosong); kartu panitia dan penerima sertifikat Panitia berkurang satu; tidak ada error 500.

10. **Tanpa hak ubah**
    - Masuk sebagai akun `canEdit` = false.
    - Harapan: tombol **Atur status panitia** tidak tampil/aktif, dialog tidak bisa dibuka, tombol buat sertifikat nonaktif; data tidak berubah.

11. **Kompatibilitas Worker lama (tanpa kolom)**
    - Muat aplikasi sebelum migrasi/deploy.
    - Harapan: tidak ada badge panitia di tab Peserta, tidak ada hint "peserta panitia" (hint disembunyikan saat K = 0), jenis Peserta berisi semua peserta yang belum bersertifikat, tanpa error konsol.

## Evidence

### 2026-12-10 — produksi (D1 + Worker + Pages)

Lingkungan: `https://icentresmart.my.id/kegiatan-panitia/workshop-kepengasuhan-2026`, Chrome CDP 9223, Super Admin. Rilis: migrasi `077` diterapkan ke D1 produksi (`changes: 11`), Worker `sipaksa` versi `7b777ee4-e7d5-462f-a78d-ea23dd370542`, Pages deployment `496595be` (commit `c48a9e5`, bundel `index-DUhUThiz-1796893275454.js`; bundel tersaji identik dengan `dist`).

- Data: 211 peserta, 33 panitia; **11 tautan** hasil backfill nama (`SELECT` D1: 33 baris, 11 `peserta_id` terisi). Indeks unik parsial `idx_kegiatan_anggota_peserta` terpasang.
- Skenario 1 (backfill nyata): tab Peserta menampilkan **11 badge** `Panitia · <peran>`; panitia tanpa peserta bernama sama tetap tanpa tautan.
- Skenario 2 (tautkan manual, jalur tulis nyata): "Muhammad Yasser Aldi Pratama" → panitia "Yasser Aldi Pratama — Sie Konsumsi"; D1 menyimpan `psrt_b699df25-485a-4537-b4d3-4228595df713`; UI berubah ke **12 badge / 232 kartu / jenis Peserta 197 penerima**, hint Panitia 12.
- Skenario 3 (lepas): dialog → "Tidak sebagai panitia"; D1 `peserta_id = ''`; UI kembali **11 badge / 233 kartu**, baris peserta bersih.
- Skenario 5: "200 peserta tanpa panitia + 33 panitia (233 kartu). 11 peserta juga tercatat panitia — hanya kartu panitia yang dicetak."; seksi `Peserta tanpa panitia (200)` dan `Panitia (33)` (`prod-kartu-233.png`).
- Skenario 6: jenis **Peserta** = **198 penerima** + hint "11 peserta panitia tidak dicantumkan di sini; terbitkan lewat jenis Panitia."; jenis **Panitia** = **11 penerima** + hint "11 peserta ditandai panitia. Atur tautannya dari tab Peserta."; jenis **Narasumber** = **211 penerima** (`prod-sertifikat-panitia.png`).
- Skenario 7: tab `Anggota (244)`, deskripsi "244 anggota · 33 panitia · 211 peserta", ringkasan "11 peserta juga tercatat sebagai panitia — … Peserta tanpa panitia: 200.", 11 baris "Juga peserta: …" (`prod-anggota-tab.png`).
- Skenario 8 (ubah peran tanpa menghapus tautan): simpan "Ubah Panitia" dari tab Ringkasan (payload tanpa `peserta_id`) → toast "Data panitia diperbarui" dan tautan D1 tetap utuh.
- Skenario 11 (Worker lama/tanpa tautan): sebelum backfill, 0 badge dan hint tersembunyi — UI tetap kompatibel.
- Unit check: `check:kartu-peserta-anggota` 20 cek, `check:kegiatan-panitia` 62 cek, `check:kartu-peserta-pdf` 29 cek — semua lolos.

Belum dijalankan: skenario 9 (hapus peserta) — destruktif pada acara operasional, perlu acara uji tersendiri; skenario 10 (non-admin) — belum ada sesi akun baca-saja pada pengujian ini. Keduanya tetap tercatat sebagai pekerjaan validasi tersisa.

### 2026-12-10 — verifikasi lokal dengan respons disimulasikan (CDP Fetch)

Lingkungan: dev `http://localhost:5199`, Chrome CDP 9223, Super Admin. Worker/D1 produksi belum memuat kolom `peserta_id`; skrip QA menyuntikkan `peserta_id` hasil padanan nama ke respons detail dan memalsukan PUT `/anggota` di sisi browser. Yang terbukti adalah logika UI/helper, bukan persistensi server.

- Data: 211 peserta, 33 panitia → 11 tautan hasil padanan nama → **233 kartu** (200 tanpa panitia + 33 panitia).
- Skenario 2 (tautkan manual): peserta "Muhammad Yasser Aldi Pratama" → panitia "Yasser Aldi Pratama — Sie Konsumsi" → toast sukses, badge "Panitia · Sie Konsumsi", Tanda Pengenal berubah menjadi **232 kartu / 12 tertaut** (`tautan-sertifikat-panitia.png`, `tautan-kartu-preview.png`).
- Skenario 3 (lepas): "Muhlis Annas" → "Tidak sebagai panitia" → badge hilang, kartu kembali 233; ditautkan ulang → badge kembali; state bertahan setelah reload yang dipicu simpan (`tautan-peserta-cari.png`, `tautan-dialog.png`).
- Opsi pada dialog: 34 opsi (33 panitia + "Tidak sebagai panitia"), 10 berakhiran "(tertaut peserta lain)" dan nonaktif; peserta tertaut membuka dialog dengan panitia saat ini tersorot.
- Skenario 5: deskripsi "200 peserta tanpa panitia + 33 panitia (233 kartu). 11 peserta juga tercatat panitia — hanya kartu panitia yang dicetak." (`tautan-kartu-preview.png`).
- Skenario 6: jenis Peserta = 198 penerima (200 − 2 sudah bersertifikat) dengan hint "11 peserta panitia tidak dicantumkan…"; jenis Panitia = 11 penerima dengan hint "11 peserta ditandai panitia…"; jenis Narasumber = 211 penerima (`tautan-sertifikat-peserta.png`, `tautan-sertifikat-panitia.png`).
- Skenario 7: 11 baris "Juga peserta: …" dan ringkasan "11 peserta juga tercatat sebagai panitia — … Peserta tanpa panitia: 200." (`tautan-anggota-juga-peserta.png`).
- Skenario 11: tanpa `peserta_id` (Worker lama) → 0 badge, jenis Peserta 209 penerima (211 − 2 bersertifikat), hint tersembunyi, 0 error konsol.
- Tampilan 390 px: kartu/baris tetap terbaca, tabel bergulir horizontal seperti sebelumnya (`tautan-peserta-390.png`, `tautan-peserta-baris-390.png`).

Skenario 1 (backfill nyata), 4 (saran nama pada data nyata), 8 (simpan peran tanpa field `peserta_id`), 9 (hapus peserta melepas tautan), dan 10 (non-admin terhadap server baru) **masih menunggu migrasi 077 + deploy Worker/Pages**.

### 2026-12-10 — uji kering migrasi 077 (SQLite lokal, `node:sqlite`)

Skema `kegiatan_panitia_peserta` + `kegiatan_panitia_anggota` dari migrasi 074 dipasang di memori, diberi data sintetis, lalu `077_kegiatan_anggota_peserta.sql` dijalankan apa adanya. Semua 11 cek lolos:

- Nama panitia `"  MUHLIS ANNAS  "` tertaut ke peserta `"Muhlis Annas"` (huruf kecil + spasi tepi).
- Duplikat nama panitia: hanya baris pertama yang tertaut.
- Panitia tanpa peserta bernama sama tetap kosong.
- Tautan hanya ke peserta pada acara yang sama; nama sama di acara lain tetap tertaut ke peserta acara itu.
- Indeks unik parsial `idx_kegiatan_anggota_peserta` ada; tautan kedua ke peserta yang sama ditolak; peserta sama di acara lain tetap boleh; banyak baris `peserta_id = ''` tidak bentrok.

Catatan: `ALTER TABLE ... ADD COLUMN` tidak idempoten (sama seperti migrasi 070/071/075), jadi 077 harus dijalankan **tepat sekali**.
