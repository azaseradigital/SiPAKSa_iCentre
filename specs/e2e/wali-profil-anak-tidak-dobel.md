# E2E — Profil wali: satu anak tidak tampil dobel / kartu kosong "Santri"

- **Defect/ task**: Halaman `/ortu-profile` merender satu kartu biodata untuk **setiap kunci** di `users.santri_ids_json`. Kunci warisan (`nis_*`, NIK, NIS, id lama) yang tidak cocok dengan `students.id` manapun muncul sebagai kartu kosong berjudul "Santri" dengan kelas "−", sehingga daftar anak terlihat dobel.
- **Expected behavior source**: permintaan user 2026-12-17 ("periksa menu profil santri di akun ortu. data jadi dobel") + perilaku `OrtuDashboardPage` yang sudah memakai `siswaTertaut`/`susunKunciTertaut` (`src/utils/santriLink.ts`) dan tidak pernah menampilkan nama "Santri".
- **Recommendation**: Recommended
- **Status**: Passed di dev lokal (2026-12-17, verifikasi user — "tdk dobel lagi"); deployed production 2026-12-17 (commit `77926dc`, Pages `4dd1095a`, bundel `index-Byyy-bTv-1797508554705.js` memuat dedup baru) — verifikasi ulang di HP production menunggu hard refresh user

## Environment

- Dev lokal (`npm run dev`, port 5200, proxy `/api` ke Worker) atau production setelah deploy Pages.
- Data uji: akun wali dengan `santri_ids_json` berisi minimal satu kunci yang tidak punya baris di `students` (mis. akun wali "Dimas Luthfi Hibatullah", SDITA 5B, NIS 2538052222, HP ortu 81440069265 — kondisi pada tangkapan layar 2026-12-17).
- Login wali manual (email `@ortu.icentre.id` + tanggal lahir santri), bukan popup Google.

## Prerequisites

- Akun wali di atas bisa login dan profilnya masih memuat kunci warisan yang tidak teresolusi.
- Worker `GET /api/students` untuk akun wali tetap membatasi hasil ke anak tertaut (tier `wali`).

## Scenarios

1. **Reproduksi bug (tidak boleh gagal lagi)**
   - Login sebagai wali, buka `/ortu-profile`.
   - Harapan: judul "SANTRI YANG TERHUBUNG (1)" dan hanya satu kartu biodata bernama anak yang sebenarnya; tidak ada kartu "Santri" tanpa NISN/NIS.
   - Harapan tambahan: setelah halaman selesai memuat, `users.santri_ids_json` akun ini berisi id kanonik `students.id` di depan (perubahan boleh dipicu ulang dengan reload).

2. **Anak dengan kunci ganda tidak dobel**
   - Akun wali yang `santri_ids_json`-nya memuat dua bentuk untuk anak yang sama (mis. `24.01.005` dan `nis_3185302248`).
   - Harapan: hanya satu kartu untuk anak tersebut.

3. **Saudara tetap lengkap**
   - Akun wali dengan dua anak sah (kunci kanonik + kunci warisan yang tidak bisa dicocokkan klien, mis. NIK yang diredaksi Worker).
   - Harapan: kedua anak tampil (daftar wali dari API dipakai sebagai pelengkap), tidak ada anak hilang.

4. **Edit biodata anak tetap menulis ke id kanonik**
   - Buka "Edit Data" pada kartu anak yang tertaut lewat kunci warisan, ubah nama ayah, simpan.
   - Harapan: toast sukses; baris `students` yang benar berubah (bukan membuat/menulis id lain).

5. **Regresi akun staf yang juga wali**
   - Login staf (guru) dengan anak tertaut, buka `/ortu-profile` bila diizinkan.
   - Harapan: hanya anak tertaut yang tampil; daftar penuh staf tidak pernah ditempel ke profil.

6. **Regresi akun tanpa tautan**
   - Akun wali yang `santri_ids_json` kosong.
   - Harapan: keadaan kosong netral "Belum ada santri terhubung" (tanpa kartu placeholder).

## Evidence

**2026-12-17 — dev lokal (`http://localhost:8080`), akun wali pelapor.** User mengonfirmasi daftar anak di `/ortu-profile` sudah tidak dobel setelah perubahan `OrtuProfilePage` memakai `siswaTertaut`/`susunKunciTertaut`. Skenario 2–6 belum diuji terpisah.
