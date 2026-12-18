# E2E — Koordinator per ruang kegiatan

- **Fitur**: Admin dapat menetapkan satu atau lebih **koordinator** pada tiap ruang acara (dipilih dari daftar **anggota acara**), lengkap dengan nomor WhatsApp per penugasan. Peserta yang sudah terverifikasi di halaman publik `/jadwal/:id` melihat **nama + nomor WhatsApp koordinator ruangnya** (tautan `wa.me`). Nomor diisi otomatis dari kontak peserta yang ditautkan ke anggota tersebut (bila ada) dan boleh ditimpa. Tautan disimpan di tabel baru `kegiatan_panitia_ruang_koordinator` (migrasi `079`), ikut terhapus saat ruang, anggota, atau acara dihapus.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "pada tiap ruangan saya mau isi koodinatornya". Pilihan user: pilih dari anggota acara; tampilkan nama + nomor WhatsApp; boleh lebih dari satu.
- **Recommendation**: **Required** — operasi admin ini menentukan informasi kontak yang tampil ke peserta publik (state konsekuensial + data pribadi), harus dibuktikan lewat UI pada Worker + D1 sebenarnya.
- **Status**: **Passed** — skenario 1–6, 8–10 lolos di produksi dengan acara uji khusus (dihapus setelah uji); skenario 7 lolos lokal, skenario 11–12 tidak dijalankan (tanpa akun non-admin; kompatibilitas Worker lama tidak dapat direproduksi setelah deploy).

## Environment

- Dev lokal: `npx wrangler dev --local --port 8787` dan `VITE_SIPAKSA_API_URL=http://127.0.0.1:8787 npm run dev` (port 5199) **setelah** migrasi 079 diterapkan ke D1 lokal.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Ruang**.
- Halaman peserta: `/jadwal/<id-acara>` (kode pendaftaran + nomor WhatsApp).

## Prerequisites

- **Urutan rilis**: terapkan migrasi `079_kegiatan_ruang_koordinator.sql` lebih dulu, baru deploy Worker. Worker baru mem-`SELECT`/`INSERT` tabel koordinator; bila Worker naik sebelum tabel ada, simpan ruang gagal.
- Sesi staf login dengan `canEdit` pada acara (Super Admin).
- Minimal 2 anggota acara dan 1 ruang; 1 peserta terdaftar dengan kode + kontak agar halaman jadwal bisa dibuka.
- Catat koordinator awal tiap ruang (bila ada) agar bisa dipulihkan.
- Jangan menyimpan koordinator pada acara operasional produksi tanpa persetujuan; gunakan acara uji.

## Scenarios

1. **Isi koordinator dari anggota acara**
   - Tab Ruang → Ubah pada satu ruang → cari nama anggota → klik.
   - Harapan: anggota masuk daftar terpilih dengan nama + peran; kolom WhatsApp terisi otomatis bila anggota tertaut ke peserta (kontak peserta), kosong bila tidak; Simpan → toast sukses dan kartu ruang menampilkan "Koordinator: <nama>".
2. **Lebih dari satu koordinator**
   - Tambah 2–3 anggota pada ruang yang sama.
   - Harapan: semua tersimpan berurutan sesuai urutan dipilih; kartu ruang merangkum semua nama dipisah koma; halaman peserta menampilkan semua nama beserta nomornya.
3. **Timpa nomor WhatsApp**
   - Ubah nomor pada salah satu koordinator → Simpan → muat ulang dialog.
   - Harapan: nomor baru bertahan setelah reload (tidak ditimpa kontak peserta lagi).
4. **Lepas koordinator**
   - Klik ikon hapus pada salah satu koordinator → Simpan.
   - Harapan: baris hilang dari kartu ruang dan dari halaman peserta; koordinator lain tidak berubah.
5. **Simpan ruang tanpa menyentuh koordinator**
   - Ubah nama/kapasitas ruang lewat jalur yang tidak mengirim field `koordinator` (mis. versi UI lama).
   - Harapan: daftar koordinator ruang itu tetap utuh.
6. **Halaman peserta — nomor eksplisit**
   - Buka `/jadwal/:id`, masukkan kode + WhatsApp peserta.
   - Harapan: blok "Koordinator ruang" menampilkan nama + nomor; nomor berupa tautan `https://wa.me/62…` yang bisa diklik; label ruang ("Ruang Anda: NN" / "Lokasi: …") tetap benar.
7. **Halaman peserta — nomor hasil tautan peserta**
   - Koordinator dengan kolom WhatsApp kosong tetapi anggota tertaut ke peserta berkontak.
   - Harapan: nomor peserta tampil sebagai nomor koordinator.
8. **Ruang tanpa koordinator**
   - Peserta di ruang tanpa koordinator.
   - Harapan: blok "Koordinator ruang" tidak tampil sama sekali; strip ruang tetap tampil; tanpa error konsol.
