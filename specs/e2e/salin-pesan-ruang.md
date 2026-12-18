# E2E — Salin pesan cek ruangan peserta

- **Fitur**: Kartu **Info cek ruangan peserta** di tab **Pendaftar** halaman detail acara (`/kegiatan-panitia/:id`). Kartu menampilkan redaksi pesan siap kirim (salam, nama acara, tautan `/jadwal/:id`, langkah cek ruang, contoh kode pendaftaran, catatan, penutup) dan tombol **Salin pesan** yang menyalin seluruh redaksi ke papan klip, dengan toast sukses atau toast galat + petunjuk salin manual.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "BUAT Redaksi info untuk peserta cek ruangan nya", lalu "masukkan ke aplikasi sebagai tombol salin pesan di tab Pendaftar".
- **Recommendation**: **Recommended** — penambahan UI kecil tanpa state server; nilai ujinya memastikan redaksi, tautan acara yang benar, dan jalur papan klip/toast bekerja di browser.
- **Status**: **Passed (lokal)** — dijalankan 2026-12-11 di `localhost:5199` dengan acara uji `uji-ruang-lokal` (6 pendaftar). Jalur papan klip nyata tidak bisa dibaca ulang (izin baca papan klip menggantung di sesi CDP); isi salinan dibuktikan lewat intersepsi `navigator.clipboard.writeText`.

## Environment

- Lokal: Worker `npx wrangler dev --local --port 8787` + Vite `localhost:5199`.
- Produksi (setelah deploy): `https://icentresmart.my.id`.
- Halaman: `/kegiatan-panitia/<id-acara>` → tab **Pendaftar** → kartu **Info cek ruangan peserta**.

## Prerequisites

- Sesi staf login yang bisa membuka detail acara.
- Satu acara dengan `kode_sertifikat` terisi (contoh kode mengikuti prefix tersebut) dan minimal satu baris pendaftaran agar tab Pendaftar terbuka wajar.
- Tidak ada penulisan ke D1; uji ini hanya membaca dan menyalin teks.

## Scenarios

1. **Kartu tampil**
   - Buka tab Pendaftar.
   - Harapan: kartu "Info cek ruangan peserta" muncul di antara kartu "Formulir pendaftaran publik" dan kartu "Pendaftar", berisi ikon pintu, deskripsi singkat, tombol **Salin pesan**, dan pratinjau teks yang bisa digulir.
2. **Redaksi & tautan benar**
   - Periksa pratinjau.
   - Harapan: salam pembuka; nama acara sesuai acara; tautan `<origin>/jadwal/<id-acara>`; langkah 1–4 (termasuk "Lihat jadwal" dan "Ruang Anda"); contoh kode memakai prefix `kode_sertifikat` (mis. `URL-D001`); catatan bahwa ruangan hanya muncul setelah panitia menetapkannya; penutup.
3. **Salin pesan berhasil**
   - Klik **Salin pesan** dengan papan klip tersedia.
   - Harapan: `navigator.clipboard.writeText` dipanggil dengan seluruh redaksi (673 karakter pada acara uji, memuat `/jadwal/uji-ruang-lokal`); toast "Pesan cek ruangan disalin" tampil.
4. **Fallback gagal salin**
   - Ulangi klik saat `writeText` ditolak (`NotAllowedError`).
   - Harapan: toast galat "Gagal menyalin otomatis" dengan petunjuk "Pilih teks pratinjau di bawah lalu salin manual."
5. **Tema gelap**
   - Ulangi tampilan kartu pada tema gelap.
   - Harapan: teks pratinjau, tombol, dan bingkai tetap terbaca dengan kontras wajar.
6. **Regresi tab Pendaftar**
   - Setelah kartu ditambahkan, periksa tabel pendaftar.
   - Harapan: hitungan pendaftar, pencarian, status, dan aksi baris tetap seperti sebelumnya.

## Evidence

- **2026-12-11 — lokal `http://localhost:5199/kegiatan-panitia/uji-ruang-lokal`, tab Pendaftar (6 pendaftar).**
  - S1 Passed — kartu tampil dengan judul "Info cek ruangan peserta", deskripsi, tombol "Salin pesan", dan `<pre>` pratinjau 673 karakter; screenshot `C:\Users\Asus\.qoder\tmp\sipaksa-visual\salin-pesan-card.png.png`.
  - S2 Passed — pratinjau memuat "Menjelang kegiatan Uji Ruang Lokal", `http://localhost:5199/jadwal/uji-ruang-lokal`, langkah 1–4, contoh `URL-D001`, catatan ruangan, dan penutup; teks sama dengan isi yang disalin.
  - S3 Passed (dengan batasan) — intersepsi `navigator.clipboard.writeText` menangkap 673 karakter yang memuat `/jadwal/uji-ruang-lokal`; toast "Pesan cek ruangan disalin" / "Tempel di grup atau pesan WhatsApp peserta." tampil; screenshot `C:\Users\Asus\.qoder\tmp\sipaksa-visual\salin-pesan-toast2.png.png`. Pembacaan papan klip nyata tidak diklaim karena izin baca menggantung di sesi CDP.
  - S4 Passed — `writeText` ditolak → toast "Gagal menyalin otomatis" + petunjuk salin manual tampil.
  - S5 Passed — tampilan tema gelap terbaca; screenshot `C:\Users\Asus\.qoder\tmp\sipaksa-visual\salin-pesan-dark.png.png`.
  - S6 Passed — tabel pendaftar tetap menampilkan 6 baris, status, dan aksi seperti semula (screenshot yang sama).
  - Catatan lingkungan: klik tab Radix perlu event `pointerdown/mousedown`; `element.click()` saja tidak mengaktifkan tab.

- **Produksi**: Pending — menunggu deploy Pages; setelah tayang, ulangi S1–S3 di `icentresmart.my.id` untuk memastikan origin pesan memakai domain produksi.
