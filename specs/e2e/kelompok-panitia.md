# E2E — Daftar panitia dikelompokkan per sie

- **Fitur**: Kartu **Panitia & akses** di tab **Ringkasan** acara menampilkan panitia dalam kelompok peran/sie dengan baris judul kelompok. Koordinator dan anggota sie yang sama digabung (mis. "Koordinator Sie Konsumsi" + "Sie Konsumsi" → **Konsumsi**), `Koordinator Ruang 1–5` → **Ruang**, `MC Hari 2/3` → **MC Hari**. Urutan kelompok mengikuti susunan kepanitiaan umum: **Penanggung Jawab**, Ketua, Wakil Ketua, Sekretaris, Bendahara, lalu seksi-seksi (Acara, CS/Humas, Konsumsi, Perlengkapan, Transportasi, Dokumentasi, Absensi, Khidmat, Ruang); kelompok yang tidak dikenal mengikuti kemunculan pertama data. Nama di dalam kelompok tetap A–Z.
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "pada daftar panitia, atur rapi per kelompok jangan menyebar" (screenshot kartu Panitia & akses dengan peran PJ/Ketua/Wakil/Bendahara/Sie); permintaan user 2026-12-12 — "penanggung jawab selalu di atas, setelah Ketua–Wakil Ketua dan seterusnya; susun sie sesuai keumumannya, tidak ikut sortir, nama tetap sortir".
- **Recommendation**: **Recommended** — perubahan tampilan daftar; logika pengelompokan sudah ditutup unit check, tetapi hasil visual perlu dilihat di browser.
- **Status**: **Pending** — implementasi urutan susunan umum 2026-12-12 lolos cek non-browser; verifikasi browser menunggu `/e2e-tester`.

## Environment

- Dev lokal `npm run dev` (`http://localhost:5199`), atau production Pages setelah deploy berikutnya.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Ringkasan**, kartu **Panitia & akses**.

### Prerequisites

- Login staf dengan `canEdit` pada acara.
- Acara uji dengan panitia yang memuat minimal: satu peran struktural, satu "Koordinator Sie X" dan satu "Sie X", satu "Koordinator Ruang N", satu "MC Hari N", dan satu panitia tanpa peran.
- Catat urutan data sebelum uji agar bisa dipulihkan.

## Scenarios

1. **Kelompok muncul berurutan**
   - Buka kartu Panitia & akses.
   - Harapan: setiap kelompok punya baris judul (mis. **Konsumsi · 8 orang**); urutan kelompok mengikuti susunan umum — **Penanggung Jawab** paling atas, lalu Ketua, Wakil Ketua, Sekretaris, Bendahara, kemudian sie; kelompok tak dikenal (mis. **Panitia**) di akhir sesuai kemunculan pertama; tidak ada anggota satu sie yang terpisah ke kelompok lain.

1b. **Penanggung Jawab tidak lagi di bawah**
   - Pada acara Workshop Kepengasuhan 2026 (data `urutan` Penanggung Jawab = 37–38, Ketua Panitia = 40).
   - Harapan: kelompok **Penanggung Jawab (2 orang)** tampil paling atas, diikuti **Ketua Panitia**, **Wakil Ketua**, **Bendahara**, lalu sie; urutan ini tidak berubah walau data server disimpan dalam urutan lain.

1c. **Sie tidak ikut sortir abjad kelompok**
   - Amati urutan kelompok sie.
   - Harapan: sie tampil menurut urutan umum (Acara, CS, Konsumsi, Perlengkapan, Transportasi, Dokumentasi, Absensi, Khidmat, Ruang), bukan A–Z; di dalam tiap kelompok nama tetap A–Z. Salah eja `Sei Dokumentasi Ikhwan` ikut terhitung sebagai kelompok Dokumentasi.

2. **Koordinator menyatu dengan sie**
   - Amati kelompok yang punya koordinator.
   - Harapan: "Koordinator Sie Konsumsi" dan seluruh "Sie Konsumsi" berada dalam satu kelompok **Konsumsi**; teks Peran tiap baris tetap menampilkan peran aslinya.

3. **Ruang dan MC dilebur**
   - Amati kelompok ruang dan MC.
   - Harapan: `Koordinator Ruang 1` sampai `Ruang 5` tampil dalam satu kelompok **Ruang**; `MC Hari 2` dan `MC Hari 3` dalam kelompok **MC Hari**.

4. **Nama A–Z di dalam kelompok**
   - Amati baris anggota pada kelompok berisi lebih dari satu orang.
   - Harapan: nama urut A–Z (abai huruf besar/kecil); bila nama sama, mengikuti urutan simpan.

5. **Peran kosong**
   - Tambah panitia tanpa mengisi peran.
   - Harapan: masuk kelompok **Panitia**; setelah peran diisi dan disimpan, ia pindah ke kelompok yang sesuai.

6. **Aksi per baris tetap berfungsi**
   - Ubah peran satu anggota lewat ikon pensil, lalu hapus satu anggota lewat ikon tempat sampah.
   - Harapan: dialog berjalan seperti sebelumnya; setelah simpan/hapus, daftar dimuat ulang dan kelompok menyesuaikan tanpa baris ganda.

7. **Tanpa hak ubah**
   - Masuk sebagai akun `canEdit` = false.
   - Harapan: kolom Aksi dan tombol Tambah tidak tampil; baris judul kelompok tetap tampil penuh (colSpan 3 kolom).

## Evidence

_(belum dijalankan)_

### Cek non-browser 2026-12-12

- `npm run check:kegiatan-panitia` — 3 cek baru: urutan susunan umum (Penanggung Jawab → Ketua Panitia → Wakil Ketua → Konsumsi → Panitia Absensi → Ruang → Panitia), salah eja `Sei` dilebur, `Tranportasi` masuk urutan sie; cek lama "urutan mengikuti kemunculan pertama" diganti.
- `npm run check:susunan-panitia-pdf` — cek baru "urutan kelompok mengikuti susunan umum" (Konsumsi → Ruang → Panitia) pada teks PDF.
- `npx tsc -p tsconfig.app.json --noEmit` dan `npx eslint` pada `kegiatanPanitia.ts`/`.check.ts` — bersih.
