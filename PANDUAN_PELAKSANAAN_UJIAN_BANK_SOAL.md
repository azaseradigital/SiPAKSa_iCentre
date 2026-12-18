# Panduan Pelaksanaan Ujian Bank Soal (Guru)

Dokumen ini menjadi **SOP resmi pelaksanaan** fitur **Bank Soal Ujian Tahfizh** agar seluruh guru memakai standar yang sama.

## 1) Tujuan dan Prinsip Dasar

- Ujian menilai hafalan santri secara adil, terukur, dan konsisten.
- Satu santri dalam satu sesi umumnya diuji dengan **1 paket** (bukan wajib 3 paket).
- Paket dipilih berdasarkan **tujuan ujian**, bukan berdasarkan preferensi guru.
- Hasil ujian harus dapat dipertanggungjawabkan melalui skor dan catatan tajwid.

## 2) Aturan Paket (Wajib Diikuti)

### A. Komposisi Paket

- `Paket 1` (ringan): soal dominan level mudah.
- `Paket 2` (menengah): kombinasi mudah dan sedang.
- `Paket 3` (komprehensif): kombinasi mudah, sedang, sulit.

### B. Syarat Minimal Komposisi Soal di Sistem

Saat generate, sistem hanya melanjutkan jika komposisi bank soal pada juz terpilih memenuhi:

- `Paket 1`: minimal `Mudah 5`, `Sedang 0`, `Sulit 0`
- `Paket 2`: minimal `Mudah 3`, `Sedang 2`, `Sulit 0`
- `Paket 3`: minimal `Mudah 2`, `Sedang 2`, `Sulit 1`

Jika tidak terpenuhi, guru harus melengkapi bank soal dulu.

### C. Pemetaan Paket Berdasarkan Jenis Ujian

Gunakan aturan ini sebagai standar operasional:

- `Pekanan`: Paket 1 (default), Paket 2 jika santri stabil.
- `PTS 1 / PTS 2`: Paket 2.
- `PAS 1 / PAS 2`: Paket 2 atau Paket 3 (sesuai kebijakan koordinator).
- `Kenaikan Juz`: **wajib Paket 3**.
- `Akhir`: **wajib Paket 3**.
- `Surat Pilihan / Juz Pilihan`: minimal Paket 2, dianjurkan Paket 3 untuk validasi akhir.

## 3) Persiapan Sebelum Ujian

- Pastikan data santri tersedia dan benar.
- Pastikan juz target sudah memiliki bank soal yang cukup.
- Cek ringkasan distribusi level pada generator:
  - `Mudah`
  - `Sedang`
  - `Sulit`
- Pastikan perangkat audio dan jaringan stabil.
- Tetapkan qari sebelum ujian dimulai agar konsisten.

## 4) Alur Pelaksanaan di Sistem

### Langkah 1 — Pilih Santri

- Masuk ke tab **Generator Ujian**.
- Pilih santri yang diuji.

### Langkah 2 — Pilih Jenis Ujian

- Pilih jenis ujian sesuai agenda resmi.

### Langkah 3 — Pilih Juz dan Paket

- Pilih juz target.
- Pilih paket sesuai aturan pada Bab 2.
- Klik **Generate Paket Soal**.

Setelah berhasil generate:

- Sistem membuat sesi ujian baru.
- Sesi otomatis dikunci (lock).
- Soal tampil satu per satu.
- Timer berjalan otomatis.

## 5) Standar Penilaian Saat Ujian

Setiap soal dinilai dengan indikator:

- `KR` = Kesalahan Ringan
- `KS` = Kesalahan Sedang
- `KB` = Kesalahan Berat

Rumus skor per soal:

- `Skor = 100 - (KR x 1) - (KS x 2) - (KB x 3)`
- Skor minimum per soal = `0`.

Prinsip input nilai:

- Nilai diisi langsung saat santri membaca.
- Gunakan referensi jawaban untuk verifikasi objektif.
- Jika terjadi keraguan, catat di bagian tajwid/catatan akhir.

## 6) Penilaian Akhir dan Status Kelulusan

Setelah seluruh butir soal selesai diuji:

1. Klik **Selesai & Simpan Ujian**.
2. Isi asesmen kualitatif pada modal **Penilaian Aspek Tajwid** (5 Klaster Resmi IC At-Tauhid):
   - **Makharijul Huruf** (مخرج الحروف) — Maks 25 Poin
   - **Sifatul Huruf & Qolqolah** (صفة الحروف والقلقلة) — Maks 20 Poin
   - **Ahkamul Madd wal Qashr** (أحكام المد والقصر) — Maks 20 Poin
   - **Ahkamul Huruf & Ghunnah** (أحكام الحروف والغنة) — Maks 25 Poin
   - **Ahkamul Waqaf wal Ibtida'** (أحكام الوقف والابتداء) — Maks 10 Poin

---

