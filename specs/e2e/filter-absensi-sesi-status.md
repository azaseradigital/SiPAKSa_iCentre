# E2E — Filter tabel Absensi per sesi dan status

- **Fitur**: Pada tab **Absensi** modul Panitia Kegiatan, tombol sesi (**Masuk pagi**, **Masuk siang**, **Pulang**) dan chip status (**Tercatat**, **Belum**, **Izin**, **Sakit**, **Alfa**) kini menyaring tabel: hanya baris yang cocok dengan pilihan aktif yang tampil. Klik sesi memilih sesi sekaligus menampilkan peserta yang sudah tercatat pada sesi itu; klik ulang sesi yang sama mengembalikan tampilan ke semua peserta. Chip status berlaku sebagai tombol pilih/lepas (toggle). Saat filter aktif, ringkasan "Menampilkan N dari M peserta" tampil; bila tidak ada baris yang cocok, tabel diganti pesan netral "Tidak ada peserta pada filter ini."
- **Sumber kebutuhan**: permintaan user 2026-12-11 — "buat perilaku saat saya klik masuk/siang/pulang/tercatat/belum/izin/sakit/alfa yg tampil tabs yg aktif saja".
- **Recommendation**: **Recommended** — perubahan tampilan daftar absensi, bukan transisi data konsekuensial; tidak ada penulisan data baru selain yang sudah dicek di `absensi-sesi-scan.md`.
- **Status**: **Passed** — lokal 2026-12-12: 10 dari 10 skenario lolos. Skenario 10 diuji dengan menurunkan peran akun uji menjadi `guru` di D1 lokal selama pengujian, lalu dikembalikan. Production: 9 dari 10 terverifikasi baca-saja; skenario 10 tidak diulang di production (tidak ada akun non-admin) dan dicakup uji lokal dengan kode Worker yang sama.

## Environment

- Dev lokal `http://localhost:5199` (`npm run dev`) atau production Pages setelah deploy.
- Detail acara: `/kegiatan-panitia/<id-acara>` → tab **Absensi**.

### Prerequisites

