/**
 * services/spmbPanduanWawancara.ts
 *
 * Panduan Operasional & Pertanyaan Pemantik Wawancara Penguji SPMB
 * Disesuaikan dari Bank Soal & Lembar Penilaian Final SPMB Ponpes Islamic Centre At-Tauhid.
 *
 * Menyediakan:
 * 1. Pertanyaan pemantik langsung per kriteria wawancara santri & orang tua.
 * 2. Pedoman skala nilai umum (1-5) dan prinsip penilaian yang adil & beretika.
 */

export interface PedomanSkalaItem {
  nilai: number;
  kategori: string;
  pedoman: string;
}

export const PEDOMAN_SKALA_UMUM: PedomanSkalaItem[] = [
  { nilai: 1, kategori: 'Sangat kurang', pedoman: 'Belum menunjukkan pemahaman/kesiapan dasar setelah diberi kesempatan menjelaskan.' },
  { nilai: 2, kategori: 'Kurang', pedoman: 'Pemahaman masih terbatas; memerlukan banyak arahan dan dorongan intensif.' },
  { nilai: 3, kategori: 'Cukup', pedoman: 'Memahami hal mendasar, tetapi masih ada kekurangan yang dapat dibina.' },
  { nilai: 4, kategori: 'Baik', pedoman: 'Memahami dengan baik dan memberi jawaban/contoh pengalaman yang relevan.' },
  { nilai: 5, kategori: 'Sangat baik', pedoman: 'Penjelasan konkret, realistis, mandiri, dan menunjukkan kesiapan yang sangat kuat.' }
];

export const PRINSIP_PENILAIAN_ADIL: string[] = [
  'Ajukan pertanyaan inti yang sama kepada semua calon; pertanyaan pendalaman boleh berbeda untuk memperjelas jawaban.',
  'Nilai isi jawaban dan bukti yang relevan, bukan kefasihan berbicara, penampilan fisik, atau kesamaan pendapat dengan penguji.',
  'Prestasi, jumlah hafalan awal, dan pengalaman sebelumnya dicatat sebagai konteks capaian awal, bukan penentu tunggal kelulusan.',
  'Untuk poin khusus asrama/nonasrama, sesuaikan dengan program yang dipilih calon santri.',
  'Untuk biaya, kebijakan HP, masa pendidikan, dan SPP, berikan penjelasan yang sama. Jangan menilai kemampuan finansial sebagai nilai karakter.'
];