### 📖 Panduan Teknis & Rubrik Ahkamul Waqaf wal Ibtida'

Agar penguji memiliki standar yang seragam dan adil tanpa memberatkan santri, penilaian **Ahkamul Waqaf wal Ibtida'** berpedoman pada **Kepatuhan Tanda Waqaf Mushaf Rasm Utsmani** dan pembedaan jenjang:

#### A. Kriteria Penilaian Berdasarkan Jenjang:
1. **Jenjang SDITA & SMPITA (Fokus Praktis & Nafas)**:
   - Tidak dituntut menguasai teori Nahwu/I'rab waqaf.
   - Cukup mematuhi tanda waqaf mushaf, tidak memotong di tengah kata (*kalimat terputus*), dan jika nafas habis mampu mengulang (*i'adah*) 1-2 kata sebelumnya.
2. **Jenjang SMAITA & MTA At-Tauhid (Fokus Makna & Takhoshush)**:
   - Wajib menjaga kesempurnaan makna ayat (*Waqaf Taam/Kaafi/Hasan*).
   - Dilarang keras *Waqaf Qabih* (berhenti yang merusak makna aqidah/hukum, misal berhenti di *Laa Ilaha* tanpa lanjut *Illallah*).

#### B. Rubrik Pilihan Predikat di Meja Ujian:
- **Sangat Baik (10 Poin)**:
  - Berhenti selalu pada akhir ayat atau tanda waqaf mushaf yang diperbolehkan (`ج`, `قلى`, `صلى`).
  - Pengaturan nafas stabil dan tenang, tidak pernah memotong kata di tengah.
  - Jika terpaksa waqaf idh-thirari (kehabisan nafas), mengulang (*ibtida'*) dari kata yang tepat.
- **Baik (8 Poin)**:
  - Berhenti pada tanda waqaf mushaf.
  - Sesekali kehabisan nafas di tengah ayat panjang, namun santri sadar dan langsung mengulang 1 kata sebelumnya dengan baik.
- **Cukup (6 Poin)**:
  - Sering terengah-engah atau berhenti di sembarang tempat tanpa tanda waqaf.
  - Kadang langsung melanjutkan bacaan dari kata berikutnya tanpa mengulang (*ibtida' kurang tepat*).
- **Kurang (4 Poin)**:
  - Nafas sering putus di tengah satu suku kata.
  - Berhenti sembarangan yang berpotensi merusak makna ayat secara fatal atau mengabaikan tanda waqaf larangan (`لا`).

---

### 📊 Kategori Hasil Nilai Akhir:
- `Lulus` jika nilai akhir >= 75
- `Remedial` jika nilai akhir >= 50 dan < 75
- `Tidak Lulus` jika nilai akhir < 50

## 7) Aturan Generate Ulang (Regenerate)

Generate ulang **boleh**, tetapi mengikuti batasan berikut:

- Dipakai jika:
  - Soal tidak relevan untuk kondisi ujian, atau
  - Terjadi kendala teknis saat sesi berlangsung.
- Saat klik **Generate Ulang**, sesi aktif akan ditutup otomatis lalu dibuat sesi baru.
- Soal sebelumnya diupayakan tidak terambil ulang (anti-duplikat).
- Untuk audit, guru dianjurkan menuliskan alasan regenerate di catatan internal kelas.

## 8) Apakah 1 Santri Harus Menjalani 3 Paket?

**Tidak harus.**

Standar resmi:

- Satu santri satu sesi = **1 paket utama** sesuai jenis ujian.
- Paket tambahan hanya untuk kondisi khusus, misalnya:
  - Hasil border-line antara lulus dan remedial.
  - Guru penguji dan koordinator butuh verifikasi kedua.
  - Ada indikasi santri menurun drastis atau tidak stabil.

## 9) SOP Praktis Pelaksanaan di Kelas

1. Panggil 1 santri.
2. Pilih jenis ujian, juz, dan paket sesuai standar.
3. Generate soal.
4. Uji bacaan dan isi KR/KS/KB per soal.
5. Isi penilaian tajwid.
6. Simpan dan umumkan status internal (lulus/remedial/tidak lulus).
7. Lanjut ke santri berikutnya.

## 10) Tanggung Jawab Peran

- Guru Penguji:
  - Menjalankan ujian sesuai SOP.
  - Menilai objektif dan konsisten.
- Koordinator Tahfizh:
  - Menetapkan kebijakan ujian periodik.
  - Memastikan bank soal lengkap per juz.
- Admin/Operator:
  - Menjaga kualitas data bank soal.
  - Menambahkan ayat jika komposisi level belum memenuhi syarat.

## 11) Checklist Cepat Sebelum Mulai

- Santri sudah dipilih.
- Jenis ujian sesuai jadwal.
- Juz sesuai target.
- Paket sesuai aturan.
- Komposisi level tersedia.
- Audio siap.
- Guru siap menilai KR/KS/KB.
