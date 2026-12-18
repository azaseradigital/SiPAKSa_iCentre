export interface GuideDoc {
  title: string;
  subtitle: string;
  lastUpdated: string;
  pdfUrl?: string;
  petunjukUmum: string[];
  langkahAplikasi: {
    tahap: string;
    deskripsi: string;
    poin: string[];
  }[];
  tabelPengurangan: {
    jenis: string;
    kode: string;
    bobot: string;
    kriteria: string;
    contoh: string;
  }[];
  soalPilihanGanda: {
    no: number;
    pertanyaan: string;
    opsi: { label: string; text: string }[];
    kunci: string;
    penjelasan: string;
    tindakanPenguji: string;
  }[];
  soalAnalisisSuara: {
    no: number;
    judul: string;
    instruksi: string;
    kunci: string[];
    tindakanPenguji: string;
  }[];
  praktikAyat: {
    no: number;
    ayatArab: string;
    namaAyat: string;
    fokus: string;
    tindakanPenguji: string;
  }[];
  standarKelulusan: {
    rentang: string;
    predikat: string;
    status: string;
    keterangan: string;
  }[];
}

export interface TajwidMaterialPackage {
  id: string;
  nama: string;
  badge: string;
  jenjang: string;
  deskripsi: string;
  focusRules: string[];
  guideDoc: GuideDoc;
}

// ─── 1. MATERI 1: MAKHARIJUL HURUF AL-HALQ (TENGGOROKAN) ─────────────────────
export const PACKAGE_AL_HALQ: TajwidMaterialPackage = {
  id: 'al-halq',
  nama: "Makharijul Huruf Al-Halq (Tenggorokan)",
  badge: "Makhraj Al-Halq",
  jenjang: "Kelas 7 (SMPITA)",
  deskripsi: "Makhraj 6 huruf tenggorokan: Hamzah (ء), Ha' (هـ), 'Ain (ع), Ha' (ح), Ghain (غ), Kha' (خ).",
  focusRules: ["Aqshal Halq (ء, هـ)", "Wasthul Halq (ع, ح)", "Adnal Halq (غ, خ)"],
  guideDoc: {
    title: "Panduan Ujian Lisan: Makharijul Huruf Al-Halq",
    subtitle: "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA At-Tauhid)",
    lastUpdated: "September 2026",
    pdfUrl: "/Panduan_Ujian_Kelas_7.pdf",
    petunjukUmum: [
      "Format Pelaksanaan: Santri dipanggil satu per satu maju ke meja penguji. Waktu rata-rata 5–7 menit per santri.",
      "Metode Pengujian: 100% Lisan (Oral Interview). Penguji membacakan pertanyaan langsung dan menyimak bacaan santri.",
      "Penilaian Otomatis: Modal awal 100 poin. Berkurang secara real-time saat santri melakukan kesalahan KR (-1), KS (-2), atau KB (-3).",
      "Standar Kelulusan: KKM Pondok adalah 75 poin. Predikat dihitung otomatis mengikuti perolehan skor akhir."
    ],
    langkahAplikasi: [
      {
        tahap: "1. Buka Sesi Santri di Layar",
        deskripsi: "Pilih santri kelas 7A atau 7B dari daftar yang tersedia.",
        poin: [
          "Gunakan pencarian cepat untuk memilih santri.",
          "Waktu ujian otomatis berjalan begitu santri dipilih."
        ]
      },
      {
        tahap: "2. Menilai Saat Santri Menjawab & Membaca",
        deskripsi: "Tekan tombol KR / KS / KB pada masing-masing kartu butir soal.",
        poin: [
          "KR (Kesalahan Ringan = -1 Poin): Suara agak ragu, desis serak huruf Kha' kurang bersih, atau wasthul halq tipis.",
          "KS (Kesalahan Sedang = -2 Poin): Huruf 'Ain sengau ke hidung, huruf Ghain dibaca memantul, atau salah butir teori.",
          "KB (Kesalahan Berat = -3 Poin): Huruf tertukar fatal (Ha' tipis dibaca Ha' dada, atau Hamzah tertukar 'Ain).",
          "Skor total berkurang otomatis dari modal 100 secara real-time di layar."
        ]
      },
      {
        tahap: "3. Selesai & Simpan ke Raport",
        deskripsi: "Akhiri sesi dan simpan ke database.",
        poin: [
          "Predikat Makhorijul Huruf otomatis terpilih: Istimewa (≥91), Baik (75–90), Cukup (60–74), Kurang (<60).",
          "Klik Simpan Ujian. Nilai langsung masuk ke database sesi_ujian dan raport santri."
        ]
      }
    ],
    tabelPengurangan: [
      { jenis: "Kesalahan Ringan", kode: "KR", bobot: "-1 Poin", kriteria: "Jeda ragu wajar (< 3 detik), serak huruf Kha' agak tipis, langsung dibetulkan sendiri.", contoh: "Pelafalan hamzah sukun kurang menghentak tajam." },
      { jenis: "Kesalahan Sedang", kode: "KS", bobot: "-2 Poin", kriteria: "Suara sengau ke hidung (khaysyum), memantul keliru, salah 1 butir soal pilihan ganda.", contoh: "Huruf 'Ain sengau seperti 'NG', atau huruf Ghain dibaca memantul (qalqalah)." },
      { jenis: "Kesalahan Berat", kode: "KB", bobot: "-3 Poin", kriteria: "Lupa total/talaqqi, huruf tertukar makhraj secara fatal (lahn jali).", contoh: "Huruf Ha' tipis (ح) dibaca Ha' tebal (هـ), atau Hamzah (ء) tertukar 'Ain (ع)." }
    ],
    soalPilihanGanda: [
      {
        no: 1,
        pertanyaan: "Berapakah jumlah huruf hijaiyah yang keluar dari makhraj Al-Halq (tenggorokan)?",
        opsi: [
          { label: "A", text: "4 huruf" },
          { label: "B", text: "5 huruf" },
          { label: "C", text: "6 huruf" },
          { label: "D", text: "8 huruf" }
        ],
        kunci: "C",
        penjelasan: "Ada 6 huruf halq yaitu: Hamzah (ء), Ha' (هـ), 'Ain (ع), Ha' (ح), Ghain (غ), dan Kha' (خ).",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [kurang 2 poin]."
      },
      {
        no: 2,
        pertanyaan: "Huruf Hamzah (ء) dan Ha' (هـ) keluar dari tenggorokan bagian mana?",
        opsi: [
          { label: "A", text: "Adnal Halq (ujung tenggorokan atas)" },
          { label: "B", text: "Wasthul Halq (tengah tenggorokan)" },
          { label: "C", text: "Aqshal Halq (pangkal tenggorokan paling dalam)" },
          { label: "D", text: "Asy-Syafatain (dua bibir)" }
        ],
        kunci: "C",
        penjelasan: "Hamzah dan Ha' keluar dari Aqshal Halq (pita suara pangkal tenggorokan).",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [kurang 2 poin]."
      },
      {
        no: 3,
        pertanyaan: "Manakah pasangan huruf yang keluar dari bagian tengah tenggorokan (Wasthul Halq)?",
        opsi: [
          { label: "A", text: "Hamzah (ء) dan Ha' (هـ)" },
          { label: "B", text: "'Ain (ع) dan Ha' (ح)" },
          { label: "C", text: "Ghain (غ) dan Kha' (خ)" },
          { label: "D", text: "Qaf (ق) dan Kaf (ك)" }
        ],
        kunci: "B",
        penjelasan: "'Ain dan Ha' keluar dari Wasthul Halq (katup epiglotis / tengah leher).",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [kurang 2 poin]."
      },
      {
        no: 4,
        pertanyaan: "Huruf yang keluar dari tenggorokan bagian atas / ujung dekat anak tekak (Adnal Halq) adalah...",
        opsi: [
          { label: "A", text: "Ghain (غ) dan Kha' (خ)" },
          { label: "B", text: "'Ain (ع) dan Ha' (ح)" },
          { label: "C", text: "Dal (د) dan Ta' (ت)" },
          { label: "D", text: "Mim (م) dan Nun (ن)" }
        ],
        kunci: "A",
        penjelasan: "Ghain dan Kha' keluar dari Adnal Halq (akar lidah bertemu langit-langit lunak).",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [kurang 2 poin]."
      },
      {
        no: 5,
        pertanyaan: "Karakter utama suara huruf Kha' (خ) saat dilafadzkan adalah...",
        opsi: [
          { label: "A", text: "Tertahan rapat tanpa nafas (Syiddah)" },
          { label: "B", text: "Suara mengalir dan nafas berdesis (Hams) disertai getaran serak halus" },
          { label: "C", text: "Keluar memantul seperti huruf Qolqolah" },
          { label: "D", text: "Berdengung masuk ke rongga hidung (Ghunnah)" }
        ],
        kunci: "B",
        penjelasan: "Huruf Kha' memiliki sifat Hams (nafas berdesis) dan Rikhawah (suara mengalir serak).",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [kurang 2 poin]."
      }
    ],
    soalAnalisisSuara: [
      {
        no: 6,
        judul: "Perbedaan Suara Huruf Ha' Pedas (ح) vs Ha' Dada (هـ)",
        instruksi: "Bunyikan dan jelaskan perbedaannya: lafalkan huruf Ha' tipis/pedas (ح) lalu lafalkan huruf Ha' tebal/dada (هـ)!",
        kunci: [
          "Huruf ح (Wasthul Halq): Suara tajam, bersih, desis halus keluar dari tengah leher tanpa getaran dada.",
          "Huruf هـ (Aqshal Halq): Suara dalam dan lepas dari pita suara pangkal tenggorokan."
        ],
        tindakanPenguji: "Jika suara ح masih mendesah bercampur هـ, tap tombol KB (▲) [kurang 3 poin]."
      },
      {
        no: 7,
        judul: "Perbedaan Hamzah Sukun (ءْ) vs 'Ain Sukun (عْ)",
        instruksi: "Bunyikan saat sukun: lafalkan bunyi Hamzah sukun (ءْ) lalu lafalkan bunyi 'Ain sukun (عْ)!",
        kunci: [
          "Hamzah Sukun (ءْ): Pita suara menutup rapat seketika, bunyi terputus kaget/hentak tegas (Syiddah).",
          "'Ain Sukun (عْ): Suara menekan dinding tengah tenggorokan secara lembut, mengalir sedang, dan TIDAK sengau ke hidung."
        ],
        tindakanPenguji: "Jika 'Ain sukun terbaca sengau seperti 'NG', tap KS (▲). Jika hentakan Hamzah tidak tegas, tap KR (▲)."
      }
    ],
    praktikAyat: [
      {
        no: 8,
        ayatArab: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
        namaAyat: "QS. Al-Fatihah : 2",
        fokus: "Membedakan huruf Ha' (ح) bersih pada 'Al-Hamdu' dan huruf 'Ain (ع) murni tanpa sengau pada 'Al-'Aalamiin'.",
        tindakanPenguji: "Jika ح mendesah jadi هـ tap KB (▲). Jika ع sengau bindeng tap KS (▲)."
      },
      {
        no: 9,
        ayatArab: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
        namaAyat: "QS. Al-Fatihah : 5",
        fokus: "Pelafalan huruf 'Ain sukun (عْ) pada kata 'Na'budu' dan 'Nasta'iin' secara lembut tanpa hentakan syiddah.",
        tindakanPenguji: "Jika 'Ain sukun terbaca menghentak seperti hamzah (na'budu jadi na'-budu) tap KR (▲)."
      },
      {
        no: 10,
        ayatArab: "اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ",
        namaAyat: "QS. Al-Fatihah : 6",
        fokus: "Pelafalan huruf Ha' dada (هـ) sukun pada kata 'Ihdinaa' keluar dari pangkal tenggorokan lepas dan dalam.",
        tindakanPenguji: "Jika huruf Ha' dada terbaca tipis tercekat seperti huruf Ha' (ح) tap KS (▲)."
      },
      {
        no: 11,
        ayatArab: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ",
        namaAyat: "QS. Al-Fatihah : 7 (Bagian A)",
        fokus: "Kombinasi Hamzah (أَ) dan Nun Sukun bertemu 'Ain (نْعَ) sebagai bacaan Izhar Halqi murni.",
        tindakanPenguji: "Jika kata 'An'amta' terbaca memantul atau berdengung sengau berlebih tap KS (▲)."
      },
      {
        no: 12,
        ayatArab: "غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
        namaAyat: "QS. Al-Fatihah : 7 (Bagian B)",
        fokus: "Pelafalan huruf Ghain (غ) berharakat fathah dan sukun (Al-Maghdhuubi) mengalir basah tanpa memantul.",
        tindakanPenguji: "Jika huruf Ghain sukun terbaca memantul (qalqalah) tap KS (▲)."
      }
    ],
    standarKelulusan: [
      { rentang: "91 – 100", predikat: "Istimewa (Mumtaz)", status: "LULUS", keterangan: "Makhraj 6 huruf Al-Halq murni, fasih, dan tanpa kesalahan lahn jali." },
      { rentang: "75 – 90", predikat: "Baik (Jayyid Jiddan)", status: "LULUS (KKM)", keterangan: "Memenuhi standar KKM pondok (75). Terdapat 1–2 catatan ringan yang dapat diperbaiki mandiri." },
      { rentang: "60 – 74", predikat: "Cukup (Maqbūl)", status: "REMIDI", keterangan: "Belum mencapai KKM. Diwajibkan bimbingan intensif talaqqi makhraj Wasthul Halq." },
      { rentang: "< 60", predikat: "Kurang (Dha'īf)", status: "REMIDI TOTAL", keterangan: "Huruf halq masih banyak tertukar fatal. Wajib mengulang ujian talaqqi secara khusus." }
    ]
  }
};

