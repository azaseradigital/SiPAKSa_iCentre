# E2E — Gambar tanda tangan & stempel sertifikat kegiatan

- **Fitur**: Dialog **Pengaturan sertifikat** pada tab Sertifikat detail acara mendapat unggahan gambar tanda tangan (2 slot) dan stempel. Gambar disimpan per acara di D1 lewat `GET/PUT /api/kegiatan-panitia/:id/sertifikat-ttd` sehingga pratinjau, cetak, dan unduh PDF dari perangkat mana pun memakai gambar yang sama.
- **Sumber kebutuhan**: permintaan user 2026-12-15 — "saya mau isi file tanda tangan dan stemple" (dokumen: sertifikat kegiatan; penyimpanan: D1/server).
- **Recommendation**: Required — unggah berkas ke server, persistensi lintas perangkat, dan hasil cetak PDF adalah alur utama yang terlihat pengguna.
- **Status**: **Pending** — migrasi `088_kegiatan_sertifikat_ttd.sql`, Worker, dan Pages belum dideploy. Cek lokal `check:kegiatan-sertifikat`, `check:sertifikat-template`, `check:sertifikat-pdf` sudah lulus.

## Environment

- Pages produksi `https://icentresmart.my.id` (setelah deploy) atau dev lokal yang memproksi Worker staging/lokal.
- Worker `sipaksa` dengan route `GET/PUT /api/kegiatan-panitia/:id/sertifikat-ttd` dan tabel D1 `kegiatan_panitia_sertifikat_ttd` (migrasi 088).
- Sesi login panitia/Super Admin yang boleh mengubah acara, plus satu akun staf baca-saja.

## Prerequisites

- Acara uji (bukan `workshop-kepengasuhan-2026` produksi, kecuali user memberi izin eksplisit) dengan minimal 1 sertifikat dan pengaturan penanda tangan terisi (1 atau 2 orang).
- Dua berkas gambar untuk diuji: satu PNG tanda tangan berlatar transparan (atau hasil pindai tanda tangan) dan satu PNG/JPEG stempel.
- DevTools terbuka di tab Network dan Console.

## Scenarios

1. **Unggah tanda tangan & stempel lewat dialog**
   - Buka detail acara → tab **Sertifikat** → klik **Pengaturan** → pada bagian **Gambar tanda tangan & stempel**, pilih berkas untuk Tanda tangan 1 dan Stempel → klik **Simpan pengaturan**.
   - Harapan: `PUT /api/kegiatan-panitia/:id/sertifikat-ttd` dengan body `{ tandaTangan: [dataUrl|null, dataUrl|null], stempel: dataUrl|null }` merespons HTTP 200; toast sukses; dialog tertutup; pratinjau sertifikat langsung menampilkan gambar tanda tangan di atas garis nama (di bawah jabatan) dan stempel 30 mm sebagai overlay di sisi kiri tanda tangan penanda pertama (hanya sekitar seperempat nama penanda tangan yang tertutup); segel bawaan template bergradasi/segel (mis. `zamrud-emas`) tidak tampil; tidak ada error konsol/CORS.

2. **Persistensi setelah muat ulang & lintas perangkat**
   - Muat ulang halaman detail acara → buka tab Sertifikat.
   - Harapan: `GET /api/kegiatan-panitia/:id/sertifikat-ttd` merespons 200 berisi gambar yang sama; pratinjau tetap menampilkan TTD & stempel. Buka acara yang sama dari jendela incognito/perangkat lain (login akun berhak) → gambar yang sama muncul.

3. **Cetak & unduh PDF memuat gambar**
   - Klik **Cetak** lalu **Unduh PDF** (sertifikat harus berstatus terbit).
   - Harapan: jendela cetak menampilkan gambar TTD & stempel pada posisi yang sama dengan pratinjau; PDF hasil unduhan memuat gambar tersebut dan teks tetap tajam/vektor; jumlah gambar sesuai jumlah penanda tangan + stempel.

4. **Satu vs dua penanda tangan**
   - Atur dialog ke 1 penanda tangan → label slot menjadi **Tanda tangan 1 · kanan** dan slot kedua hilang → unggah gambar → simpan → periksa pratinjau/PDF.
   - Lalu ubah ke 2 penanda tangan → label menjadi **Tanda tangan 1 · kiri** dan **Tanda tangan 2 · kanan** → unggah dua gambar berbeda → simpan.
   - Harapan: satu penanda memakai slot kanan saja; dua penanda memakai kiri dan kanan masing-masing; gambar tidak tertukar; pada mode 1 penanda, slot kedua tersimpan null.

5. **Hapus gambar**
   - Klik **Hapus** pada salah satu gambar lalu **Simpan pengaturan**; ulangi untuk semua gambar (tanda tangan & stempel).
   - Harapan: setelah semua kosong, `PUT` mengirim nilai null semua dan baris D1 dihapus; pratinjau kembali tanpa gambar; placeholder segel bawaan template (mis. `zamrud-emas`) muncul lagi.

6. **Hak akses baca-saja**
   - Login staf yang boleh melihat detail acara tetapi tidak boleh mengubah (atau uji langsung `PUT` dengan token staf baca-saja lewat DevTools/curl).
   - Harapan: `GET .../sertifikat-ttd` tetap 200 (gambar terlihat di pratinjau); perubahan gambar ditolak (tombol pengaturan tidak tersedia untuk baca-saja, dan `PUT` langsung mengembalikan 403/401).

7. **Template tanpa segel & gambar rusak**
   - Ganti template ke `midnight-sacred` atau `modern-minimal`, isi TTD + stempel → simpan.
   - Harapan: stempel 30 × 30 mm tampil sebagai overlay di atas tanda tangan penanda pertama pada semua template (tepi bawah sejajar garis nama, tepi kanan sedikit ke kiri dari tengah kolom sehingga menimpa sebagian kiri nama), tetap di dalam bidang cetak 277 × 190 mm; PDF tetap satu halaman A4 landscape.

## Evidence

_(belum ada — menunggu deploy migrasi 088 + Worker + Pages dan `/e2e-tester`)_