// Pertanyaan pemantik untuk wawancara calon santri
export const PERTANYAAN_WAWANCARA_ANAK: Record<string, string> = {
  'Bangun Pagi': 'Ceritakan kebiasaanmu bangun pagi. Apa yang akan kamu lakukan jika harus bangun sebelum pukul 04.00?',
  'Sholat Lima Waktu': 'Bagaimana kebiasaanmu melaksanakan salat lima waktu? Jika pernah terlambat atau terlewat, apa yang kamu lakukan?',
  "Rutinitas Baca Al Qur'an": "Bagaimana kebiasaan kamu membaca Al-Qur'an selama ini? Kapan biasanya kamu membaca? Apa yang kamu lakukan jika mengalami kesulitan?",
  "Kemampuan Baca Al Qur'an | TES BACA QUR'AN": "Silakan buka mushaf pada surat yang ditentukan penguji. Bacalah beberapa ayat dengan memperhatikan makhraj huruf dan hukum tajwid.",
  'Jumlah Hafalan': 'Berapa juz atau surat yang sudah kamu hafal selama ini? Surat apa saja yang paling lancar kamu setorkan?',
  'Nilai Tugas Hafalan': "Silakan setorkan tugas hafalan Al-Qur'an yang telah diberikan sebelumnya. Bacakan dengan tartil, tenang, dan perhatikan kelancaran serta ketepatan ayatnya.",
  'Nilai Tajwid': "Bacakan dengan memperhatikan kaidah tajwid. Penguji menyimak hukum mad thabi'i, ghunnah, ikhfa, serta kejelasan makhraj huruf.",
  "Bersedia Menghafal Al Qur'an sesuai target Setiap hari": 'Program tahfizh memiliki target hafalan baru dan muroja\'ah setiap hari. Bagaimana kesiapanmu menjalaninya?',
  "Bersedia Menghafal Al Qur'an Setiap Hari": 'Apakah kamu bersedia dan bersemangat menghafal Al-Qur\'an setiap hari di sekolah dan di rumah?',
  'Bersedia diberi sanksi jika tidak menghafal': 'Jika kamu tidak mencapai target karena kurang disiplin, apa yang akan kamu lakukan? Bagaimana sikapmu jika harus mengikuti pembinaan sesuai aturan?',
  'Kegiatan di rumah setelah isya dan Setelah subuh': 'Apa kegiatanmu setelah Isya dan setelah Subuh? Bagaimana kamu membagi waktu untuk ibadah, belajar, membantu orang tua, dan istirahat?',
  'Alasan memilih sekolah di At Tauhid': 'Apa yang membuat kamu ingin bersekolah di At-Tauhid? Apa yang kamu ketahui tentang program pendidikannya?',
  'Alasan memilih MTA At Tauhid': 'Mengapa kamu memilih program takhoshush MTA At-Tauhid? Apakah kamu siap bertekad menyelesaikan hafalan 30 Juz berurutan mundur?',
  'Komitmen tidak memiliki HP secara pribadi': 'Sekolah memiliki ketentuan larangan penggunaan HP pribadi dan media sosial bagi santri. Bagaimana pendapat dan komitmenmu?',
  'Komitmen tidak memiliki HP dan Media sosial secara pribadi. media sosial harus dihapus - syarat kelulusan': 'Santri dilarang memiliki HP dan media sosial secara pribadi. Apakah kamu siap menghapus medsos dan mematuhi aturan ini?',
  'Komitmen untuk menaati semua aturan pondok': 'Menurutmu, mengapa sekolah/pondok memiliki peraturan? Apa yang akan kamu lakukan jika ada aturan yang belum kamu pahami atau terasa sulit dijalankan?',
  'Komitmen Tidak Menonton Tayangan Tidak Mendidik': 'Bagaimana kebiasaanmu menonton di rumah? Apakah kamu bersedia meninggalkan tayangan yang tidak mendidik, musik yang melalaikan, dan game?',
  'Prestasi yang pernah diraih': 'Apa pengalaman, kegiatan, atau prestasi yang pernah kamu capai di sekolah maupun di luar sekolah? Apa pelajaran yang kamu dapatkan?',
  'Sikap terhadap perundungan (Bullying)': 'Jika melihat teman mengejek, mengucilkan, atau menyakiti teman lain, apa yang akan kamu lakukan? Jika kamu mengalaminya, kepada siapa kamu meminta bantuan?',
  'Kesiapan hidup mandiri di asrama / nonasrama': 'Di asrama, kamu perlu mandiri: bangun pagi, menjaga kebersihan, mencuci, dan hidup rukun bersama teman. Bagian mana yang paling mudah dan sulit bagimu?',
  'Kesiapan Calon santri untuk Asrama (Bangun sebelum jam 4-makan-teman beragam sifat-mandi-cuci)': 'Bagaimana kesiapan fisik dan mentalmu untuk hidup mandiri di asrama, bangun sebelum jam 4, makan bersama, dan bergaul dengan teman beragam sifat?',
  'Alasan Non Asrama / Asrama (Asrama tidak boleh Non Asrama (Pilihan : Asrama / Pindah sekolah)': 'Apakah kamu memilih program asrama atau nonasrama? Apakah kamu sudah memahami ketentuan program yang dipilih?',
  'Alasan Non Asrama : Bersedia dibimbing di rumah (Asrama Kegiatan : Subuh - Maghrib)': 'Khusus calon santri nonasrama: bagaimana kamu akan mengatur waktu dan menjaga ibadah serta hafalan saat berada di rumah?',
  'Catatan Calon cadangan': 'Penguji mencatat pertimbangan kelayakan jika calon santri berstatus cadangan.',
  // Butir khas SDITA & TKTA
  'Iqra (menyimak bacaan Iqra)': 'Silakan buka buku Iqra pada halaman yang ditunjuk. Bacalah dengan suara jelas dan tenang.',
  'Pengenalan huruf Hijaiyah': 'Sebutkan huruf-huruf hijaiyah berikut satu per satu dengan benar.',
  'Penilaian Bacaan hafalan': 'Bacakan surat pendek yang sudah kamu hafal dengan tartil dan tenang.',
  'Penilaian Tajwid hafalan': 'Penguji menyimak panjang-pendek bacaan (mad) dan ketepatan harakat.',
  'Pengenalan abjad dan angka': 'Sebutkan huruf abjad dan angka yang ditunjukkan guru secara acak.',
  'Kemampuan Membaca': 'Silakan baca kata dan kalimat sederhana yang ada di kartu bacaan ini.',
  'Kemampuan Menulis': 'Tirukan dan tuliskan huruf/kata berikut di atas garis dengan rapi.',
  'Kemampuan Berhitung': 'Hitunglah jumlah gambar benda ini, lalu sebutkan hasilnya jika ditambah atau dikurang.',
  'Meninggalkan HP Game, Musik, Nonton Film': 'Apakah ananda suka bermain HP di rumah? Apakah mau jika di sekolah nanti kita bermain tanpa HP?',
  'Berapa umur Ananda Sholih/Sholihah?': 'Berapa umur Ananda sekarang? Konfirmasi tanggal lahir dan kesiapan bersekolah.',
  'Bagaimana tipe Ananda Sholih/Sholihah di rumah?': 'Apakah Ananda mudah dekat dengan teman baru? Apa kegiatan yang paling disukai di rumah?',
  'Apakah Ananda termasuk anak berkebutuhan khusus?': 'Penguji mengamati kontak mata, kefasihan merespons instruksi, dan interaksi sosial.',
  'Apakah Ananda Sholih/Sholihah suka bermain HP?': 'Apakah Ananda sering meminta HP? Apa reaksinya jika waktu bermain HP selesai?',
  'Apakah Ananda Sholih/Sholihah sholat berjamaah di Masjid bersama orang tua?': 'Apakah Ananda suka ikut sholat berjamaah ke masjid bersama ayah/ibu?'
};