// ─── 2. MATERI 2: HUKUM NUN SUKUN & TANWIN (AHKAM NUN SAKINAH WA TANWIN) ─────
export const PACKAGE_NUN_SUKUN_TANWIN: TajwidMaterialPackage = {
  id: 'nun-sukun-tanwin',
  nama: "Hukum Nun Sukun & Tanwin (Ahkam Nun Sakinah)",
  badge: "Izhar • Idgham • Iqlab • Ikhfa",
  jenjang: "Kelas 7–9 & Seluruh Jenjang",
  deskripsi: "Praktek bacaan Izhar Halqi, Idgham Bighunnah/Bilaghunnah, Iqlab, dan Ikhfa' Haqiqi.",
  focusRules: [
    "Izhar Halqi (ء, هـ, ع, ح, غ, خ) - Jelas tanpa dengung",
    "Idgham Bighunnah (ي, ن, م, و) - Melebur dengung 2 harakat",
    "Idgham Bilaghunnah (ل, ر) - Melebur tanpa dengung",
    "Iqlab (ب) - Menukar nun menjadi mim lembut",
    "Ikhfa' Haqiqi (15 Huruf) - Menyamarkan nun dengan dengung"
  ],
  guideDoc: {
    title: "Panduan Ujian Praktik Tajwid: Hukum Nun Sukun & Tanwin",
    subtitle: "Izhar Halqi • Idgham Bighunnah/Bilaghunnah • Iqlab • Ikhfa' Haqiqi",
    lastUpdated: "September 2026",
    petunjukUmum: [
      "Format Pelaksanaan: Santri dipanggil lisan, membacakan ayat contoh dan menganalisis hukum tajwid yang terkandung di dalamnya.",
      "Penilaian Otomatis: Modal awal 100 poin. Penguji cukup menekan tombol pengurangan kesalahan KR, KS, atau KB.",
      "Fokus Utama: Ketepatan ketukan dengung (ghunnah 2 harakat), kejernihan bunyi izhar tanpa dengung, dan kelembutan suara iqlab/ikhfa.",
      "Standar Kelulusan: KKM Pondok adalah 75 poin."
    ],
    langkahAplikasi: [
      {
        tahap: "1. Uji Teori Kaidah Lisan (5 Butir)",
        deskripsi: "Bacakan pertanyaan seputar pembagian hukum dan huruf-hurufnya.",
        poin: [
          "Minta santri menyebutkan jumlah hukum dan contoh hurufnya.",
          "Jika salah konsep atau keliru menyebut huruf, tekan tombol KS (-2 poin)."
        ]
      },
      {
        tahap: "2. Uji Analisis Perbandingan Bunyi (2 Butir)",
        deskripsi: "Minta santri mendemonstrasikan perbedaan dua cara membaca.",
        poin: [
          "Perbedaan Izhar (jelas) vs Ikhfa (samar berdengung).",
          "Perbedaan Idgham Bighunnah (dengung) vs Bilaghunnah (tanpa dengung)."
        ]
      },
      {
        tahap: "3. Uji Praktik Pelafalan Ayat Langsung (6 Butir)",
        deskripsi: "Santri membaca ayat contoh; perhatikan ghunnah dan makhrajnya.",
        poin: [
          "Jika bacaan Izhar sengau berdengung: tekan KS (-2 poin).",
          "Jika Idgham Bighunnah tidak ditahan 2 harakat: tekan KS (-2 poin).",
          "Jika Iqlab ditekan kaku atau Idgham Bilaghunnah mendengung: tekan KR (-1) atau KS (-2)."
        ]
      }
    ],
    tabelPengurangan: [
      { jenis: "Kesalahan Ringan", kode: "KR", bobot: "-1 Poin", kriteria: "Dengung ghunnah agak terburu-buru (< 2 harakat), bibir iqlab agak terlalu rapat.", contoh: "Iqlab ditahan hanya 1 ketukan." },
      { jenis: "Kesalahan Sedang", kode: "KS", bobot: "-2 Poin", kriteria: "Izhar Halqi dibaca sengau berdengung, Idgham Bilaghunnah mendengung, salah butir teori.", contoh: "Membaca 'Man Aamana' dengan dengung tertahan." },
      { jenis: "Kesalahan Berat", kode: "KB", bobot: "-3 Poin", kriteria: "Hukum bacaan tertukar total, nun sukun dibaca putus atau tidak dilebur pada Idgham.", contoh: "Idgham dibaca Izhar atau sebaliknya sehingga mengubah struktur bacaan." }
    ],
    soalPilihanGanda: [
      {
        no: 1,
        pertanyaan: "Berapakah pembagian hukum bacaan apabila Nun Sukun (نْ) atau Tanwin bertemu dengan huruf hijaiyah?",
        opsi: [
          { label: "A", text: "3 hukum (Izhar, Idgham, Ikhfa)" },
          { label: "B", text: "4 hukum (Izhar, Idgham, Iqlab, Ikhfa)" },
          { label: "C", text: "5 hukum (Izhar, Idgham Bighunnah, Bilaghunnah, Iqlab, Ikhfa)" },
          { label: "D", text: "6 hukum" }
        ],
        kunci: "B",
        penjelasan: "Hukum nun sukun dan tanwin terbagi menjadi 4 hukum dasar: Izhar, Idgham, Iqlab, dan Ikhfa.",
        tindakanPenguji: "Jika salah jawab, tap tombol KS (▲) [-2 poin]."
      },
      {
        no: 2,
        pertanyaan: "Huruf-huruf Izhar Halqi berjumlah 6 huruf yang sama persis dengan huruf Al-Halq, yaitu...",
        opsi: [
          { label: "A", text: "Hamzah (ء), Ha' (هـ), 'Ain (ع), Ha' (ح), Ghain (غ), Kha' (خ)" },
          { label: "B", text: "Ba' (ب), Ta' (ت), Tsa' (ث), Jim (ج), Dal (د), Dzal (ذ)" },
          { label: "C", text: "Ya' (ي), Nun (ن), Mim (م), Wawu (و), Lam (ل), Ra' (ر)" },
          { label: "D", text: "Qaf (ق), Kaf (ك), Lam (ل), Mim (م), Nun (ن), Wawu (و)" }
        ],
        kunci: "A",
        penjelasan: "Izhar Halqi terjadi jika bertemu 6 huruf tenggorokan: ء, هـ, ع, ح, غ, خ. Dibaca jelas tanpa dengung.",
        tindakanPenguji: "Jika salah sebut huruf, tap tombol KS (▲) [-2 poin]."
      },
      {
        no: 3,
        pertanyaan: "Manakah pasangan huruf yang menyebabkan terjadinya hukum Idgham Bilaghunnah (lebur tanpa dengung)?",
        opsi: [
          { label: "A", text: "Ya' (ي) dan Wawu (و)" },
          { label: "B", text: "Lam (ل) dan Ra' (ر)" },
          { label: "C", text: "Nun (ن) dan Mim (م)" },
          { label: "D", text: "Hamzah (ء) dan Ha' (هـ)" }
        ],
        kunci: "B",
        penjelasan: "Huruf Idgham Bilaghunnah hanya ada dua, yaitu Lam (ل) dan Ra' (ر).",
        tindakanPenguji: "Jika santri keliru menyebut huruf, tap tombol KS (▲) [-2 poin]."
      },
      {
        no: 4,
        pertanyaan: "Huruf apakah yang menjadi satu-satunya penyebab terjadinya hukum bacaan Iqlab?",
        opsi: [
          { label: "A", text: "Huruf Mim (م)" },
          { label: "B", text: "Huruf Ba' (ب)" },
          { label: "C", text: "Huruf Fa' (ف)" },
          { label: "D", text: "Huruf Wawu (و)" }
        ],
        kunci: "B",
        penjelasan: "Iqlab hanya memiliki 1 huruf yaitu Ba' (ب), di mana bunyi nun/tanwin dibalik menjadi bunyi Mim sukun.",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [-2 poin]."
      },
      {
        no: 5,
        pertanyaan: "Berapa harakat / ketukan panjang dengung (ghunnah) yang wajib ditahan saat membaca Ikhfa' Haqiqi?",
        opsi: [
          { label: "A", text: "1 harakat (langsung lewat)" },
          { label: "B", text: "2 harakat (ditahan sempurna)" },
          { label: "C", text: "4 harakat" },
          { label: "D", text: "6 harakat" }
        ],
        kunci: "B",
        penjelasan: "Dengung Ikhfa' Haqiqi ditahan sepanjang 2 harakat dengan suara samar mengalir ke hidung.",
        tindakanPenguji: "Jika santri salah jawab, tap tombol KS (▲) [-2 poin]."
      }
    ],
    soalAnalisisSuara: [
      {
        no: 6,
        judul: "Perbedaan Bunyi Izhar Halqi vs Ikhfa' Haqiqi",
        instruksi: "Bunyikan perbedaannya: lafalkan bunyi nun pada bacaan Izhar Halqi (مَنْ آمَنَ) lalu lafalkan bunyi nun pada bacaan Ikhfa' Haqiqi (مِنْ شَرِّ)!",
        kunci: [
          "Izhar Halqi (مَنْ آمَنَ): Bunyi nun diucapkan jelas, tegas, murni di ujung lidah tanpa ada dengung tertahan.",
          "Ikhfa' Haqiqi (مِنْ شَرِّ): Bunyi nun disamarkan separuh ke rongga hidung (ghunnah 2 harakat) sambil mempersiapkan makhraj huruf Syin."
        ],
        tindakanPenguji: "Jika Izhar dibaca mendengung tap KS (▲). Jika Ikhfa tidak ada ghunnah 2 harakat tap KS (▲)."
      },
      {
        no: 7,
        judul: "Perbedaan Idgham Bighunnah vs Idgham Bilaghunnah",
        instruksi: "Bunyikan perbedaannya: lafalkan bacaan Bighunnah (فَمَنْ يَعْمَلْ) lalu lafalkan bacaan Bilaghunnah (مِنْ رَبِّهِمْ)!",
        kunci: [
          "Idgham Bighunnah (فَمَنْ يَعْمَلْ): Nun melebur ke Ya' disertai dengung merdu 2 harakat penuh di hidung.",
          "Idgham Bilaghunnah (مِنْ رَبِّهِمْ): Nun melebur seketika masuk ke Ra' bertasydid BERSIH tanpa ada dengung sedikitpun."
        ],
        tindakanPenguji: "Jika Bilaghunnah dibaca mendengung ke hidung tap KS (▲). Jika Bighunnah kurang 2 harakat tap KR (▲)."
      }
    ],
    praktikAyat: [
      {
        no: 8,
        ayatArab: "فَصَلِّ لِرَبِّكَ وَانْحَرْ",
        namaAyat: "QS. Al-Kautsar : 2",
        fokus: "Izhar Halqi: Nun Sukun bertemu Ha' (ح) pada kata 'Wan-har'. Wajib dibaca jelas tanpa dengung.",
        tindakanPenguji: "Jika kata 'Wan-har' dibaca berdengung sengau tap KS (▲) [-2 poin]."
      },
      {
        no: 9,
        ayatArab: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ",
        namaAyat: "QS. Al-Qadr : 5",
        fokus: "Izhar Halqi: Tanwin Dhommah bertemu Ha' (هـ) pada 'Salaamun Hiya'. Bunyi tanwin jelas dan tegas.",
        tindakanPenguji: "Jika tanwin dibaca berdengung atau terputus berlebihan tap KR (▲) [-1 poin]."
      },
      {
        no: 10,
        ayatArab: "فَمَنْ يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ",
        namaAyat: "QS. Al-Zalzalah : 7",
        fokus: "Idgham Bighunnah (Nun sukun bertemu Ya' & Tanwin bertemu Ya') serta Izhar Halqi (Tanwin bertemu Kha').",
        tindakanPenguji: "Jika Idgham Bighunnah tidak ditahan 2 harakat tap KS (▲). Jika Izhar pada 'Dzarratin Khayran' sengau tap KR (▲)."
      },
      {
        no: 11,
        ayatArab: "وَلَمْ يَكُنْ لَهُ كُفُوًا أَحَدٌ",
        namaAyat: "QS. Al-Ikhlas : 4",
        fokus: "Idgham Bilaghunnah: Nun Sukun bertemu Lam pada 'Yakun-lahu'. Melebur utuh tanpa dengung hidung.",
        tindakanPenguji: "Jika bunyi nun masih terdengar atau ada dengung sengau tertahan tap KS (▲) [-2 poin]."
      },
      {
        no: 12,
        ayatArab: "كَلَّا لَيُنْبَذَنَّ فِي الْحُطَمَةِ",
        namaAyat: "QS. Al-Humazah : 4",
        fokus: "Iqlab: Nun sukun bertemu Ba' pada kata 'Layumbadzanna'. Bunyi nun berubah menjadi mim lembut berdengung 2 harakat.",
        tindakanPenguji: "Jika dibaca 'Layunbadzanna' tanpa ditukar mim tap KB (▲). Jika bibir ditekan terlalu kaku tap KR (▲)."
      },
      {
        no: 13,
        ayatArab: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ ۝ مِنْ شَرِّ مَا خَلَقَ",
        namaAyat: "QS. Al-Falaq : 1–2",
        fokus: "Ikhfa' Haqiqi: Nun sukun bertemu Syin (ش) pada kata 'Min Syarri'. Suara disamarkan dengan dengung 2 harakat.",
        tindakanPenguji: "Jika dibaca jelas 'Min-Syarri' (seperti izhar) tap KS (▲). Jika dengung kurang dari 2 harakat tap KR (▲)."
      }
    ],
    standarKelulusan: [
      { rentang: "91 – 100", predikat: "Istimewa (Mumtaz)", status: "LULUS", keterangan: "Fasih membedakan Izhar, Idgham, Iqlab, dan Ikhfa' dengan ketukan ghunnah yang sempurna." },
      { rentang: "75 – 90", predikat: "Baik (Jayyid Jiddan)", status: "LULUS (KKM)", keterangan: "Memenuhi KKM (75). Hukum tajwid terbaca tepat walau ada jeda dengung yang sedikit kurang stabil." },
      { rentang: "60 – 74", predikat: "Cukup (Maqbūl)", status: "REMIDI", keterangan: "Belum mencapai KKM. Izhar masih sering terbaca dengung atau Ikhfa belum samar." },
      { rentang: "< 60", predikat: "Kurang (Dha'īf)", status: "REMIDI TOTAL", keterangan: "Kaidah hukum nun sukun dan tanwin masih rancu. Wajib pembinaan intensif sebelum ujian ulang." }
    ]
  }
};

