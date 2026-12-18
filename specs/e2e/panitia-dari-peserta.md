# E2E — Jadikan panitia langsung dari peserta

- **Fitur**: Dari tab **Peserta**, dialog **Atur status panitia** kini bisa **membuat data panitia baru langsung dari baris peserta** dan menautkannya dalam satu aksi (`Buat & tautkan`), tanpa harus menambah anggota manual lebih dulu di tab Ringkasan. Peran bawaan `Panitia` dan lembaga mengikuti lembaga peserta, keduanya boleh diubah sebelum simpan. Data tersimpan sebagai anggota acara dengan `peserta_id` terisi, sehingga badge "Panitia" muncul di baris peserta, baris baru tampil di tab Anggota, dan jenis sertifikat mengikuti panitia.
- **Sumber kebutuhan**: permintaan user 2026-12-10 — "belum ada didaftar panitia. saya mau langsung dari peserta kemudian saya jadikan panitia. lebih praktis." (dialog sebelumnya hanya menawarkan pilihan "Tidak sebagai panitia" saat daftar anggota kosong).
- **Recommendation**: **Required** — aksi ini membuat baris anggota + tautan yang mengubah kelayakan sertifikat (jenis Peserta tidak lagi ditawarkan) dan identitas kartu; state konsekuensial yang harus dibuktikan lewat UI pada Worker + D1 sebenarnya.
- **Status**: **Blocked** — dijalankan di lokal 2026-12-11: 7 dari 8 skenario lolos. Skenario 8 (akun `canEdit = false`) tidak dapat dijalankan karena lokal hanya memiliki satu akun uji (SUPER ADMIN) dan login memakai Firebase Auth; perlu akun uji tanpa hak ubah.

## Environment

- Lokal/dev: `npx wrangler dev --local --port 8787` dan `VITE_SIPAKSA_API_URL=http://127.0.0.1:8787 npm run dev` (port 5199). Migrasi 077–079 sudah ada di D1 lokal.
- Produksi (bila diizinkan): `https://icentresmart.my.id` setelah Pages ter-deploy.
- Halaman: `/kegiatan-panitia/<id-acara>` → tab **Peserta** → ikon **Atur status panitia** (UserCog).

## Prerequisites

- Sesi staf login dengan `canEdit` pada acara.
- Satu acara uji dengan minimal 2 peserta dan **belum punya** anggota terkait (untuk skenario 1). Jangan mengubah acara operasional tanpa persetujuan; gunakan acara uji.
- Satu peserta pada acara uji yang sudah tertaut ke anggota (untuk skenario 4–5) — bisa dibuat lewat jalur baru ini.
- Catat jumlah anggota acara sebelum uji agar pemulihan mudah; hapus baris uji setelah selesai.

## Scenarios

1. **Buat panitia dari peserta belum tertaut**
   - Tab Peserta → UserCog pada peserta tanpa tautan.
   - Harapan: seksi "Jadikan panitia dari peserta ini" tampil dengan Peran terisi `Panitia` dan Lembaga terisi lembaga peserta; tombol `Buat & tautkan` aktif.
   - Klik `Buat & tautkan` → harapan: dialog tertutup, toast "<nama> dijadikan panitia", badge "Panitia" muncul di baris peserta, dan baris baru muncul di tab Anggota (Jenis Panitia, peran `Panitia`).
2. **Ubah peran & lembaga sebelum simpan**
   - Isi Peran `Koordinator` dan kosongkan Lembaga, lalu `Buat & tautkan`.
   - Harapan: tab Anggota menampilkan peran `Koordinator` dan lembaga kosong; badge peserta menampilkan "Panitia · Koordinator".
3. **Batal tidak menyimpan**
   - Buka dialog peserta lain, klik `Batal`.
   - Harapan: tidak ada anggota baru (jumlah anggota dan tautan tidak berubah).
4. **Peserta sudah tertaut**
   - Buka dialog peserta yang sudah punya panitia.
   - Harapan: seksi buat baru **tidak tampil**; Select "Data panitia" menampilkan anggota tertaut; tombol Simpan aktif.
5. **Pindah tautan tetap satu per peserta**
   - Dari dialog peserta tertaut, pilih "Tidak sebagai panitia" → Simpan; lalu buat panitia lagi dari peserta yang sama.
   - Harapan: pelepasan menghapus tautan (badge hilang); pembuatan ulang menghasilkan tepat satu anggota tertaut, tanpa duplikat `peserta_id` untuk peserta itu.
6. **Sertifikat mengikuti tautan**
   - Setelah peserta dijadikan panitia, buka tab Sertifikat.
   - Harapan: jenis **Peserta** tidak lagi ditawarkan untuk orang itu; sertifikat panitia tersedia; sertifikat peserta yang sudah terbit tidak berubah.
7. **Daftar anggota kosong sebelumnya**
   - Acara uji tanpa anggota sama sekali → buat panitia dari peserta.
   - Harapan: petunjuk "Belum ada data panitia untuk ditautkan. Buat baru dari peserta ini di bawah." tampil; setelah `Buat & tautkan`, Select langsung berisi anggota baru saat dialog dibuka kembali.
