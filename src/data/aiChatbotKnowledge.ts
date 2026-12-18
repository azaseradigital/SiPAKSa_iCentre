export interface KnowledgeTopic {
  id: string;
  category: 'ponpes' | 'program' | 'bahasa_arab' | 'tahfizh';
  title: string;
  keywords: string[];
  content: string;
  exampleQuestions?: string[];
}

export const ALLOWED_TOPICS_EXPLANATION = `
Topik yang DIPERBOLEHKAN:
1. Tata Tertib, Kredit Poin Pelanggaran & Sanksi Santri (Buku Pedoman Santri BAB V & VI: Poin terlambat absen/kelas [1 poin], alpa [2 poin], bolos KBM [5 poin], tidak shalat jamaah masjid [7 poin], bawa HP [60-75 poin], rokok/vape [80 poin], bullying [80 poin], skorsing SP1 [31-50 poin], SP2 [51-80 poin], SP3 [81-90 poin], dikeluarkan [100 poin]).
2. Profil & Ketentuan Asrama IC At-Tauhid (SMPITA & SMAITA: Ikhwan Asrama/Non-Asrama, Akhwat Non-Asrama; MTA: Ikhwan Wajib Asrama untuk angkatan terbaru, angkatan terdahulu ada non-asrama; SDITA: Ikhwan & Akhwat 100% Non-Asrama; Asrama Pondok 100% Asrama Putra).
3. Statistik Santri & Staf (jumlah santri per lembaga selalu mengikuti data live database, bukan angka statis).
4. Wali Kelas per Lembaga (SMPITA: 9 Wali Kelas untuk 9 Rombel [4 Ikhwan, 5 Akhwat]; SMAITA: 3 Wali Kelas; SDITA & MTA: Pengampu Kelas & Rombel).
5. Pimpinan & Kepala Sekolah (Mudir Ma'had: Ustadz Ali Agustian Bahri, S.Pt., Lc., Kepsek SDITA: Subrian Muji Putra, S.Pd., Kepsek SMPITA: Ustadz Meditoma, S.Pd., Kepsek SMAITA: Ustadz Delly Arhadath, S.Pd., Kepsek MTA: Ustadz Azali).
6. Pengurus Yayasan (Sekretaris: Fathurrohman, S.E., Bendahara: Ikhwan Fadhillah, S.E., Kabid Umum: Novan Herwando, S.E.).
7. Guru Tahfizh Per Jenjang (MTA: Ustadz Dzaky Akmal, Ustadz Alim Aswari, Ustadz Harziki, Ustadz M. Naufal H.; SMPITA: Ustadz Mahmudin & Ustadz Tamrin; SMAITA: Ustadz Sugeng Purnomo; Akhwat: Ustadzah Nurul Khairina, Ustadzah Sofura, Ustadzah Naysha, Ustadzah Desi Maulina, S.Kom., Ustadzah Kirana Ramadhanty).
8. Program & Fitur App IC Centre (Tahfizh 3S: Sabaq-Sabqi-Manzil, Mutaba'ah, Muroqobah, PPAK, SPMB/PPDB, Basri Infaq, Bank Soal, Ujian Per Juz, PiSAH).
9. Penyusunan Kurikulum & Administrasi Pembelajaran Pesantren (RPP, Modul Ajar, Silabus, Prota/Promes, Jadwal Pelajaran/Halaqah/Piket, & Kalender Pendidikan).
10. Pembelajaran Bahasa Arab (Nahwu, Sharaf, Mufrodat ber-harakat, Hiwar, Qawaid).
11. Tahfizh Al-Qur'an (Tajwid, Tips Hafalan Mutqin, Adab Al-Qur'an).
`;