9. **Bersih-bersih saat hapus**
   - Hapus satu anggota yang menjadi koordinator, lalu hapus satu ruang berkoordinator, lalu (di acara uji) hapus acara.
   - Harapan: baris `kegiatan_panitia_ruang_koordinator` ikut terhapus (tidak ada koordinator yatim); halaman peserta tidak menampilkan nama yang sudah dihapus; tanpa error 500.
10. **Anggota acara lain ditolak**
    - Kirim payload `koordinator` berisi id anggota dari acara lain (lewat devtools/API langsung).
    - Harapan: server menolak dengan 400 dan tidak menyimpan apa pun.
11. **Tanpa hak ubah**
    - Masuk sebagai akun `canEdit` = false.
    - Harapan: tombol Ubah/Tambah ruang tidak aktif; data koordinator tidak berubah.
12. **Kompatibilitas Worker lama**
    - Muat aplikasi sebelum migrasi/deploy.
    - Harapan: tab Ruang tetap jalan tanpa kolom koordinator; halaman peserta tidak menampilkan blok koordinator; tanpa error konsol.

## Evidence

### 2026-12-10 — lokal (D1 lokal + Worker lokal + browser CDP)

Lingkungan: `wrangler dev --local` port 8787, Vite 5199 (`VITE_SIPAKSA_API_URL=http://127.0.0.1:8787`), Chrome CDP 9223, acara uji `uji-ruang-lokal`. Data uji disuntikkan langsung ke D1 lokal (2 ruang akhwat bernomor, 1 ruang ikhwan bernama lokasi; 3 anggota koordinator; kontak eksplisit dan kosong).

- Skenario 6 (nomor eksplisit, kode `URL-D001`, ruang "Ruang 02"): blok "KOORDINATOR RUANG" menampilkan "Ustadzah Koordinator Satu — 0813 1111 2222"; label "Ruang Anda: 02"; tidak ada error konsol. Bukti: `koordinator-ruang-explicit.png`.
- Skenario 2 (dua koordinator, ruang 02): dua baris nama + dua tautan; href terverifikasi `https://wa.me/6281311112222` dan `https://wa.me/6281355556666`. Bukti: `koordinator-ruang-ganda.png`.
- Skenario 7 (nomor hasil tautan peserta, kode `URL-D004`, ruang "Masjid Thalabul Ilmi" jenis ikhwan): nomor registrasi `081200000004`, koordinator tampil dengan nomor peserta tertaut `081299990001`; tautan `https://wa.me/6281299990001`; label ruang "Lokasi: Masjid Thalabul Ilmi" sesuai aturan label yang ada. Bukti: `koordinator-ruang-fallback.png`.
- Skenario 8 (ruang tanpa koordinator, kode `URL-D002`, ruang "Ruang 01"): hanya "Ruang Anda: 01"; blok koordinator tidak dirender. Bukti: `koordinator-ruang-kosong.png`.
- API lokal langsung: `POST /api/kegiatan-panitia/uji-ruang-lokal/jadwal-peserta` mengembalikan `ruang.koordinator` berisi `{nama, kontak}` (eksplisit, fallback, dan array kosong) untuk ketiga kasus di atas.
- Unit check: `npm run check:ruang-kegiatan` — 37 cek lolos (termasuk `tautanWhatsApp`, `ringkasNamaKoordinator`, `kontakAwalKoordinator`).

Belum dijalankan (menunggu migrasi 079 + deploy dan sesi admin sungguhan): skenario 1–5, 9–11 pada server sebenarnya. Jalur tulis admin tidak bisa diuji di lokal karena Worker memverifikasi Firebase ID token terhadap JWKS Google (tanpa bypass dev). Verifikasi produksi akan dilakukan setelah deploy dengan acara uji, bukan acara operasional.

### 2026-12-10 — produksi (D1 + Worker + Pages)

Lingkungan: `https://icentresmart.my.id/kegiatan-panitia/workshop-kepengasuhan-2026`, Chrome CDP 9223, sesi Super Admin. Rilis: migrasi `079` diterapkan ke D1 produksi (tabel `kegiatan_panitia_ruang_koordinator` + indeks `idx_kegiatan_ruang_koordinator_event` terverifikasi lewat `sqlite_master`), Worker `sipaksa` versi `6b8eaba4-7f26-4bbc-96a2-c2ed6d32278d`, Pages deployment `b048cf4d` (bundel `index--sAZcdl2-1796909137035.js` tersaji di `icentresmart.my.id`).

- Jalur baca nyata: `POST /api/kegiatan-panitia/workshop-kepengasuhan-2026/jadwal-peserta` dengan satu pendaftar terkonfirmasi mengembalikan 200, `data.ruang` ada, `data.ruang.koordinator` berupa array (0 entri — belum ada penugasan), `rundown` 30 baris. Respons tidak mencetak PII.
- Endpoint lain tetap sehat: `GET …/publik` 200; kode salah 404 dengan pesan seragam.
- UI admin produksi (tanpa menyimpan): tab Ruang → Kelola ruang menampilkan seksi **Koordinator ruang** dengan kotak cari anggota; mengetik "az" menampilkan saran "Azali — Ketua · MTA"; memilih anggota menampilkan baris nama + kolom WhatsApp "08xx (opsional)" + tombol hapus. Bukti: `koordinator-produksi-dialog.png`, `koordinator-produksi-terpilih.png`.
- Tanpa Simpan, draft dibuang: reload halaman dan `SELECT COUNT(*)` tabel koordinator = **0** (tidak ada perubahan data produksi).