// Pertanyaan pemantik untuk wawancara orang tua / wali santri
export const PERTANYAAN_WAWANCARA_ORTU: Record<string, string> = {
  'Sikap dan keterbukaan dalam wawancara': 'Apa hal utama yang ingin Bapak/Ibu sampaikan kepada sekolah tentang kebutuhan dan harapan pendidikan ananda?',
  'Penampilan orang tua': 'Apa hal utama yang ingin Bapak/Ibu sampaikan kepada sekolah tentang kebutuhan pendidikan ananda? (Penguji mengamati komunikasi sopan, terbuka, dan bersedia berdiskusi).',
  'Sikap orang tua jika anak tidak sholat 5 waktu': 'Jika ananda mulai lalai melaksanakan salat lima waktu, apa yang akan Bapak/Ibu lakukan untuk membimbingnya di rumah?',
  'Tipe anak (cari Info dari orang tua)': 'Bagaimana karakter ananda di rumah? Apa kelebihan, kesulitan, dan kebiasaan yang perlu diketahui sekolah?',
  'Kajian yang diikuti orang tua': 'Apa manfaat yang Bapak/Ibu harapkan dari kajian keislaman bagi orang tua? Apakah selama ini mengikuti kajian atau pembinaan agama?',
  'Kesanggupan orang tua mengikuti kajian dan Program Tahsin Wali Santri': 'Sekolah memiliki program kajian dan tahsin wali santri. Bagaimana kesiapan Bapak/Ibu mengikuti program tersebut sesuai jadwal sekolah?',
  'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri': 'Sekolah memiliki program kajian dan tahsin wali santri. Bagaimana kesiapan Bapak/Ibu mengikuti program tersebut sesuai jadwal sekolah?',
  'Alasan memilih sekolah di At Tauhid': 'Apa pertimbangan utama Bapak/Ibu memilih At-Tauhid? Program apa yang paling diharapkan bagi ananda?',
  'Alasan memilih MTA At Tauhid': 'Apa pertimbangan utama Bapak/Ibu memilih MTA At-Tauhid? Apakah siap mendukung target 30 Juz kurikulum mundur?',
  'Pernyataan sanggup sekolah meski kurikulumnya berat': 'Program menggabungkan kurikulum dinas, kepesantrenan, dan tahfizh. Bagaimana pandangan Bapak/Ibu terhadap beban belajar dan kegiatan harian ananda?',
  'Komitmen melarang anak menonton tayangan tidak mendidik': 'Sekolah membatasi tontonan tidak mendidik. Apakah Bapak/Ibu bersedia mendukung pengawasan media dan tontonan ananda saat di rumah?',
  'Komitmen tidak memberikan HP kepada anak': 'Sekolah memiliki ketentuan larangan HP pribadi dan media sosial. Apakah Bapak/Ibu bersedia mendukung ketentuan tersebut dan tidak memberikan HP pribadi kepada ananda?',
  'Cara orang tua agar anak bisa menghafal': 'Bagaimana Bapak/Ibu mendampingi ananda ketika mengalami kesulitan menghafal atau merasa jenuh?',
  'Komitmen membantu membimbing anak menghafal di rumah': 'Bentuk pendampingan apa yang realistis dapat Bapak/Ibu lakukan untuk membantu ananda menjaga hafalan, ibadah, dan belajar di rumah saat liburan?',
  'Kesanggupan membimbing anak menghafal di rumah': 'Bentuk pendampingan apa yang realistis dapat Bapak/Ibu lakukan untuk membantu ananda menjaga hafalan, ibadah, dan belajar di rumah saat liburan?',
  'Kesanggupan melunasi uang pangkal': 'Apakah Bapak/Ibu telah memahami nominal, jadwal pembayaran, dan ketentuan uang pangkal? Apakah kewajiban tersebut sesuai kemampuan keluarga?',
  'Kesanggupan membayar biaya tambahan kegiatan': 'Apakah Bapak/Ibu memahami bahwa kegiatan tertentu dapat memerlukan biaya tambahan sesuai ketentuan sekolah? Bagaimana kesiapan memenuhinya?',
  'Kesanggupan melunasi biaya daftar ulang Rp. 600.000': 'Biaya daftar ulang ditetapkan sebesar Rp600.000. Apakah Bapak/Ibu telah memahami nominal, waktu pembayaran, dan ketentuannya?',
  'Kesanggupan melunasi biaya daftar ulang': 'Apakah Bapak/Ibu telah memahami nominal dan jadwal pembayaran biaya daftar ulang yang telah ditetapkan?',
  'Sikap terhadap uang pangkal tidak bisa dikembalikan': 'Apakah Bapak/Ibu telah membaca dan memahami ketentuan tertulis mengenai tidak dapat dikembalikannya uang pangkal bila mengundurkan diri?',
  'Kesanggupan mentaati semua aturan sekolah': 'Jika ananda mengalami kesulitan mengikuti peraturan sekolah, bagaimana Bapak/Ibu akan bekerja sama dengan sekolah untuk menyelesaikannya?',
  'Sikap terhadap Peraturan kredit poin': 'Sekolah menerapkan sistem kredit poin untuk pembinaan kedisiplinan. Apakah Bapak/Ibu memahami mekanismenya? Bagaimana sikap jika ananda memperoleh poin pelanggaran?',
  'Peraturan kredit poin': 'Sekolah menerapkan sistem kredit poin untuk pembinaan kedisiplinan. Apakah Bapak/Ibu memahami mekanismenya? Bagaimana sikap jika ananda memperoleh poin pelanggaran?',
  'Sikap terhadap SPP paling lambat tgl 10': 'SPP dibayarkan paling lambat tanggal 10 sesuai ketentuan sekolah, dengan kewajiban Juli–Juni. Apakah Bapak/Ibu memahami jadwal dan ketentuannya?',
  'Sikap terhadap Peraturan Pengabdian santri': 'Sekolah memiliki aturan kewajiban pengabdian santri setelah lulus. Apakah Bapak/Ibu memahami dan mendukung aturan pengabdian ini?',
  'Sikap terhadap Ijazah pondok diberikan setelah 1 tahun': 'Ijazah pondok diserahkan setelah santri menuntaskan masa pengabdian 1 tahun. Apakah Bapak/Ibu memahami dan menyetujui kebijakan ini?',
  'Penilaian terhadap Anak': 'Apa kelebihan utama ananda dan aspek apa yang masih perlu dikembangkan? Bagaimana keluarga membantu perkembangannya?',
  'Penilaian terhadap orang tua': 'Penguji mengamati keterbukaan, keramahan adab, kesungguhan kemitraan, dan sikap kooperatif orang tua selama proses wawancara.',
  'Masa pendidikan 6 tahun': 'Program pendidikan dirancang selama enam tahun terpadu tanpa wisuda kelulusan SMP per jenjang. Apakah Bapak/Ibu memahami struktur pendidikan ini?',
  'Sikap terhadap Beda Sarana Prasarana Ikhwan dan Akhwat': 'Sekolah dapat memiliki perbedaan sarana prasarana ikhwan dan akhwat sesuai kebijakan syar\'i lembaga. Apakah Bapak/Ibu memahami ketentuan ini?',
  'Menerima Akad bahwa SPP tetap dibayarkan penuh dan normal setiap bulan, tanpa pengurangan karena libur, Ramadhan, atau semester': 'SPP tetap dibayarkan penuh sesuai ketentuan selama masa pendidikan, termasuk saat libur sekolah, Ramadan, atau libur semester. Apakah Bapak/Ibu memahami akad ini?',
  'Kesiapan mendampingi program nonasrama': 'Khusus program nonasrama: bagaimana Bapak/Ibu akan mendukung pembinaan ibadah, hafalan, kedisiplinan, dan pengaturan waktu ananda di rumah agar selaras dengan jadwal sekolah?',
  'Prestasi yang diraih di Sekolah': 'Apa pengalaman, kebiasaan positif, atau prestasi yang pernah diraih ananda di jenjang pendidikan sebelumnya?',
  "Apakah orang tua mengajarkan Iqro' di rumah?": "Apakah orang tua membimbing membaca Iqro' di rumah? Berapa kali seminggu dan bagaimana metode pendampingannya?"
};

