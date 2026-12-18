# E2E — Form Edit Santri tidak kembali ke nilai lama saat diketik

- **Defect**: Saat mengubah isian di dialog Edit Data Santri (mis. HP Orang Tua / WA) dari halaman profil santri, isian yang belum disimpan kembali ke nilai semula. Penyebab: prop `student` dibuat ulang setiap render halaman sehingga effect sinkronisasi form me-reset `formData`.
- **Perbaikan**: Form hanya dimuat ulang saat dialog dibuka atau saat beralih ke santri lain (kunci identitas santri), bukan saat objek prop berganti referensi. Helper: `src/utils/editStudentFormSync.ts`.
- **Expected behavior source**: laporan user 2026-12-17 — isian yang sedang diketik harus bertahan sampai disimpan atau dibatalkan.
- **Recommendation**: Recommended
- **Status**: Passed (2026-12-17, dev lokal 5173 → Worker lokal 8788 + salinan D1 lokal)

## Environment

- Dev lokal (`npm run dev`, port 5200/LAN) atau production setelah deploy.
- Halaman Profil Santri (`/students/:nama`) dan Data Santri (`/students`), keduanya memakai `EditStudentDialog`.

## Prerequisites

- Login sebagai Admin/Super Admin yang boleh mengedit data santri.
- Satu santri Aktif dengan data HP Orang Tua / WA terisi.

## Scenarios

1. **Reproduksi bug di halaman profil (tidak boleh gagal lagi)**
   - Buka halaman profil seorang santri, klik Edit.
   - Ubah HP Orang Tua / WA (ketik nilai baru) dan biarkan dialog terbuka beberapa detik (biarkan fetch absensi/pelanggaran/setoran selesai memicu re-render).
   - Harapan: nilai yang diketik tetap ada, tidak kembali ke nilai lama.
   - Klik Simpan Perubahan → nilai tersimpan; buka ulang dialog → nilai baru tampil.

2. **Regresi ketikan tidak hilang saat mengubah field lain**
   - Buka dialog Edit, ubah HP Orang Tua / WA lalu ubah Alamat Rumah.
   - Harapan: kedua nilai bertahan sampai disimpan.

3. **Batal membuang perubahan**
   - Buka dialog Edit, ubah HP, klik Batal.
   - Buka ulang dialog → harapan: kembali menampilkan nilai tersimpan (perilaku reset saat buka ulang tetap benar).

4. **Beralih santri**
   - Dari Data Santri, buka Edit santri A, tutup, lalu buka Edit santri B.
   - Harapan: form menampilkan data santri B (bukan sisa santri A).

5. **Regresi simpan dari Data Santri**
   - Edit HP dari dialog Data Santri, Simpan Perubahan.
   - Harapan: tersimpan seperti sebelumnya.

## Evidence

**2026-12-17 — dev lokal `http://localhost:5173` → Worker lokal `http://127.0.0.1:8788` dengan salinan D1 lokal (`C:/Users/Asus/.qoder/tmp/sipaksa-e2e-state`, tidak menulis D1 produksi maupun state lokal utama), login Admin Uji Lokal (`ponpesic.attauhid@gmail.com`) via Chrome CDP 9223.** Data uji: Bilal Putra Wijaya (`mta_2223_03_0034`, HP awal `081374020832`, alamat kosong) dan Abercio Nabil Arazzak (`mta_2526_03_0001`, HP kosong). Re-render induk dipicu nyata lewat `updateStudentCacheLocally` (notifikasi cache santri → `useStudentData` memperbarui state → halaman profil re-render), yaitu jalur yang sama dengan pembaruan data di aplikasi.

1. **Ketikan HP bertahan di halaman profil — LULUS.** Edit Data → ketik HP `081374020999` → picu update cache → tunggu 700 ms + 6 dtk monitoring: nilai tetap `081374020999`, dialog tetap terbuka. Simpan → toast "Data Santri Diperbarui", kartu profil menampilkan `081374020999`; salinan D1 `hpOrtu = 081374020999`.
   - Bukti: `e2e-edit-02c-hp-tetap-setelah-rerender.png`, `e2e-edit-03-profil-tersimpan.png`
2. **HP + Alamat tidak hilang saat diubah berurutan — LULUS.** Ubah HP `081374020998` dan Alamat `Jl. Uji E2E No. 1` → picu update cache → keduanya tetap; Simpan → keduanya tampil di profil.
   - Bukti: `e2e-edit-04-hp-dan-alamat-tetap.png`, `e2e-edit-05-profil-hp-alamat-tersimpan.png`
3. **Batal membuang perubahan — LULUS.** Ketik HP `081374020997` lalu Batal → dialog tertutup; buka ulang → field menampilkan nilai tersimpan `081374020998`.
   - Bukti: `e2e-edit-06-batal-lalu-buka-ulang.png`
4. **Beralih santri — LULUS.** Dari Data Santri: Edit Bilal → nama `Bilal Putra Wijaya`, HP `081374020998`; Batal; Edit Abercio → nama `Abercio Nabil Arazzak`, HP kosong, ID `25.04.001`.
   - Bukti: `e2e-edit-07-datasantri-santri-a.png`, `e2e-edit-08-datasantri-santri-b.png`
5. **Regresi simpan dari Data Santri — LULUS.** Dialog Abercio diisi HP `081234567890`, Simpan Perubahan → dialog tertutup, toast "Data berhasil diperbarui", kolom kontak baris Abercio menampilkan `081234567890`.
   - Bukti: `e2e-edit-09-datasantri-tersimpan.png`

Pemulihan data: HP Bilal dikembalikan `081374020832`, Alamat & HP Abercio dikosongkan lewat UI. Salinan D1 uji: `hpOrtu` Bilal `081374020832`, Abercio `""`, `alamat` keduanya `""` (D1 utama tetap `null`/`081374020832` — tidak pernah tertulis). Console reload profil hanya memuat warning aksesibilitas Radix yang sudah ada (`Missing Description or aria-describedby` pada DialogContent), tanpa error aplikasi.

**Deploy produksi 2026-12-17 ±21:42 WIB:** commit `8a48f69` (push `a7a5b77..8a48f69`), bundel `index-Cw_Qjwkf-1797518221552.js` (13.055.614 B) identik byte-per-byte antara `dist/` dan yang disajikan `https://icentresmart.my.id`; `lastSyncedKey` ada di bundel live, `VITE_MOOTABAAH_API_KEY` 0, `spk_` 1. Hanya frontend yang berubah (tanpa deploy Worker/D1).