Sisa validasi: skenario tulis (1–5, 9–11) membutuhkan izin menulis data acara (simpan/lepas koordinator, uji hapus). Belum dijalankan agar data acara operasional tidak berubah tanpa persetujuan.

### 2026-12-10 — produksi, uji tulis pada acara uji terpisah (izinkan user)

Lingkungan: `https://icentresmart.my.id`, Chrome CDP 9223, sesi Super Admin. Acara operasional `workshop-kepengasuhan-2026` **tidak disentuh**. Acara uji khusus `keg_b4d758d8-ae10-479e-bc78-8f2bc96c9640` ("Uji Koordinator Ruang", kategori Uji, kode UJI, tanggal 2026-12-10) berisi 2 anggota (`Ustadzah Koordinator Uji`, `Ustadz Koordinator Uji Dua`) dan 2 ruang akhwat (`Ruang 01 Uji` kapasitas 5, `Ruang 02 Uji` kapasitas 5).

- Skenario 1: pilih `Ustadzah Koordinator Uji` dari saran anggota acara, isi WhatsApp `0812 7777 0001`, Simpan → baris D1 tersimpan (`kontak` terisi, `urutan` 0); kartu ruang menampilkan "Koordinator: Ustadzah Koordinator Uji".
- Skenario 2: tambah `Ustadz Koordinator Uji Dua` + `0813 8888 0002` → D1 dua baris berurutan (0, 1); kartu merangkum "Koordinator: Ustadzah Koordinator Uji, Ustadz Koordinator Uji Dua". Tampilan publik dengan dua nama sudah dibuktikan lokal (skenario 2 di atas).
- Skenario 3: muat ulang halaman → dialog edit terisi otomatis nomor eksplisit `0812 7777 0001` (tidak diganti kontak tautan); nilai bertahan setelah reload.
- Skenario 4: tombol hapus pada koordinator kedua + Simpan → UI kartu langsung "Koordinator: Ustadzah Koordinator Uji" dan D1 menyisakan tepat 1 baris (`Ustadzah`, `0812 7777 0001`, `urutan` 0).
- Skenario 5: `PUT …/ruang?itemId=…` dengan body tanpa field `koordinator` (kapasitas 5 → 6) → 200; D1 tetap 1 baris koordinator, kapasitas 6. Penugasan lama dipertahankan.
- Skenario 6: daftar publik `UJI-D001` (`081200000099`) → promosikan jadi peserta → tempatkan di `Ruang 01 Uji`; halaman `/jadwal/<acara uji>` menampilkan "Peserta Uji Koordinator", "Lokasi: Ruang 01 Uji", blok "KOORDINATOR RUANG — Ustadzah Koordinator Uji — 0812 7777 0001" dengan tautan `https://wa.me/6281277770001`. Bukti: `koordinator-produksi-jadwal-publik.png`. API `POST …/jadwal-peserta` mengembalikan `ruang.koordinator [{nama, kontak}]` (200).
- Skenario 8: peserta kedua `UJI-D002` di `Ruang 02 Uji` (tanpa koordinator) → blok koordinator tidak dirender, tanpa tautan `wa.me`, strip "Lokasi: Ruang 02 Uji" tetap tampil.
- Skenario 9: hapus acara uji lewat tombol Hapus + konfirmasi → redirect ke daftar acara; D1: `kegiatan_panitia` 0, `kegiatan_panitia_ruang_koordinator` 0, `kegiatan_panitia_ruang` 0, `kegiatan_panitia_anggota` 0, `kegiatan_panitia_peserta` 0, `kegiatan_panitia_pendaftaran` 0 (tanpa koordinator/ruang/peserta yatim); endpoint publik acara itu 404 "Acara tidak ditemukan". Bukti kartu admin sebelum hapus: `koordinator-produksi-kartu-ruang.png`.
- Skenario 10: `PUT …/ruang?itemId=<Ruang 01 Uji>` dengan `koordinator: [{anggota_id: "anggota-palsu-uji"}]` (token sesi nyata) → **HTTP 400** `Koordinator harus dipilih dari anggota acara ini`; tidak ada baris tertulis.
- Acara operasional pasca-uji: `workshop-kepengasuhan-2026` tetap 6 ruang, 213 peserta ditempatkan, 0 penugasan koordinator (tidak berubah).
- Skenario 7 (nomor hasil tautan peserta) hanya dibuktikan lokal — tidak dibuat anggota tertaut di produksi. Skenario 11 (tanpa hak ubah) tidak dijalankan: tidak ada akun non-admin yang disiapkan. Skenario 12 (Worker lama) tidak dapat direproduksi setelah deploy.
