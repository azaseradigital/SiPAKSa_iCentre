# E2E — Edit santri yang NIK-nya sama dengan baris Calon

- **Defect/ task**: `EditStudentDialog` memblokir semua penyimpanan ketika NIK/NIS/NISN sama dengan baris "Calon" jenjang berikutnya, meskipun identitas tidak diubah.
- **Expected behavior source**: keputusan user 2026-12-07 — blokir hanya bila NIK/NIS/NISN yang diubah bentrok dengan santri Aktif; bentrok dengan Calon/arsip cukup dikonfirmasi.
- **Recommendation**: Recommended
- **Status**: Passed (2026-12-08, produksi `a96330fb` / commit `04ea475`)

## Environment

- Lingkungan dev (`npm run dev`, default port 5173/5199) atau production setelah deploy.
- Data uji di D1: Almeer Ashif Abbad — baris aktif `nis_0131432582` (ID 21.01.038, SDITA 6B, NIK 1901042708130005) dan baris Calon `std_1793761810436_m2iv6` (ID 27.02.003, SMPITA 7A, status Calon, angkatan 2027).

## Prerequisites

- Login sebagai Admin/Super Admin yang boleh membuka Data Santri dan mengedit santri.
- Kedua baris Almeer di atas masih ada di D1.

## Scenarios

1. **Reproduksi bug (tidak boleh gagal lagi)**
   - Buka Data Santri (tab Induk), filter status **Aktif**, cari "Almeer".
   - Klik edit pada baris SDITA 6B.
   - Harapan: peringatan oranye "Kemungkinan Duplikat" dengan baris pembanding `SMPITA · Kelas 7A · Calon 2027 (jenjang berikutnya)`.
   - Ubah asrama/kelas (tanpa menyentuh identitas), klik Simpan.
   - Harapan: tersimpan tanpa blokir dan tanpa dialog konfirmasi.

2. **Ubah data identitas tetap bisa disimpan**
   - Di dialog yang sama, ubah nama ayah, klik Simpan.
   - Harapan: muncul konfirmasi "Ditemukan kemiripan data"; pilih "Tetap Simpan" → tersimpan.

3. **Bentrok identifier dengan santri aktif tetap diblokir**
   - Ubah NIK menjadi NIK santri aktif lain (mis. NIK 3157104059 milik Nadhif Alvarez), klik Simpan.
   - Harapan: toast merah "Bentrok Data Santri (Duplikat)", data tidak tersimpan.

4. **Baris Calon tetap bisa dilihat**
   - Filter status **Calon Santri**, cari "Almeer".
   - Harapan: baris SMPITA 7A status Calon tampil.

5. **Regresi tambah santri**
   - Tambah santri baru dengan NIK yang sama dengan baris Calon.
   - Harapan: tetap diblokir sebagai duplikat (perilaku lama tidak berubah).

## Evidence

**2026-12-08 — produksi `https://sipaksa-frontend.pages.dev` (deployment `a96330fb`, commit `04ea475`), akun Super Admin, Chrome CDP profil terpisah.**

Catatan data: NIK yang disebut spec (3157104059) ternyata ekor ID Santri Nadhif Alvarez, bukan NIK; NIK aslinya `1901010204150002` (SDITA 6B, Aktif) dan dipakai untuk skenario 3.

1. **Reproduksi bug — LULUS.** Unit SDITA, cari "Almeer" → 2 baris (Almeer 21.01.038 SDITA 6B, Izka Almeera). Edit Almeer → panel oranye "Kemungkinan Duplikat", pembanding `Almeer Ashif Abbad · SMPITA · Kelas 7A · ● Calon 2027 (jenjang berikutnya)`, "Nama dan sebagian data cocok. Periksa kembali sebelum menyimpan." Ubah Kelas 6B→6A, Simpan → dialog langsung tertutup, tanpa blokir/konfirmasi, baris berubah 6A. Dikembalikan ke 6B (UI) dan `students.kelas` D1 = 6B.
   - Bukti: `C:\Users\Asus\.qoder\tmp\sipaksa-visual\e2e-01-search-almeer.png`, `e2e-02-sdita-almeer.png`, `e2e-03-dialog-warning.png`, `e2e-04-after-save-no-confirm.png`
2. **Ubah nama ayah — LULUS.** Nama ayah "Sofyan Tsauri" → "Sofyan Tsauri E2E", Simpan → alert "Ditemukan kemiripan data" (`... (SMPITA kelas 7A · Calon). ... Tetap simpan perubahan?`), klik "Tetap Simpan" → tersimpan (dialog dibuka ulang menampilkan nilai baru). Dikembalikan ke "Sofyan Tsauri" (UI + D1).
   - Bukti: `e2e-05-confirm-dialog.png`
3. **Bentrok NIK santri aktif — LULUS.** Ubah NIK ke `1901010204150002` (Nadhif Alvarez, SDITA 6B, Aktif), Simpan → toast merah "Bentrok Data Santri (Duplikat): Tidak dapat menyimpan: NIK sama ... (Santri: "Nadhif Alvarez" - SDITA 6B)", dialog tetap terbuka. D1 sesudahnya tetap NIK `1901042708130005` (tidak tersimpan); Batal.
   - Bukti: `e2e-06b-block-nik-aktif.png`
4. **Filter Calon — LULUS.** Status "🟡 Calon Santri Baru", unit SMPITA, cari "Almeer" → baris `CALON · Belum ada NIS · ID 27.02.003 · 7A · SMPITA · Asrama · Calon` tampil.
   - Bukti: `e2e-07-filter-panel.png`, `e2e-08-filter-calon.png`
5. **Regresi tambah santri — LULUS.** `/add-student` dengan NIK `1901042708130005` → klik "Tambah santri" diblokir panel merah "Duplikat Terkonfirmasi" (NIK Sama → Almeer Ashif Abbad, SDITA 6B Aktif); `SELECT COUNT(*) ... nama='Uji Duplikat E2E'` = 0, tidak ada baris tercipta.
   - Bukti: `e2e-09-add-duplikat.png`

Verifikasi akhir D1: `nis_0131432582` (NIK 1901042708130005, kelas 6B), `std_1793761810436_m2iv6` (NIK 1901042708130005, kelas 7A), keduanya `namaAyah = Sofyan Tsauri` — semua perubahan uji sudah dipulihkan.