// ─── 3. MATERI 3: HUKUM MIM SUKUN & GHUNNAH (AHKAM MIM SAKINAH) ──────────────
export const PACKAGE_MIM_SUKUN: TajwidMaterialPackage = {
  id: 'mim-sukun-ghunnah',
  nama: "Hukum Mim Sukun & Ghunnah Musyaddadah",
  badge: "Izhar Syafawi • Ikhfa Syafawi • Idgham Mimi",
  jenjang: "Kelas 7–9 (Lanjutan)",
  deskripsi: "Praktik Izhar Syafawi (26 huruf), Ikhfa' Syafawi (huruf Ba'), Idgham Mimi, dan Nun/Mim Bertasydid.",
  focusRules: [
    "Izhar Syafawi (Selain Mim & Ba') - Jelas, waspada pada huruf Wawu & Fa'",
    "Ikhfa' Syafawi (Huruf Ba') - Samar lembut berdengung",
    "Idgham Mimi / Mutamatsilain (Huruf Mim) - Melebur dengung 2 harakat",
    "Ghunnah Musyaddadah (نّ & مّ) - Wajib dengung 2 harakat"
  ],
  guideDoc: {
    title: "Panduan Ujian Praktik Tajwid: Hukum Mim Sukun & Ghunnah",
    subtitle: "Izhar Syafawi • Ikhfa' Syafawi • Idgham Mimi • Ghunnah Musyaddadah",
    lastUpdated: "September 2026",
    petunjukUmum: [
      "Pengujian lisan membaca dan menganalisis hukum Mim Sukun (مْ) dan Ghunnah Musyaddadah.",
      "Modal awal 100 poin, berkurang otomatis sesuai counter kesalahan KR (-1), KS (-2), KB (-3).",
      "Perhatian khusus: Hindari membaca ikhfa pada mim sukun yang bertemu huruf Wawu (و) dan Fa' (ف)."
    ],
    langkahAplikasi: [
      { tahap: "1. Soal Lisan Teori", deskripsi: "Tanyakan 3 hukum mim sukun dan huruf-hurufnya.", poin: ["Izhar Syafawi (26 huruf)", "Ikhfa Syafawi (Ba')", "Idgham Mimi (Mim)"] },
      { tahap: "2. Praktik Ayat Al-Qur'an", deskripsi: "Santri melafalkan potongan ayat yang mengandung mim sukun.", poin: ["Simak kejelasan izhar syafawi", "Simak kelembutan ikhfa syafawi & ketukan ghunnah 2 harakat"] }
    ],
    tabelPengurangan: [
      { jenis: "Kesalahan Ringan", kode: "KR", bobot: "-1 Poin", kriteria: "Dengung ghunnah musyaddadah kurang dari 2 harakat.", contoh: "Nun tasydid dibaca terlalu cepat." },
      { jenis: "Kesalahan Sedang", kode: "KS", bobot: "-2 Poin", kriteria: "Mim sukun bertemu Wawu/Fa' dibaca samar (seharusnya izhar tegas).", contoh: "Membaca 'Alaihim wa laa' secara tersamarkan." },
      { jenis: "Kesalahan Berat", kode: "KB", bobot: "-3 Poin", kriteria: "Salah total hukum mim sukun, idgham mimi dibaca terputus.", contoh: "Idgham mimi tidak ada dengung." }
    ],
    soalPilihanGanda: [
      {
        no: 1,
        pertanyaan: "Berapakah pembagian hukum bacaan apabila Mim Sukun (مْ) bertemu huruf hijaiyah?",
        opsi: [
          { label: "A", text: "2 hukum" },
          { label: "B", text: "3 hukum (Izhar Syafawi, Ikhfa' Syafawi, Idgham Mimi)" },
          { label: "C", text: "4 hukum" },
          { label: "D", text: "5 hukum" }
        ],
        kunci: "B",
        penjelasan: "Hukum mim sukun terbagi 3: Izhar Syafawi, Ikhfa' Syafawi, dan Idgham Mimi (Mutamatsilain).",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 2,
        pertanyaan: "Huruf apakah yang menyebabkan terjadinya hukum Ikhfa' Syafawi?",
        opsi: [
          { label: "A", text: "Huruf Mim (م)" },
          { label: "B", text: "Huruf Ba' (ب)" },
          { label: "C", text: "Huruf Fa' (ف)" },
          { label: "D", text: "Huruf Wawu (و)" }
        ],
        kunci: "B",
        penjelasan: "Ikhfa' Syafawi terjadi ketika Mim Sukun bertemu huruf Ba' (ب), dibaca samar berdengung 2 harakat.",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 3,
        pertanyaan: "Pada huruf apakah penguji harus sangat berhati-hati agar mim sukun TIDAK tersamar saat Izhar Syafawi?",
        opsi: [
          { label: "A", text: "Huruf Wawu (و) dan Fa' (ف)" },
          { label: "B", text: "Huruf Alif (ا) dan Ta' (ت)" },
          { label: "C", text: "Huruf Jim (ج) dan Dal (د)" },
          { label: "D", text: "Huruf Sin (س) dan Syin (ش)" }
        ],
        kunci: "A",
        penjelasan: "Karena makhraj Mim sangat dekat dengan Wawu dan Fa' (sama-sama bibir), pembaca rawan tersamarkan sehingga wajib ekstra jelas (Izhar Asyadd).",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 4,
        pertanyaan: "Hukum Idgham Mimi / Mutamatsilain terjadi apabila Mim Sukun (مْ) bertemu dengan...",
        opsi: [
          { label: "A", text: "Huruf Nun (ن)" },
          { label: "B", text: "Huruf sesamanya yaitu Mim (م)" },
          { label: "C", text: "Huruf Ba' (ب)" },
          { label: "D", text: "Huruf Lam (ل)" }
        ],
        kunci: "B",
        penjelasan: "Idgham Mimi terjadi jika Mim sukun bertemu huruf sesamanya yaitu Mim, melebur dengan dengung 2 harakat.",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 5,
        pertanyaan: "Huruf apakah yang apabila bertasydid (ّ) dinamakan hukum Ghunnah Musyaddadah?",
        opsi: [
          { label: "A", text: "Nun bertasydid (نّ) dan Mim bertasydid (مّ)" },
          { label: "B", text: "Lam dan Ra bertasydid" },
          { label: "C", text: "Ya' dan Wawu bertasydid" },
          { label: "D", text: "Seluruh huruf bertasydid" }
        ],
        kunci: "A",
        penjelasan: "Ghunnah Musyaddadah khusus hanya untuk Nun dan Mim yang bertasydid, wajib ditahan 2 harakat.",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      }
    ],
    soalAnalisisSuara: [
      {
        no: 6,
        judul: "Praktek Izhar Syafawi Waspada (Huruf Wawu & Fa')",
        instruksi: "Lafalkan kata 'Alaihim wa laa' (QS. Al-Fatihah : 7). Tunjukkan pelafalan mim yang jelas tanpa tersedot masuk ke huruf Wawu!",
        kunci: [
          "Kedua bibir merapat sempurna saat melafalkan mim sukun, lalu terbuka seketika menyuarakan huruf Wawu tanpa dengung mengambang."
        ],
        tindakanPenguji: "Jika terdengar mendengung atau tersamar tap KS (▲) [-2 poin]."
      },
      {
        no: 7,
        judul: "Praktek Ikhfa Syafawi vs Idgham Mimi",
        instruksi: "Lafalkan 'Tarmiihim bihijaarah' (Ikhfa Syafawi) lalu lafalkan 'Ath'amahum min juu'' (Idgham Mimi)!",
        kunci: [
          "Ikhfa Syafawi: Mim samar masuk ke Ba' dengan renggang bibir tipis lembut serta dengung 2 harakat.",
          "Idgham Mimi: Mim sukun melebur utuh ke Mim berikutnya dengan tasydid dengung 2 harakat."
        ],
        tindakanPenguji: "Jika Ikhfa Syafawi ditekan kaku atau Idgham Mimi tidak berdengung tap KS (▲)."
      }
    ],
    praktikAyat: [
      {
        no: 8,
        ayatArab: "أَلَمْ يَجْعَلْ كَيْدَهُمْ فِي تَضْلِيلٍ",
        namaAyat: "QS. Al-Fil : 2",
        fokus: "Izhar Syafawi: 'Alam yaj'al' dan 'Kaydahum fii'. Mim sukun bertemu Ya' dan Fa' wajib jelas tegas.",
        tindakanPenguji: "Jika pada 'Kaydahum fii' mim sukun tersamar tap KS (▲) [-2 poin]."
      },
      {
        no: 9,
        ayatArab: "تَرْمِيهِمْ بِحِجَارَةٍ مِنْ سِجِّيلٍ",
        namaAyat: "QS. Al-Fil : 4",
        fokus: "Ikhfa' Syafawi: 'Tarmiihim bihijaarah' (Mim sukun bertemu Ba') dan Idgham Bighunnah ('Min sijjiil').",
        tindakanPenguji: "Jika Ikhfa Syafawi tidak ditahan 2 harakat tap KS (▲)."
      },
      {
        no: 10,
        ayatArab: "الَّذِي أَطْعَمَهُمْ مِنْ جُوعٍ وَآمَنَهُمْ مِنْ خَوْفٍ",
        namaAyat: "QS. Quraisy : 4",
        fokus: "Idgham Mimi ('Ath'amahum min' & 'Aamanahum min') dan Izhar Halqi ('Min khauf').",
        tindakanPenguji: "Jika Idgham Mimi dibaca putus tanpa dengung 2 harakat tap KS (▲)."
      },
      {
        no: 11,
        ayatArab: "إِنَّا أَعْطَيْنَاكَ الْكَوْثَرَ",
        namaAyat: "QS. Al-Kautsar : 1",
        fokus: "Ghunnah Musyaddadah: Nun bertasydid pada 'Innaa' wajib ditahan dengung 2 harakat penuh.",
        tindakanPenguji: "Jika 'Innaa' dibaca cepat tanpa menahan dengung 2 ketukan tap KS (▲) [-2 poin]."
      },
      {
        no: 12,
        ayatArab: "قُلْ أَعُوذُ بِرَبِّ النَّاسِ ۝ مَلِكِ النَّاسِ",
        namaAyat: "QS. An-Nas : 1–2",
        fokus: "Ghunnah Musyaddadah pada Nun bertasydid 'An-Naas'.",
        tindakanPenguji: "Jika dengung kurang sempurna tap KR (▲)."
      }
    ],
    standarKelulusan: [
      { rentang: "91 – 100", predikat: "Istimewa (Mumtaz)", status: "LULUS", keterangan: "Sangat mutqin melafalkan Izhar Syafawi, Ikhfa Syafawi, dan Ghunnah Musyaddadah." },
      { rentang: "75 – 90", predikat: "Baik (Jayyid Jiddan)", status: "LULUS (KKM)", keterangan: "Memenuhi KKM pondok (75) dengan pelafalan mim yang tertib." },
      { rentang: "60 – 74", predikat: "Cukup (Maqbūl)", status: "REMIDI", keterangan: "Mim sukun masih sering tersamarkan di depan huruf Fa' atau Wawu." },
      { rentang: "< 60", predikat: "Kurang (Dha'īf)", status: "REMIDI TOTAL", keterangan: "Wajib mengulang pembinaan tajwid makhraj syafawi." }
    ]
  }
};