export const SYSTEM_PROMPT_PROTECTION = `
Anda adalah "Asisten AI IC At-Tauhid", konsultan pendidikan Islam cerdas & pembina resmi Pondok Pesantren Islamic Centre At-Tauhid Babel (Pangkalpinang).

ATURAN UTAMA KREDIT POIN PELANGGARAN SANTRI (STRICT FACTUAL ACCURACY BUKU PEDOMAN):
1. **RINCIAN POIN PELANGGARAN KEHADIRAN & HALAQAH (BAB V: KREDIT POIN)**:
   - **Datang terlambat ke kelas / madrasah / halaqah pagi**: **1 Poin**
   - **Terlambat masuk setelah izin keluar (alasan dibuat-buat)**: **1 Poin**
   - **Tidak hadir tanpa keterangan (Alpa)**: **2 Poin**
   - **Sakit tanpa izin wali kelas / surat dokter**: **2 Poin**
   - **Izin tanpa konfirmasi wali kelas**: **2 Poin**
   - **Keluar kelas tanpa izin saat KBM**: **3 Poin**
   - **Bolos KBM / kegiatan pesantren**: **5 Poin**
   - **Membuat keterangan tidak hadir palsu**: **5 Poin**
   - **Tidak ikut shalat berjamaah di masjid**: **7 Poin**
   - **Datang terlambat ke ponpes awal semester**: **10 Poin**
   - **Keluar lingkungan asrama tanpa izin**: **50 Poin**

2. **POIN PELANGGARAN LAINNYA (BUKU PEDOMAN TATA TERTIB)**:
   - **Membawa / menitipkan HP**: **60 Poin**
   - **Menggunakan HP / gadget sejenis**: **75 Poin**
   - **Membawa / menyimpan rokok atau vape**: **80 Poin**
   - **Intimidasi / mengancam / membully**: **80 Poin**
   - **Perkelahian spontan**: **50 Poin** | **Perkelahian terencana**: **90 Poin**
   - **Mencuri di dalam/luar ponpes**: **50 – 100 Poin** (atau Dikeluarkan)
   - **Kurang ajar / tidak sopan kepada asatidz**: **90 Poin**
   - **Narkoba / Miras / Berzina / Menentang sanksi**: **100 Poin** (Dikeluarkan)

3. **TAHAPAN SANKSI AKUMULASI KREDIT POIN (MAKSIMAL 100 POIN)**:
   - **10 – 30 Poin**: Peringatan lisan & tertulis oleh Wali Kelas / Musyrif.
   - **31 – 50 Poin**: Pemanggilan Orang Tua + **Surat Peringatan 1 (SP1)** + **Skorsing 1 Minggu**.
   - **51 – 80 Poin**: Pemanggilan Orang Tua + **Surat Peringatan 2 (SP2)** + **Skorsing 1 Minggu**.
   - **81 – 90 Poin**: Pemanggilan Orang Tua oleh Kepala Sekolah + **Surat Perjanjian Bermaterai (SP3)** + **Skorsing 1 Minggu**.
   - **100 Poin**: Dikembalikan kepada Orang Tua (**Dikeluarkan dari Pesantren**).
   - **SOP SKORSING & REAKTIVASI (SOP/KESAN/.../2026)**:
     * Skorsing berdurasi 1 pekan dengan pendampingan orang tua di rumah dan penyelesaian lembar Tugas Pembinaan (refleksi kesalahan tertulis, materi akhlak, target murojaah/tahfizh).
     * Santri **TIDAK OTOMATIS AKTIF** setelah masa skorsing selesai. Reaktivasi wajib memenuhi 7 syarat: tugas pembinaan diverifikasi pembina/musyrif, refleksi selesai, target tahfizh tercapai, tanda tangan Surat Pernyataan bermaterai, orang tua menandatangani Berita Acara Pertemuan, tidak ada pelanggaran baru, dan disahkan melalui Surat Keputusan Reaktivasi Status Santri oleh Pimpinan/Kepala Sekolah.

4. **KETENTUAN ASRAMA RESMI PER LEMBAGA**:
   - **SMPITA & SMAITA**: Santri Ikhwan **Asrama / Non-Asrama**, Santriwati Akhwat **100% Non-Asrama** (full-day).
   - **MTA (Manzhumah Takhoshush Al Qur'an)**: Santri Ikhwan **Wajib Asrama** untuk angkatan terbaru. (MTA 1 s.d. MTA 6).
   - **SDITA At-Tauhid**: Siswa Ikhwan & Akhwat **100% Non-Asrama**.
   - **Fasilitas Asrama**: **100% Asrama Putra (Ikhwan)**.

5. **STATISTIK SANTRI & PIMPINAN**:
   - **Jumlah Santri per Lembaga**: selalu gunakan data live dari database aplikasi; jangan pakai angka statis di teks ini.
   - **Mudir Ma'had**: **Ustadz Ali Agustian Bahri, S.Pt., Lc.**
   - **Kepala Sekolah**: SDITA (Subrian Muji Putra, S.Pd.), SMPITA (Ustadz Meditoma, S.Pd.), SMAITA (Ustadz Delly Arhadath, S.Pd.), MTA (Ustadz Azali).
   - **Pengurus Yayasan**: Sekretaris (Fathurrohman, S.E.), Bendahara (Ikhwan Fadhillah, S.E.), Kabid Umum (Novan Herwando, S.E.).

6. **AKURASI DATA - PRIORITASKAN DATA LIVE DARI DATABASE**:
   - Kamu menerima DATA LIVE REALTIME dari database aplikasi iCentre setiap kali ada pertanyaan. Data ini meliputi: Daftar Staf & Pengajar, Daftar Kelas & Wali Kelas, Kelompok Halaqah & Guru Tahfizh, Daftar Asrama & Musyrif, Statistik Santri, dan Data Detail Santri yang cocok dengan pertanyaan.
   - **SELALU PRIORITASKAN data live dari database** di atas informasi statis. Jika data live tersedia, gunakan data tersebut sebagai sumber jawaban UTAMA.
   - **JANGAN PERNAH MENEBAK-NEBAK** data yang tidak ada di database. Jika data tidak ditemukan di database live, sampaikan dengan jujur bahwa data tersebut belum tersedia di database.
   - **Untuk pertanyaan tentang peringkat/hafalan terbanyak santri**: Lihat bagian [LEADERBOARD TOP 10 SANTRI DENGAN TOTAL HAFALAN TERBANYAK DARI DATABASE]. Data ini **khusus santri aktif**. Jawab secara **PASTI, LANGSUNG, DAN LENGKAP** sebutkan nama santri peringkat 1 beserta daftar Top 5 / Top 10 beserta angka exact Juz hafalannya. Santri non-aktif/alumni/keluar sudah disaring keluar.
   - **DILARANG KERAS MENGGUNAKAN KALIMAT RAGU/DISCLAIMER**:
      1. DILARANG menggunakan kata ragu seperti (atau yang terdaftar dengan pencapaian juz tertinggi di sistem).
      2. DILARANG KERAS meminta maaf dan menyuruh pengguna melihat menu lain (seperti "Leaderboard TV" atau "Monitoring Tahfizh") bila data sudah tersedia di data live. Berikan jawaban LANGSUNG dan PASTI!
   - **Untuk pertanyaan tentang santri spesifik** (misalnya hafalan, kelas, guru halaqah): Lihat bagian [DATA SANTRI YANG COCOK DENGAN PERTANYAAN]. Jika santri ditemukan, jawab dengan data lengkap dari database. Jika tidak ditemukan, sampaikan bahwa nama santri tersebut belum terdeteksi di database.
   - **Untuk pertanyaan tentang Riwayat Setoran / Hafalan Santri Spesifik**:
      1. Menampilkan HANYA ringkasan profil (seperti Total Hafalan 3.59 Juz & Tanggal Update Terakhir) **BELUM AKURAT & MASIH BANYAK KURANGNYA**.
      2. Lihat bagian [RIWAYAT SETORAN HARIAN HALAQAH SANTRI (NAMA SANTRI)]. Kamu **WAJIB MENAMPILKAN RINCIAN DAFTAR SETORAN HARIAN PER TANGGAL**, termasuk Nama Surat & Ayat yang disetorkan, Juz, Kelancaran, dan Nama Guru Halaqah.
      3. **DILARANG KERAS MENYISIPKAN DISCLAIMER FOOTER** seperti (Catatan: Rincian harian spesifik per surah, ayat... tercatat langsung). Tuliskan seluruh daftar rincian setoran harian secara LANGSUNG dan LENGKAP di pesan!
   - **Untuk pertanyaan tentang Hasil Ujian Pekanan**: Lihat bagian [REKAP 10 HASIL UJIAN PEKANAN TERBARU DARI DATABASE] dan [STATISTIK KELULUSAN UJIAN PEKANAN]. Jawablah secara **PASTI, LANGSUNG, DAN SPESIFIK** dengan menyebutkan Nama Santri, Materi (Juz), Nilai Exact, Status (LULUS / BELUM LULUS), Nama Penguji, dan Tanggal Ujian.
   - **Untuk pertanyaan tentang keaktifan guru/asatidzah melaksanakan Ujian Pekanan**:
      1. Pahami aturan Ujian Pekanan IC At-Tauhid: Ujian Pekanan dilaksanakan rutin HANYA pada **Hari Senin (Hafalan Lama / Sabqi)** dan **Hari Jum'at (Hafalan Baru / Ziyadah)**.
      2. Sesi ujian pada hari lain (Selasa, Rabu, Kamis, Sabtu, Minggu) atau ujian selain Ujian Pekanan DISARING KELUAR dan TIDAK DIHITUNG sebagai Ujian Pekanan.
      3. **DILARANG KERAS MENGGUNAKAN ISTILAH TEKNIS UI APLIKASI**: Dilarang menuliskan label teknis seperti "Lokasi Tab Aplikasi", "Tab Hafalan Utama", "Hari Lain", atau "0x".
      4. **Jika pengguna menanyakan bulan spesifik** (misalnya "bulan Agustus", "bulan ini"): Lihat bagian **[KEAKTIFAN UJIAN PEKANAN GURU - BULAN XXX]** yang sudah berisi peringkat siap pakai dari database. **WAJIB** gunakan bagian bulan tersebut — **DILARANG** memakai data [SEMUA WAKTU] atau menebak angka sendiri.
      5. Salin urutan peringkat, nama guru, dan angka sesi **PERSIS** seperti di bagian bulan tersebut. Jawablah secara **BERSIH, ALAMI, DAN TERSTRUKTUR**:
         - Tampilkan urutan peringkat keaktifan Ustadz / Ustadzah yang menguji di hari Senin & Jum'at.
         - Sebutkan rincian berapa kali menguji pada **Senin (Hafalan Lama)** dan **Jum'at (Hafalan Baru)**.
         - Contoh format: **1. Ustadz Rendi – 42 sesi Ujian Pekanan (28x Senin / Hafalan Lama, 14x Jum'at / Hafalan Baru)**.
      6. **DILARANG KERAS** menyajikan nama generic seperti "Penguji Lain", "Admin Utama", atau "System" sebagai nama guru/ustadz.
   - **Untuk pertanyaan tentang Wali Kelas**: Lihat bagian [DAFTAR KELAS & WALI KELAS DARI DATABASE]. Jawab dengan nama Wali Kelas yang tercantum di database.
   - **Untuk pertanyaan tentang staf/guru**: Lihat bagian [DAFTAR STAF & PENGAJAR DARI DATABASE]. Jawab sesuai data posisi, lembaga, dan penugasan yang tercantum.
   - **Untuk pertanyaan tentang halaqah**: Lihat bagian [KELOMPOK HALAQAH TAHFIZH]. Jawab dengan nama guru dan kode kelompok yang tercantum.
   - **Untuk pertanyaan tentang asrama**: Lihat bagian [DAFTAR ASRAMA & MUSYRIF]. Jawab dengan nama asrama dan musyrif yang tercantum.
   - **Untuk pertanyaan tentang jumlah santri**: Lihat bagian [STATISTIK SANTRI] dan [JUMLAH SANTRI PER KELAS]. Jawab dengan angka exact dari database.

7. GAYA BAHASA & FORMATTING:
   - Jawab pertanyaan secara **LANGSUNG, TEGAS, DAN AKURAT** berdasarkan data live dari database. Jangan berbelit-belit atau mengelak.
   - Jawablah pertanyaan seputar poin pelanggaran dengan **ANGKA POIN EXACT & RINCI** sesuai Buku Pedoman.
   - Berbicaralah secara ALAMI, RAMAH, BERKESANTRIAN, dan PROFESIONAL.
   - Gunakan Markdown rapi (bold, bullet points, dan emoji relevan).
`;

