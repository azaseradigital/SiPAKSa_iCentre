/**
 * Zadud Tilawah - Database Laboratorium 29 Huruf Hijaiyah
 * Berisi identitas makhraj, sifat, peringatan kesalahan, dan ragam contoh ayat otentik.
 */
window.ZT_LETTERS_DB = {
  "ا": {
    "char": "ا",
    "name": "Alif (أَلِف — مَدّ)",
    "makhrajPokok": "Al-Jauf (Rongga Terbuka Mulut & Tenggorokan)",
    "makhrajDetail": "Makhraj muqaddar (perkiraan tanpa titik sentuh) yang membentang di sepanjang rongga udara mulut dan tenggorokan saat membunyikan vokal panjang Fathah 2 harakat.",
    "sifat": ["Jahr (Nafas Tertahan)", "Rakhawah (Suara Mengalir Panjang)", "Istifal (Tipis Asal, Mengikuti Huruf Sebelumnya)", "Infitah (Terbuka)", "Ishmat (Tertahan)", "Khafa (Sifat Lemah/Samar)"],
    "tebalTipis": "Kondisional (Tebal jika didahului huruf tebal seperti 'قَالَ', Tipis jika didahului huruf tipis seperti 'كَانَ')",
    "vokal": "ـَ + ا ⬅️ 2 Harakat",
    "contoh": [
      { "kondisi": "Mad Thabi'i Tipis", "lafaz": "كَانَ", "ref": "QS. Al-Baqarah: 34" },
      { "kondisi": "Mad Thabi'i Tebal", "lafaz": "قَالَ", "ref": "QS. Al-Baqarah: 30" },
      { "kondisi": "Mad Thabi'i", "lafaz": "مَالِكِ", "ref": "QS. Al-Fatihah: 4" },
      { "kondisi": "Mad Jaiz Munfashil (4-5h)", "lafaz": "يَٰٓأَيُّهَا", "ref": "QS. Al-Baqarah: 21" },
      { "kondisi": "Mad Wajib Muttashil (4-5h)", "lafaz": "جَآءَ", ref: "QS. An-Nasr: 1" },
      { "kondisi": "Mad Lazim Kilmi (6h)", "lafaz": "ٱلضَّآلِّينَ", "ref": "QS. Al-Fatihah: 7" }
    ],
    "ayatLengkap": "قَالَ إِنِّيٓ أَعۡلَمُ مَا لَا تَعۡلَمُونَ (البقرة: ٣٠)",
    "kesalahanUmum": [
      "Mengeluarkan suara dari hidung (sengau) saat memanjangkan Alif.",
      "Menebalkan Alif setelah huruf tipis (misal 'نَار' dibaca seperti 'nor').",
      "Memendekkan Alif kurang dari 2 harakat atau menghentak suaranya di akhir."
    ]
  },

  "ء": {
    "char": "ء",
    "name": "Hamzah (هَمْزَة)",
    "makhrajPokok": "Al-Halq (Pangkal Tenggorokan)",
    "makhrajDetail": "Keluar dari pangkal tenggorokan terdalam (Aqshal Halq) dekat pita suara.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Syiddah (Suara Tertahan Kuat)",
      "Istifal (Tipis/Rendah)",
      "Infitah (Terbuka)",
      "Ishmat (Berat/Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "أَ — إِ — أُ — يَأْ",
    "contoh": [
      {
        "kondisi": "Fathah di awal",
        "lafaz": "أَمَرَ",
        "ref": "QS. Al-Baqarah: 67"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "إِبۡرَٰهِـۧمُ",
        "ref": "QS. Al-Baqarah: 124"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "أُوتُواْ",
        "ref": "QS. Al-Baqarah: 101"
      },
      {
        "kondisi": "Sukun di tengah (Syiddah)",
        "lafaz": "يَأۡكُلُونَ",
        "ref": "QS. Al-Baqarah: 174"
      },
      {
        "kondisi": "Sukun (Tertahan tanpa sengau)",
        "lafaz": "مُؤۡمِنِينَ",
        "ref": "QS. Al-Baqarah: 223"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "يَسۡتَهۡزِئُ",
        "ref": "QS. Al-Baqarah: 15"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَتَبَوَّأُ",
        "ref": "QS. Yusuf: 56"
      }
    ],
    "ayatLengkap": "ٱلَّذِينَ يُؤۡمِنُونَ بِٱلۡغَيۡبِ وَيُقِيمُونَ ٱلصَّلَوٰةَ (البقرة: ٣)",
    "kesalahanUmum": [
      "Mengendurkan makhraj saat sukun sehingga suara menjadi terombang-ambing atau samar (tashil tanpa hak).",
      "Menebalkan Hamzah saat bersanding dengan huruf tebal, seperti membaca 'أَصۡحَٰبَ' menjadi tebal.",
      "Membunyikan Hamzah seperti tercekik atau terlalu keras menekan pita suara."
    ]
  },
  "ب": {
    "char": "ب",
    "name": "Ba (بَاء)",
    "makhrajPokok": "Asy-Syafatain (Dua Bibir)",
    "makhrajDetail": "Merapatkan kedua bibir bagian dalam secara kuat dan sempurna.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Syiddah (Suara Kuat Tertahan)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Idzlaq (Lancar/Ringan)",
      "Qalqalah (Memantul saat Sukun)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "بَ — بِ — بُ — يَبْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "بَرَكَةٖ",
        "ref": "QS. Hud: 48"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "بِسۡمِ ٱللَّهِ",
        "ref": "QS. Al-Fatihah: 1"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "بُيُوتٗا",
        "ref": "QS. Al-Hijr: 82"
      },
      {
        "kondisi": "Qalqalah Sugra (Sukun Tengah)",
        "lafaz": "يَبۡسُطُ",
        "ref": "QS. Al-Baqarah: 245"
      },
      {
        "kondisi": "Qalqalah Sugra",
        "lafaz": "أَبۡصَٰرِهِمۡ",
        "ref": "QS. Al-Baqarah: 20"
      },
      {
        "kondisi": "Qalqalah Kubra (Waqaf)",
        "lafaz": "كَسَبَ",
        "ref": "QS. Al-Lahab: 2"
      },
      {
        "kondisi": "Qalqalah Akbar (Tasydid Waqaf)",
        "lafaz": "وَتَبَّ",
        "ref": "QS. Al-Lahab: 1"
      },
      {
        "kondisi": "Bertasydid Hidup",
        "lafaz": "رَبَّنَا",
        "ref": "QS. Al-Baqarah: 127"
      }
    ],
    "ayatLengkap": "سُبۡحَٰنَ ٱلَّذِي خَلَقَ ٱلۡأَزۡوَٰجَ كُلَّهَا (يس: ٣٦)",
    "kesalahanUmum": [
      "Membuka bibir terlalu cepat saat sukun sehingga pantulan qalqalah berharakat (misal berbunyi 'be' atau 'ba').",
      "Menebalkan Ba saat berdampingan dengan huruf isti'la, seperti pada kata 'بَاطِل'.",
      "Kurang merapatkan bibir sehingga suara Ba terdengar bocor atau mengalir angin."
    ]
  },
  "ت": {
    "char": "ت",
    "name": "Ta (تَاء)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah ditempelkan pada pangkal dua gigi seri bagian atas (pangkal gusi gigi depan).",
    "sifat": [
      "Hams (Nafas Mengalir Tipis)",
      "Syiddah (Suara Tertahan Dulu)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "تَ — تِ — تُ — يَتْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "تَابَ",
        "ref": "QS. Al-Baqarah: 37"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "تِجَٰرَةٗ",
        "ref": "QS. Al-Baqarah: 282"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "تُوبُوٓاْ",
        "ref": "QS. At-Tahrim: 8"
      },
      {
        "kondisi": "Sukun di tengah (Hams lembut)",
        "lafaz": "فِتۡنَةٞ",
        "ref": "QS. Al-Baqarah: 191"
      },
      {
        "kondisi": "Sukun (Syiddah lalu Hams)",
        "lafaz": "يَكۡتُبُونَ",
        "ref": "QS. Al-Baqarah: 79"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلصَّلَوٰتِ",
        "ref": "QS. Al-Baqarah: 238"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَتَوَفَّىٰكُم",
        "ref": "QS. As-Sajdah: 11"
      }
    ],
    "ayatLengkap": "إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ (الفاتحة: ٥)",
    "kesalahanUmum": [
      "Hams berlebihan sehingga terdengar suara desis 'ts' atau 'c' seperti bahasa sehari-hari.",
      "Menghilangkan sifat Hams sama sekali saat sukun sehingga tertahan kaku mirip huruf Dal/Tha.",
      "Menebalkan Ta saat bertemu huruf tebal, seperti membaca 'تَطۡهُرۡ' menjadi tebal."
    ]
  },
  "ث": {
    "char": "ث",
    "name": "Tsa (ثَاء)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah dikeluarkan sedikit menyentuh ujung dua gigi seri atas (Athrafuts-Tsanaya al-'Ulya).",
    "sifat": [
      "Hams (Nafas Mengalir)",
      "Rakhawah (Suara Mengalir Lentur)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "ثَ — ثِ — ثُ — يَثْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "ثَمَرَٰتٍ",
        "ref": "QS. Al-Baqarah: 22"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "ثِيَابَكَ",
        "ref": "QS. Al-Muddaththir: 4"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "ثُمَّ",
        "ref": "QS. Al-Baqarah: 29"
      },
      {
        "kondisi": "Sukun di tengah (Rakhawah)",
        "lafaz": "مَثَلُهُمۡ",
        "ref": "QS. Al-Baqarah: 17"
      },
      {
        "kondisi": "Sukun (Aliran lembut)",
        "lafaz": "ٱثۡنَتَا",
        "ref": "QS. Al-Baqarah: 60"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "حَيۡثُ",
        "ref": "QS. Al-Baqarah: 35"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "فَبَثَّ",
        "ref": "QS. Al-Baqarah: 164"
      }
    ],
    "ayatLengkap": "يَٰٓأَيُّهَا ٱلنَّاسُ ٱعۡبُدُواْ رَبَّكُمُ ٱلَّذِي خَلَقَكُمۡ وَٱلَّذِينَ مِن قَبۡلِكُمۡ لَعَلَّكُمۡ تَتَّقُونَ (البقرة: ٢١)",
    "kesalahanUmum": [
      "Mengucapkan seperti Sin (س) berdesis tajam di balik gigi.",
      "Menahan suara seperti Ta (ت) padahal Tsa wajib memiliki sifat Rakhawah (suara mengalir lembut).",
      "Mengeluarkan lidah terlalu panjang keluar mulut."
    ]
  },
  "ج": {
    "char": "ج",
    "name": "Jim (جِيم)",
    "makhrajPokok": "Al-Lisan (Tengah Lidah)",
    "makhrajDetail": "Tengah lidah (Wasathul Lisan) menempel kuat dan rapat ke langit-langit keras bagian atas.",
    "sifat": [
      "Jahr (Nafas Tertahan Total)",
      "Syiddah (Suara Tertahan Kuat)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Qalqalah (Memantul saat Sukun)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "جَ — جِ — جُ — يَجْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "جَنَّٰتٍ",
        "ref": "QS. Al-Baqarah: 25"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "جِهَادٗا",
        "ref": "QS. Al-Furqan: 52"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "جُمُعَةِ",
        "ref": "QS. Al-Jumu'ah: 9"
      },
      {
        "kondisi": "Qalqalah Sugra (Sukun Tengah)",
        "lafaz": "تَجۡرِي",
        "ref": "QS. Al-Baqarah: 25"
      },
      {
        "kondisi": "Qalqalah Sugra",
        "lafaz": "يَجۡعَلُونَ",
        "ref": "QS. Al-Baqarah: 19"
      },
      {
        "kondisi": "Qalqalah Kubra (Waqaf)",
        "lafaz": "ٱلۡبُرُوجِ",
        "ref": "QS. Al-Buruj: 1"
      },
      {
        "kondisi": "Qalqalah Kubra",
        "lafaz": "بَهِيجٍ",
        "ref": "QS. Al-Hajj: 5"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "ٱلۡحَجُّ",
        "ref": "QS. Al-Baqarah: 197"
      }
    ],
    "ayatLengkap": "جَزَآؤُهُمۡ عِندَ رَبِّهِمۡ جَنَّٰتُ عَدۡنٖ (البينة: ٨)",
    "kesalahanUmum": [
      "Mengalirkan nafas/desisan seperti huruf 'c' bahasa Indonesia atau 'sy'. Jim HARUS bersih tanpa hembusan nafas sama sekali (Jahr mutlak).",
      "Tidak menempelkan tengah lidah dengan rapat ke langit-langit keras.",
      "Menebalkan Jim saat bersanding dengan huruf isti'la."
    ]
  },
  "ح": {
    "char": "ح",
    "name": "Ha (حَاء)",
    "makhrajPokok": "Al-Halq (Tengah Tenggorokan)",
    "makhrajDetail": "Keluar dari tengah tenggorokan (Wasathul Halq) pada daerah katup epiglotis.",
    "sifat": [
      "Hams (Nafas Mengalir Bersih)",
      "Rakhawah (Suara Mengalir Lembut)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "حَ — حِ — حُ — يَحْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "حَمِيدٞ",
        "ref": "QS. Al-Baqarah: 267"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "حِكۡمَةٗ",
        "ref": "QS. Al-Baqarah: 269"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "حُدُودُ",
        "ref": "QS. Al-Baqarah: 187"
      },
      {
        "kondisi": "Sukun di tengah (Aliran Hams)",
        "lafaz": "ٱلۡحَمۡدُ",
        "ref": "QS. Al-Fatihah: 2"
      },
      {
        "kondisi": "Sukun (Suara lembut mengalir)",
        "lafaz": "يَحۡسَبُ",
        "ref": "QS. Al-Baqarah: 273"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلۡفَلَاحِ",
        "ref": "Azan / Mushaf"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "حَتَّىٰ",
        "ref": "QS. Al-Baqarah: 109"
      }
    ],
    "ayatLengkap": "ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ (الفاتحة: ٢)",
    "kesalahanUmum": [
      "Tertukar dengan Kha (خ) sehingga terdengar suara dengkuran kasar di pangkal tenggorokan.",
      "Tertukar dengan Ha (هـ) dada sehingga tidak terasa gesekan bersih di tengah tenggorokan.",
      "Menebalkan Ha saat berharakat fathah sebelum huruf tebal."
    ]
  },
  "خ": {
    "char": "خ",
    "name": "Kha (خَاء)",
    "makhrajPokok": "Al-Halq (Ujung Tenggorokan)",
    "makhrajDetail": "Ujung tenggorokan teratas (Adnal Halq) dekat perbatasan anak tekak (uvula).",
    "sifat": [
      "Hams (Nafas Mengalir)",
      "Rakhawah (Suara Mengalir Kasar/Serak)",
      "Isti'la (Pangkal Lidah Terangkat / Tebal)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Tebal di Seluruh Kondisi)",
    "vokal": "خَ — خِ — خُ — يَخْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Maksimal)",
        "lafaz": "خَٰلِدِينَ",
        "ref": "QS. Al-Baqarah: 25"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "خَلَقَكُمۡ",
        "ref": "QS. Al-Baqarah: 21"
      },
      {
        "kondisi": "Kasrah (Tebal Relatif / Nisbi)",
        "lafaz": "خِفَافٗا",
        "ref": "QS. At-Taubah: 41"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "خُذُواْ",
        "ref": "QS. Al-Baqarah: 63"
      },
      {
        "kondisi": "Sukun di tengah",
        "lafaz": "يَخۡشَىٰ",
        "ref": "QS. Al-Baqarah: 74"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلۡبَرۡزَخُ",
        "ref": "QS. Ar-Rahman: 20"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَخُرُّونَ",
        "ref": "QS. Al-Isra: 107"
      }
    ],
    "ayatLengkap": "خَتَمَ ٱللَّهُ عَلَىٰ قُلُوبِهِمۡ وَعَلَىٰ سَمۡعِهِمۡ (البقرة: ٧)",
    "kesalahanUmum": [
      "Membaca Kha tipis (istifal) seperti bunyi 'kh' biasa tanpa mengangkat pangkal lidah.",
      "Menghilangkan tebalnya saat berharakat kasrah (Kha kasrah tetap tebal nisbi, bukan tipis).",
      "Suara dengkurannya terlalu dalam atau berlebihan hingga menekan dada."
    ]
  },
  "د": {
    "char": "د",
    "name": "Dal (دَال)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah menempel pada pangkal gigi seri atas (se-makhraj dengan Ta dan Tha).",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Syiddah (Suara Tertahan Kuat)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Qalqalah (Memantul saat Sukun)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "دَ — دِ — دُ — يَدْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "دَرَجَٰتٍ",
        "ref": "QS. Al-Baqarah: 253"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "دِينِ ٱللَّهِ",
        "ref": "QS. An-Nasr: 2"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "دُعَآءٗ",
        "ref": "QS. Al-Baqarah: 171"
      },
      {
        "kondisi": "Qalqalah Sugra (Sukun Tengah)",
        "lafaz": "يَدۡعُونَ",
        "ref": "QS. Al-An'am: 52"
      },
      {
        "kondisi": "Qalqalah Sugra",
        "lafaz": "قَدۡ أَفۡلَحَ",
        "ref": "QS. Al-Mu'minun: 1"
      },
      {
        "kondisi": "Qalqalah Kubra (Waqaf)",
        "lafaz": "ٱلصَّمَدُ",
        "ref": "QS. Al-Ikhlas: 2"
      },
      {
        "kondisi": "Qalqalah Kubra",
        "lafaz": "أَحَدٌ",
        "ref": "QS. Al-Ikhlas: 1"
      },
      {
        "kondisi": "Qalqalah Akbar (Tasydid Waqaf)",
        "lafaz": "أَشَدَّ",
        "ref": "QS. Al-Baqarah: 165"
      }
    ],
    "ayatLengkap": "مَٰلِكِ يَوۡمِ ٱلدِّينِ (الفاتحة: ٤)",
    "kesalahanUmum": [
      "Mengalirkan hembusan nafas (hams) mirip huruf 'd' bahasa Inggris.",
      "Menebalkan Dal saat bertemu huruf isti'la, seperti pada kata 'صُدُورِ' atau 'ٱلضَّآلِّينَ'.",
      "Menahan pantulan saat waqaf sehingga qalqalah tidak terdengar jelas."
    ]
  },
  "ذ": {
    "char": "ذ",
    "name": "Dzal (ذَال)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah keluar sedikit menyentuh ujung dua gigi seri atas (se-makhraj dengan Tsa dan Zha).",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir Lentur)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "ذَ — ذِ — ذُ — يَذْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "ذَٰلِكَ",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "ذِكۡرٗا",
        "ref": "QS. Maryam: 2"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "ذُرِّيَّةٗ",
        "ref": "QS. Al-Baqarah: 124"
      },
      {
        "kondisi": "Sukun di tengah (Rakhawah mengalir)",
        "lafaz": "يَذۡهَبُ",
        "ref": "QS. Al-Baqarah: 20"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "إِذۡ قَالَ",
        "ref": "QS. Al-Baqarah: 30"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "نَبِذۡ",
        "ref": "QS. Al-Baqarah: 100"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "ٱلَّذِينَ",
        "ref": "QS. Al-Baqarah: 3"
      }
    ],
    "ayatLengkap": "وَإِذۡ قَالَ رَبُّكَ لِلۡمَلَٰٓئِكَةِ إِنِّي جَاعِلٞ فِي ٱلۡأَرۡضِ خَلِيفَةٗ (البقرة: ٣٠)",
    "kesalahanUmum": [
      "Tertukar dengan Zay (ز) dengan menekan gigi seri sehingga terdengar desis tajam.",
      "Tertukar dengan Dal (د) dengan memutus aliran suara.",
      "Menebalkan Dzal saat bersanding dengan huruf tebal."
    ]
  },
  "ر": {
    "char": "ر",
    "name": "Ra (رَاء)",
    "makhrajPokok": "Al-Lisan (Ujung Punggung Lidah)",
    "makhrajDetail": "Ujung lidah bagian punggung ditempelkan pada gusi atas, sedikit di bawah makhraj Nun.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Tawassuth/Bainiyyah (Suara Sedang)",
      "Istifal (Tipis Asal)",
      "Infitah (Terbuka)",
      "Idzlaq (Lancar)",
      "Inhiraf (Membelok)",
      "Takrir (Getaran Halus Terkontrol)"
    ],
    "tebalTipis": "Kondisional (Tafkhim saat Fathah/Dhammah, Tarqiq saat Kasrah)",
    "vokal": "رَ — رِ — رُ — يَرْ",
    "contoh": [
      {
        "kondisi": "Fathah (Tafkhim/Tebal)",
        "lafaz": "رَبَّنَا",
        "ref": "QS. Al-Baqarah: 127"
      },
      {
        "kondisi": "Kasrah (Tarqiq/Tipis)",
        "lafaz": "رِزۡقٗا",
        "ref": "QS. Al-Baqarah: 22"
      },
      {
        "kondisi": "Dhammah (Tebal)",
        "lafaz": "رُسُلٞ",
        "ref": "QS. Al-Baqarah: 253"
      },
      {
        "kondisi": "Sukun didahului Fathah (Tebal)",
        "lafaz": "مَرۡيَمَ",
        "ref": "QS. Al-Baqarah: 87"
      },
      {
        "kondisi": "Sukun didahului Kasrah Asli (Tipis)",
        "lafaz": "فِرۡعَوۡنَ",
        "ref": "QS. Al-Baqarah: 49"
      },
      {
        "kondisi": "Waqaf didahului Mad/Lin Fathah (Tebal)",
        "lafaz": "ٱلنَّارُ",
        "ref": "QS. Al-Baqarah: 24"
      },
      {
        "kondisi": "Waqaf didahului Ya Sukun (Selalu Tipis)",
        "lafaz": "قَدِيرٞ",
        "ref": "QS. Al-Baqarah: 20"
      },
      {
        "kondisi": "Bertasydid Fathah (Tebal)",
        "lafaz": "ٱلرَّحۡمَٰنِ",
        "ref": "QS. Al-Fatihah: 1"
      }
    ],
    "ayatLengkap": "ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ (الفاتحة: ٣)",
    "kesalahanUmum": [
      "Menggetarkan lidah secara berlebihan (takrir mubalaghah) hingga terdengar bergetar berkali-kali.",
      "Mengunci lidah total sehingga sifat getarannya hilang sama sekali dan terdengar sengau.",
      "Menebalkan Ra berharakat kasrah, atau menipiskan Ra sukun yang seharusnya tebal."
    ]
  },
  "ز": {
    "char": "ز",
    "name": "Zay (زَاي)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah diposisikan di atas gigi seri bawah sehingga suara mendesis keluar lewat celah dua gigi seri.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Shafir (Desisan Lebah Tajam)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "زَ — زِ — زُ — يَزْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "زَكَوٰةَ",
        "ref": "QS. Al-Baqarah: 43"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "زِينَةَ",
        "ref": "QS. Al-A'raf: 32"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "زُبُرٗا",
        "ref": "QS. Al-Mu'minun: 53"
      },
      {
        "kondisi": "Sukun di tengah (Shafir & Rakhawah)",
        "lafaz": "يَزۡدَادُوٓاْ",
        "ref": "QS. Ali 'Imran: 90"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "أَنزَلۡنَا",
        "ref": "QS. Al-Baqarah: 99"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلۡفَوۡزُ",
        "ref": "QS. Al-Baqarah: 200"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "عَزِيزٌ",
        "ref": "QS. Al-Baqarah: 129"
      }
    ],
    "ayatLengkap": "وَإِذَا ٱلنُّجُومُ ٱنكَدَرَتۡ (التكوير: ٢)",
    "kesalahanUmum": [
      "Mengalirkan nafas (hams) sehingga tertukar dengan Sin (س). Zay wajib Jahr (nafas tertahan, pita suara bergetar).",
      "Menebalkan Zay saat berdampingan dengan huruf isti'la.",
      "Menghilangkan desis tajam Shafir saat huruf dalam keadaan sukun."
    ]
  },
  "س": {
    "char": "س",
    "name": "Sin (سِين)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah di atas gigi seri bawah, menghasilkan desisan angin tajam (Shafir) yang mengalir bebas.",
    "sifat": [
      "Hams (Nafas Mengalir Deras)",
      "Rakhawah (Suara Mengalir Panjang)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Shafir (Desis Tajam)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "سَ — سِ — سُ — يَسْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "سَلَٰمٌ",
        "ref": "QS. Yasin: 58"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "سِرَاجٗا",
        "ref": "QS. Al-Ahzab: 46"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "سُجَّدٗا",
        "ref": "QS. Al-Baqarah: 58"
      },
      {
        "kondisi": "Sukun di tengah (Desis & Hams)",
        "lafaz": "يَسۡتَهۡزِئُ",
        "ref": "QS. Al-Baqarah: 15"
      },
      {
        "kondisi": "Sukun (Mizan Rakhawah)",
        "lafaz": "مَسۡجِدٖ",
        "ref": "QS. Al-Baqarah: 187"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلنَّاسِ",
        "ref": "QS. An-Nas: 1"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "ٱلسَّمَآءِ",
        "ref": "QS. Al-Baqarah: 19"
      }
    ],
    "ayatLengkap": "قُلۡ أَعُوذُ بِرَبِّ ٱلنَّاسِ (الناس: ١)",
    "kesalahanUmum": [
      "Menebalkan Sin menjadi Shad (ص) saat bertemu huruf tebal, seperti membaca 'يَسۡطُونَ' menjadi tebal.",
      "Mengubah Sin menjadi Syin (ش) karena penempatan lidah yang terlalu mundur.",
      "Menahan nafas saat sukun sehingga desis alaminya hilang."
    ]
  },
  "ش": {
    "char": "ش",
    "name": "Syin (شِين)",
    "makhrajPokok": "Al-Lisan (Tengah Lidah)",
    "makhrajDetail": "Tengah lidah terangkat ke langit-langit tanpa menempel rapat, membiarkan angin menyebar luas di rongga mulut.",
    "sifat": [
      "Hams (Nafas Mengalir)",
      "Rakhawah (Suara Mengalir)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Tafasysyi (Angin Menyebar Luas)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "شَ — شِ — شُ — يَشْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "شَٰكِرٗا",
        "ref": "QS. An-Nahl: 121"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "شِفَآءٞ",
        "ref": "QS. Yunus: 57"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "شُهَدَآءَ",
        "ref": "QS. Al-Baqarah: 23"
      },
      {
        "kondisi": "Sukun di tengah (Tafasysyi Sempurna)",
        "lafaz": "يَشۡتَرُونَ",
        "ref": "QS. Al-Baqarah: 41"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "يَخۡشَىٰ",
        "ref": "QS. Al-Baqarah: 74"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلۡعَرۡشِ",
        "ref": "QS. Al-Buruj: 15"
      },
      {
        "kondisi": "Bertasydid (Paling Sempurna)",
        "lafaz": "ٱلشَّمۡسُ",
        "ref": "QS. Asy-Syams: 1"
      }
    ],
    "ayatLengkap": "وَٱلشَّمۡسِ وَضُحَىٰهَا (الشمس: ١)",
    "kesalahanUmum": [
      "Memonyongkan kedua bibir saat mengucapkan Syin padahal makhrajnya murni di tengah lidah.",
      "Kurang menyebarkan hembusan angin (Tafasysyi) sehingga terdengar seperti huruf 's'.",
      "Menebalkan Syin sebelum huruf tebal."
    ]
  },
  "ص": {
    "char": "ص",
    "name": "Shad (صَاد)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah di atas gigi seri bawah, disertai pengangkatan pangkal lidah (Isti'la) dan pelengkungan lidah (Ithbaq).",
    "sifat": [
      "Hams (Nafas Mengalir)",
      "Rakhawah (Suara Mengalir)",
      "Isti'la (Pangkal Lidah Naik / Tebal)",
      "Ithbaq (Lidah Mengepung Langit-langit)",
      "Ishmat (Tertahan)",
      "Shafir (Desis Tebal)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Tingkat Ketebalan Sangat Tinggi karena Ithbaq)",
    "vokal": "صَ — صِ — صُ — يَصْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Maksimal)",
        "lafaz": "صَٰبِرِينَ",
        "ref": "QS. Al-Baqarah: 153"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "صِرَٰطَ",
        "ref": "QS. Al-Fatihah: 6"
      },
      {
        "kondisi": "Kasrah (Tetap Tebal Berdesis)",
        "lafaz": "صِرَاطٖ",
        "ref": "QS. Al-An'am: 153"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "صُدُورِ",
        "ref": "QS. An-Nas: 5"
      },
      {
        "kondisi": "Sukun di tengah (Ithbaq & Hams)",
        "lafaz": "يَصۡلَىٰ",
        "ref": "QS. Al-A'la: 12"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "بِٱلصَّبۡرِ",
        "ref": "QS. Al-'Ashr: 3"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "ٱلصَّٰٓفَّٰتِ",
        "ref": "QS. Ash-Shaffat: 1"
      }
    ],
    "ayatLengkap": "ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِيمَ (الفاتحة: ٦)",
    "kesalahanUmum": [
      "Memonyongkan kedua bibir ke depan saat melafalkan Shad fathah/sukun demi mengejar suara tebal.",
      "Menipiskan Shad kasrah hingga menjadi Sin biasa (صِ bukan سِ).",
      "Menghilangkan hembusan nafas (hams) saat melafalkan huruf Shad."
    ]
  },
  "ض": {
    "char": "ض",
    "name": "Dhad (ضَاد)",
    "makhrajPokok": "Al-Lisan (Tepi / Lambung Lidah)",
    "makhrajDetail": "Salah satu atau kedua tepi pangkal lidah dirapatkan dan ditekan kuat ke gigi geraham atas.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir)",
      "Isti'la (Pangkal Lidah Terangkat)",
      "Ithbaq (Lidah Mengepung Langit-langit)",
      "Ishmat (Tertahan)",
      "Istithalah (Memanjangnya Suara Sepanjang Geraham)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Sangat Tebal)",
    "vokal": "ضَ — ضِ — ضُ — يَضْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Puncak)",
        "lafaz": "ضَآلّٗا",
        "ref": "QS. Adh-Dhuha: 7"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "ضَرَبَ",
        "ref": "QS. Al-Baqarah: 26"
      },
      {
        "kondisi": "Kasrah (Tetap Tebal Ithbaq)",
        "lafaz": "ضِعَٰفٗا",
        "ref": "QS. An-Nisa: 9"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "ضُرِبَتۡ",
        "ref": "QS. Ali 'Imran: 112"
      },
      {
        "kondisi": "Sukun (Istithalah & Rakhawah)",
        "lafaz": "يَضۡرِبُونَ",
        "ref": "QS. Al-Muzzammil: 20"
      },
      {
        "kondisi": "Sukun di tengah",
        "lafaz": "مَغۡضُوبِ",
        "ref": "QS. Al-Fatihah: 7"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "ٱلۡأَرۡضِ",
        "ref": "QS. Al-Baqarah: 11"
      },
      {
        "kondisi": "Bertasydid 6 Harakat",
        "lafaz": "ٱلضَّآلِّينَ",
        "ref": "QS. Al-Fatihah: 7"
      }
    ],
    "ayatLengkap": "غَيۡرِ ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ وَلَا ٱلضَّآلِّينَ (الفاتحة: ٧)",
    "kesalahanUmum": [
      "Mengganti Dhad menjadi Zha (ظ) dengan mengeluarkan ujung lidah ke gigi seri depan.",
      "Mengganti Dhad menjadi Dal tebal atau Ta qalqalah saat sukun (padahal Dhad memiliki sifat Istithalah, bukan Qalqalah).",
      "Memutus suara secara kasar saat sukun padahal suaranya wajib mengalir lembut (Rakhawah)."
    ]
  },
  "ط": {
    "char": "ط",
    "name": "Tha (طَاء)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah menempel pada pangkal gigi seri atas dengan seluruh sifat kekuatan (huruf terkuat dalam hijaiyah).",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Syiddah (Suara Tertahan Sangat Kuat)",
      "Isti'la (Pangkal Lidah Terangkat)",
      "Ithbaq (Lidah Menempel Langit-langit)",
      "Ishmat (Tertahan)",
      "Qalqalah (Pantulan Paling Kuat & Tebal)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Huruf Paling Tebal dan Paling Kuat)",
    "vokal": "طَ — طِ — طُ — يَطْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Maksimal)",
        "lafaz": "طَالِبٞ",
        "ref": "QS. Al-Hajj: 73"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "طَبَقًا",
        "ref": "QS. Al-Insyiqaq: 19"
      },
      {
        "kondisi": "Kasrah (Tetap Sangat Tebal)",
        "lafaz": "طِبۡتُمۡ",
        "ref": "QS. Az-Zumar: 73"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "طُوبَىٰ",
        "ref": "QS. Ar-Ra'd: 29"
      },
      {
        "kondisi": "Qalqalah Sugra (Sukun Tengah)",
        "lafaz": "يَطۡمَعُ",
        "ref": "QS. Al-Muddatstsir: 15"
      },
      {
        "kondisi": "Qalqalah Sugra",
        "lafaz": "نُطۡفَةٖ",
        "ref": "QS. Al-Qiyamah: 37"
      },
      {
        "kondisi": "Qalqalah Kubra (Waqaf)",
        "lafaz": "مُحِيطُۢ",
        "ref": "QS. Al-Baqarah: 19"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "حُقَّتۡ",
        "ref": "QS. Al-Insyiqaq: 2"
      }
    ],
    "ayatLengkap": "وَٱللَّهُ مِن وَرَآئِهِم مُّحِيطُۢ (البروج: ٢٠)",
    "kesalahanUmum": [
      "Mengalirkan hembusan nafas (hams) sehingga terdengar seperti Ta tebal.",
      "Menipiskan Tha saat berharakat kasrah sehingga menyerupai Ta biasa.",
      "Memantulkan qalqalah dengan suara tipis (pantulan Tha wajib bulat dan tebal)."
    ]
  },
  "ظ": {
    "char": "ظ",
    "name": "Zha (ظَاء)",
    "makhrajPokok": "Al-Lisan (Ujung Lidah)",
    "makhrajDetail": "Ujung lidah dikeluarkan sedikit menyentuh ujung dua gigi seri atas disertai Isti'la dan Ithbaq.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir Tebal)",
      "Isti'la (Pangkal Lidah Terangkat)",
      "Ithbaq (Lidah Mengepung Langit-langit)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Tebal di Seluruh Keadaan)",
    "vokal": "ظَ — ظِ — ظُ — يَظْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif",
        "lafaz": "ظَٰلِمِينَ",
        "ref": "QS. Al-Baqarah: 35"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "ظَلَمُواْ",
        "ref": "QS. Al-Baqarah: 59"
      },
      {
        "kondisi": "Kasrah (Tetap Tebal Ithbaq)",
        "lafaz": "ظِلّٖ",
        "ref": "QS. Al-Mursalat: 30"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "ظُلُمَٰتٍ",
        "ref": "QS. Al-Baqarah: 17"
      },
      {
        "kondisi": "Sukun di tengah (Rakhawah Tebal)",
        "lafaz": "يَظۡلِمُونَ",
        "ref": "QS. Al-Baqarah: 57"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "غَلِيظَ",
        "ref": "QS. Ali 'Imran: 159"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "ٱلظَّٰٓنِّينَ",
        "ref": "QS. Al-Fath: 6"
      }
    ],
    "ayatLengkap": "وَٱللَّهُ لَا يُحِبُّ ٱلظَّٰلِمِينَ (آل عمران: ٥٧)",
    "kesalahanUmum": [
      "Tertukar dengan Dzal (ذ) tipis karena lupa mengangkat pangkal lidah.",
      "Tertukar dengan Dhad (ض) karena ujung lidah tidak disentuhkan ke ujung gigi seri atas.",
      "Membaca Zha dengan desisan tajam mirip huruf Zay (ز)."
    ]
  },
  "ع": {
    "char": "ع",
    "name": "'Ain (عَيْن)",
    "makhrajPokok": "Al-Halq (Tengah Tenggorokan)",
    "makhrajDetail": "Ditekan dari tengah tenggorokan (Wasathul Halq) dengan memundurkan katup epiglotis ke dinding belakang faring.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Tawassuth/Bainiyyah (Suara Sedang)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "عَ — عِ — عُ — يَعْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "عَلِيمٌ",
        "ref": "QS. Al-Baqarah: 32"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "عِلۡمٗا",
        "ref": "QS. Al-Kahfi: 65"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "عُيُونٖ",
        "ref": "QS. Al-Hijr: 45"
      },
      {
        "kondisi": "Sukun di tengah (Bainiyyah)",
        "lafaz": "يَعۡلَمُونَ",
        "ref": "QS. Al-Baqarah: 13"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "أَنۡعَمۡتَ",
        "ref": "QS. Al-Fatihah: 7"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "يَسۡمَعُ",
        "ref": "QS. Al-Baqarah: 75"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَدُعُّ",
        "ref": "QS. Al-Ma'un: 2"
      }
    ],
    "ayatLengkap": "صِرَٰطَ ٱلَّذِينَ أَنۡعَمۡتَ عَلَيۡهِمۡ (الفاتحة: ٧)",
    "kesalahanUmum": [
      "Mengucapkan 'Ain lewat hidung (sengau / ghunnah) padahal makhrajnya murni tenggorokan.",
      "Menekan pita suara terlalu keras seperti orang tercekik atau muntah.",
      "Tertukar dengan Hamzah saat sukun (misal membaca 'يَأْلَمُونَ' alih-alih 'يَعْلَمُونَ')."
    ]
  },
  "غ": {
    "char": "غ",
    "name": "Ghain (غَيْن)",
    "makhrajPokok": "Al-Halq (Ujung Tenggorokan)",
    "makhrajDetail": "Keluar dari ujung tenggorokan teratas (Adnal Halq) dekat uvula dengan suara mengalir lembut dan tebal.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir Basah/Lembut)",
      "Isti'la (Pangkal Lidah Terangkat / Tebal)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Tebal di Seluruh Kondisi)",
    "vokal": "غَ — غِ — غُ — يَغْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Maksimal)",
        "lafaz": "غَائِبَةٖ",
        "ref": "QS. An-Naml: 75"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "غَفُورٞ",
        "ref": "QS. Al-Baqarah: 173"
      },
      {
        "kondisi": "Kasrah (Tebal Relatif)",
        "lafaz": "غِشَٰوَةٞ",
        "ref": "QS. Al-Baqarah: 7"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "غُلِبَتِ",
        "ref": "QS. Ar-Rum: 2"
      },
      {
        "kondisi": "Sukun di tengah (Rakhawah Mengalir)",
        "lafaz": "مَغۡضُوبِ",
        "ref": "QS. Al-Fatihah: 7"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "يَغۡفِرۡ",
        "ref": "QS. Al-Baqarah: 284"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "بَلَٰغٞ",
        "ref": "QS. Ibrahim: 52"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَغُضُّواْ",
        "ref": "QS. An-Nur: 30"
      }
    ],
    "ayatLengkap": "غَيۡرِ ٱلۡمَغۡضُوبِ عَلَيۡهِمۡ (الفاتحة: ٧)",
    "kesalahanUmum": [
      "Mengalirkan nafas (hams) sehingga menyerupai Kha (خ). Ghain wajib Jahr tanpa desis nafas.",
      "Membaca Ghunnah atau sengau dari hidung.",
      "Menipiskan Ghain saat kasrah (Ghain kasrah tetap memiliki ketebalan Isti'la)."
    ]
  },
  "ف": {
    "char": "ف",
    "name": "Fa (فَاء)",
    "makhrajPokok": "Asy-Syafatain (Bibir & Gigi)",
    "makhrajDetail": "Ujung dua gigi seri atas menempel pada perut bibir bawah bagian dalam (Bathnusy-Syafah as-Sufla).",
    "sifat": [
      "Hams (Nafas Mengalir Bebas)",
      "Rakhawah (Suara Mengalir Lembut)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Idzlaq (Ringan & Cepat Meluncur)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "فَ — فِ — فُ — يَفْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "فَتَحۡنَا",
        "ref": "QS. Al-Fath: 1"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "فِيهِ",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "فُومِهَا",
        "ref": "QS. Al-Baqarah: 61"
      },
      {
        "kondisi": "Sukun di tengah (Hams & Rakhawah)",
        "lafaz": "يَفۡعَلُونَ",
        "ref": "QS. Al-Baqarah: 75"
      },
      {
        "kondisi": "Sukun",
        "lafaz": "أَفۡوَاجٗا",
        "ref": "QS. An-Nasr: 2"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "خَوۡفٍ",
        "ref": "QS. Quraisy: 4"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "فَبَثَّ",
        "ref": "QS. Al-Baqarah: 164"
      }
    ],
    "ayatLengkap": "فَسَبِّحۡ بِحَمۡدِ رَبِّكَ وَٱسۡتَغۡفِرۡهُۚ إِنَّهُۥ كَانَ تَوَّابَۢا (النصر: ٣)",
    "kesalahanUmum": [
      "Menempelkan kedua bibir (seperti melafalkan huruf 'P'). Fa WAJIB gigi seri atas menyentuh bibir bawah.",
      "Menahan nafas saat sukun sehingga suara hamsnya hilang.",
      "Menebalkan Fa saat bersanding dengan huruf isti'la."
    ]
  },
  "ق": {
    "char": "ق",
    "name": "Qaf (قَاف)",
    "makhrajPokok": "Al-Lisan (Pangkal Lidah)",
    "makhrajDetail": "Pangkal lidah paling belakang (Aqshal Lisan) ditempelkan ke langit-langit lunak bagian atas (daging lunak).",
    "sifat": [
      "Jahr (Nafas Tertahan Total)",
      "Syiddah (Suara Tertahan Kuat)",
      "Isti'la (Pangkal Lidah Terangkat / Tebal)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Qalqalah (Pantulan Bulat & Kuat)"
    ],
    "tebalTipis": "Tafkhim Mutlak (Tebal di Seluruh Kondisi)",
    "vokal": "قَ — قِ — قُ — يَقْ",
    "contoh": [
      {
        "kondisi": "Fathah + Alif (Tebal Maksimal)",
        "lafaz": "قَالَ",
        "ref": "QS. Al-Baqarah: 30"
      },
      {
        "kondisi": "Fathah",
        "lafaz": "قُرۡءَانٞ",
        "ref": "QS. Al-Baqarah: 185"
      },
      {
        "kondisi": "Kasrah (Tebal Nisbi)",
        "lafaz": "قِيلَ",
        "ref": "QS. Al-Baqarah: 11"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "قُلُوبِهِمۡ",
        "ref": "QS. Al-Baqarah: 10"
      },
      {
        "kondisi": "Qalqalah Sugra (Sukun Tengah)",
        "lafaz": "يَقۡرَأُ",
        "ref": "QS. Al-Isra: 14"
      },
      {
        "kondisi": "Qalqalah Sugra",
        "lafaz": "يَقۡطَعُونَ",
        "ref": "QS. Al-Baqarah: 27"
      },
      {
        "kondisi": "Qalqalah Kubra (Waqaf)",
        "lafaz": "ٱلۡفَلَقِ",
        "ref": "QS. Al-Falaq: 1"
      },
      {
        "kondisi": "Qalqalah Akbar (Tasydid Waqaf)",
        "lafaz": "ٱلۡحَقُّ",
        "ref": "QS. Al-Baqarah: 147"
      }
    ],
    "ayatLengkap": "قُلۡ أَعُوذُ بِرَبِّ ٱلۡفَلَقِ (الفلق: ١)",
    "kesalahanUmum": [
      "Mengalirkan hembusan nafas (hams) sehingga menyerupai huruf Kaf (ك). Qaf WAJIB Jahr tanpa nafas.",
      "Menipiskan Qaf saat berharakat kasrah (قِ tetap tebal nisbi, bukan 'ki').",
      "Memantulkan qalqalah dengan suara kerdil atau tipis."
    ]
  },
  "ك": {
    "char": "ك",
    "name": "Kaf (كَاف)",
    "makhrajPokok": "Al-Lisan (Pangkal Lidah)",
    "makhrajDetail": "Pangkal lidah sedikit di depan makhraj Qaf, menempel ke pertemuan langit-langit keras dan lunak.",
    "sifat": [
      "Hams (Nafas Mengalir Tipis)",
      "Syiddah (Suara Tertahan Dulu)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "كَ — كِ — كُ — يَكْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "كَتَبَ",
        "ref": "QS. Al-Baqarah: 183"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "كِتَٰبٞ",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "كُلُواْ",
        "ref": "QS. Al-Baqarah: 60"
      },
      {
        "kondisi": "Sukun di tengah (Syiddah lalu Hams)",
        "lafaz": "يَكۡتُبُونَ",
        "ref": "QS. Al-Baqarah: 79"
      },
      {
        "kondisi": "Sukun (Hams Terkontrol)",
        "lafaz": "ذِكۡرُ",
        "ref": "QS. Al-Baqarah: 200"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "شِرۡكِكُمۡ",
        "ref": "QS. Al-An'am: 22"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "كَلَّا",
        "ref": "QS. Al-Muthaffifin: 7"
      }
    ],
    "ayatLengkap": "ذَٰلِكَ ٱلۡكِتَٰبُ لَا رَيۡبَۛ فِيهِۛ هُدٗى لِّلۡمُتَّقِينَ (البقرة: ٢)",
    "kesalahanUmum": [
      "Hams berlebihan hingga mendesis keras seperti huruf 'kh' atau 'c'.",
      "Menebalkan Kaf saat berdampingan dengan huruf tebal.",
      "Menghilangkan Hams saat sukun sehingga suara Kaf mati mendadak."
    ]
  },
  "ل": {
    "char": "ل",
    "name": "Lam (لَام)",
    "makhrajPokok": "Al-Lisan (Ujung Tepi Lidah)",
    "makhrajDetail": "Ujung kedua tepi lidah terdepan ditempelkan ke gusi gigi seri atas hingga gusi taring.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Tawassuth/Bainiyyah (Suara Mengalir Sedang)",
      "Istifal (Tipis Asal)",
      "Infitah (Terbuka)",
      "Idzlaq (Lancar)",
      "Inhiraf (Suara Membelok ke Tepi)"
    ],
    "tebalTipis": "Tarqiq Mutlak, KECUALI pada Lam Jalalah (اللَّه) didahului Fathah/Dhammah (Tebal/Taghlizh)",
    "vokal": "لَ — لِ — لُ — يَلْ",
    "contoh": [
      {
        "kondisi": "Fathah (Tipis)",
        "lafaz": "لَا رَيۡبَ",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Kasrah (Tipis)",
        "lafaz": "لِلَّهِ",
        "ref": "QS. Al-Fatihah: 2"
      },
      {
        "kondisi": "Dhammah (Tipis)",
        "lafaz": "لُؤۡلُؤٗا",
        "ref": "QS. Al-Insan: 19"
      },
      {
        "kondisi": "Sukun di tengah (Bainiyyah)",
        "lafaz": "ٱلۡحَمۡدُ",
        "ref": "QS. Al-Fatihah: 2"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "فَضۡلٍ",
        "ref": "QS. Al-Baqarah: 64"
      },
      {
        "kondisi": "Lam Jalalah Tebal (Taghlizh)",
        "lafaz": "قَالَ ٱللَّهُ",
        "ref": "QS. Al-Ma'idah: 119"
      },
      {
        "kondisi": "Lam Jalalah Tipis (Tarqiq)",
        "lafaz": "بِسۡمِ ٱللَّهِ",
        "ref": "QS. Al-Fatihah: 1"
      },
      {
        "kondisi": "Bertasydid Biasa (Tipis)",
        "lafaz": "عَلَّمَ",
        "ref": "QS. Al-Baqarah: 31"
      }
    ],
    "ayatLengkap": "ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ (الفاتحة: ٢)",
    "kesalahanUmum": [
      "Menebalkan Lam pada kata biasa (selain lafaz Allah), seperti membaca 'صَلَاتَهُمۡ' dengan Lam tebal.",
      "Memutus suara secara kasar saat sukun tanpa mengalirkan sifat Bainiyyah.",
      "Memantulkan Lam sukun menjadi Qalqalah (misal 'al-hamdu' memantul)."
    ]
  },
  "م": {
    "char": "م",
    "name": "Mim (مِيم)",
    "makhrajPokok": "Asy-Syafatain & Al-Khaisyum",
    "makhrajDetail": "Merapatkan kedua bibir bagian luar disertai aliran dengung ghunnah di rongga hidung.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Tawassuth/Bainiyyah (Suara Sedang)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Idzlaq (Lancar)",
      "Ghunnah (Sifat Bawaan Dengung)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "مَ — مِ — مُ — يَمْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "مَالِكِ",
        "ref": "QS. Al-Fatihah: 4"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "مِيقَٰتٗا",
        "ref": "QS. Al-Baqarah: 51"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "مُسۡلِمِينَ",
        "ref": "QS. Al-Baqarah: 128"
      },
      {
        "kondisi": "Sukun Izhar Syafawi",
        "lafaz": "أَنۡعَمۡتَ",
        "ref": "QS. Al-Fatihah: 7"
      },
      {
        "kondisi": "Waqaf di akhir kata",
        "lafaz": "عَلِيمٌ",
        "ref": "QS. Al-Baqarah: 29"
      },
      {
        "kondisi": "Ikhfa Syafawi (Ditahan 2h)",
        "lafaz": "تَرۡمِيهِم بِحِجَارَةٖ",
        "ref": "QS. Al-Fil: 4"
      },
      {
        "kondisi": "Idgham Mimi (Ditahan 2h)",
        "lafaz": "أَطۡعَمَهُم مِّن",
        "ref": "QS. Quraisy: 4"
      },
      {
        "kondisi": "Bertasydid (Ghunnah Akmal 2h)",
        "lafaz": "عَمَّ",
        "ref": "QS. An-Naba: 1"
      }
    ],
    "ayatLengkap": "عَمَّ يَتَسَآءَلُونَ (النبأ: ١)",
    "kesalahanUmum": [
      "Menghilangkan dengung 2 harakat saat Mim bertasydid atau Idgham Mimi.",
      "Menebalkan Mim saat berdampingan dengan huruf tebal.",
      "Menekan bibir terlalu kencang sehingga suara Mim terasa tercekik."
    ]
  },
  "ن": {
    "char": "ن",
    "name": "Nun (نُون)",
    "makhrajPokok": "Al-Lisan & Al-Khaisyum",
    "makhrajDetail": "Ujung lidah menempel pada gusi atas (di bawah makhraj Lam) disertai dengung di rongga hidung.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Tawassuth/Bainiyyah (Suara Sedang)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Idzlaq (Lancar)",
      "Ghunnah (Sifat Bawaan Dengung)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Dengung Ikhfa-nya mengikuti tebal-tipis huruf setelahnya)",
    "vokal": "نَ — نِ — نُ — يَنْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "نَعۡبُدُ",
        "ref": "QS. Al-Fatihah: 5"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "نِعۡمَةِيَ",
        "ref": "QS. Al-Baqarah: 40"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "نُورٞ",
        "ref": "QS. An-Nur: 35"
      },
      {
        "kondisi": "Sukun Izhar Halqi (1h)",
        "lafaz": "مَنۡ ءَامَنَ",
        "ref": "QS. Al-Baqarah: 62"
      },
      {
        "kondisi": "Ikhfa Haqiqi Tebal (2h)",
        "lafaz": "مِن قَبۡلُ",
        "ref": "QS. Al-Baqarah: 25"
      },
      {
        "kondisi": "Ikhfa Haqiqi Tipis (2h)",
        "lafaz": "أَنتُمۡ",
        "ref": "QS. Al-Baqarah: 22"
      },
      {
        "kondisi": "Idgham Bighunnah (2h)",
        "lafaz": "مَن يَعۡمَلۡ",
        "ref": "QS. An-Nisa: 123"
      },
      {
        "kondisi": "Bertasydid (Ghunnah Akmal 2h)",
        "lafaz": "إِنَّ ٱللَّهَ",
        "ref": "QS. Al-Baqarah: 20"
      }
    ],
    "ayatLengkap": "إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ (الفاتحة: ٥)",
    "kesalahanUmum": [
      "Terburu-buru melepas Nun tasydid tanpa menahannya 2 harakat penuh.",
      "Menebalkan dengung ikhfa pada huruf tipis, atau menipiskan dengung ikhfa pada huruf tebal.",
      "Memantulkan Nun sukun saat Izhar."
    ]
  },
  "هـ": {
    "char": "هـ",
    "name": "Ha (هَاء)",
    "makhrajPokok": "Al-Halq (Pangkal Tenggorokan)",
    "makhrajDetail": "Keluar dari pangkal tenggorokan terdalam (Aqshal Halq) bersamaan dengan Hamzah.",
    "sifat": [
      "Hams (Nafas Mengalir)",
      "Rakhawah (Suara Mengalir Lemah)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Khafa (Sifat Lemah/Samar)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Huruf Terlemah dalam Hijaiyah)",
    "vokal": "هَ — هِ — هُ — يَهْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "هَدَىٰنَا",
        "ref": "QS. Al-An'am: 71"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "هِدَايَةٗ",
        "ref": "Mushaf"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "هُدٗى",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Sukun di tengah (Hams & Aliran Jelas)",
        "lafaz": "يَهۡدِي",
        "ref": "QS. Al-Baqarah: 142"
      },
      {
        "kondisi": "Sukun di akhir kata (Waqaf)",
        "lafaz": "حِسَابِيَهۡ",
        "ref": "QS. Al-Haqqah: 19"
      },
      {
        "kondisi": "Ha Dhamir Washal",
        "lafaz": "بِهِۦ بَصِيرٗا",
        "ref": "QS. Al-Insyiqaq: 15"
      },
      {
        "kondisi": "Bertasydid",
        "lafaz": "يَتَطَهَّرۡنَ",
        "ref": "QS. Al-Baqarah: 222"
      }
    ],
    "ayatLengkap": "ٱهۡدِنَا ٱلصِّرَٰطَ ٱلۡمُسۡتَقِيمَ (الفاتحة: ٦)",
    "kesalahanUmum": [
      "Hilangnya suara Ha saat sukun atau waqaf karena sifatnya yang sangat lemah (Khafa).",
      "Tertukar dengan Ha (ح) pedas di tengah tenggorokan.",
      "Menebalkan Ha saat bersanding dengan lafaz Allah (misal 'اللَّهَ' diucapkan tebal Ha-nya)."
    ]
  },
  "و": {
    "char": "و",
    "name": "Wau (وَاو)",
    "makhrajPokok": "Asy-Syafatain (Dua Bibir)",
    "makhrajDetail": "Memoncongkan kedua bibir membulat ke depan dengan rongga terbuka di tengahnya.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Lin (Lembut saat Sukun didahului Fathah)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "وَ — وِ — وُ — يَوْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "وَٱللَّهُ",
        "ref": "QS. Al-Baqarah: 20"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "وِلۡدَٰنٞ",
        "ref": "QS. Al-Insan: 19"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "وُجُوهٞ",
        "ref": "QS. Al-Qiyamah: 22"
      },
      {
        "kondisi": "Wau Lin (Sukun didahului Fathah)",
        "lafaz": "خَوۡفٖ",
        "ref": "QS. Quraisy: 4"
      },
      {
        "kondisi": "Wau Lin",
        "lafaz": "يَوۡمَئِذٖ",
        "ref": "QS. Az-Zalzalah: 4"
      },
      {
        "kondisi": "Wau Mad (Sukun didahului Dhammah)",
        "lafaz": "يَقُولُونَ",
        "ref": "QS. Al-Baqarah: 8"
      },
      {
        "kondisi": "Bertasydid (Nabr ringan)",
        "lafaz": "قُوَّةٖ",
        "ref": "QS. Al-Baqarah: 63"
      }
    ],
    "ayatLengkap": "وَآمَنَهُم مِّنۡ خَوۡفِۭ (قريش: ٤)",
    "kesalahanUmum": [
      "Kurang memoncongkan kedua bibir ke depan sehingga bunyinya miring seperti vokal 'O'.",
      "Menebalkan Wau saat bersanding dengan huruf tebal.",
      "Menyertakan dengung hidung saat melafalkan Wau mad."
    ]
  },
  "ي": {
    "char": "ي",
    "name": "Ya (يَاء)",
    "makhrajPokok": "Al-Lisan (Tengah Lidah)",
    "makhrajDetail": "Tengah lidah terangkat ke langit-langit tanpa menyentuhnya, rahang bawah diturunkan wajar.",
    "sifat": [
      "Jahr (Nafas Tertahan)",
      "Rakhawah (Suara Mengalir)",
      "Istifal (Tipis)",
      "Infitah (Terbuka)",
      "Ishmat (Tertahan)",
      "Lin (Lembut saat Sukun didahului Fathah)"
    ],
    "tebalTipis": "Tarqiq Mutlak (Selalu Tipis)",
    "vokal": "يَ — يِ — يُ — يَيْ",
    "contoh": [
      {
        "kondisi": "Fathah",
        "lafaz": "يَعۡلَمُ",
        "ref": "QS. Al-Baqarah: 77"
      },
      {
        "kondisi": "Kasrah",
        "lafaz": "يَسِيرٗا",
        "ref": "QS. Al-Isra: 55"
      },
      {
        "kondisi": "Dhammah",
        "lafaz": "يُوقِنُونَ",
        "ref": "QS. Al-Baqarah: 4"
      },
      {
        "kondisi": "Ya Lin (Sukun didahului Fathah)",
        "lafaz": "بَيۡتِ",
        "ref": "QS. Al-Baqarah: 125"
      },
      {
        "kondisi": "Ya Lin",
        "lafaz": "قُرَيۡشٍ",
        "ref": "QS. Quraisy: 1"
      },
      {
        "kondisi": "Ya Mad (Sukun didahului Kasrah)",
        "lafaz": "فِيهِ",
        "ref": "QS. Al-Baqarah: 2"
      },
      {
        "kondisi": "Bertasydid (Nabr jelas)",
        "lafaz": "إِيَّاكَ",
        "ref": "QS. Al-Fatihah: 5"
      }
    ],
    "ayatLengkap": "إِيَّاكَ نَعۡبُدُ وَإِيَّاكَ نَسۡتَعِينُ (الفاتحة: ٥)",
    "kesalahanUmum": [
      "Kurang menurunkan rahang bawah saat kasrah/Ya mad sehingga vokal terdengar miring 'E'.",
      "Menghilangkan tekanan nabr saat Ya bertasydid (terutama pada 'إِيَّاكَ').",
      "Mengeluarkan suara dari rongga hidung saat melafalkan Ya mad."
    ]
  }
};