// ─── 4. MATERI 4: HUKUM MAD & QASHR (PANJANG & PENDEK) ────────────────────────
export const PACKAGE_HUKUM_MAD: TajwidMaterialPackage = {
  id: 'hukum-mad',
  nama: "Hukum Mad & Qashr (Panjang & Pendek)",
  badge: "Mad Asli • Wajib • Jaiz • Lazim",
  jenjang: "Kelas 7–9 (Komprehensif)",
  deskripsi: "Kaidah panjang mad 2 harakat (Thabi'i/Badal/Iwad), 4–5 harakat (Wajib/Jaiz), dan 6 harakat (Lazim).",
  focusRules: [
    "Mad Thabi'i (Asli) - 2 Harakat",
    "Mad Wajib Muttashil - 4–5 Harakat (Dalam 1 kata)",
    "Mad Jaiz Munfashil - 4–5 Harakat (Beda kata)",
    "Mad 'Aridh Lissukun - 2, 4, atau 6 Harakat saat waqaf",
    "Mad Lazim Kilmi/Harfi - Wajib 6 Harakat"
  ],
  guideDoc: {
    title: "Panduan Ujian Praktik Tajwid: Hukum Mad & Qashr",
    subtitle: "Mad Thabi'i • Mad Wajib Muttashil • Mad Jaiz Munfashil • Mad Lazim",
    lastUpdated: "September 2026",
    petunjukUmum: [
      "Pengujian ketepatan ketukan panjang bacaan (2 harakat, 4-5 harakat, dan 6 harakat).",
      "Modal awal 100 poin, berkurang otomatis sesuai counter kesalahan KR (-1), KS (-2), KB (-3).",
      "Perhatian khusus: Jangan sampai Mad Thabi'i dibaca lebih dari 2 harakat atau Mad Wajib dibaca pendek."
    ],
    langkahAplikasi: [
      { tahap: "1. Teori Ketukan Mad", deskripsi: "Tanyakan kadar panjang masing-masing jenis mad.", poin: ["Thabi'i = 2 ketukan", "Wajib/Jaiz = 4–5 ketukan", "Lazim = 6 ketukan"] },
      { tahap: "2. Praktik Ayat Al-Qur'an", deskripsi: "Santri membaca ayat contoh dengan ketukan harakat yang presisi.", poin: ["Konsistensi mad thabi'i", "Ketegasan mad wajib muttashil"] }
    ],
    tabelPengurangan: [
      { jenis: "Kesalahan Ringan", kode: "KR", bobot: "-1 Poin", kriteria: "Mad thabi'i agak terlalu panjang sedikit (2.5 ketukan).", contoh: "Memanjangkan mad asli sedikit berlebih." },
      { jenis: "Kesalahan Sedang", kode: "KS", bobot: "-2 Poin", kriteria: "Mad Wajib Muttashil dibaca pendek hanya 2 ketukan, salah butir teori.", contoh: "Kata 'Jaa-a' dibaca pendek 2 harakat." },
      { jenis: "Kesalahan Berat", kode: "KB", bobot: "-3 Poin", kriteria: "Mad Lazim 6 harakat dibaca pendek atau huruf yang pendek dipanjangkan tanpa alasan kaidah (lahn jali).", contoh: "Memanjangkan harakat pendek sehingga mengubah makna ayat." }
    ],
    soalPilihanGanda: [
      {
        no: 1,
        pertanyaan: "Berapakah jumlah huruf Mad Asli (Thabi'i) dalam Al-Qur'an?",
        opsi: [
          { label: "A", text: "2 huruf" },
          { label: "B", text: "3 huruf (Alif, Wawu sukun, Ya' sukun)" },
          { label: "C", text: "4 huruf" },
          { label: "D", text: "5 huruf" }
        ],
        kunci: "B",
        penjelasan: "Huruf mad ada 3: Alif didahului fathah, Wawu sukun didahului dhommah, Ya' sukun didahului kasrah.",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 2,
        pertanyaan: "Berapakah panjang ketukan baku untuk Mad Thabi'i (Mad Asli)?",
        opsi: [
          { label: "A", text: "1 harakat" },
          { label: "B", text: "2 harakat (1 alif)" },
          { label: "C", text: "4 harakat" },
          { label: "D", text: "6 harakat" }
        ],
        kunci: "B",
        penjelasan: "Mad Thabi'i wajib dibaca konsisten sepanjang 2 harakat (1 alif).",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 3,
        pertanyaan: "Apakah perbedaan utama antara Mad Wajib Muttashil dengan Mad Jaiz Munfashil?",
        opsi: [
          { label: "A", text: "Mad Wajib huruf mad & hamzah dalam 1 kata; Mad Jaiz terpisah dalam 2 kata" },
          { label: "B", text: "Mad Wajib 2 harakat, Mad Jaiz 6 harakat" },
          { label: "C", text: "Mad Wajib tidak ada hamzah" },
          { label: "D", text: "Sama persis tidak ada beda" }
        ],
        kunci: "A",
        penjelasan: "Muttashil artinya bersambung dalam 1 kata (seperti: جَاءَ), sedangkan Munfashil artinya terpisah dalam 2 kata (seperti: إِنَّا أَعْطَيْنَاكَ).",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 4,
        pertanyaan: "Berapakah panjang harakat yang wajib dibaca pada hukum Mad Lazim (seperti pada kata الضَّالِّينَ)?",
        opsi: [
          { label: "A", text: "2 harakat" },
          { label: "B", text: "4 harakat" },
          { label: "C", text: "6 harakat penuh (3 alif)" },
          { label: "D", text: "Bebas semampunya" }
        ],
        kunci: "C",
        penjelasan: "Mad Lazim Kilmi Mutsaqqal wajib dipanjangkan 6 harakat penuh (3 alif).",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      },
      {
        no: 5,
        pertanyaan: "Mad yang terjadi karena ada huruf mad bertemu huruf sukun yang disebabkan waqaf (berhenti) disebut...",
        opsi: [
          { label: "A", text: "Mad 'Aridh Lissukun" },
          { label: "B", text: "Mad Iwad" },
          { label: "C", text: "Mad Shilah" },
          { label: "D", text: "Mad Badal" }
        ],
        kunci: "A",
        penjelasan: "Mad 'Aridh Lissukun terjadi karena huruf terakhir disukunkan akibat waqaf di akhir ayat (seperti: الرَّحِيمِ ۝). Boleh dibaca 2, 4, atau 6 harakat.",
        tindakanPenguji: "Jika salah jawab tap KS (▲) [-2 poin]."
      }
    ],
    soalAnalisisSuara: [
      {
        no: 6,
        judul: "Perbandingan Panjang Mad Thabi'i (2 Harakat) vs Mad Wajib (5 Harakat)",
        instruksi: "Lafalkan kata 'Qoola' (Mad Thabi'i) lalu lafalkan kata 'Jaa-a' (Mad Wajib Muttashil). Tunjukkan ketukan harakat yang jelas beda!",
        kunci: [
          "'Qoola': Dipanjangkan tepat 2 ketukan, tidak boleh diseret lebih.",
          "'Jaa-a': Dipanjangkan 4 sampai 5 ketukan mantap sebelum membunyikan huruf hamzah."
        ],
        tindakanPenguji: "Jika Mad Wajib dibaca pendek 2 ketukan tap KS (▲) [-2 poin]."
      },
      {
        no: 7,
        judul: "Praktek Mad Lazim Kilmi Mutsaqqal (6 Harakat Penuh)",
        instruksi: "Lafalkan ujung ayat QS. Al-Fatihah : 7 pada kata 'Waladh-Dhaaaaalliin'!",
        kunci: [
          "Dipanjangkan 6 harakat penuh (3 ayunan alif) lalu ditekan kuat (nabr) masuk ke huruf Lam bertasydid."
        ],
        tindakanPenguji: "Jika dipanjangkan kurang dari 6 harakat tap KS (▲) [-2 poin]."
      }
    ],
    praktikAyat: [
      {
        no: 8,
        ayatArab: "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ",
        namaAyat: "QS. An-Nasr : 1",
        fokus: "Mad Wajib Muttashil pada kata 'Jaa-a' (4–5 harakat) dan Mad Thabi'i pada 'Idzaa' (2 harakat).",
        tindakanPenguji: "Jika 'Jaa-a' dibaca pendek 2 harakat tap KS (▲) [-2 poin]."
      },
      {
        no: 9,
        ayatArab: "قُلْ يَا أَيُّهَا الْكَافِرُونَ",
        namaAyat: "QS. Al-Kafirun : 1",
        fokus: "Mad Jaiz Munfashil pada 'Yaa Ayyuhaa' (4–5 harakat) dan Mad 'Aridh Lissukun pada 'Al-Kaafiruun' saat waqaf.",
        tindakanPenguji: "Jika panjang harakat tidak konsisten tap KR (▲)."
      },
      {
        no: 10,
        ayatArab: "فَوَيْلٌ لِلْمُصَلِّينَ ۝ الَّذِينَ هُمْ عَنْ صَلَاتِهِمْ سَاهُونَ",
        namaAyat: "QS. Al-Ma'un : 4–5",
        fokus: "Mad Thabi'i pada 'Shalaatihim' & 'Saahuun', serta Mad 'Aridh Lissukun di akhir ayat.",
        tindakanPenguji: "Jika harakat pendek pada 'hum' atau 'an' dipanjangkan tap KS (▲)."
      },
      {
        no: 11,
        ayatArab: "الْحَاقَّةُ ۝ مَا الْحَاقَّةُ",
        namaAyat: "QS. Al-Haqqah : 1–2",
        fokus: "Mad Lazim Kilmi Mutsaqqal pada kata 'Al-Haaaqqah' wajib 6 harakat penuh sebelum menekan ke Qaf tasydid.",
        tindakanPenguji: "Jika dibaca kurang dari 6 ketukan tap KS (▲) [-2 poin]."
      }
    ],
    standarKelulusan: [
      { rentang: "91 – 100", predikat: "Istimewa (Mumtaz)", status: "LULUS", keterangan: "Sangat presisi dalam menghitung ketukan mad 2, 4–5, dan 6 harakat." },
      { rentang: "75 – 90", predikat: "Baik (Jayyid Jiddan)", status: "LULUS (KKM)", keterangan: "Memenuhi standar KKM pondok dengan ketukan mad yang stabil." },
      { rentang: "60 – 74", predikat: "Cukup (Maqbūl)", status: "REMIDI", keterangan: "Ketukan mad masih sering goyang atau mad wajib terbaca terlalu pendek." },
      { rentang: "< 60", predikat: "Kurang (Dha'īf)", status: "REMIDI TOTAL", keterangan: "Belum menguasai kaidah panjang pendek (rawan lahn jali)." }
    ]
  }
};