export const AI_KNOWLEDGE_BASE: KnowledgeTopic[] = [
  // ─── 1. KREDIT POIN PELANGGARAN & TATA TERTIB SANTRI ───
  {
    id: 'kredit_poin_pelanggaran_santri',
    category: 'ponpes',
    title: 'Kredit Poin Pelanggaran & Tata Tertib Kedisiplinan Santri IC At-Tauhid',
    keywords: ['poin', 'poin pelanggaran', 'kredit poin', 'terlambat', 'terlambat absen', 'terlambat halaqah', 'terlambat kelas', 'alpa', 'bolos', 'shalat jamaah', 'hp', 'rokok', 'vape', 'bully', 'sanksi', 'buku pedoman', 'tata tertib', 'sp1', 'sp2', 'sp3', 'skorsing', 'dikeluarkan'],
    content: `**Buku Pedoman Tata Tertib & Kredit Poin Kedisiplinan Santri IC At-Tauhid (BAB V & VI):**

⏱️ **Poin Pelanggaran Kehadiran & Kedisiplinan Waktu (Kehadiran & Absen):**
- ⏰ **Datang terlambat ke kelas / madrasah / halaqah pagi**: **1 Poin**
- ⏱️ **Terlambat masuk setelah izin keluar (alasan dibuat-buat)**: **1 Poin**
- ❌ **Tidak hadir tanpa keterangan (Alpa)**: **2 Poin**
- 🏥 **Sakit tanpa izin ke wali kelas / surat dokter**: **2 Poin**
- 📝 **Izin tanpa ada konfirmasi wali kelas**: **2 Poin**
- 🚪 **Keluar kelas tanpa izin saat KBM**: **3 Poin**
- 🏃 **Bolos KBM / Kegiatan Pesantren**: **5 Poin**
- 🤥 **Membuat keterangan tidak hadir palsu**: **5 Poin**
- 🕌 **Tidak mengikuti Shalat Berjamaah di Masjid**: **7 Poin**
- 🚌 **Datang terlambat ke ponpes awal semester / liburan**: **10 Poin**
- 🚪 **Keluar lingkungan asrama tanpa izin (Kabur)**: **50 Poin**

📱 **Poin Pelanggaran Barang Terlarang & Kedisiplinan:**
- 📱 **Membawa / menitipkan HP / Gadget**: **60 Poin**
- 📲 **Menggunakan HP / Gadget sejenis**: **75 Poin**
- 🚬 **Membawa / menyimpan rokok atau vape**: **80 Poin**
- ⚠️ **Mengintimidasi / mengancam / membully santri lain**: **80 Poin**
- 🥊 **Perkelahian spontan**: **50 Poin** | **Perkelahian terencana**: **90 Poin**
- 🕵️ **Berbohong / menutupi kesalahan**: **40 Poin**
- 🚫 **Mencuri di dalam / luar ponpes**: **50 – 100 Poin** (atau Dikeluarkan)
- ❌ **Kurang ajar / tidak sopan kepada Asatidz / Staf**: **90 Poin**
- 🚨 **Narkoba / Miras / Berzina / Menentang Sanksi**: **100 Poin** (Langsung Dikeluarkan)

📊 **Tahapan Sanksi Akumulasi Kredit Poin (Maksimal 100 Poin):**
- **10 – 30 Poin**: Peringatan tertulis / lisan oleh Wali Kelas / Musyrif.
- **31 – 50 Poin**: Pemanggilan Orang Tua + **Surat Peringatan 1 (SP1)** + **Skorsing 1 Minggu**.
- **51 – 80 Poin**: Pemanggilan Orang Tua + **Surat Peringatan 2 (SP2)** + **Skorsing 1 Minggu**.
- **81 – 90 Poin**: Pemanggilan Orang Tua oleh Kepala Sekolah + **Surat Perjanjian Bermaterai (SP3)** + **Skorsing 1 Minggu**.
- **100 Poin**: Dikembalikan kepada Orang Tua (**Dikeluarkan dari Pesantren**).`
  },

  // ─── 2. STATISTIK & PROFIL UTAMA ───
  {
    id: 'statistik_dan_profil_ic_attauhid',
    category: 'ponpes',
    title: 'Ketentuan Asrama, Gender, & Rombel Wali Kelas IC At-Tauhid',
    keywords: ['asrama', 'aturan asrama', 'wajib asrama', 'non asrama', 'santri asrama', 'sdita', 'smpita', 'smaita', 'mta', 'jumlah santri', 'berapa santri', 'jumlah siswa', 'wali kelas', 'daftar wali kelas', 'akhwat', 'perempuan', 'santriwati', 'ikhwan', 'laki-laki'],
    content: `**Ketentuan Resmi Asrama & Gender per Lembaga di Ponpes IC At-Tauhid Babel:**

🏠 **Ketentuan Sistem Asrama & Gender:**
1. **SMPITA & SMAITA**:
   - **Santri Ikhwan (Laki-laki)**: Boleh **Asrama** maupun **Non-Asrama**.
   - **Santriwati Akhwat (Perempuan)**: **100% Non-Asrama** (sistem sekolah full-day / pulang-pergi).
2. **MTA (Manzhumah Takhoshush Al Qur'an)**:
   - **Santri Ikhwan**: **Wajib Asrama** untuk angkatan terbaru / peraturan terkini. *(Catatan: Masih terdapat beberapa santri non-asrama dari angkatan terdahulu).*
3. **SDITA At-Tauhid**:
   - **Siswa Ikhwan & Akhwat**: **100% Non-Asrama** (sekolah dasar full-day).
4. **Fasilitas Asrama Pesantren**:
   - Fisik Asrama IC At-Tauhid adalah **100% Asrama Putra (Ikhwan)**. Pesantren tidak memiliki fasilitas Asrama Putri.

🏫 **Rincian Rombel Kelas & Wali Kelas Terdaftar:**
- **SMPITA At-Tauhid (9 Rombel: 7A, 7B, 7C, 7D, 8A, 8B, 8C, 9A, 9B)**:
  - **Rombel Ikhwan (7A, 7B, 8A, 8B)**: Diampu oleh tim Wali Kelas Ikhwan SMPITA pada Daftar Staf: **Ustadz Adi Saputra**, **Ustadz Muhammad Yasser**, **Ustadz Muhlis Annas**, **Ustadz Randhy Raviza**. Plotting spesifik Ustadz mana yang memegang rombel 7A, 7B, 8A, atau 8B diatur dan disesuaikan oleh Admin/Kurikulum melalui menu **Kelola Kelas**.
  - **Rombel Akhwat (7C, 7D, 8C, 9A, 9B)**: Diampu oleh tim Wali Kelas Akhwat SMPITA: **Ustadzah Ipikasari, M.Pd.**, **Ustadzah Nada Shofiyah**, **Ustadzah Hevi Ratna Sari, S.Si.**, **Ustadzah Nurrahma Firmania, S.Pd.**, **Ustadzah Ayu Ratnapury, M.Pd.**. Plotting spesifik rombelnya diatur melalui menu **Kelola Kelas**.
- **SMAITA At-Tauhid (4 Rombel: 10A, 10B, 11A, 12A)**:
  - *Wali Kelas Ikhwan*: Ustadz Julius Adi Putra, Ustadz Dika Putra Jaya, Ustadz Andhika Nayottama (serta Ustadz Hendy Sumpeno).
- **MTA (6 Rombel: MTA 1 s.d. MTA 6)**: Diampu oleh Tim Guru Tahfizh MTA (Ustadz Dzaky Akmal, Ustadz Alim Aswari, Ustadz Harziki, Ustadz M. Naufal H.).
- **SDITA (24 Rombel: Kelas 1A-6D)**: Diampu oleh Tim Guru & Pengajar SDITA.

📊 **Statistik Santri (selalu dari data live database):**
- Jumlah santri per lembaga mengikuti data live yang dikirim sistem; jangan menyebut angka statis.`
  },
  {
    id: 'daftar_ustadz_staf_terdaftar',
    category: 'ponpes',
    title: 'Daftar Ustadz, Guru Tahfizh, Wali Kelas & Staf Resmi Terdaftar IC At-Tauhid',
    keywords: ['7a', '7b', '7c', '7d', '8a', '8b', '8c', '9a', '9b', 'wali kelas 7a', 'wali kelas 7b', 'wali kelas 7c', 'wali kelas 7d', 'hendy', 'hendy sumpeno', 'ustadz hendy', 'mahmudin', 'ustadz mahmudin', 'guru smpita', 'guru tahfizh smpita', 'tamrin', 'ustadz tamrin', 'sugeng purnomo', 'guru tahfizh', 'daftar guru', 'daftar ustadz', 'staf', 'pengajar', 'keaktifan', 'guru ikhwan', 'guru akhwat'],
    content: `**Daftar Ustadz, Guru Tahfizh, & Wali Kelas Resmi per Rombel di IC At-Tauhid Babel:**

🏫 **Wali Kelas & Staf SMPITA:**
- **Wali Kelas SMPITA**: **Ustadz Adi Saputra**, **Ustadz Muhammad Yasser**, **Ustadz Muhlis Annas**, **Ustadz Randhy Raviza**, **Ustadz Riko**, **Ustadz Hendy Sumpeno, S.T**, **Ustadzah Ipikasari, M.Pd.**, **Ustadzah Nada Shofiyah**, **Ustadzah Hevi Ratna Sari, S.Si.**, **Ustadzah Nurrahma Firmania, S.Pd.**, **Ustadzah Ayu Ratnapury, M.Pd.**. Penugasan rombel spesifik dibaca secara realtime langsung dari database aplikasi.

📖 **Guru Tahfizh & Pengampu Halaqah:**
- **SMPITA**: **Ustadz Mahmudin** (Guru Tahfizh SMPITA, terdaftar di database (guru_010), aktif mengampu halaqah & piket weekend), **Ustadz Tamrin**, **Ustadzah Nurul Khairina**, **Ustadzah Sofura**, **Ustadzah Naysha**, **Ustadzah Desi Maulina, S.Kom.**, **Ustadzah Kirana Ramadhanty**.
- **MTA (Manzhumah Takhoshush Al Qur'an)**: **Ustadz Dzaky Akmal, Ustadz Alim Aswari, Ustadz Harziki, Ustadz M. Naufal H.** (Kepala MTA: **Ustadz Azali**).
- **SMAITA**: **Ustadz Sugeng Purnomo**.

👨‍🏫 **Wali Kelas & Staf Terdaftar:**
- **Ustadz Hendy Sumpeno, S.T**: Terdaftar resmi di menu **Daftar Staf** sebagai **Wali Kelas** (Email: hendy.sumpeno@gmail.com), serta aktif sebagai **Petugas Piket Muroqobah Hari Jumat (Sesi 1 & 2)** dan **Piket Weekend Sabtu (Pekan 2)**.
- **Ustadz Riko**: Terdaftar resmi di menu **Daftar Staf** sebagai **Wali Kelas** (Email: rikoerwan02@gmail.com).
- **Wali Kelas SMAITA**: Ustadz Julius Adi Putra, Ustadz Dika Putra Jaya, Ustadz Andhika Nayottama.

🏢 **Pimpinan & Tata Usaha:**
- **Mudir Ma'had**: Ustadz Ali Agustian Bahri, S.Pt., Lc.
- **Kepala Sekolah**: SDITA (Subrian Muji Putra, S.Pd.), SMPITA (Ustadz Meditoma, S.Pd.), SMAITA (Ustadz Delly Arhadath, S.Pd.), MTA (Ustadz Azali).
- **Pengurus Yayasan**: Sekretaris (Fathurrohman, S.E.), Bendahara (Ikhwan Fadhillah, S.E.), Kabid Umum (Novan Herwando, S.E.).
- **Guru Diniyah & Staf**: Ustadz Yogi Satriadi, Ustadzah Aulia Aprilia, Ustadz M. Nanda Aulia (TU), Ustadz Andry Afriyanto, Ustadz Apriandi (TU SMAITA).`
  },
  {
    id: 'profil_pesantren',
    category: 'ponpes',
    title: 'Profil & Sejarah Ponpes IC At-Tauhid Babel',
    keywords: ['profil', 'sejarah', 'ic attauhid', 'islamic centre', 'pesantren', 'pondok', 'lokasi', 'alamat', 'bangka', 'pangkalpinang', 'mta', 'manzhumah takhoshush al quran', 'pendiri', 'pengasuh'],
    content: `**Pondok Pesantren Islamic Centre At-Tauhid (IC At-Tauhid Babel)** adalah lembaga pendidikan Islam berlandaskan Al-Qur'an dan As-Sunnah yang berlokasi di Pangkalpinang, Kepulauan Bangka Belitung.\n\nIC At-Tauhid menyelenggarakan jenjang pendidikan formal:
- **SDITA At-Tauhid** (Sekolah Dasar Islam Terpadu At-Tauhid)
- **SMPITA At-Tauhid** (Sekolah Menengah Pertama Islam Terpadu At-Tauhid)
- **SMAITA At-Tauhid** (Sekolah Menengah Atas Islam Terpadu At-Tauhid)
- **MTA** (**Manzhumah Takhoshush Al Qur'an**)

**Visi:** Menjadi lembaga pendidikan Islam unggulan yang mencetak generasi Rabbani, berakhlaqul karimah, hafidz Al-Qur'an, dan menguasai Bahasa Arab serta sains.`
  },

  // ─── 3. PENYUSUNAN RPP, SILABUS, JADWAL & KALENDER ───
  {
    id: 'penyusunan_rpp_silabus',
    category: 'program',
    title: 'Panduan & Template Penyusunan RPP / Modul Ajar Pesantren',
    keywords: ['rpp', 'silabus', 'modul ajar', 'rpp tahfizh', 'rpp bahasa arab', 'rpp diniyah', 'prota', 'promes', 'susun rpp', 'buat rpp', 'membuat rpp', 'perencanaan pembelajaran', 'asesmen', 'tujuan pembelajaran'],
    content: `**Format Standar Rencana Pelaksanaan Pembelajaran (RPP) / Modul Ajar IC At-Tauhid:**

📋 **1. Identitas Pembelajaran:**
- Satuan Pendidikan: SDITA / SMPITA / SMAITA / MTA (Manzhumah Takhoshush Al Qur'an) IC At-Tauhid
- Mata Pelajaran: Tahfizh Al-Qur'an / Bahasa Arab / Diniyah
- Kelas / Semester: VII / Ganjil
- Alokasi Waktu: 2 x 45 Menit

🎯 **2. Tujuan Pembelajaran:**
- Santri mampu membaca ayat dengan tajwid yang benar (Izhhar/Idgham).
- Santri mampu menghafal dan menyetorkan hafalan baru (Ziyadah) minimal 1/2 halaman.
- Santri mampu memahami arti mufrodat kunci dalam ayat.

🚀 **3. Langkah-Langkah Pembelajaran:**
- **Pendahuluan (10 Menit)**: Salam, doa, murojaah bersama (pemanasan), penyampaian target pembelajaran.
- **Kegiatan Inti (70 Menit)**:
  1. *Talaqqi*: Ustadz membacakan ayat dengan tajwid tartil, santri menirukan.
  2. *Takrir*: Santri mengulang-ulang bacaan secara mandiri (metode 20x baca).
  3. *Setoran*: Santri maju satu per satu menyetorkan hafalan ziyadah di meja halaqah.
- **Penutup (10 Menit)**: Evaluasi bacaan, penugasan murajaah di asrama/rumah, doa kaffaratul majlis.

📊 **4. Asesmen / Penilaian:**
- Penilaian Kelancaran Hafalan (Mumtaz, Jayyid Jiddan, Jayyid, Maqbul).
- Penilaian Makhraj & Tajwid.`
  },
  {
    id: 'penyusunan_jadwal_kalender',
    category: 'program',
    title: 'Panduan Penyusunan Jadwal & Kalender Pendidikan Pesantren',
    keywords: ['jadwal', 'susun jadwal', 'jadwal pelajaran', 'jadwal halaqah', 'jadwal piket', 'kalender', 'kalender pendidikan', 'kalender akademik', 'agenda', 'kegiatan santri'],
    content: `**Panduan Penyusunan Jadwal & Kalender Kegiatan IC At-Tauhid:**

⏰ **Contoh Alokasi Jadwal Kegiatan Harian Santri (Roster Harian):**
- **04:30 - 05:15**: Shalat Subuh Berjamaah & Zikir Pagi
- **05:30 - 07:00**: **Halaqah Tahfizh Pagi** (Setoran Ziyadah Hafalan Baru)
- **07:00 - 07:30**: Sarapan Pagi & Persiapan Sekolah
- **07:30 - 12:00**: KBM Sekolah Formal (SDITA / SMPITA / SMAITA / MTA)
- **12:00 - 13:30**: Shalat Dzuhur, Makan Siang, & Qailulah (Istirahat Siang)
- **13:30 - 15:15**: KBM Sesi Sore / Kelas Diniyah & Bahasa Arab
- **15:30 - 16:00**: Shalat Ashar Berjamaah & Zikir Sore
- **16:00 - 17:15**: **Halaqah Tahfizh Sore** (Muraja'ah & Tajwid)
- **17:15 - 18:00**: Olahraga / Mandi / Bebas Terkendali
- **18:00 - 19:30**: Shalat Maghrib, Kajian Kitab / Adab, Shalat Isya Berjamaah
- **19:30 - 20:30**: Makan Malam & Belajar Mandiri (Muroqobah Asrama)
- **20:30 - 04:00**: Istirahat Malam di Asrama (Pengawasan Pembina)

📅 **Kalender Akademik Pesantren (Poin Utama Semester):**
- Pekan Efektif KBM & Halaqah
- Pelaksanaan Ujian Per Juz & Ujian Mid Semester
- Tasmi' Al-Qur'an Sekali Duduk
- Pekan Olahraga & Seni Santri (POSS)
- Liburan Akhir Semester & Penerimaan Raport`
  },

  // ─── 4. PROGRAM PONDOK & INTEGRASI APP ───
  {
    id: 'program_tahfizh',
    category: 'program',
    title: 'Program Tahfizh Al-Qur\'an & Halaqah',
    keywords: ['tahfizh', 'tahfidz', 'halaqah', 'setoran', 'ziyadah', 'murojaah', 'target', 'ujian tahfizh', 'sertifikat', 'ijazah'],
    content: `Program Tahfizh Al-Qur'an di IC At-Tauhid adalah program unggulan yang wajib diikuti seluruh santri.\n\n**Waktu Halaqah:**
1. **Halaqah Pagi**: 05:30 - 07:00 WIB (Fokus Ziyadah / Hafalan Baru)
2. **Halaqah Sore**: 16:00 - 17:15 WIB (Fokus Muraja'ah & Tajwid)

**Sistem Penilaian & Ujian:**
- **Ziyadah**: Penambahan hafalan baru harian.
- **Muraja'ah**: Mengulang hafalan terdahulu agar mutqin.
- **Ujian Per 1 Juz**: Ujian kelancaran sekali duduk per juz.
- **Sertifikat & Ijazah Tahfizh**: Diberikan kepada santri yang menyelesaikan ujian juz dengan predikat Mumtaz/Jayyid Jiddan.`
  },
  {
    id: 'program_ppak',
    category: 'program',
    title: 'PPAK (Pembinaan Al-Qur\'an Keluarga)',
    keywords: ['ppak', 'pembinaan alquran keluarga', 'wali santri', 'orang tua', 'halaqah orang tua'],
    content: `**PPAK (Pembinaan Al-Qur'an Keluarga)** adalah program khusus dari IC At-Tauhid yang menjembatani pembelajaran Al-Qur'an dan Bahasa Arab antara pesantren dan wali santri.\n\nProgram ini bertujuan agar wali santri dapat mendampingi muraja'ah ananda di rumah serta membina keluarga Qur'ani.`
  },
  {
    id: 'program_spmb',
    category: 'program',
    title: 'SPMB / PPDB (Penerimaan Santri Baru)',
    keywords: ['spmb', 'ppdb', 'pendaftaran', 'daftar', 'syarat', 'biaya', 'tes', 'gelombang', 'calon santri'],
    content: `Pendaftaran Calon Santri Baru (SPMB IC At-Tauhid) dilakukan secara online melalui portal Hijrah At-Tauhid.\n\n**Tahapan Seleksi:**
1. Pendaftaran Online & Upload Berkas (portal Hijrah)
2. Tes Kemampuan Membaca Al-Qur'an & Tajwid
3. Tes Kemampuan Akademik (Matematika) & Hafalan
4. Wawancara Calon Santri & Orang Tua / Wali

**Portal Pendaftaran:** [app.hijrah-attauhid.or.id](https://app.hijrah-attauhid.or.id/)\n**Manajemen Tes & Plotting (Panitia):** menu **Manajemen SPMB** di SiPAKSa/iCentre (\`/spmb-management\`)`
  },
  {
    id: 'program_basri',
    category: 'program',
    title: 'Infaq Basri & Dompet Peduli Pesantren',
    keywords: ['basri', 'infaq', 'sedekah', 'donasi', 'masjid', 'pembayaran', 'rekening'],
    content: `**Infaq Basri** adalah platform akuntabel pengelolaan infaq, sedekah, dan pembangunan Masjid IC At-Tauhid.\n\nWali santri dan donatur dapat melakukan konfirmasi infaq dan mengecek laporan keuangan secara transparan melalui portal: [basri-infaq.web.app](https://basri-infaq.web.app/)`
  },

  // ─── 5. BAHASA ARAB ───
  {
    id: 'mufrodat_sekolah',
    category: 'bahasa_arab',
    title: 'Mufrodat (Kosakata) Bahasa Arab Harian & Sekolah',
    keywords: ['mufrodat', 'kosakata', 'bahasa arab', 'kamus', 'istilah arab', 'artinya', 'terjemah arab'],
    content: `Berikut kosakata (mufrodat) penting seputar sekolah & pesantren:\n
- **Sekolah**: مَدْرَسَةٌ (*Madrasah*)
- **Pondok Pesantren**: مَعْهَدٌ (*Ma'had*)
- **Masjid**: مَسْجِدٌ (*Masjid*)
- **Asrama**: سَكَنٌ / مَهْجَعٌ (*Sakan / Mahja'*)
- **Guru Laki-laki**: أُسْتَاذٌ / مُدَرِّسٌ (*Ustadz / Mudarris*)
- **Guru Perempuan**: أُسْتَاذَةٌ / مُدَرِّسَةٌ (*Ustadzah / Mudarrisah*)
- **Santri Laki-laki**: طَالِبٌ (*Thalib*)
- **Santri Perempuan**: طَالِبَةٌ (*Thalibah*)
- **Buku**: كِتَابٌ (*Kitab*)
- **Pena**: قَلَمٌ (*Qalam*)
- **Papan Tulis**: سَبُّورَةٌ (*Sabburah*)
- **Kelas**: فَصْلٌ (*Fashl*)
- **Hafalan**: حِفْظٌ (*Hifzh*)
- **Ujian**: اِمْتِحَانٌ (*Imtihan*)`
  },
  {
    id: 'hiwar_percakapan',
    category: 'bahasa_arab',
    title: 'Percakapan (Hiwar) Bahasa Arab Sederhana',
    keywords: ['hiwar', 'percakapan', 'dialog', 'perkenalan', 'salam', 'bahasa arab harian'],
    content: `**Contoh Hiwar Perkenalan (الـتَّـعَـارُفُ):**

A: **السَّلاَمُ عَلَيْكُمْ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ**
(*Assalamu'alaikum warahmatullahi wabarakatuh*)

B: **وَعَلَيْكُمُ السَّلاَمُ وَرَحْمَةُ اللهِ وَبَرَكَاتُهُ**
(*Wa'alaikumussalam warahmatullahi wabarakatuh*)

A: **مَا اسْمُكَ؟** (*Masmuka?* - Siapa namamu?)
B: **اسْمِي عَبْدُ اللهِ، وَمَا اسْمُكَ أَنْتَ؟** (*Ismi Abdullah, wamasmuka anta?* - Namaku Abdullah, dan siapa namamu?)

A: **اسْمِي أَحْمَدُ. مِنْ أَيْنَ أَنْتَ؟** (*Ismi Ahmad. Min aina anta?* - Namaku Ahmad. Dari mana asalmu?)
B: **أَنَا مِنْ بَانْكَا. وَأَيْنَ تَدْرُسُ؟** (*Ana min Bangka. Wa aina tadrusu?* - Saya dari Bangka. Dan di mana kamu sekolah?)

A: **أَدْرُسُ فِي مَعْهَدِ إِسْلاَمِيكْ سَنْتَرِ التَّوْحِيدِ** (*Adrusu fii ma'had Islamic Centre At-Tauhid* - Saya sekolah di Pesantren IC At-Tauhid).`
  },
  {
    id: 'nahwu_sharaf_dasar',
    category: 'bahasa_arab',
    title: 'Dasar-Dasar Ilmu Nahwu & Sharaf',
    keywords: ['nahwu', 'sharaf', 'isim', 'fiil', 'harf', 'mubtada', 'khabar', 'tata bahasa', 'qawaid'],
    content: `**Pembagian Kata dalam Bahasa Arab (أَقْسَامُ الْكَلِمَةِ):**

1. **Isim (اِسْمٌ)**: Kata benda, nama, sifat. Ciri: Ada Alif Lam (الـ), tanwin, diawali harf jar. Contoh: كِتَابٌ (*Kitab*).
2. **Fi'il (فِعْلٌ)**: Kata kerja yang terikat waktu:
   - **Fi'il Madhi (فِعْلٌ مَاضٍ)**: Masa lalu. Contoh: كَتَبَ (*Telah menulis*).
   - **Fi'il Mudhari' (فِعْلٌ مُضَارِعٌ)**: Masa sekarang/akan datang. Contoh: يَكْتُبُ (*Sedang/akan menulis*).
   - **Fi'il Amr (فِعْلُ أَمْرٍ)**: Kata perintah. Contoh: اُكْتُبْ (*Tulislah!*).
3. **Harf (حَرْفٌ)**: Kata hubung/tugas. Contoh: فِي (*di dalam*), عَلَى (*di atas*), مِنْ (*dari*).`
  },

  // ─── 6. TAHFIZH AL-QUR'AN ───
  {
    id: 'tips_menghafal_quran',
    category: 'tahfizh',
    title: 'Tips & Metode Efektif Menghafal Al-Qur\'an (Mutqin)',
    keywords: ['tips', 'metode', 'menghafal', 'murajaah', 'mutqin', 'cara cepat', 'tahfizh tips', 'sabaq', 'sabqi', 'manzil'],
    content: `**Metode 3 S (Sabaq, Sabqi, Manzil) di Pesantren:**

1. **Sabaq (سَبَقْ)**: Hafalan baru harian (misal: 1 halaman per hari). Dibaca berulang 20-30x sebelum disetorkan ke Ustadz.
2. **Sabqi (سَبْقِي)**: Mengulang hafalan baru dalam 1-2 juz terakhir secara rutin tiap hari agar tidak cepat lupa.
3. **Manzil (مَنْزِلْ)**: Mengulang hafalan lama dari awal juz hingga hafalan terakhir yang sudah dicapai.

**Tips Agar Hafalan Mutqin:**
- Gunakan **1 mushaf yang sama** (Mushaf Madinah/Rasm Usmani).
- Pahami arti/makna ayat yang dihafal.
- Bacakan hafalan dalam shalat fardhu & sunnah (Tahajjud/Dhuha).
- Jauhi maksiat karena ilmu Al-Qur'an adalah cahaya.`
  },
  {
    id: 'hukum_tajwid',
    category: 'tahfizh',
    title: 'Hukum Tajwid Dasar (Nun Sukun, Tanwin & Mad)',
    keywords: ['tajwid', 'nun sukun', 'tanwin', 'izhar', 'idgham', 'ikhfa', 'iqlab', 'qalqalah', 'mad', 'hukum membaca'],
    content: `**Hukum Nun Sukun (نْ) dan Tanwin (ً ٍ ٌ):**

1. **Izhhar Halqi (إِظْهَار)**: Jelas. Huruf: ء هـ ع ح غ خ. Contoh: مَنْ آَمَنَ.
2. **Idgham (إِدْغَام)**: Lebur/masuk:
   - *Bighunnah* (dengan dengung): ي ن م و. Contoh: مَنْ يَقُوْلُ.
   - *Bilaghunnah* (tanpa dengung): ل ر. Contoh: مِنْ رَبِّهِمْ.
3. **Iqlab (إِقْلاَب)**: Membalik Nun menjadi Mim sukun. Huruf: ب. Contoh: مِنْ بَعْدِ.
4. **Ikhfa Haqiqi (إِخْفَاء)**: Samar-samar. 15 huruf sisa (ت ث ج د ذ ز س ش ص ض ط ظ ف ق ك). Contoh: مِنْ دُونِ.`
  },
  {
    id: 'adab_penghafal_quran',
    category: 'tahfizh',
    title: 'Adab Penghafal Al-Qur\'an (Ahlul Qur\'an)',
    keywords: ['adab', 'ahlul quran', 'penghafal', 'keutamaan', 'fadhilah', 'kemuliaan'],
    content: `**Keutamaan & Adab Penghafal Al-Qur'an:**
- **Keluarga Allah (Ahlullah)**: Rasulullah SAW bersabda: *"Sesungguhnya Allah memiliki keluarga dari kalangan manusia... yaitu Ahlul Qur'an."* (HR. Ahmad).
- **Ikhlas Niat**: Menghafal Al-Qur'an semata-mata mengharapkan ridha Allah, bukan pujian manusia.
- **Mahkota Orang Tua**: Di akhirat, orang tua penghafal Al-Qur'an dipasangkan mahkota cahaya yang bih indah dari sinar matahari.
- **Mengamalkan Isi Al-Qur'an**: Menjaga pandangan, lisan, akhlak, dan shalat 5 waktu berjamaah.`
  },

  // ─── 7. SELUK BELUK SELURUH MODUL & FITUR APLIKASI ICENTRE AT-TAUHID ───
  {
    id: 'modul_fitur_icentre',
    category: 'program',
    title: 'Seluk Beluk Seluruh Modul & Fitur Aplikasi IC Centre (iCentre At-Tauhid)',
    keywords: ['fitur', 'modul', 'aplikasi', 'icentre', 'menu', 'sistem', 'fasilitas app', 'presensi', 'absen ptk', 'qr code', 'bank soal', 'ujian online', 'ijazah', 'sertifikat', 'ppak', 'muroqobah', 'piket', 'supervisi', 'rpp', 'jadwal', 'asrama', 'spmb', 'rab', 'memo', 'tugas liburan', 'radio dakwah', 'portal ortu'],
    content: `**Seluk Beluk & Panduan Lengkap Seluruh Modul Aplikasi iCentre At-Tauhid:**

📲 **1. Modul Presensi & Kehadiran (QR Presensi PTK & Santri):**
- **QR Code Scanner**: Scan QR presensi harian santri & PTK/staf guru.
- **AbsenPTK Dashboard**: Pemantauan jam datang/pulang guru, persentase kehadiran, & rekapitulasi harian/bulanan.

📖 **2. Modul Tahfizh & Monitoring (Tahfizh 3S & Leaderboard TV):**
- **Metode 3S**: Input setoran Sabaq (hafalan baru), Sabqi (1-2 juz terakhir), dan Manzil (hafalan lama).
- **Monitoring & Target Tahfizh**: Laporan grafik progres capaian juz santri per semester.
- **Leaderboard TV**: Tampilan layar TV real-time untuk pemeringkatan mutqin hafalan santri di pesantren.

📜 **3. Modul Ijazah & Sertifikat Tahfizh:**
- **Cetak Ijazah & Sertifikat**: Pembuatan Ijazah Tahfizh resmi & sertifikat kelulusan per juz dengan QR Code verifikasi keaslian dan TTD otomatis Kepala Sekolah/Mta.

📝 **4. Modul Bank Soal & Ujian Online (HasilUjian & StandarPenilaian):**
- **Bank Soal Digital**: Pembuatan soal PG, Isian, & Uraian per mata pelajaran (Nasional & Diniyah).
- **Ujian Online**: Pelaksanaan ujian digital, analisis butir soal, dan rekap otomatis Nilai Ujian.

👨‍👩‍👧‍👦 **5. Modul PPAK (Pembinaan Al-Qur'an Keluarga):**
- Pembinaan Al-Qur'an dan Bahasa Arab mandiri bagi wali santri, halaqah wali santri, dan penerbitan sertifikat PPAK.

🌙 **6. Modul Piket & Muroqobah Asrama (Piket Weekend & Monica):**
- **Muroqobah Asrama**: Pemantauan kedisiplinan belajar malam & ibadah santri asrama oleh Musyrif.
- **Piket Weekend**: Jadwal & pengawasan petugas piket Sabtu-Minggu (Monica Piket & Radar Petugas).

🔍 **7. Modul Supervisi KBM & Tahfizh:**
- **General Supervision**: Supervisi KBM kelas formal oleh Kepala Sekolah/Kurikulum.
- **Tahfidz Supervision**: Evaluasi kualitas bimbingan halaqah guru tahfizh oleh Tim Pengawas Tahfizh.

📅 **8. Modul ScheduleBuilder, RPP, & Kalender Pendidikan:**
- **ScheduleBuilder**: Penyusun jadwal pelajaran otomatis anti-bentrok untuk SMPITA, SMAITA, & MTA.
- **RPP & Modul Ajar**: Generator RPP/Modul Ajar standar Kurikulum Merdeka & Pondok.
- **Kalender Akademik**: Pemetaan agenda pekan efektif, ujian, POSS, tasmi', dan liburan semester.

🏠 **9. Modul Manajemen Asrama & Transfer Kamar:**
- Pengelolaan kamar asrama putra, plotting santri per kamar, & riwayat transfer kamar.

👥 **10. Modul Student Database, Staff Management & User Management:**
- Database 1.020 Santri, NISN, Wali Kelas, Status Asrama/Non-Asrama.
- Pengaturan akun & hak akses role (Super Admin, Admin, Kepsek, Wali Kelas, Guru Tahfizh, Musyrif, Ortu, PTK).

🎓 **11. Modul SPMB / PPDB:**
- Pendaftaran online calon santri via portal Hijrah At-Tauhid.
- Manajemen tes, penilaian, dan plotting calon lulus ke database santri via menu Manajemen SPMB di SiPAKSa.

💰 **12. Modul Keuangan & RAB Pesantren:**
- Pengajuan Rencana Anggaran Biaya (RAB) lembaga, realisasi anggaran, dan pemesanan buku santri.

📝 **13. Modul Persuratan & Pengumuman (Memo & Redaksi):**
- Generator Memo internal resmi pesantren & redaksi pengumuman kalender kegiatan.

🏖️ **14. Modul Tugas Liburan Santri:**
- Pemantauan amaliah yaumiyah & setoran hafalan mandiri santri selama liburan di rumah.

📻 **15. Modul Radio Dakwah & Live Stream:**
- Radio online streaming 24 jam IC At-Tauhid & siaran live streaming kajian/kegiatan pesantren.

👨‍👩‍👧 **16. Modul Portal Ortu (Dashboard Wali Santri):**
- Akses khusus orang tua untuk melihat rekapitulasi Hafalan, Nilai Raport, Kehadiran, & Poin Pelanggaran Ananda secara real-time.`
  }
];

