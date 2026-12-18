# E2E — Capaian Sekolah rapor selalu turunan total hafalan

- **Defect/ task**: Halaman Rapor menampilkan Total Hafalan terkini (mis. 4,9 Juz) tetapi Capaian Sekolah membaca nilai lama dari `raport_data` (mis. 79 halaman), sehingga capaian, keterangan, dan kesungguhan tidak sinkron. Akar: grid dan cetak memprioritaskan `customData.capaian_target_sekolah_pts`, spread `customData` menimpa hitung ulang di modal edit, dan autosave kolom lain menyimpan ulang nilai basi.
- **Expected behavior source**: instruksi user 2026-12-08 — Capaian Sekolah + keterangan + kesungguhan harus selalu diturunkan dari `student.totalHafalan × 20` saat render, cetak, dan simpan (1 Juz = 20 halaman).
- **Recommendation**: Recommended
- **Status**: Pending

## Environment

- Utamakan lingkungan lokal: `npm run dev` + D1 lokal berisi baris seed buatan sendiri (bukan data produksi).
- Jika harus memakai produksi, lakukan hanya baca (grid/PDF) dan satu baris uji yang sudah tidak konsisten; **jangan** melakukan koreksi massal 200+ baris `raport_data`.

## Prerequisites

- Login sebagai Admin/Super Admin yang boleh membuka menu Rapor dan menekan tombol cetak PDF.
- Data uji (pilih salah satu):
  - **Muhammad Thariq Ramadan** — NISN 3144618709, SDITA 6B, total hafalan 4,9 Juz; target sekolah PAS 1 2026/2027 = 96.
  - **Hafina Millata Zila** — NIS 2538125422, SDITA 5D, total hafalan 6 Juz; target sekolah PAS 1 2026/2027 = 76.
  - Untuk membuktikan nilai lama tidak lagi menang, seed baris lokal dengan `capaian_target_sekolah_pts` sengaja salah (mis. 79) sementara `students.totalHafalan = 4.9`.
- Periode rapor: tahun ajaran 2026/2027, PAS 1.

## Scenarios

1. **Grid rapor mengikuti hafalan**
   - Buka Rapor, pilih lembaga/kelas/periode data uji.
   - Harapan: baris Total Hafalan (jika ada) dan Capaian Sekolah konsisten — 4,9 Juz → 98 Halaman, 6 Juz → 120 Halaman — bukan 79/123.
   - Harapan: badge keterangan mengikuti capaian hasil hitung ulang (98 > 96 → Terlampaui; 120 > 76 → Terlampaui).

2. **Cetak PDF mengikuti hafalan**
   - Pada baris yang sama, klik Cetak/Unduh PDF.
   - Harapan Section B: "Capaian Sekolah" = 98 Halaman (Terlampaui) / 120 Halaman (Terlampaui), dan "Kesungguhan" = Baik Sekali. Tidak boleh muncul 79 halaman atau "Kurang".

3. **Modal edit tidak lagi menimpa hasil hitung ulang**
   - Buka dialog Edit pada baris tersebut.
   - Harapan: field Capaian Sekolah menampilkan nilai turunan, input dalam keadaan nonaktif (abu-abu) dengan tooltip "Dihitung otomatis dari total hafalan (1 Juz = 20 halaman)"; Keterangan Sekolah = Terlampaui; Kesungguhan = Baik Sekali.
   - Klik Simpan.
   - Harapan: setelah dibuka ulang, nilai tetap turunan (bukan kembali ke nilai lama).

4. **Autosave kolom lain tidak mengembalikan nilai basi**
   - Pada grid, ubah kolom lain milik santri uji (mis. Peringkat atau catatan pembimbing), lalu blur.
   - Harapan: setelah refresh, Capaian Sekolah tetap hasil turunan; respons `GET /api/raport/all` untuk baris itu menunjukkan `capaian_target_sekolah_pts`, `keterangan_sekolah_pts`, dan `kesungguhan` yang konsisten dengan hafalan.

5. **Salin catatan massal tidak merusak capaian**
   - Isi satu catatan (mis. Catatan Pembimbing), klik salin ke seluruh santri yang difilter, konfirmasi.
   - Harapan: untuk santri dengan hafalan, Capaian Sekolah tetap turunan masing-masing; tidak ada baris yang kembali ke nilai lama.

6. **Fallback santri tanpa hafalan**
   - Gunakan/seed santri dengan `totalHafalan = 0`.
   - Harapan: field Capaian Sekolah aktif (boleh diisi manual), dan nilai yang diisi tetap tersimpan sebagai fallback; keterangan/kesungguhan mengikuti target sekolah.

## Evidence

_(kosong — diisi oleh `/e2e-tester`)_