// Koleksi Seluruh Paket Materi Preset Bawaan Pondok
export const ALL_PRESET_TAJWID_PACKAGES: TajwidMaterialPackage[] = [
  PACKAGE_AL_HALQ,
  PACKAGE_NUN_SUKUN_TANWIN,
  PACKAGE_MIM_SUKUN,
  PACKAGE_HUKUM_MAD
];

// ─── PUSTAKA CONTOH AYAT TAJWID TERVERIFIKASI (SIAP PAKAI) ──────────────────
export interface TajwidSampleVerse {
  id: string;
  kategori: 'izhar' | 'idgham_bighunnah' | 'idgham_bilaghunnah' | 'iqlab' | 'ikhfa' | 'mim_sukun' | 'qalqalah' | 'makhraj' | 'mad';
  kategoriLabel: string;
  subKategori: string;
  namaAyat: string;
  ayatArab: string;
  kataKunci: string;
  fokus: string;
  tindakanPenguji: string;
}

export interface TajwidVerseBundle {
  id: string;
  judul: string;
  deskripsi: string;
  badge: string;
  ayatList: {
    namaAyat: string;
    ayatArab: string;
    fokus: string;
    tindakanPenguji: string;
  }[];
}

export const TAJWID_SAMPLE_VERSES: TajwidSampleVerse[] = [
  // ── 1. IZHAR HALQI ──
  {
    id: 'izhar_1',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Nun Sukun bertemu Ha' (ح)",
    namaAyat: "QS. Al-Kautsar : 2",
    ayatArab: "فَصَلِّ لِرَبِّكَ وَانْحَرْ",
    kataKunci: "وَانْحَرْ (Nun Sukun bertemu ح)",
    fokus: "Izhar Halqi: Nun Sukun bertemu Ha' (ح) pada kata 'Wan-har'. Wajib dibaca jelas tanpa dengung.",
    tindakanPenguji: "Jika dibaca berdengung sengau (Wanng-har) tap KS (▲) [-2 poin]."
  },
  {
    id: 'izhar_2',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Tanwin bertemu Ha' (هـ)",
    namaAyat: "QS. Al-Qadr : 5",
    ayatArab: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ",
    kataKunci: "سَلَامٌ هِيَ (Tanwin bertemu هـ)",
    fokus: "Izhar Halqi: Tanwin Dhommah bertemu Ha' (هـ) pada 'Salaamun Hiya'. Bunyi tanwin jelas dan tegas.",
    tindakanPenguji: "Jika tanwin dibaca berdengung atau terputus berlebihan tap KR (▲) [-1 poin]."
  },
  {
    id: 'izhar_3',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Nun Sukun bertemu 'Ain (ع) & Tanwin bertemu Hamzah (ء)",
    namaAyat: "QS. Al-Ghasyiyah : 5",
    ayatArab: "تُسْقَىٰ مِنْ عَيْنٍ آنِيَةٍ",
    kataKunci: "مِنْ عَيْنٍ & عَيْنٍ آنِيَةٍ",
    fokus: "Izhar Halqi: 'Min 'Aynin' (Nun sukun bertemu 'Ain) dan 'Aynin Aaniyah' (Tanwin bertemu Hamzah). Keduanya jelas murni.",
    tindakanPenguji: "Jika terdengar dengung atau sengau hidung tap KS (▲) [-2 poin]."
  },
  {
    id: 'izhar_4',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Nun Sukun bertemu Kha' (خ)",
    namaAyat: "QS. Quraisy : 4",
    ayatArab: "الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ",
    kataKunci: "مِّنْ خَوْفٍ (Nun Sukun bertemu خ)",
    fokus: "Izhar Halqi: Nun sukun bertemu Kha' pada 'Min Khawf'. Bunyi nun harus jelas tanpa ada serak tertahan.",
    tindakanPenguji: "Jika nun dibaca berdengung atau disamarkan tap KS (▲) [-2 poin]."
  },
  {
    id: 'izhar_5',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Tanwin bertemu Ha' (ح)",
    namaAyat: "QS. Al-Qari'ah : 11",
    ayatArab: "نَارٌ حَامِيَةٌ",
    kataKunci: "نَارٌ حَامِيَةٌ (Tanwin bertemu ح)",
    fokus: "Izhar Halqi: Tanwin bertemu huruf Ha' (ح). Bunyi tanwin murni keluar di ujung lidah tanpa sengau hidung.",
    tindakanPenguji: "Jika dibaca berdengung tap KS (▲) [-2 poin]."
  },
  {
    id: 'izhar_6',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Tanwin bertemu Hamzah (ء)",
    namaAyat: "QS. Al-Ikhlas : 4",
    ayatArab: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    kataKunci: "كُفُوًا أَحَدٌ (Tanwin bertemu ء)",
    fokus: "Izhar Halqi: Tanwin fathah bertemu Hamzah pada 'Kufuwan Ahad'. Dibaca tegas, jelas dan lepas tanpa jeda putus.",
    tindakanPenguji: "Jika dibaca ragu atau berdengung tap KR (▲) [-1 poin]."
  },
  {
    id: 'izhar_7',
    kategori: 'izhar',
    kategoriLabel: 'Izhar Halqi',
    subKategori: "Tanwin bertemu Ghain (غ)",
    namaAyat: "QS. At-Tin : 6",
    ayatArab: "فَلَهُمْ أَجْرٌ غَيْرُ مَمْنُونٍ",
    kataKunci: "أَجْرٌ غَيْرُ (Tanwin bertemu غ)",
    fokus: "Izhar Halqi: Tanwin dhommah bertemu Ghain (غ) pada 'Ajrun Ghayru'. Bunyi nun tanwin jelas dan huruf Ghain tidak memantul.",
    tindakanPenguji: "Jika tanwin berdengung atau Ghain memantul tap KS (▲) [-2 poin]."
  },

  // ── 2. IDGHAM BIGHUNNAH ──
  {
    id: 'idgham_bi_1',
    kategori: 'idgham_bighunnah',
    kategoriLabel: 'Idgham Bighunnah',
    subKategori: "Nun Sukun bertemu Ya' (ي) & Tanwin bertemu Ya' (ي)",
    namaAyat: "QS. Al-Zalzalah : 7",
    ayatArab: "فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ",
    kataKunci: "فَمَن يَعْمَلْ & خَيْرًا يَرَهُ",
    fokus: "Idgham Bighunnah: Melebur bunyi nun/tanwin ke huruf Ya' disertai dengung (ghunnah) 2 harakat sempurna.",
    tindakanPenguji: "Jika tidak ada dengung atau kurang dari 2 ketukan tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bi_2',
    kategori: 'idgham_bighunnah',
    kategoriLabel: 'Idgham Bighunnah',
    subKategori: "Tanwin bertemu Wawu (و)",
    namaAyat: "QS. Al-Lahab : 1",
    ayatArab: "تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ",
    kataKunci: "لَهَبٍ وَتَبَّ (Tanwin bertemu و)",
    fokus: "Idgham Bighunnah: Tanwin kasrah melebur masuk ke huruf Wawu pada 'Lahabiw-watabb' dengan dengung 2 harakat.",
    tindakanPenguji: "Jika dibaca putus 'Lahabin-watabb' (seperti izhar) tap KB (▲) [-3 poin]."
  },
  {
    id: 'idgham_bi_3',
    kategori: 'idgham_bighunnah',
    kategoriLabel: 'Idgham Bighunnah',
    subKategori: "Tanwin bertemu Mim (م) & Nun Sukun bertemu Mim (م)",
    namaAyat: "QS. Al-Masad : 5",
    ayatArab: "فِي جِيدِهَا حَبْلٌ مِّن مَّسَدٍ",
    kataKunci: "حَبْلٌ مِّن & مِّن مَّسَدٍ",
    fokus: "Idgham Bighunnah ganda: 'Hab-lum-mim-masad'. Nun & tanwin melebur ke Mim bertasydid dengan ghunnah 2 harakat.",
    tindakanPenguji: "Jika dengung ghunnah terburu-buru (< 2 harakat) tap KR (▲) [-1 poin]."
  },
  {
    id: 'idgham_bi_4',
    kategori: 'idgham_bighunnah',
    kategoriLabel: 'Idgham Bighunnah',
    subKategori: "Tanwin bertemu Wawu (و)",
    namaAyat: "QS. Al-Humazah : 2",
    ayatArab: "الَّذِي جَمَعَ مَالًا وَعَدَّدَهُ",
    kataKunci: "مَالًا وَعَدَّدَهُ (Tanwin bertemu و)",
    fokus: "Idgham Bighunnah: 'Maalaw-wa'addadah'. Suara tanwin melebur ke Wawu dengan rongga hidung bergetar 2 harakat.",
    tindakanPenguji: "Jika dibaca tanpa dengung langsung lewat tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bi_5',
    kategori: 'idgham_bighunnah',
    kategoriLabel: 'Idgham Bighunnah',
    subKategori: "Tanwin bertemu Mim (م)",
    namaAyat: "QS. Al-Qadr : 3",
    ayatArab: "لَيْلَةُ الْقَدْرِ خَيْرٌ مِّنْ أَلْفِ شَهْرٍ",
    kataKunci: "خَيْرٌ مِّنْ (Tanwin bertemu م)",
    fokus: "Idgham Bighunnah: 'Khayrum-min'. Tanwin dhommah masuk ke Mim bertasydid disertai dengung 2 harakat.",
    tindakanPenguji: "Jika tidak ada dengung tap KS (▲) [-2 poin]."
  },

  // ── 3. IDGHAM BILAGHUNNAH ──
  {
    id: 'idgham_bila_1',
    kategori: 'idgham_bilaghunnah',
    kategoriLabel: 'Idgham Bilaghunnah',
    subKategori: "Nun Sukun bertemu Lam (ل)",
    namaAyat: "QS. Al-Ikhlas : 4",
    ayatArab: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
    kataKunci: "يَكُن لَّهُ (Nun Sukun bertemu ل)",
    fokus: "Idgham Bilaghunnah: 'Yakun-lahu' dibaca 'Yakul-lahu'. Nun melebur total ke Lam TANPA DENGUNG sedikitpun.",
    tindakanPenguji: "Jika ada dengung hidung sengau tertahan tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bila_2',
    kategori: 'idgham_bilaghunnah',
    kategoriLabel: 'Idgham Bilaghunnah',
    subKategori: "Tanwin bertemu Lam (ل) berturut-turut",
    namaAyat: "QS. Al-Humazah : 1",
    ayatArab: "وَيْلٌ لِّكُلِّ هُمَزَةٍ لُّمَزَةٍ",
    kataKunci: "وَيْلٌ لِّكُلِّ & هُمَزَةٍ لُّمَزَةٍ",
    fokus: "Idgham Bilaghunnah: 'Waylul-likulli humazatil-lumazah'. Tanwin melebur ke Lam bersih tanpa dengung.",
    tindakanPenguji: "Jika terdengar dengung sengau pada salah satu lam tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bila_3',
    kategori: 'idgham_bilaghunnah',
    kategoriLabel: 'Idgham Bilaghunnah',
    subKategori: "Tanwin bertemu Lam (ل)",
    namaAyat: "QS. Al-Balad : 6",
    ayatArab: "يَقُولُ أَهْلَكْتُ مَالًا لُّبَدًا",
    kataKunci: "مَالًا لُّبَدًا (Tanwin bertemu ل)",
    fokus: "Idgham Bilaghunnah: 'Maalal-lubadaa'. Tanwin fathah masuk ke Lam bertasydid seketika tanpa ditahan.",
    tindakanPenguji: "Jika ditahan lama seperti bighunnah tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bila_4',
    kategori: 'idgham_bilaghunnah',
    kategoriLabel: 'Idgham Bilaghunnah',
    subKategori: "Tanwin bertemu Ra' (ر)",
    namaAyat: "QS. Al-Qari'ah : 7",
    ayatArab: "فَهُوَ فِي عِيشَةٍ رَّاضِيَةٍ",
    kataKunci: "عِيشَةٍ رَّاضِيَةٍ (Tanwin bertemu ر)",
    fokus: "Idgham Bilaghunnah: '‘Iisyatir-raadhiyah'. Tanwin kasrah melebur utuh masuk ke Ra' tanpa dengung.",
    tindakanPenguji: "Jika sengau hidung ikut terbawa tap KS (▲) [-2 poin]."
  },
  {
    id: 'idgham_bila_5',
    kategori: 'idgham_bilaghunnah',
    kategoriLabel: 'Idgham Bilaghunnah',
    subKategori: "Tanwin bertemu Lam (ل)",
    namaAyat: "QS. Al-Adiyat : 11",
    ayatArab: "إِنَّ رَبَّهُم بِهِمْ يَوْمَئِذٍ لَّخَبِيرٌ",
    kataKunci: "يَوْمَئِذٍ لَّخَبِيرٌ (Tanwin bertemu ل)",
    fokus: "Idgham Bilaghunnah: 'Yawma'idzil-lakhabiir'. Melebur ke Lam dengan cepat dan bersih tanpa dengung.",
    tindakanPenguji: "Jika dibaca berdengung tap KS (▲) [-2 poin]."
  },

  // ── 4. IQLAB ──
  {
    id: 'iqlab_1',
    kategori: 'iqlab',
    kategoriLabel: 'Iqlab',
    subKategori: "Nun Sukun bertemu Ba' (ب)",
    namaAyat: "QS. Al-Humazah : 4",
    ayatArab: "كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ",
    kataKunci: "لَيُنبَذَنَّ (Nun Sukun bertemu ب)",
    fokus: "Iqlab: Nun sukun dibalik menjadi Mim samar berdengung 2 harakat ('Layumbadzanna') dengan bibir rapat wajar.",
    tindakanPenguji: "Jika dibaca 'Layunbadzanna' tanpa diganti mim tap KB (▲) [-3 poin]."
  },
  {
    id: 'iqlab_2',
    kategori: 'iqlab',
    kategoriLabel: 'Iqlab',
    subKategori: "Tanwin bertemu Ba' (ب)",
    namaAyat: "QS. Al-Balad : 2",
    ayatArab: "وَأَنتَ حِلٌّ بِهَٰذَا الْبَلَدِ",
    kataKunci: "حِلٌّ بِهَٰذَا (Tanwin bertemu ب)",
    fokus: "Iqlab: 'Hillum-bihaadzaa'. Tanwin dhommah ditukar menjadi suara mim dengan dengung ghunnah 2 harakat.",
    tindakanPenguji: "Jika bibir ditekan terlalu keras/kaku tap KR (▲) [-1 poin]."
  },
  {
    id: 'iqlab_3',
    kategori: 'iqlab',
    kategoriLabel: 'Iqlab',
    subKategori: "Tanwin bertemu Ba' (ب)",
    namaAyat: "QS. Al-Alaq : 15",
    ayatArab: "كَلَّا لَئِن لَّمْ يَنتَهِ لَنَسْفَعًا بِالنَّاصِيَةِ",
    kataKunci: "لَنَسْفَعًا بِالنَّاصِيَةِ (Tanwin bertemu ب)",
    fokus: "Iqlab: 'Lanasfa'am-bin-naasiyah'. Suara tanwin fathah berganti menjadi mim berdengung sebelum huruf Ba'.",
    tindakanPenguji: "Jika dibaca 'Lanasfa'an-bin-naasiyah' tap KS (▲) [-2 poin]."
  },
  {
    id: 'iqlab_4',
    kategori: 'iqlab',
    kategoriLabel: 'Iqlab',
    subKategori: "Nun Sukun bertemu Ba' (ب)",
    namaAyat: "QS. At-Tariq : 7",
    ayatArab: "يَخْرُجُ مِن بَيْنِ الصُّلْبِ وَالتَّرَائِبِ",
    kataKunci: "مِن بَيْنِ (Nun Sukun bertemu ب)",
    fokus: "Iqlab: 'Mim-bayni'. Nun sukun ditukar menjadi suara mim berdengung 2 harakat penuh.",
    tindakanPenguji: "Jika tidak ada dengung tap KS (▲) [-2 poin]."
  },

  // ── 5. IKHFA' HAQIQI ──
  {
    id: 'ikhfa_1',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Nun Sukun bertemu Syin (ش)",
    namaAyat: "QS. Al-Falaq : 2",
    ayatArab: "مِن شَرِّ مَا خَلَقَ",
    kataKunci: "مِن شَرِّ (Nun Sukun bertemu ش)",
    fokus: "Ikhfa' Haqiqi: 'Min-syarri'. Nun disamarkan mendekati huruf Syin disertai dengung (ghunnah) 2 harakat.",
    tindakanPenguji: "Jika dibaca jelas 'Min-syarri' (seperti izhar) tap KS (▲) [-2 poin]."
  },
  {
    id: 'ikhfa_2',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Nun Sukun bertemu Ta' (ت)",
    namaAyat: "QS. Al-Kafirun : 3",
    ayatArab: "وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ",
    kataKunci: "أَنتُمْ (Nun Sukun bertemu ت)",
    fokus: "Ikhfa' Haqiqi: 'Antum'. Nun disamarkan sambil lidah bersiap di makhraj Ta' dengan dengung 2 harakat.",
    tindakanPenguji: "Jika dibaca 'An-tum' jelas tanpa samar tap KS (▲) [-2 poin]."
  },
  {
    id: 'ikhfa_3',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Nun Sukun bertemu Syin (ش)",
    namaAyat: "QS. An-Nas : 4",
    ayatArab: "مِن شَرِّ الْوَسْوَاسِ الْخَنَّاسِ",
    kataKunci: "مِن شَرِّ (Nun Sukun bertemu ش)",
    fokus: "Ikhfa' Haqiqi: 'Min-syarril-waswaas'. Menyamarkan bunyi nun ke makhraj Syin dengan aliran udara hidung 2 harakat.",
    tindakanPenguji: "Jika dengung kurang dari 2 ketukan tap KR (▲) [-1 poin]."
  },
  {
    id: 'ikhfa_4',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Nun Sukun bertemu Kaf (ك)",
    namaAyat: "QS. Al-Insyirah : 2",
    ayatArab: "وَوَضَعْنَا عَنكَ وِزْرَكَ",
    kataKunci: "عَنكَ (Nun Sukun bertemu ك)",
    fokus: "Ikhfa' Haqiqi: '‘Anka'. Nun disamarkan di pangkal lidah dekat anak tekak dengan dengung halus.",
    tindakanPenguji: "Jika dibaca 'An-ka' putus tap KS (▲) [-2 poin]."
  },
  {
    id: 'ikhfa_5',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Nun Sukun bertemu Sin (س)",
    namaAyat: "QS. At-Tin : 4",
    ayatArab: "لَقَدْ خَلَقْنَا الْإِنسَانَ فِي أَحْسَنِ تَقْوِيمٍ",
    kataKunci: "الْإِنسَانَ (Nun Sukun bertemu س)",
    fokus: "Ikhfa' Haqiqi: 'Al-Insaana'. Suara nun samar mengalir ke makhraj Sin dengan dengung 2 harakat.",
    tindakanPenguji: "Jika dibaca terang 'In-saan' tap KS (▲) [-2 poin]."
  },
  {
    id: 'ikhfa_6',
    kategori: 'ikhfa',
    kategoriLabel: "Ikhfa' Haqiqi",
    subKategori: "Tanwin bertemu Fa' (ف) & Tanwin bertemu Dzal (ذ)",
    namaAyat: "QS. Al-Balad : 14",
    ayatArab: "أَوْ إِطْعَامٌ فِي يَوْمٍ ذِي مَسْغَبَةٍ",
    kataKunci: "إِطْعَامٌ فِي & يَوْمٍ ذِي",
    fokus: "Ikhfa' Haqiqi ganda: Tanwin bertemu Fa' (bibir bawah gigi atas) dan Tanwin bertemu Dzal (ujung lidah).",
    tindakanPenguji: "Jika salah satu tidak berdengung 2 harakat tap KS (▲) [-2 poin]."
  },

  // ── 6. HUKUM MIM SUKUN ──
  {
    id: 'mim_1',
    kategori: 'mim_sukun',
    kategoriLabel: 'Hukum Mim Sukun',
    subKategori: "Ikhfa' Syafawi (Mim Sukun bertemu Ba)",
    namaAyat: "QS. Al-Fil : 4",
    ayatArab: "تَرْمِيهِم بِحِجَارَةٍ مِّن سِجِّيلٍ",
    kataKunci: "تَرْمِيهِم بِحِجَارَةٍ (Mim Sukun bertemu ب)",
    fokus: "Ikhfa' Syafawi: 'Tarmiihim-bi-hijaarah'. Mim sukun disamarkan pada dua bibir dengan dengung 2 harakat.",
    tindakanPenguji: "Jika dibaca terputus jelas tanpa dengung tap KS (▲) [-2 poin]."
  },
  {
    id: 'mim_2',
    kategori: 'mim_sukun',
    kategoriLabel: 'Hukum Mim Sukun',
    subKategori: "Idgham Mimi / Mutamatsilain (Mim bertemu Mim)",
    namaAyat: "QS. Quraisy : 4",
    ayatArab: "الَّذِي أَطْعَمَهُم مِّن جُوعٍ",
    kataKunci: "أَطْعَمَهُم مِّن (Mim Sukun bertemu م)",
    fokus: "Idgham Mimi: 'Ath'amahum-min'. Mim sukun melebur masuk ke Mim bertasydid disertai dengung 2 harakat.",
    tindakanPenguji: "Jika dengung kurang dari 2 ketukan tap KR (▲) [-1 poin]."
  },
  {
    id: 'mim_3',
    kategori: 'mim_sukun',
    kategoriLabel: 'Hukum Mim Sukun',
    subKategori: "Izhar Syafawi (Mim Sukun bertemu Ta)",
    namaAyat: "QS. Al-Fil : 1",
    ayatArab: "أَلَمْ تَرَ كَيْفَ فَعَلَ رَبُّكَ بِأَصْحَابِ الْفِيلِ",
    kataKunci: "أَلَمْ تَرَ (Mim Sukun bertemu ت)",
    fokus: "Izhar Syafawi: 'Alam tara'. Mim sukun dibaca jelas di bibir tanpa ada dengung sedikitpun.",
    tindakanPenguji: "Jika bibir ditahan mendengung tap KS (▲) [-2 poin]."
  },
  {
    id: 'mim_4',
    kategori: 'mim_sukun',
    kategoriLabel: 'Hukum Mim Sukun',
    subKategori: "Izhar Syafawi (Mim Sukun bertemu 'Ain & Sin)",
    namaAyat: "QS. Al-Ma'un : 5",
    ayatArab: "الَّذِينَ هُمْ عَن صَلَاتِهِمْ سَاهُونَ",
    kataKunci: "هُمْ عَن & صَلَاتِهِمْ سَاهُونَ",
    fokus: "Izhar Syafawi: 'Hum 'an' dan 'Shalaatihim saahuun'. Mim sukun ditutup jelas dan langsung dilepas tanpa dengung.",
    tindakanPenguji: "Jika terdengar dengung tertahan pada mim tap KS (▲) [-2 poin]."
  },

  // ── 7. QALQALAH ──
  {
    id: 'qalqalah_1',
    kategori: 'qalqalah',
    kategoriLabel: 'Qalqalah',
    subKategori: "Qalqalah Kubra (Dal di akhir waqaf)",
    namaAyat: "QS. Al-Ikhlas : 1",
    ayatArab: "قُلْ هُوَ اللَّهُ أَحَدٌ",
    kataKunci: "أَحَدٌ (Waqaf pada Dal)",
    fokus: "Qalqalah Kubra: Memantulkan huruf Dal sukun di akhir waqaf secara tebal, jelas, dan memantul mantap.",
    tindakanPenguji: "Jika pantulan lemah atau tidak memantul tap KS (▲) [-2 poin]."
  },
  {
    id: 'qalqalah_2',
    kategori: 'qalqalah',
    kategoriLabel: 'Qalqalah',
    subKategori: "Qalqalah Kubra (Qaf di akhir waqaf)",
    namaAyat: "QS. Al-Falaq : 1",
    ayatArab: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ",
    kataKunci: "الْفَلَقِ (Waqaf pada Qaf)",
    fokus: "Qalqalah Kubra: Memantulkan huruf Qaf sukun di akhir waqaf dengan pantulan tebal (mufakhkhamah).",
    tindakanPenguji: "Jika pantulan terdengar seperti huruf Kaf (k) tap KB (▲) [-3 poin]."
  },
  {
    id: 'qalqalah_3',
    kategori: 'qalqalah',
    kategoriLabel: 'Qalqalah',
    subKategori: "Qalqalah Sugra (Dal sukun di tengah kata)",
    namaAyat: "QS. Al-Qadr : 1",
    ayatArab: "إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ",
    kataKunci: "الْقَدْرِ (Dal Sukun di tengah)",
    fokus: "Qalqalah Sugra: Memantulkan huruf Dal sukun di tengah kata 'Al-Qadr' secara ringan dan mengalir cepat.",
    tindakanPenguji: "Jika pantulan ditekan berlebihan atau tidak memantul tap KR (▲) [-1 poin]."
  },
  {
    id: 'qalqalah_4',
    kategori: 'qalqalah',
    kategoriLabel: 'Qalqalah',
    subKategori: "Qalqalah Sugra (Ba' sukun di tengah kata)",
    namaAyat: "QS. Al-Adiyat : 1",
    ayatArab: "وَالْعَادِيَاتِ ضَبْحًا",
    kataKunci: "ضَبْحًا (Ba' Sukun di tengah)",
    fokus: "Qalqalah Sugra: Pantulan ringan pada huruf Ba' sukun kata 'Dhab-han' dengan menutup dua bibir lalu melepaskannya.",
    tindakanPenguji: "Jika pantulan tertelan hilang tap KS (▲) [-2 poin]."
  },

  // ── 8. MAKHARIJUL HURUF (AL-HALQ) ──
  {
    id: 'makhraj_1',
    kategori: 'makhraj',
    kategoriLabel: 'Makharijul Huruf',
    subKategori: "Wasthul Halq (Huruf Ha' ح dan 'Ain ع)",
    namaAyat: "QS. Al-Fatihah : 2",
    ayatArab: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    kataKunci: "الْحَمْدُ & الْعَالَمِينَ",
    fokus: "Wasthul Halq: Membedakan huruf Ha' (ح) bersih pada 'Al-Hamdu' dan huruf 'Ain (ع) murni tanpa sengau pada 'Al-'Aalamiin'.",
    tindakanPenguji: "Jika ح mendesah jadi هـ tap KB (▲). Jika ع sengau bindeng tap KS (▲)."
  },
  {
    id: 'makhraj_2',
    kategori: 'makhraj',
    kategoriLabel: 'Makharijul Huruf',
    subKategori: "Wasthul Halq (Ain ع bersambung)",
    namaAyat: "QS. Al-Fatihah : 5",
    ayatArab: "إِيَّاكَ نَعْبُدُ وَإِيَّاكَ نَسْتَعِينُ",
    kataKunci: "نَعْبُدُ & نَسْتَعِينُ",
    fokus: "Wasthul Halq: Katup epiglotis tengah leher pada 'Na'budu' dan 'Nasta'iin'. Suara tidak boleh lolos ke hidung.",
    tindakanPenguji: "Jika huruf 'Ain hilang atau sengau hidung tap KS (▲) [-2 poin]."
  },
  {
    id: 'makhraj_3',
    kategori: 'makhraj',
    kategoriLabel: 'Makharijul Huruf',
    subKategori: "Adnal Halq (Ghain غ dan Kha' خ)",
    namaAyat: "QS. Al-Fatihah : 7",
    ayatArab: "غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ",
    kataKunci: "غَيْرِ & الْمَغْضُوبِ",
    fokus: "Adnal Halq: Ujung tenggorokan atas dekat anak tekak pada 'Ghayri' dan 'Al-Maghdhuub'. Mengalir tanpa pantulan.",
    tindakanPenguji: "Jika Ghain dibaca memantul (qalqalah) tap KS (▲) [-2 poin]."
  },

  // ── 9. HUKUM MAD ──
  {
    id: 'mad_1',
    kategori: 'mad',
    kategoriLabel: 'Hukum Mad',
    subKategori: "Mad Wajib Muttashil (4–5 Harakat)",
    namaAyat: "QS. An-Nasr : 1",
    ayatArab: "إِذَا جَاءَ نَصْرُ اللَّهِ وَالْفَتْحُ",
    kataKunci: "جَاءَ (Mad bertemu Hamzah 1 kata)",
    fokus: "Mad Wajib Muttashil: Huruf mad bertemu Hamzah dalam 1 kata pada 'Jaa'a'. Wajib dibaca panjang 4–5 harakat.",
    tindakanPenguji: "Jika hanya dibaca 2 harakat (seperti mad thabi'i) tap KS (▲) [-2 poin]."
  },
  {
    id: 'mad_2',
    kategori: 'mad',
    kategoriLabel: 'Hukum Mad',
    subKategori: "Mad Jaiz Munfashil (4–5 Harakat)",
    namaAyat: "QS. Al-Kafirun : 2",
    ayatArab: "لَا أَعْبُدُ مَا تَعْبُدُونَ",
    kataKunci: "لَا أَعْبُدُ (Mad bertemu Hamzah lain kata)",
    fokus: "Mad Jaiz Munfashil: Huruf mad pada 'Laa' bertemu Hamzah pada 'A'budu' di lain kata. Panjang 4–5 harakat.",
    tindakanPenguji: "Jika dibaca terlalu pendek (< 4 harakat) tanpa konsistensi tap KR (▲) [-1 poin]."
  },
  {
    id: 'mad_3',
    kategori: 'mad',
    kategoriLabel: 'Hukum Mad',
    subKategori: "Mad Lazim Kalimi Mutsaqqal (6 Harakat)",
    namaAyat: "QS. Al-Fatihah : 7",
    ayatArab: "صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ",
    kataKunci: "وَلَا الضَّالِّينَ (Mad bertemu Tasydid)",
    fokus: "Mad Lazim Mutsaqqal: 'Dhaallliin'. Wajib dipanjangkan 6 harakat penuh lalu ditekan (nabr) masuk ke Lam bertasydid.",
    tindakanPenguji: "Jika panjang kurang dari 6 harakat atau tidak ditekan ke tasydid tap KS (▲) [-2 poin]."
  },
  {
    id: 'mad_4',
    kategori: 'mad',
    kategoriLabel: 'Hukum Mad',
    subKategori: "Mad 'Aridh Lissukun (2, 4, atau 6 Harakat)",
    namaAyat: "QS. Al-Fatihah : 2",
    ayatArab: "الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ",
    kataKunci: "الْعَالَمِينَ (Mad di akhir waqaf)",
    fokus: "Mad 'Aridh Lissukun: 'Al-'Aalamiin' di akhir waqaf. Konsisten 2, 4, atau 6 harakat sempurna.",
    tindakanPenguji: "Jika dibaca terlalu pendek terburu-buru (< 2 harakat) tap KR (▲) [-1 poin]."
  }
];