- Login staf dengan `canEdit` pada acara (filter juga harus berfungsi untuk akun tanpa hak ubah).
- Acara uji dengan minimal 6 peserta dan tanggal acara mencakup hari uji (rundown atau rentang tanggal terisi).
- Sebagian peserta sudah punya jam sesi pada sesi aktif, sebagian belum, dan minimal satu peserta berstatus **Izin** (opsional: **Sakit**/**Alfa**).
- Catat jumlah baris absensi hari uji sebelum mulai; skenario hanya membaca, kecuali langkah status yang sudah ada.

## Scenarios

1. **Klik sesi menampilkan yang tercatat saja**
   - Buka tab Absensi, catat jumlah chip **Tercatat** untuk sesi **Masuk siang**, lalu klik tombol **Masuk siang**.
   - Harapan: tombol sesi tampil aktif, tabel hanya menampilkan peserta yang punya jam pada sesi siang, dan muncul "Menampilkan N dari M peserta" dengan N = jumlah chip **Tercatat** siang.

2. **Klik ulang sesi mengembalikan semua**
   - Klik **Masuk siang** sekali lagi.
   - Harapan: filter kembali ke semua peserta; indikator "Menampilkan …" hilang; tombol sesi tetap aktif sebagai sesi terpilih.

3. **Pindah sesi mengganti isi tabel**
   - Dari filter siang, klik **Pulang** (atau **Masuk pagi**).
   - Harapan: tabel langsung hanya memuat peserta yang tercatat pada sesi baru; baris siang yang tidak punya jam pulang hilang.

4. **Chip Toggle**
   - Klik chip **Belum**.
   - Harapan: tabel hanya memuat peserta tanpa jam pada sesi aktif, kecuali peserta berstatus Izin/Sakit/Alfa; chip berubah keadaannya secara visual (`aria-pressed="true"` + ring).
   - Klik chip **Belum** lagi; seluruh peserta kembali tampil.

5. **Chip status harian**
   - Klik chip **Izin**, lalu **Sakit**, lalu **Alfa** (setelah data uji disiapkan).
   - Harapan: masing-masing hanya menampilkan peserta dengan status tersebut pada tanggal terpilih; jumlah baris cocok dengan angka pada chip. Chip tanpa data menampilkan pesan kosong.

6. **Kombinasi sesi + status**
   - Dengan sesi **Pulang** terpilih, klik chip **Belum**.
   - Harapan: daftar memuat peserta yang belum punya jam pulang (bukan hasil sesi lain), dan angka "Menampilkan N dari M" konsisten.

7. **Pindah tanggal mengikuti data tanggal baru**
   - Pilih tanggal lain pada baris tombol tanggal.
   - Harapan: filter yang sedang aktif tetap dipakai tetapi dihitung ulang memakai absensi tanggal baru; jumlah baris dan chip menyesuaikan.

8. **Urutan nama tetap dihormati**
   - Dengan filter aktif, klik judul kolom **Nama peserta** untuk membalik urutan.
   - Harapan: hanya baris hasil filter yang bertukar urutan A–Z/Z–A; filter tidak hilang.

9. **Filter tanpa hasil**
   - Pilih kombinasi yang tidak punya baris (mis. chip **Sakit** pada hari tanpa status sakit).
   - Harapan: tabel diganti pesan netral "Tidak ada peserta pada filter ini." tanpa ikon tambahan; kontrol sesi/chip masih bisa diklik untuk kembali.

10. **Tanpa hak ubah**
    - Masuk sebagai akun `canEdit` = false dan ulangi skenario 1 dan 4.
    - Harapan: filter tetap berfungsi penuh; Select status tidak tampil dan data tidak berubah.

## Evidence

### 2026-12-12 — lokal

- Lingkungan: Vite `http://localhost:5199` (sudah berjalan, memanggil `http://127.0.0.1:8787`) + `wrangler dev --local --port 8787`, D1 lokal. Login sesi lama "Admin Uji Lokal" (SUPER ADMIN) pada acara `uji-ruang-lokal` (8 peserta, tanggal 15–17 Des 2026).
- Persiapan data uji (dihapus kembali setelah pengujian): migrasi `080_kegiatan_absensi_sesi.sql` diterapkan ke D1 lokal (belum ada; kolom `jam_pagi/siang/pulang` ditambahkan), lalu 7 baris absensi 2026-12-15 — Aisyah Satu (pagi 07:15), Aisyah Dua (pagi 07:20, siang 13:10), Aisyah Tiga (pagi 07:30, siang 13:20, pulang 17:05), Nur Uji Baru (pagi 08:00), Abdullah Satu (izin), Abdullah Dua (sakit), Abdullah Tiga (alfa); Peserta Tanpa Gender tanpa baris.
- Hasil keseluruhan: **Passed** — 10 lolos, 0 gagal. Skenario 10 awalnya terblokir karena D1 lokal hanya punya `super_admin`; dibuka lewat penurunan peran sementara seperti dicatat di bagian berikutnya.

1. **Klik sesi menampilkan yang tercatat saja — Lolos.** Klik **Masuk siang**: 2 baris (Aisyah Uji Dua, Aisyah Uji Tiga), chip **Tercatat 2** `aria-pressed="true"`, indikator "Menampilkan 2 dari 8 peserta", hint menambah "Daftar hanya menampilkan peserta yang sudah tercatat pada sesi ini."
2. **Klik ulang sesi mengembalikan semua — Lolos.** Klik **Masuk siang** lagi: 8 baris, tanpa indikator, tanpa chip pressed, hint tanpa tambahan; tombol sesi tetap aktif. Bukti: `e2e-filter-s2-semua.png`.
3. **Pindah sesi mengganti isi tabel — Lolos.** Klik **Pulang**: 1 baris (Aisyah Uji Tiga), chip **Tercatat 1**, indikator "Menampilkan 1 dari 8". Bukti: `e2e-filter-s3-pulang.png`, `e2e-filter-s1-siang.png`.
4. **Chip Belum (toggle) — Lolos.** Pada sesi **Masuk pagi**, klik **Belum**: hanya `ID UJI_X1`/Peserta Tanpa Gender (izin/sakit/alfa dikecualikan), chip **Belum 1** pressed. Klik **Belum** lagi: 8 baris, filter lepas. Bukti: `e2e-filter-s4-belum.png`.
5. **Chip status harian — Lolos.** **Izin** → Abdullah Uji Satu; **Sakit** → Abdullah Uji Dua; **Alfa** → Abdullah Uji Tiga; masing-masing 1 baris dan indikator "Menampilkan 1 dari 8". Bukti: `e2e-filter-s5-status.png`.
6. **Kombinasi sesi + status — Lolos.** Sesi **Pulang** + chip **Belum**: 4 baris (Aisyah Dua, Aisyah Satu, Nur Uji Baru, Peserta Tanpa Gender), chip **Belum 4**, indikator "Menampilkan 4 dari 8"; sesi Pulang tetap aktif. Bukti: `e2e-filter-s6-pulang-belum.png`.
7. **Pindah tanggal mengikuti data baru — Lolos.** Filter **Belum** aktif, pilih **16 Des 2026**: chip berubah menjadi **Tercatat 0 / Belum 8**, 8 baris, indikator "Menampilkan 8 dari 8", judul tanggal "Rabu, 16 Desember 2026"; tanpa error. Bukti: `e2e-filter-s7-tanggal16.png`.
8. **Urutan nama tetap dihormati — Lolos.** Filter **Tercatat** sesi pagi (4 baris) urut A–Z (Aisyah Dua, Aisyah Satu, Aisyah Tiga, Nur Uji Baru); klik header **Nama peserta** → Z–A (Nur, Aisyah Tiga, Aisyah Satu, Aisyah Dua), filter dan indikator tetap (4 dari 8). Bukti: `e2e-filter-s8-sort.png`.
9. **Filter tanpa hasil — Lolos.** 16 Des + chip **Sakit**: tabel tidak dirender, tampil pesan netral "Tidak ada peserta pada filter ini.", indikator "Menampilkan 0 dari 8", kontrol sesi/chip tetap bisa diklik. Bukti: `e2e-filter-s9-kosong.png`.
10. **Tanpa hak ubah — Lolos (lihat sesi lanjutan).** Semula terblokir karena D1 lokal hanya berisi satu akun (`super_admin`); pengujian diulang dengan menurunkan peran akun uji secara lokal (bukti di bagian berikutnya).

- Konsol: hanya warning React lama dari `RingkasanTab` ("Invalid prop `data-dyad-id`"), tidak terkait filter Absensi; tidak ada exception selama interaksi filter.
- Pembersihan: 7 baris absensi uji dihapus kembali (`kegiatan_panitia_absensi` lokal = 0 baris). Migrasi 080 tetap diterapkan di D1 lokal (sebelumnya belum ada) agar filter sesi dapat diuji.
- Bukti gambar tersimpan di `C:\Users\Asus\.qoder\tmp\sipaksa-visual\` (di luar repo).

### 2026-12-12 — lokal, skenario 10 (akun tanpa hak ubah)

- Metode: `access.canEdit` dihitung Worker dari peran D1 (`users`/`admin_users`/`authorized_staff`), bukan dari custom claim token. Agar tidak membuat akun Firebase baru, baris akun uji lokal (`ponpesic.attauhid@gmail.com`) diturunkan sementara di D1 lokal: `role='guru'`, `position='Guru'` pada `users` dan `authorized_staff`. Tidak ada baris `menu_permissions` untuk route `/kegiatan-panitia` dan tidak ada keanggotaan `kegiatan_panitia_anggota` untuk akun itu, sehingga `access.canEdit = false`.
- Persiapan data: 7 baris absensi uji 2026-12-15 di-seed ulang (fixture sama dengan uji lokal sebelumnya) lalu dihapus setelah pengujian.
- Observasi: header menampilkan chip peran **GURU**; tab Absensi memuat 8 baris; **tidak ada** Select status (0 elemen `role="combobox"`) dan **tidak ada** tombol aksi massal. Klik **Masuk siang** → 2 baris (Aisyah Uji Dua, Aisyah Uji Tiga), chip **Tercatat 2** `aria-pressed="true"`, indikator "Menampilkan 2 dari 8 peserta". Klik **Masuk pagi** lalu chip **Belum** → 1 baris (Peserta Tanpa Gender), chip **Belum 1** pressed, "Menampilkan 1 dari 8 peserta". Selama interaksi hanya ada GET (polling notifikasi/percakapan staf); tidak ada request tulis dan tidak ada error konsol.
- Bukti: `e2e-filter-s10-tanpa-hak.png`.
- Pembersihan: 7 baris absensi uji dihapus (`kegiatan_panitia_absensi` lokal = 0 baris); peran akun uji dikembalikan ke `super_admin`/`Super Admin` dan diverifikasi — Select status (8) serta tombol "Tandai 8 hadir · Masuk pagi" kembali tampil.

### 2026-12-12 — production (setelah deploy Pages)

- Deploy: Pages `sipaksa-icentre` deployment `df380aac` (bundel `index-DlmYRSu4-1797011844297.js`); `sipaksa-frontend.pages.dev` dan `icentresmart.my.id` sama-sama menyajikan bundel itu. Worker/migrasi tidak berubah.
- Target: acara `workshop-kepengasuhan-2026`, tab Absensi, tanggal 13 Des 2026 (221 peserta; data absensi nyata: pagi 3, siang 1, pulang 1 — Praninda Putri Elmawan terisi ketiganya).
- Baca saja: tidak ada perubahan status/absensi production yang dilakukan.
- Hasil: skenario 1, 2, 3, 4, 6, 7, 8, 9 **lolos** dengan angka production; skenario 5 lolos untuk keadaan kosong (Izin/Sakit/Alfa = 0 di tanggal itu; chip berisi data sudah dibuktikan di lokal); skenario 10 tidak diulang di production (tidak ada akun non-admin) dan sudah divalidasi di lokal dengan kode Worker yang sama.
- Ringkasan observasi: klik **Masuk siang** → 1 baris, "Menampilkan 1 dari 221"; klik ulang → 221 baris tanpa indikator; **Pulang** → 1 baris; **Masuk pagi** → 3 baris (Elisa, Hanin, Praninda); chip **Belum** → 218 baris, klik lagi → 221; **Pulang + Belum** → 220 baris; tanggal **14 Des** (Belum aktif) → chip 0/221 dan 221 baris; **Sakit** di 14 Des → "Tidak ada peserta pada filter ini."; sort Z–A dengan filter pagi → urutan berbalik, filter tetap 3 dari 221.
- Konsol production: tidak ada error maupun warning selama interaksi.
- Bukti: `e2e-prod-s1-siang.png`, `e2e-prod-s3-pulang.png`, `e2e-prod-s4-belum.png`, `e2e-prod-s5-kosong.png`, `e2e-prod-s6-pulang-belum.png`, `e2e-prod-s7-tanggal14.png`, `e2e-prod-s8-sort.png`, `e2e-prod-s9-kosong.png`.