8. **Tanpa hak ubah**
   - Akun dengan `canEdit` = false.
   - Harapan: tombol UserCog tidak tampil; tidak ada perubahan data.

## Evidence

### 2026-12-11 — lokal

- Lingkungan: `http://localhost:5199` (Vite) + Worker `http://127.0.0.1:8787` (`wrangler dev --local`), D1 lokal. Akun "Admin Uji Lokal" (SUPER ADMIN, `canEdit` aktif). Acara uji `uji-ruang-lokal` (8 peserta; anggota `uji-koord-1..3`, `uji-koord-2` tertaut `psrt_uji_i1`) dan `uji-tanpa-ruang` (1 peserta, 0 anggota).
- Hasil keseluruhan: **Blocked** — 7 lolos, 0 gagal, 1 terblokir.

1. **Buat panitia dari peserta belum tertaut — Lolos.** Aisyah Uji Satu → ikon UserCog: seksi "Jadikan panitia dari peserta ini" tampil, Peran `Panitia`, Lembaga `MTA` (lembaga peserta), tombol `Buat & tautkan` aktif. Klik → dialog tertutup, toast "Aisyah Uji Satu dijadikan panitia", badge "Panitia · Panitia" muncul. D1 `kegiatan_panitia_anggota`: baris `pnt_5c4ccc66-c747-4326-b561-3f5faf0288aa` (`peserta_id='psrt_uji_a1'`, urutan 4); tab Anggota menampilkan "Juga peserta: Aisyah Uji Satu".
2. **Ubah peran & lembaga sebelum simpan — Lolos.** Aisyah Uji Dua: Peran diisi `Koordinator`, Lembaga dikosongkan → badge "Panitia · Koordinator"; D1 `pnt_feb7e080-64a9-42ca-a8ba-5de4f9eb52ef` peran `Koordinator`, lembaga kosong.
3. **Batal tidak menyimpan — Lolos.** Dialog Aisyah Uji Tiga → `Batal`: dialog tertutup, tidak ada badge, tidak ada baris anggota baru di D1; jumlah anggota tetap.
4. **Peserta sudah tertaut — Lolos.** Dialog Abdullah Uji Satu (tertaut `uji-koord-2`): seksi buat baru tidak tampil, Select "Data panitia" berisi "Ustadz Koordinator Dua — Koordinator", catatan "Sertifikat jenis Peserta tidak lagi ditawarkan…" tampil. Bukti: `e2e-s4-tertaut.png`.
5. **Pindah tautan tetap satu per peserta — Lolos.** Pilih "Tidak sebagai panitia" → Simpan: badge hilang, `uji-koord-2.peserta_id` menjadi kosong (D1). Buat lagi dari peserta yang sama: POST `200`, baris baru `pnt_7f93c859-fd7b-44ef-a992-0807b16e33a7`; D1 hanya satu baris dengan `peserta_id='psrt_uji_i1'`, badge tampil lagi. Pemulihan: baris buatan dihapus dan `uji-koord-2.peserta_id='psrt_uji_i1'` dikembalikan. Bukti: `e2e-s5-retaut.png`.
6. **Sertifikat mengikuti tautan — Lolos.** Tab Sertifikat jenis **Peserta**: daftar 5 peserta non-panitia disertai catatan "3 peserta panitia tidak dicantumkan di sini; terbitkan lewat jenis Panitia."; ganti jenis **Panitia**: daftar tepat 3 orang tertaut (Aisyah Uji Satu, Aisyah Uji Dua, Abdullah Uji Satu). Bukti: `e2e-s6-sertifikat-tab.png`, `e2e-s6-jenis-panitia.png`.
7. **Daftar anggota kosong sebelumnya — Lolos.** `uji-tanpa-ruang` (0 anggota): petunjuk "Belum ada data panitia untuk ditautkan. Buat baru dari peserta ini di bawah." tampil; `Buat & tautkan` → badge "Panitia · Panitia"; dibuka kembali, Select berisi "Peserta Uji Tanpa Ruang — Panitia" dan seksi buat baru tidak tampil. Bukti: `e2e-s7-dialog.png`, `e2e-s7-setelah.png`, `e2e-s7-terbuka.png`.
8. **Tanpa hak ubah — Terblokir.** Tidak ada akun uji dengan `canEdit = false`; D1 lokal hanya memiliki satu pengguna (super_admin) dan login memakai Firebase Auth, sehingga membuat akun viewer berada di luar cakupan pengujian ini.

Catatan pembersihan: 4 baris anggota hasil uji (`pnt_5c4ccc66-…`, `pnt_feb7e080-…`, `pnt_7f93c859-…`, `pnt_de0fe391-…`) sudah dihapus dari D1 lokal dan `uji-koord-2.peserta_id` dipulihkan ke `psrt_uji_i1`; kedua acara uji kembali ke keadaan awal.

Bukti gambar tersimpan di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\` (di luar repo).