// ─── PAKET BUNDLE CONTOH AYAT LENGKAP SEKALI KLIK ──────────────────────────
export const TAJWID_VERSE_BUNDLES: TajwidVerseBundle[] = [
  {
    id: 'bundle_nun_lengkap',
    judul: "Paket Lengkap: Nun Sukun & Tanwin",
    deskripsi: "Kombinasi 6 ayat: Izhar Halqi, Idgham Bighunnah, Idgham Bilaghunnah, Iqlab, dan Ikhfa'.",
    badge: "Paling Populer",
    ayatList: [
      {
        namaAyat: "QS. Al-Kautsar : 2 (Izhar Halqi)",
        ayatArab: "فَصَلِّ لِرَبِّكَ وَانْحَرْ",
        fokus: "Izhar Halqi: Nun Sukun bertemu Ha' (ح) pada kata 'Wan-har'. Wajib dibaca jelas tanpa dengung.",
        tindakanPenguji: "Jika dibaca berdengung sengau tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Qadr : 5 (Izhar Halqi)",
        ayatArab: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ",
        fokus: "Izhar Halqi: Tanwin Dhommah bertemu Ha' (هـ) pada 'Salaamun Hiya'. Bunyi tanwin jelas dan tegas.",
        tindakanPenguji: "Jika tanwin dibaca berdengung tap KR (▲) [-1 poin]."
      },
      {
        namaAyat: "QS. Al-Zalzalah : 7 (Idgham Bighunnah)",
        ayatArab: "فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ",
        fokus: "Idgham Bighunnah: Nun sukun bertemu Ya' dan Tanwin bertemu Ya'. Dengung (ghunnah) 2 harakat penuh.",
        tindakanPenguji: "Jika Idgham Bighunnah tidak ditahan 2 harakat tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Ikhlas : 4 (Idgham Bilaghunnah)",
        ayatArab: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
        fokus: "Idgham Bilaghunnah: 'Yakun-lahu' dibaca 'Yakul-lahu'. Nun melebur total ke Lam TANPA DENGUNG.",
        tindakanPenguji: "Jika bunyi nun masih terdengar atau ada sengau tertahan tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Humazah : 4 (Iqlab)",
        ayatArab: "كَلَّا ۖ لَيُنبَذَنَّ فِي الْحُطَمَةِ",
        fokus: "Iqlab: Nun sukun dibalik menjadi Mim lembut berdengung 2 harakat ('Layumbadzanna').",
        tindakanPenguji: "Jika dibaca 'Layunbadzanna' tanpa ditukar mim tap KB (▲) [-3 poin]."
      },
      {
        namaAyat: "QS. Al-Falaq : 2 (Ikhfa' Haqiqi)",
        ayatArab: "مِن شَرِّ مَا خَلَقَ",
        fokus: "Ikhfa' Haqiqi: Nun sukun bertemu Syin (ش) pada kata 'Min Syarri'. Samar disertai dengung 2 harakat.",
        tindakanPenguji: "Jika dibaca jelas 'Min-syarri' (seperti izhar) tap KS (▲) [-2 poin]."
      }
    ]
  },
  {
    id: 'bundle_izhar_khusus',
    judul: "Paket Khusus: Izhar Halqi (Tenggorokan)",
    deskripsi: "5 ayat menguji huruf Izhar Halqi: Hamzah, Ha', 'Ain, Ha', Ghain, Kha'.",
    badge: "Fokus Izhar",
    ayatList: [
      {
        namaAyat: "QS. Al-Kautsar : 2 (Nun sukun bertemu Ha')",
        ayatArab: "فَصَلِّ لِرَبِّكَ وَانْحَرْ",
        fokus: "Izhar Halqi: Nun sukun bertemu Ha' (ح) pada 'Wan-har'. Jelas dan lepas tanpa sengau.",
        tindakanPenguji: "Jika terdengar dengung sengau tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Qadr : 5 (Tanwin bertemu Ha')",
        ayatArab: "سَلَامٌ هِيَ حَتَّىٰ مَطْلَعِ الْفَجْرِ",
        fokus: "Izhar Halqi: Tanwin bertemu Ha' (هـ) pada 'Salaamun Hiya'. Bunyi tanwin jelas.",
        tindakanPenguji: "Jika dibaca berdengung tap KR (▲) [-1 poin]."
      },
      {
        namaAyat: "QS. Al-Ghasyiyah : 5 (Nun bertemu 'Ain)",
        ayatArab: "تُسْقَىٰ مِنْ عَيْنٍ آنِيَةٍ",
        fokus: "Izhar Halqi ganda: 'Min 'Aynin' (bertemu 'Ain) dan 'Aynin Aaniyah' (bertemu Hamzah).",
        tindakanPenguji: "Jika sengau hidung ikut terbawa tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Quraisy : 4 (Nun sukun bertemu Kha')",
        ayatArab: "الَّذِي أَطْعَمَهُم مِّن جُوعٍ وَآمَنَهُم مِّنْ خَوْفٍ",
        fokus: "Izhar Halqi: Nun sukun bertemu Kha' pada 'Min Khawf'. Nun bersih tanpa sengau.",
        tindakanPenguji: "Jika disamarkan tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. At-Tin : 6 (Tanwin bertemu Ghain)",
        ayatArab: "فَلَهُمْ أَجْرٌ غَيْرُ مَمْنُونٍ",
        fokus: "Izhar Halqi: Tanwin bertemu Ghain pada 'Ajrun Ghayru'. Jelas tanpa pantulan pada Ghain.",
        tindakanPenguji: "Jika tanwin berdengung atau Ghain memantul tap KS (▲) [-2 poin]."
      }
    ]
  },
  {
    id: 'bundle_idgham_khusus',
    judul: "Paket Khusus: Idgham Bighunnah & Bilaghunnah",
    deskripsi: "5 ayat menguji lebur berdengung (ي, ن, م, و) vs lebur tanpa dengung (ل, ر).",
    badge: "Fokus Idgham",
    ayatList: [
      {
        namaAyat: "QS. Al-Zalzalah : 7 (Bighunnah bertemu Ya')",
        ayatArab: "فَمَن يَعْمَلْ مِثْقَالَ ذَرَّةٍ خَيْرًا يَرَهُ",
        fokus: "Idgham Bighunnah: Melebur ke huruf Ya' dengan dengung ghunnah 2 harakat.",
        tindakanPenguji: "Jika tidak ada dengung tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Lahab : 1 (Bighunnah bertemu Wawu)",
        ayatArab: "تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ",
        fokus: "Idgham Bighunnah: 'Lahabiw-watabb'. Melebur ke Wawu dengan dengung 2 harakat.",
        tindakanPenguji: "Jika dibaca terputus jelas tap KB (▲) [-3 poin]."
      },
      {
        namaAyat: "QS. Al-Masad : 5 (Bighunnah bertemu Mim)",
        ayatArab: "فِي جِيدِهَا حَبْلٌ مِّن مَّسَدٍ",
        fokus: "Idgham Bighunnah: 'Hab-lum-mim-masad'. Melebur ke Mim bertasydid dengan ghunnah penuh.",
        tindakanPenguji: "Jika dengung kurang dari 2 harakat tap KR (▲) [-1 poin]."
      },
      {
        namaAyat: "QS. Al-Ikhlas : 4 (Bilaghunnah bertemu Lam)",
        ayatArab: "وَلَمْ يَكُن لَّهُ كُفُوًا أَحَدٌ",
        fokus: "Idgham Bilaghunnah: 'Yakul-lahu'. Melebur ke Lam TANPA DENGUNG.",
        tindakanPenguji: "Jika ada dengung hidung tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Qari'ah : 7 (Bilaghunnah bertemu Ra')",
        ayatArab: "فَهُوَ فِي عِيشَةٍ رَّاضِيَةٍ",
        fokus: "Idgham Bilaghunnah: '‘Iisyatir-raadhiyah'. Melebur ke Ra' bersih tanpa dengung.",
        tindakanPenguji: "Jika sengau tertahan tap KS (▲) [-2 poin]."
      }
    ]
  },
  {
    id: 'bundle_ikhfa_khusus',
    judul: "Paket Khusus: Ikhfa' Haqiqi (Samar Dengung)",
    deskripsi: "5 ayat menguji kelembutan suara samar dan kesempurnaan ghunnah 2 harakat.",
    badge: "Fokus Ikhfa'",
    ayatList: [
      {
        namaAyat: "QS. Al-Falaq : 2 (Ikhfa' bertemu Syin)",
        ayatArab: "مِن شَرِّ مَا خَلَقَ",
        fokus: "Ikhfa' Haqiqi: Nun disamarkan mendekati Syin dengan dengung 2 harakat.",
        tindakanPenguji: "Jika dibaca jelas tanpa samar tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Kafirun : 3 (Ikhfa' bertemu Ta')",
        ayatArab: "وَلَا أَنتُمْ عَابِدُونَ مَا أَعْبُدُ",
        fokus: "Ikhfa' Haqiqi: 'Antum'. Nun disamarkan sambil lidah bersiap di makhraj Ta'.",
        tindakanPenguji: "Jika dibaca terang 'An-tum' tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Insyirah : 2 (Ikhfa' bertemu Kaf)",
        ayatArab: "وَوَضَعْنَا عَنكَ وِزْرَكَ",
        fokus: "Ikhfa' Haqiqi: '‘Anka'. Nun disamarkan di pangkal lidah dekat anak tekak.",
        tindakanPenguji: "Jika dibaca putus tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. At-Tin : 4 (Ikhfa' bertemu Sin)",
        ayatArab: "لَقَدْ خَلَقْنَا الْإِنسَانَ فِي أَحْسَنِ تَقْوِيمٍ",
        fokus: "Ikhfa' Haqiqi: 'Al-Insaana'. Mengalir ke makhraj Sin dengan dengung 2 harakat.",
        tindakanPenguji: "Jika dibaca terang izhar tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Balad : 14 (Ikhfa' bertemu Fa' & Dzal)",
        ayatArab: "أَوْ إِطْعَامٌ فِي يَوْمٍ ذِي مَسْغَبَةٍ",
        fokus: "Ikhfa' Haqiqi ganda: Tanwin bertemu Fa' dan Tanwin bertemu Dzal.",
        tindakanPenguji: "Jika tidak ada dengung tap KS (▲) [-2 poin]."
      }
    ]
  },
  {
    id: 'bundle_qalqalah_khusus',
    judul: "Paket Khusus: Qalqalah (Sugra & Kubra)",
    deskripsi: "5 ayat menguji pantulan huruf Qaf, Tha, Ba, Jim, Dal saat sukun di tengah (sugra) maupun di akhir waqaf (kubra).",
    badge: "Fokus Qalqalah",
    ayatList: [
      {
        namaAyat: "QS. Al-Ikhlas : 1 (Qalqalah Kubra pada Dal)",
        ayatArab: "قُلْ هُوَ اللَّهُ أَحَدٌ",
        fokus: "Qalqalah Kubra: Memantulkan huruf Dal sukun di akhir waqaf secara tebal dan mantap.",
        tindakanPenguji: "Jika tidak memantul tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Falaq : 1 (Qalqalah Kubra pada Qaf)",
        ayatArab: "قُلْ أَعُوذُ بِرَبِّ الْفَلَقِ",
        fokus: "Qalqalah Kubra: Memantulkan huruf Qaf sukun di akhir waqaf dengan suara tebal.",
        tindakanPenguji: "Jika terdengar seperti huruf Kaf (k) tap KB (▲) [-3 poin]."
      },
      {
        namaAyat: "QS. Al-Qadr : 1 (Qalqalah Sugra pada Dal)",
        ayatArab: "إِنَّا أَنزَلْنَاهُ فِي لَيْلَةِ الْقَدْرِ",
        fokus: "Qalqalah Sugra: Pantulan ringan pada huruf Dal sukun di tengah kata 'Al-Qadr'.",
        tindakanPenguji: "Jika ditekan berlebihan atau tidak memantul tap KR (▲) [-1 poin]."
      },
      {
        namaAyat: "QS. Al-Adiyat : 1 (Qalqalah Sugra pada Ba')",
        ayatArab: "وَالْعَادِيَاتِ ضَبْحًا",
        fokus: "Qalqalah Sugra: Pantulan ringan pada huruf Ba' sukun kata 'Dhab-han'.",
        tindakanPenguji: "Jika pantulan tertelan hilang tap KS (▲) [-2 poin]."
      },
      {
        namaAyat: "QS. Al-Lahab : 1 (Qalqalah Kubra pada Ba')",
        ayatArab: "تَبَّتْ يَدَا أَبِي لَهَبٍ وَتَبَّ",
        fokus: "Qalqalah Kubra bertasydid pada 'Wa tabb'. Ditekan sejenak lalu dipantulkan kuat.",
        tindakanPenguji: "Jika tidak ditekan tasydidnya tap KS (▲) [-2 poin]."
      }
    ]
  }
];