export const ID_TO_CRITERION_FALLBACK: Record<'anak' | 'ortu', Record<string, string>> = {
  anak: {
    anak_1: 'Bangun Pagi',
    anak_2: 'Sholat Lima Waktu',
    anak_3: "Rutinitas Baca Al Qur'an",
    anak_4: "Kemampuan Baca Al Qur'an | TES BACA QUR'AN",
    anak_5: 'Jumlah Hafalan',
    anak_6: 'Nilai Tugas Hafalan',
    anak_7: 'Nilai Tajwid',
    anak_8: "Bersedia Menghafal Al Qur'an sesuai target Setiap hari",
    anak_9: 'Bersedia diberi sanksi jika tidak menghafal',
    anak_10: 'Kegiatan di rumah setelah isya dan Setelah subuh',
    anak_11: 'Alasan memilih sekolah di At Tauhid',
    anak_12: 'Komitmen tidak memiliki HP dan Media sosial secara pribadi. media sosial harus dihapus - syarat kelulusan',
    anak_13: 'Komitmen untuk menaati semua aturan pondok',
    anak_14: 'Komitmen Tidak Menonton Tayangan Tidak Mendidik',
    anak_15: 'Prestasi yang pernah diraih',
    anak_16: 'Sikap terhadap perundungan (Bullying)',
    anak_17: 'Kesiapan hidup mandiri di asrama / nonasrama',
  },
  ortu: {
    ortu_1: 'Sikap dan keterbukaan dalam wawancara',
    ortu_2: 'Penampilan orang tua',
    ortu_3: 'Sikap orang tua jika anak tidak sholat 5 waktu',
    ortu_4: 'Tipe anak (cari Info dari orang tua)',
    ortu_5: 'Kajian yang diikuti orang tua',
    ortu_6: 'Kesanggupan mengikuti kajian dan Program Tahsin Wali Santri',
    ortu_7: 'Alasan memilih sekolah di At Tauhid',
    ortu_8: 'Pernyataan sanggup sekolah meski kurikulumnya berat',
    ortu_9: 'Komitmen melarang anak menonton tayangan tidak mendidik',
    ortu_10: 'Komitmen tidak memberikan HP kepada anak',
    ortu_11: 'Cara orang tua agar anak bisa menghafal',
    ortu_12: 'Komitmen membantu membimbing anak menghafal di rumah',
    ortu_13: 'Kesanggupan melunasi uang pangkal',
    ortu_14: 'Kesanggupan membayar biaya tambahan kegiatan',
    ortu_15: 'Kesanggupan melunasi biaya daftar ulang Rp. 600.000',
    ortu_16: 'Sikap terhadap uang pangkal tidak bisa dikembalikan',
    ortu_17: 'Kesanggupan mentaati semua aturan sekolah',
    ortu_18: 'Sikap terhadap Peraturan kredit poin',
    ortu_19: 'Sikap terhadap SPP paling lambat tgl 10',
    ortu_20: 'Sikap terhadap Peraturan Pengabdian santri',
    ortu_21: 'Sikap terhadap Ijazah pondok diberikan setelah 1 tahun',
    ortu_22: 'Penilaian terhadap Anak',
    ortu_23: 'Penilaian terhadap orang tua',
    ortu_24: 'Kesiapan mendampingi program nonasrama',
  }
};

/** Ambil pertanyaan pemantik wawancara berdasarkan kategori, nama kriteria, atau ID */
export function getPertanyaanWawancara(category: 'anak' | 'ortu', name?: string, id?: string): string | null {
  const dict = category === 'anak' ? PERTANYAAN_WAWANCARA_ANAK : PERTANYAAN_WAWANCARA_ORTU;
  
  if (name) {
    if (dict[name]) return dict[name];

    // Fuzzy match bila ada spasi atau variasi minor
    const cleanName = name.trim().toLowerCase();
    for (const [key, val] of Object.entries(dict)) {
      if (key.trim().toLowerCase() === cleanName) return val;
    }

    // Partial match bila ada kemiripan kata kunci
    for (const [key, val] of Object.entries(dict)) {
      const cleanKey = key.trim().toLowerCase();
      if (cleanName.includes(cleanKey) || cleanKey.includes(cleanName)) return val;
    }
  }

  // Fallback berdasarkan id bila nama kriteria telah diedit/berubah
  if (id && ID_TO_CRITERION_FALLBACK[category]?.[id]) {
    const fallbackName = ID_TO_CRITERION_FALLBACK[category][id];
    if (dict[fallbackName]) return dict[fallbackName];
  }

  return null;
}
