/**
 * arabiyyahBawaan.ts
 * Konten Bahasa Arab bawaan ( hasil penggabungan SiPAKSA Arabiyyah ).
 *
 * Konten resmi seharusnya hidup di D1 lewat `/api/arabiyyah/content` supaya
 * bisa dikelola admin. Berkas ini hanya dipakai sebagai:
 *   1. Isian awal saat tabel masih kosong (tombol "Muat Konten Bawaan"), dan
 *   2. Fallback tampilan bila API tidak dapat dihubungi.
 * Teks Arab dipertahankan apa adanya dari materi lama.
 */

import type { ArabiyyahContentItem, ArabiyyahContentKind } from '@/services/sipaksaApi';

const item = (
  kind: ArabiyyahContentKind,
  id: string,
  title: string,
  fields: Partial<ArabiyyahContentItem> = {}
): ArabiyyahContentItem => ({
  id,
  kind,
  title,
  pointsDeduction: 0,
  sortOrder: 0,
  isActive: true,
  ...fields,
});

// ─── Maklumat (pengumuman tata tertib berbahasa) ─────────────────────────────

const MAKLUMAT: ArabiyyahContentItem[] = [
  item('maklumat', 'arabiyyah-maklumat-kantin-ke-kelas', 'Di Kantin: Segera Menuju Kelas Setelah Makan', {
    titleAr: 'فِي المَقْصَفِ: التَّوَجُّهُ الفَوْرِيُّ إِلَى الفُصُولِ الدِّرَاسِيَّةِ',
    body: 'Larangan nongkrong atau berlama-lama di kantin saat bel berbunyi; segera kembali ke kelas dengan tertib.',
    bodyAr: 'يَا أَيُّهَا الطُّلَّابُ الكِرَامُ، بَعْدَ الانْتِهَاءِ مِنْ تَنَاوُلِ الطَّعَامِ وَالشَّرَابِ، يُرْجَى مِنْكُمْ أَنْ تَتَوَجَّهُوا إِلَى فُصُولِكُمُ الدِّرَاسِيَّةِ فَوْرًا بِكُلِّ هُدُوءٍ وَنِظَامٍ، وَلَا تَتَأَخَّرُوا فِي المَقْصَفِ بَعْدَ قَرْعِ الجَرَسِ!',
    meta: {
      kategori: 'kantin',
      lencana: 'DISIPLIN KANTIN PONDOK',
      penempatan: 'Dinding Pintu Keluar Kantin, Area Kasir, & Gazebo Makan',
      transliteration: 'Yā ayyuhath-thullābul kirām, ba\'dal intihā-i min tanāwulit-tho\'āmi wash-sharāb, yurjā minkum an tatawajjahū ilā fusūlikumud-dirāsiyyati fawran bikulli hudū-in wa nizhām, wa lā tata-akh-kharū fil maqsafi ba\'da qar\'il jaras!',
      aturan: [
        'Menghabiskan makanan & minuman sebelum bel berbunyi',
        'Mengembalikan piring, gelas, dan sendok ke tempat rak cuci',
        'Membuang bungkus makanan ke tempat sampah sesuai jenisnya',
        'Segera bergegas ke kelas tanpa berkumpul atau bersenda gurau',
      ],
      grammarNotes: [
        '«يَا أَيُّهَا الطُّلَّابُ»: «يَا» harf nida\', «أَيُّ» munada mabni \'aladh-dhammi, «الطُّلَّابُ» na\'at (kata sifat) marfu\' dengan dhammah.',
        '«أَنْ تَتَوَجَّهُوا»: «أَنْ» harf nashab & mashdariyyah, «تَتَوَجَّهُوا» fi\'il mudhari\' manshub dengan membuang huruf nun (حَذْفُ النُّونِ) karena af\'alul khamsah.',
        '«فَوْرًا»: Maf\'ul muthlaq / Hal (keterangan keadaan) berharakat fathah (manshub).',
        '«وَلَا تَتَأَخَّرُوا»: «لَا» nahiyah (larangan), «تَتَأَخَّرُوا» fi\'il mudhari\' majzum dengan tanda hadzfun nun (حَذْفُ النُّونِ).',
      ],
    },
  }),
  item('maklumat', 'arabiyyah-maklumat-kelas-adab-belajar', 'Di Kelas: Menjaga Ketenangan & Dilarang Bising', {
    titleAr: 'فِي الفَصْلِ: الآدَابُ الدِّرَاسِيَّةُ وَتَجَنُّبُ التَّشْوِيشِ',
    body: 'Larangan bersuara gaduh, membuat keributan, tidur saat jam pelajaran, serta kewajiban menghormati guru.',
    bodyAr: 'يَا إِخْوَةَ الإِيمَانِ وَطَلَبَةَ العِلْمِ، اِلْتَزِمُوا بِالصَّمْتِ وَالهُدُوءِ التَّامِّ أَثْنَاءَ الدِّرَاسَةِ، وَلَا تُشَوِّشُوا عَلَى زُمَلَائِكُمْ وَمُعَلِّمِيكُمْ؛ فَإِنَّ حُرْمَةَ مَجَالِسِ العِلْمِ مِنْ تَقْوَى القُلُوبِ، وَالعِلْمُ نُورٌ لَا يُؤْتَى لِعَاصٍ!',
    meta: {
      kategori: 'kelas',
      lencana: 'ADAB MAJELIS ILMU',
      penempatan: 'Pintu Masuk Ruang Kelas, Papan Pengumuman Lorong Gedung Sekolah',
      transliteration: 'Yā ikhwatal īmāni wa thalabatic-ilmi, iltazimū bish-shamti wal-hudū-it-tāmmi asnā-ad dirāsah, wa lā tushawwishū \'alā zumalā-ikum wa mu\'allimīkum; fa inna hurmata majālisil \'ilmi min taqwal qulūb, wal-\'ilmu nūrun lā yu\'tā li\'āshin!',
      aturan: [
        'Hadir di kelas 5 menit sebelum bel masuk berbunyi',
        'Duduk tegap, menyiapkan kitab/buku dan alat tulis lengkap',
        'Tidak berbicara atau mengganggu teman saat ustadz menjelaskan',
        'Meminta izin dengan adab dan bahasa resmi jika hendak ke kamar kecil',
      ],
      grammarNotes: [
        '«اِلْتَزِمُوا»: Fi\'il amr (kata kerja perintah) mabni \'ala hadzfin nun (حَذْفُ النُّونِ) bersambung dengan wawu jama\'ah.',
        '«بِالصَّمْتِ وَالهُدُوءِ»: Isim majrur dengan kasrah, huruf \'athaf «وَ» menyamakan i\'rab majrur.',
        '«مَجَالِسِ العِلْمِ»: Tarkib idhafah (mudhaf majrur + mudhaf ilayhi majrur dengan kasrah).',
        '«لَا يُؤْتَى»: «لَا» nafiyah (bukan larangan nahyi, melainkan peniadaan), «يُؤْتَى» fi\'il mudhari\' mabni lil majhul (pasif).',
      ],
    },
  }),
  item('maklumat', 'arabiyyah-maklumat-masjid-shaf', 'Di Masjid: Tertib Beribadah, Luruskan Shaf & Jaga Ketenangan', {
    titleAr: 'فِي المَسْجِدِ: السَّكِينَةُ وَالوَقَارُ وَتَسْوِيَةُ الصُّفُوفِ',
    body: 'Larangan bercanda di masjid, anjuran zikir, shalat sunnah tahiyyatul masjid, serta merapatkan shaf shalat.',
    bodyAr: 'المَسْجِدُ بَيْتُ اللهِ وَمَحَلُّ الخُشُوعِ؛ فَالْتَزِمُوا بِالسَّكِينَةِ وَالوَقَارِ، وَتَجَنَّبُوا اللَّهْوَ وَالكَلَامَ الدُّنْيَوِيَّ، وَسَوُّوا صُفُوفَكُمْ وَتَرَاصُّوا؛ فَإِنَّ تَسْوِيَةَ الصُّفُوفِ مِنْ تَمَامِ الصَّلَاةِ، وَبَادِرُوا بِالصَّفِّ الأَوَّلِ!',
    meta: {
      kategori: 'masjid',
      lencana: 'TA\'ZHIM RUMAH ALLAH',
      penempatan: 'Serambi Depan Masjid, Pintu Utama, Tiang Pembatas Masjid',
      transliteration: 'Al-masjidu baytullāhi wa mahallul khushū\'; faltazimū bis-sakīnati wal-waqār, wa tajannabul-lahwa wal-kalāmad-dunyawī, wa sawwū shufūfakum wa tarāsshū; fa-inna taswiyatash-shufūfi min tamāmish-shalāh, wa bādirū bish-shaffil awwal!',
      aturan: [
        'Masuk mendahulukan kaki kanan membaca doa masuk masjid',
        'Shalat sunnah Tahiyyatul Masjid 2 rakaat sebelum duduk',
        'Mengisi shaf paling depan yang masih kosong terlebih dahulu',
        'Mematikan gawai / tidak membawa obrolan santai ke dalam masjid',
      ],
      grammarNotes: [
        '«المَسْجِدُ بَيْتُ اللهِ»: «المَسْجِدُ» mubtada\' marfu\' bidh-dhammah, «بَيْتُ» khabar marfu\' bidh-dhammah wa huwa mudhaf, «اللهِ» lafzhul jalalah mudhaf ilayh majrur.',
        '«وَسَوُّوا صُفُوفَكُمْ»: «سَوُّوا» fi\'il amr mabni \'ala hadzfin nun, «صُفُوفَ» maf\'ul bih manshub bil fathah.',
        '«إِنَّ تَسْوِيَةَ»: «إِنَّ» harf taukid wa nashab, «تَسْوِيَةَ» isim inna manshub dengan fathah.',
        '«مِنْ تَمَامِ الصَّلَاةِ»: Syibhul jumlah jar wa majrur fi mahalli raf\'in khabar inna.',
      ],
    },
  }),
  item('maklumat', 'arabiyyah-maklumat-asrama-tidur', 'Di Asrama: Ketertiban Kamar, Jam Malam & Kebersihan', {
    titleAr: 'فِي السَّكَنِ الطُّلَّابِيِّ: نِظَامُ المَهْجَعِ وَحِفْظُ النَّظَافَةِ',
    body: 'Disiplin jam tidur malam, mematikan lampu, merapikan kasur & lemari, serta menjaga ukhuwah sekamar.',
    bodyAr: 'أَيُّهَا الطُّلَّابُ النُّجَبَاءُ، السَّكَنُ مَأْوَاكُمْ لِلرَّاحَةِ وَالمُذَاكَرَةِ؛ فَالْتَزِمُوا بِمَوَاعِيدِ النَّوْمِ وَالاسْتِيقَاظِ، وَأَطْفِئُوا الأَنْوَارَ فِي السَّاعَةِ المُحَدَّدَةِ، وَحَافِظُوا عَلَى نَظَافَةِ الغُرَفِ وَتَرْتِيبِ الخَزَائِنِ؛ فَإِنَّ النَّظَافَةَ مِنَ الإِيمَانِ!',
    meta: {
      kategori: 'asrama',
      lencana: 'DISIPLIN ASRAMA & KOBONG',
      penempatan: 'Pintu Gerbang Asrama, Lorong Tiap Lantai, Pintu Setiap Kamar Santri',
      transliteration: 'Ayyuhath-thullābun-nujabā\', as-sakanu ma-wākum lir-rāhati wal-mudzākarah; faltazimū bi mawā\'īdin-nawmi wal-istīqāzh, wa athfi-ul anwāra fis-sā\'atil muhaddadah, wa hāfizhu \'alā nazhāfatil ghurafi wa tartībil khazā-in; fa-innan nazhāfata minal īmān!',
      aturan: [
        'Pukul 22.00 WIB lampu kamar wajib dipadamkan (istirahat total)',
        'Melipat selimut dan merapikan sprei seketika setelah bangun tidur',
        'Pakaian basah dijemur di jemuran luar, dilarang di dalam kamar',
        'Piket harian menyapu, mengepel, dan membuang sampah kobong',
      ],
      grammarNotes: [
        '«السَّكَنُ مَأْوَاكُمْ»: Mubtada\' marfu\' dan khabar marfu\' bidh-dhammatil muqaddarah \'alal alif litta\'adz-dzur.',
        '«وَأَطْفِئُوا الأَنْوَارَ»: Fi\'il amr mabni \'ala hadzfin nun, «الأَنْوَارَ» maf\'ul bih manshub bil fathah.',
        '«فِي السَّاعَةِ المُحَدَّدَةِ»: «السَّاعَةِ» isim majrur bil kasrah, «المُحَدَّدَةِ» na\'at tabi\'un lil man\'ut fil jarri.',
        '«فَإِنَّ النَّظَافَةَ»: «النَّظَافَةَ» isim inna manshub dengan harakat fathah zhahirah.',
      ],
    },
  }),
  item('maklumat', 'arabiyyah-maklumat-peci', 'Busana Santri: Wajib Memakai Peci / Kopiah', {
    titleAr: 'لُبْسُ القَلَنْسُوَةِ: سِيمَاءُ الوَقَارِ وَشِعَارُ طَالِبِ العِلْمِ',
    body: 'Kewajiban mengenakan peci/kopiah di kelas, masjid, dan komplek pondok sebagai simbol adab santri.',
    bodyAr: 'يُهَابُ بِجَمِيعِ الطُّلَّابِ التَّمَسُّكُ بِزِيِّ طَالِبِ العِلْمِ الشَّرْعِيِّ، وَمِنْ أَهَمِّهِ لُبْسُ القَلَنْسُوَةِ (الطَّاقِيَّةِ) فِي الفُصُولِ، وَالمَسْجِدِ، وَسَاحَاتِ المَعْهَدِ؛ فَإِنَّهَا مَظْهَرُ الوَقَارِ، وَسُنَّةُ الصَّالِحِينَ، وَعُنْوَانُ الأَدَبِ المَرْعِيِّ!',
    meta: {
      kategori: 'peci',
      lencana: 'SYI\'AR BUSANA SANTRI',
      penempatan: 'Cermin Koridor, Pintu Gerbang Utama Madrasah, Gazebo Komplek',
      transliteration: 'Yuhābu bi jamī\'ith-thullābit-tamassuku bi ziyyi thālibil \'ilmish-syar\'iyyi, wa min ahammihī lubsul qalansuwati (ath-thāqiyyah) fil fusūl, wal masjidi, wa sāhātil ma\'had; fa-innahā mazh-harul waqār, wa sunnatus-shālihīn, wa \'unwānul adabil mar\'iyyi!',
      aturan: [
        'Memakai peci hitam/putih polos yang bersih dan tidak robek',
        'Peci wajib dikenakan di seluruh area formal pondok',
        'Dilarang melipat atau merusak bentuk peci yang menghilangkan wibawa',
        'Peci disimpan rapi di rak lemari santri saat waktu istirahat tidur',
      ],
      grammarNotes: [
        '«يُهَابُ بِجَمِيعِ»: Fi\'il mudhari\' mabni lil majhul, ba\' huruf jar, jami\'i isim majrur bil kasrah.',
        '«لُبْسُ القَلَنْسُوَةِ»: «لُبْسُ» mubtada\' muakh-khar marfu\' wa huwa mudhaf, «القَلَنْسُوَةِ» mudhaf ilayh majrur bil kasrah.',
        '«فِي الفُصُولِ وَالمَسْجِدِ»: Majrur bil kasrah karena huruf jar «فِي» serta huruf athaf.',
        '«عُنْوَانُ الأَدَبِ»: Khobar marfu\' dan mudhaf ilayh majrur.',
      ],
    },
  }),
  item('maklumat', 'arabiyyah-maklumat-sandal', 'Susun Sandal di Masjid & Adab Memasuki Rumah Allah', {
    titleAr: 'تَرْتِيبُ النِّعَالِ عِنْدَ المَسْجِدِ وَآدَابُ الدُّخُولِ',
    body: 'Menyusun sandal rapi menghadap keluar pada rak yang disediakan, dilarang menumpuk, serta doa masuk masjid.',
    bodyAr: 'رَتِّبُوا نِعَالَكُمْ وَأَحْذِيَتَكُمْ عَلَى الرُّفُوفِ المُخَصَّصَةِ لَهَا بِانْتِظَامٍ وَجَمَالٍ، مُوَجِّهِينَ إِيَّاهَا نَحْوَ الخَارِجِ؛ وَادْخُلُوا المَسْجِدَ بِالرِّجْلِ اليُمْنَى مُتَضَرِّعِينَ: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ"، وَلَا تَدَعُوا أَقْذَارًا عَلَى العَتَبَاتِ!',
    meta: {
      kategori: 'sandal',
      lencana: 'ADAB & KETERTIBAN ALAS KAKI',
      penempatan: 'Plat Besi Depan Rak Sandal Pria & Wanita, Tangga Batas Suci Masjid',
      transliteration: 'Rattibū ni\'ālakum wa ahdziyatakum \'alar-ruffūfil mukhash-shashati lahā bi intizhāmin wa jamāl, muwajjihīna iyyāhā nahwal khārij; wad-khulul masjida bir-rijlil yumnā mutadharri\'īn: "Allāhummaftah lī abwāba rahmatik", wa lā tada\'ū aqdzāran \'alal \'atabāt!',
      aturan: [
        'Melepas alas kaki tepat di batas suci (khath ath-thaharah)',
        'Menata sandal pada rak sandal bertingkat, tidak berserakan di lantai',
        'Moncong sandal diarahkan keluar agar memudahkan saat keluar masjid',
        'Mencuci kaki di tempat wudhu sebelum melangkah ke karpet masjid',
      ],
      grammarNotes: [
        '«رَتِّبُوا نِعَالَكُمْ»: «رَتِّبُوا» fi\'il amr mabni \'ala hadzfin nun, «نِعَالَ» maf\'ul bih manshub bil fathah.',
        '«مُوَجِّهِينَ»: Hal (keterangan keadaan) manshub bil ya\' (جمع مذكر سالم).',
        '«بِالرِّجْلِ اليُمْنَى»: «الرِّجْلِ» majrur bil kasrah, «اليُمْنَى» na\'at majrur bil kasratil muqaddarah \'alal alif.',
        '«وَلَا تَدَعُوا»: «لَا» nahiyah larangan, «تَدَعُوا» fi\'il mudhari\' majzum dengan hadzfun nun.',
      ],
    },
  }),
];

// ─── Khutbah, upacara & kultum ────────────────────────────────────────────────

const KHUTBAH: ArabiyyahContentItem[] = [
  item('khutbah', 'arabiyyah-khutbah-upacara-kedisiplinan', 'Kedisiplinan & Integritas: Jiwa Sejati Penuntut Ilmu', {
    titleAr: 'الانْضِبَاطُ وَالنَّزَاهَةُ: رُوحُ طَالِبِ العِلْمِ الحَقِيقِيِّ',
    body: 'Jadwal pondok yang padat — qiyamul lail, shubuh berjamaah, jam kelas, hingga muhadatsah bahasa — bukan untuk membebani santri, melainkan kawah candradimuka yang membentuk ketangguhan mental dan keteraturan hidup.',
    bodyAr: 'الحَمْدُ لِلَّهِ رَبِّ العَالَمِينَ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى سَيِّدِنَا مُحَمَّدٍ خَيْرِ المُرْسَلِينَ، وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ. أَمَّا بَعْدُ:\nفَيَا أَيُّهَا الأَبْنَاءُ الأَعِزَّاءُ، وَيَا حَمَلَةَ لِوَاءِ الدِّينِ فِي المُسْتَقْبَلِ...',
    meta: {
      kategori: 'upacara',
      durasiMenit: 7,
      sasaran: 'Santri Putra & Putri, Asatidz Pembina Upacara Senin',
      penutup: 'Disampaikan dengan nada tegas, penuh kasih sayang kebapakan, serta memberi motivasi bagi santri untuk menyongsong pekan belajar dengan semangat baru.',
      muqaddimahAr: 'الحَمْدُ لِلَّهِ رَبِّ العَالَمِينَ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى سَيِّدِنَا مُحَمَّدٍ خَيْرِ المُرْسَلِينَ، وَعَلَى آلِهِ وَصَحْبِهِ أَجْمَعِينَ. أَمَّا بَعْدُ:\nفَيَا أَيُّهَا الأَبْنَاءُ الأَعِزَّاءُ، وَيَا حَمَلَةَ لِوَاءِ الدِّينِ فِي المُسْتَقْبَلِ...',
      muqaddimahId: 'Segala puji bagi Allah Rabb semesta alam, shalawat serta salam semoga tercurah atas junjungan kita Nabi Muhammad sebaik-baik para Rasul, serta keluarga dan sahabat beliau sekalian. Amma ba\'du: Wahai anak-anakku tercinta dan wahai para pengemban panji agama di masa depan...',
      sorotan: [
        {
          heading: '1. Disiplin Bukan Pengekang, Melainkan Penempa Karakter',
          arabicQuote: '«إِنَّ اللهَ يُحِبُّ إِذَا عَمِلَ أَحَدُكُمْ عَمَلًا أَنْ يُتْقِنَهُ»',
          description: 'Jadwal pondok yang padat bukan beban, melainkan sarana menempa ketangguhan mental dan keteraturan hidup.',
        },
        {
          heading: '2. Bahasa Resmi Pondok sebagai Mahkota Santri',
          arabicQuote: '«تَعَلَّمُوا العَرَبِيَّةَ فَإِنَّهَا تُثَبِّتُ العَقْلَ وَتَزِيدُ فِي المُرُوءَةِ»',
          description: 'Berbahasa Arab di lingkungan pesantren adalah identitas kehormatan santri. Jadikan pelanggaran bahasa sebagai motivasi introspeksi, bukan sekadar ketakutan akan sanksi.',
        },
        {
          heading: '3. Memelihara Fasilitas Pondok & Menjaga Kebersihan Bersama',
          arabicQuote: '«النَّظَافَةُ تَدْعُو إِلَى الإِيمَانِ، وَالإِيمَانُ مَعَ صَاحِبِهِ فِي الجَنَّةِ»',
          description: 'Sandal yang tertata rapi di masjid, kasur yang terlipat di kobong, dan sampah pada tempatnya adalah cerminan kemurnian hati seorang santri.',
        },
      ],
      duaAr: 'اللَّهُمَّ اجْعَلْ جَمْعَنَا هَذَا جَمْعًا مَرْحُومًا، وَتَفَرُّقَنَا مِنْ بَعْدِهِ تَفَرُّقًا مَعْصُومًا، وَلَا تَجْعَلْ فِينَا شَقِيًّا وَلَا مَحْرُومًا. رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ.',
      duaId: 'Ya Allah, jadikanlah perkumpulan kami ini perkumpulan yang dirahmati, dan perpisahan kami setelahnya perpisahan yang terpelihara dari dosa, dan jangan jadikan di antara kami orang yang celaka dan terhalang dari kebaikan. Ya Tuhan kami, berikanlah kami kebaikan di dunia dan kebaikan di akhirat serta peliharalah kami dari siksa api neraka.',
    },
  }),
  item('khutbah', 'arabiyyah-khutbah-upacara-ukhuwah', 'Menjaga Lisan & Memperkokoh Ukhuwah di Asrama', {
    titleAr: 'حِفْظُ اللِّسَانِ وَتَوْطِيدُ الأُخُوَّةِ الإِسْلَامِيَّةِ فِي السَّكَنِ',
    body: 'Santri hidup berdampingan 24 jam di asrama. Satu kata kasar atau julukan buruk dapat merusak ukhuwah; yang tua menyayangi adik kelas, yang muda menghormati kakak kelas.',
    bodyAr: 'الحَمْدُ لِلَّهِ الَّذِي أَلَّفَ بَيْنَ قُلُوبِ المُؤْمِنِينَ فَأَصْبَحُوا بِنِعْمَتِهِ إِخْوَانًا، وَالصَّلَاةُ وَالسَّلَامُ عَلَى نَبِيِّنَا مُحَمَّدٍ الصَّادِقِ الأَمِينِ. أَمَّا بَعْدُ:',
    meta: {
      kategori: 'upacara',
      durasiMenit: 6,
      sasaran: 'Seluruh Santri & Pengurus Kamar Asrama',
      penutup: 'Cocok dibacakan saat terjadi ketegangan antar kamar atau di awal semester baru.',
      muqaddimahAr: 'الحَمْدُ لِلَّهِ الَّذِي أَلَّفَ بَيْنَ قُلُوبِ المُؤْمِنِينَ فَأَصْبَحُوا بِنِعْمَتِهِ إِخْوَانًا، وَالصَّلَاةُ وَالسَّلَامُ عَلَى نَبِيِّنَا مُحَمَّدٍ الصَّادِقِ الأَمِينِ. أَمَّا بَعْدُ:\nأَيُّهَا الطُّلَّابُ الكِرَامُ، إِنَّ الحَيَاةَ فِي هَذَا الصَّرْحِ المَيْمُونِ نِعْمَةٌ عَظِيمَةٌ...',
      muqaddimahId: 'Segala puji bagi Allah yang telah menyatukan hati orang-orang beriman sehingga dengan nikmat-Nya mereka menjadi bersaudara, shalawat serta salam atas Nabi kita Muhammad yang jujur lagi terpercaya. Amma ba\'du: Wahai santri yang mulia, sungguh kehidupan di mahad yang penuh berkah ini adalah nikmat yang agung...',
      sorotan: [
        {
          heading: '1. Bahaya Lisan: Dari Olok-olok Menjadi Luka Hati',
          arabicQuote: '«المُسْلِمُ مَنْ سَلِمَ المُسْلِمُونَ مِنْ لِسَانِهِ وَيَدِهِ»',
          description: 'Satu kata kasar atau julukan buruk dapat merusak ukhuwah dan menghalangi turunnya malaikat rahmat di kamar kita.',
        },
        {
          heading: '2. Menyemai Saling Tolong-Menolong dan Memaafkan',
          arabicQuote: '«وَتَعَاوَنُوا عَلَى البِرِّ وَالتَّقْوَى وَلَا تَعَاوَنُوا عَلَى الإِثْمِ وَالعُدْوَانِ»',
          description: 'Gotong royong membersihkan asrama dan saling mengingatkan dalam shalat berjamaah.',
        },
      ],
      duaAr: 'اللَّهُمَّ أَلِّفْ بَيْنَ قُلُوبِنَا، وَأَصْلِحْ ذَاتَ بَيْنِنَا، وَاهْدِنَا سُبُلَ السَّلَامِ، وَنَجِّنَا مِنَ الظُّلُمَاتِ إِلَى النُّورِ. وَصَلَّى اللهُ عَلَى نَبِيِّنَا مُحَمَّدٍ وَعَلَى آلِهِ وَصَحْبِهِ وَسَلَّمَ.',
      duaId: 'Ya Allah, satukanlah hati-hati kami, perbaikilah hubungan di antara kami, tunjukilah kami jalan-jalan keselamatan, dan selamatkanlah kami dari kegelapan menuju cahaya yang benderang.',
    },
  }),
  item('khutbah', 'arabiyyah-khutbah-jumat-adab', 'Khutbah Jum\'at: Urgensi Adab Sebelum Ilmu & Barakah Pesantren', {
    titleAr: 'خُطْبَةُ الجُمُعَةِ: تَقْدِيمُ الأَدَبِ عَلَى العِلْمِ وَبَرَكَةُ التَّعَلُّمِ',
    body: 'Para salafush shalih menghabiskan puluhan tahun belajar adab kepada guru sebelum mencatat hadits dan fiqih. Tanpa adab yang luhur, ilmu hanya membuahkan kesombongan dan pertikaian.',
    bodyAr: 'إِنَّ الحَمْدَ لِلَّهِ، نَحْمَدُهُ وَنَسْتَعِينُهُ وَنَسْتَغْفِرُهُ، وَنَعُوذُ بِاللهِ مِنْ شُرُورِ أَنْفُسِنَا وَمِنْ سَيِّئَاتِ أَعْمَالِنَا، مَنْ يَهْدِهِ اللهُ فَلَا مُضِلَّ لَهُ، وَمَنْ يُضْلِلْ فَلَا هَادِيَ لَهُ. أَشْهَدُ أَنْ لَا إِلَهَ إِلَّا اللهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ.',
    meta: {
      kategori: 'khutbah_jumat',
      durasiMenit: 15,
      sasaran: 'Jamaah Shalat Jum\'at Masjid Jami\' Pesantren',
      penutup: 'Lengkap dengan rukun khutbah pertama dan kedua sesuai madzhab Syafi\'i yang lazim di pesantren.',
      sorotan: [
        {
          heading: 'Khutbah Pertama: Adab adalah Bejana Penampung Ilmu',
          arabicQuote: '«قَالَ ابْنُ سِيرِينَ رَحِمَهُ اللهُ: كَانُوا يَتَعَلَّمُونَ الهَدْيَ كَمَا يَتَعَلَّمُونَ العِلْمَ»',
          description: 'Tanpa adab yang luhur, ilmu hanya akan membuahkan kesombongan dan pertikaian.',
        },
        {
          heading: 'Menghormati Asatidz dan Mematuhi Disiplin Pondok',
          arabicQuote: '«مَنْ لَمْ يَصْبِرْ عَلَى ذُلِّ التَّعَلُّمِ سَاعَةً، بَقِيَ فِي ذُلِّ الجَهْلِ أَبَدًا»',
          description: 'Kepatuhan pada aturan pondok — tidak terlambat ke masjid, memakai kopiah, merapikan sandal — adalah sarana memancing ridha Allah dan ridha para guru.',
        },
        {
          heading: 'Khutbah Kedua: Muhasabah dan Wasiat Ketakwaan',
          arabicQuote: '«إِنَّ اللهَ وَمَلَائِكَتَهُ يُصَلُّونَ عَلَى النَّبِيِّ، يَا أَيُّهَا الَّذِينَ آمَنُوا صَلُّوا عَلَيْهِ وَسَلِّمُوا تَسْلِيمًا»',
          description: 'Menutup khutbah dengan memperbanyak shalawat dan memperbaiki ibadah sehari-hari.',
        },
      ],
      duaAr: 'اللَّهُمَّ اغْفِرْ لِلْمُسْلِمِينَ وَالمُسْلِمَاتِ، وَالمُؤْمِنِينَ وَالمُؤْمِنَاتِ، الأَحْيَاءِ مِنْهُمْ وَالأَمْوَاتِ. اللَّهُمَّ بَارِكْ فِي مَعْهَدِنَا هَذَا، وَوَفِّقْ طُلَّابَنَا لِكُلِّ خَيْرٍ وَصَلَاحٍ.',
      duaId: 'Ya Allah, ampunilah kaum muslimin dan muslimat, mukminin dan mukminat, yang masih hidup maupun yang telah wafat. Berkahilah pondok pesantren kami ini, bimbinglah para santri kami menuju setiap kebaikan dan kemaslahatan.',
    },
  }),
  item('khutbah', 'arabiyyah-khutbah-kultum-bahasa', 'Kultum: Bahasa Arab sebagai Mahkota Identitas Santri', {
    titleAr: 'كَلِمَةٌ طَيِّبَةٌ: اللُّغَةُ العَرَبِيَّةُ لُغَةُ القُرْآنِ وَتَاجُ طَالِبِ العِلْمِ',
    body: 'Imam Syafi\'i menegaskan setiap penuntut ilmu wajib mempelajari bahasa Arab sebatas kemampuannya agar dapat memahami Al-Qur\'an, Sunnah, dan shalat dengan khusyuk.',
    bodyAr: 'بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ. الحَمْدُ لِلَّهِ الَّذِي أَنْزَلَ القُرْآنَ بِلِسَانٍ عَرَبِيٍّ مُبِينٍ، وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِهِ الكَرِيمِ. أَمَّا بَعْدُ:',
    meta: {
      kategori: 'kultum',
      durasiMenit: 5,
      sasaran: 'Kultum Ba\'da Shalat Ashar / Ba\'da Maghrib',
      penutup: 'Sangat efektif dibawakan oleh santri bagian Qismul Lughah pada saat pengumuman muhadatsah.',
      sorotan: [
        {
          heading: 'Bahasa Arab adalah Bagian dari Agama',
          arabicQuote: '«قَالَ عُمَرُ بْنُ الخَطَّابِ رَضِيَ اللهُ عَنْهُ: تَعَلَّمُوا العَرَبِيَّةَ فَإِنَّهَا مِنْ دِينِكُمْ»',
          description: 'Memahami Al-Qur\'an dan Sunnah menuntut penguasaan bahasa Arab.',
        },
        {
          heading: 'Jadikan Bahasa Arab Percakapan Harian',
          arabicQuote: '«المُمَارَسَةُ أَسَاسُ الإِتْقَانِ»',
          description: 'Jangan malu atau takut salah saat berbicara bahasa Arab di asrama dan kantin. Kesalahan lisan yang dikoreksi adalah tangga menuju kefasihan.',
        },
      ],
      duaAr: 'اللَّهُمَّ فَقِّهْنَا فِي الدِّينِ، وَعَلِّمْنَا التَّأْوِيلَ، وَانْفَعْنَا بِمَا عَلَّمْتَنَا، وَزِدْنَا عِلْمًا وَفَهْمًا يَا رَبَّ العَالَمِينَ.',
      duaId: 'Ya Allah, berikanlah kepahaman agama kepada kami, ajarkanlah kami ilmu takwil, berilah kami manfaat atas apa yang telah Engkau ajarkan, dan tambahkanlah ilmu serta pemahaman kepada kami ya Rabb semesta alam.',
    },
  }),
];

// ─── Nasehat / Mahfuzhat ──────────────────────────────────────────────────────

const NASEHAT: ArabiyyahContentItem[] = [
  item('nasehat', 'arabiyyah-nasehat-saarad-darb', 'Ketekunan di Jalan Tholabul Ilmi', {
    titleAr: 'مَنْ سَارَ عَلَى الدَّرْبِ وَصَلَ',
    body: 'Ketekunan dan konsistensi di jalan tholabul \'ilmi adalah jaminan keberhasilan santri. Sekalipun langkah terasa perlahan, selama istiqamah dan tidak menyimpang, insyaAllah cita-cita mulia akan tercapai.',
    bodyAr: 'مَنْ سَارَ عَلَى الدَّرْبِ وَصَلَ',
    meta: {
      kategori: 'tholabul_ilmi',
      sumber: 'Kalam Mahfuzhat (Pepatah Hikmah Santri)',
      transliteration: 'Man sāra \'alad-darbi washala',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-jadda', 'Kesungguhan Menentukan Hasil', {
    titleAr: 'مَنْ جَدَّ وَجَدَ، وَمَنْ زَرَعَ حَصَدَ',
    body: 'Hasil yang dipetik di masa depan ditentukan oleh benih kesungguhan yang ditanam hari ini di pondok pesantren. Tidak ada kesuksesan yang lahir dari kemalasan.',
    bodyAr: 'مَنْ جَدَّ وَجَدَ، وَمَنْ زَرَعَ حَصَدَ',
    meta: {
      kategori: 'tholabul_ilmi',
      sumber: 'Hikmah Salafus Shalih',
      transliteration: 'Man jadda wajada, wa man zara\'a hashada',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-ilmu-tanpa-amal', 'Ilmu Tanpa Amal', {
    titleAr: 'العِلْمُ بِلَا عَمَلٍ كَالشَّجَرِ بِلَا ثَمَرٍ',
    body: 'Tujuan utama menuntut ilmu di pesantren bukan sekadar hafalan lisan, melainkan perubahan perilaku, ibadah yang khusyuk, dan akhlak karimah kepada sesama.',
    bodyAr: 'العِلْمُ بِلَا عَمَلٍ كَالشَّجَرِ بِلَا ثَمَرٍ',
    meta: {
      kategori: 'akhlak',
      sumber: 'Imam Al-Ghazali - Ayyuhal Walad',
      transliteration: 'Al-\'ilmu bilā \'amalin kash-shajari bilā tsamar',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-waktu', 'Waktu Lebih Berharga Dari Emas', {
    titleAr: 'الوَقْتُ أَثْمَنُ مِنَ الذَّهَبِ، وَإِنْ لَمْ تَقْطَعْهُ قَطَعَكَ',
    body: 'Kedisiplinan membagi waktu antara muthala\'ah, shalat berjamaah, hafalan Al-Qur\'an, dan istirahat adalah rahasia para ulama besar menyelesaikan ratusan karya ilmiah.',
    bodyAr: 'الوَقْتُ أَثْمَنُ مِنَ الذَّهَبِ، وَإِنْ لَمْ تَقْطَعْهُ قَطَعَكَ',
    meta: {
      kategori: 'waktu',
      sumber: 'Atsar Sahabat & Hikmah Arab',
      transliteration: 'Al-waqtu atsmanu minadz-dzahabi, wa in lam taqtha\'hu qatha\'aka',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-ilmu-ke-kubur', 'Ilmu yang Menemani ke Kubur', {
    titleAr: 'لَا خَيْرَ فِي عِلْمٍ لَا يَدْخُلُ مَعَ صَاحِبِهِ القَبْرَ',
    body: 'Ilmu yang sejati adalah ilmu yang diamalkan dengan niat ikhlas lillahi ta\'ala sehingga menjadi amal jariyah penolong di alam barzakh kelak.',
    bodyAr: 'لَا خَيْرَ فِي عِلْمٍ لَا يَدْخُلُ مَعَ صَاحِبِهِ القَبْرَ',
    meta: {
      kategori: 'tholabul_ilmi',
      sumber: 'Imam Asy-Syafi\'i rahimahullah',
      transliteration: 'Lā khayra fī \'ilmin lā yadkhulu ma\'a shāhibihil qabr',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-diam-adab', 'Lima Tahap Menuntut Ilmu', {
    titleAr: 'أَوَّلُ العِلْمِ الصَّمْتُ، ثُمَّ الاسْتِمَاعُ، ثُمَّ الحِفْظُ، ثُمَّ العَمَلُ، ثُمَّ نَشْرُهُ',
    body: 'Adab santri di hadapan guru adalah menahan lisan dari perdebatan sia-sia dan mengasah kepekaan telinga untuk menyerap mutiara ilmu.',
    bodyAr: 'أَوَّلُ العِلْمِ الصَّمْتُ، ثُمَّ الاسْتِمَاعُ، ثُمَّ الحِفْظُ، ثُمَّ العَمَلُ، ثُمَّ نَشْرُهُ',
    meta: {
      kategori: 'adab',
      sumber: 'Sufyan Ats-Tsauri rahimahullah',
      transliteration: 'Awwalul \'ilmis-shamtu, tsummal istimā\'u, tsummal hifzhu, tsummal \'amalu, tsumma nasyruh',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-tawadhu', 'Tawadhu\' Bagai Bintang di Atas Air', {
    titleAr: 'تَوَاضَعْ تَكُنْ كَالنَّجْمِ لَاحَ لِنَاظِرٍ عَلَى صَفَحَاتِ المَاءِ وَهُوَ رَفِيعٌ',
    body: 'Semakin bertambah ilmu seorang santri, semestinya ia semakin tawadhu\' seperti padi yang kian merunduk, bukan meninggi atau sombong di hadapan rekannya.',
    bodyAr: 'تَوَاضَعْ تَكُنْ كَالنَّجْمِ لَاحَ لِنَاظِرٍ عَلَى صَفَحَاتِ المَاءِ وَهُوَ رَفِيعٌ',
    meta: {
      kategori: 'akhlak',
      sumber: 'Syi\'ir Adab Tholabul Ilmi',
      transliteration: 'Tawādha\' takun kan-najmi lāha lināzhirin \'alā shafahātil mā-i wa huwa rafī\'',
    },
  }),
  item('nasehat', 'arabiyyah-nasehat-sabar', 'Sabar Saat Belajar', {
    titleAr: 'صَبْرُ سَاعَةٍ خَيْرٌ مِنْ حَسْرَةِ سَنَةٍ',
    body: 'Rasa jenuh dan lelah menghafal di kobong asrama hanya sementara, namun buah manis kepandaian dan keberkahan akan dinikmati sepanjang hayat.',
    bodyAr: 'صَبْرُ سَاعَةٍ خَيْرٌ مِنْ حَسْرَةِ سَنَةٍ',
    meta: {
      kategori: 'waktu',
      sumber: 'Ta\'limul Muta\'allim',
      transliteration: 'Shabru sā\'atin khayrun min hasrati sanah',
    },
  }),
];

// ─── Hiwar (percakapan) ───────────────────────────────────────────────────────

const HIWAR: ArabiyyahContentItem[] = [
  item('hiwar', 'arabiyyah-hiwar-disiplin-bahasa', 'Menjaga Bahasa Resmi & Menghindari Pelanggaran Bahasa di Asrama', {
    titleAr: 'حِوَارٌ: أَهَمِّيَّةُ التَّكَلُّمِ بِاللُّغَةِ العَرَبِيَّةِ فِي المَهْجَعِ',
    level: 'Beginner',
    pointsDeduction: 10,
    body: 'Dialog: Zaid terkena catatan pelanggaran bahasa karena berbicara Indonesia di mahjaj, lalu Umar menyemangatinya berlatih mufradat dan hiwar.',
    meta: {
      dialogue: [
        { speaker: 'عُمَر (Umar)', arabic: 'السَّلَامُ عَلَيْكُمْ يَا زَيْدُ، لِمَاذَا أَرَاكَ حَزِينًا اليَوْمَ؟', indonesian: 'Assalamu\'alaikum wahai Zaid, mengapa aku melihatmu bersedih hari ini?' },
        { speaker: 'زَيْد (Zaid)', arabic: 'وَعَلَيْكُمُ السَّلَامُ يَا عُمَرُ، لَقَدْ نَسِيتُ وَتَكَلَّمْتُ بِاللُّغَةِ الإِنْدُونِيسِيَّةِ فِي المَهْجَعِ.', indonesian: 'Wa\'alaikumsalam wahai Umar, sungguh aku lupa lalu berbicara bahasa Indonesia di asrama.' },
        { speaker: 'عُمَر (Umar)', arabic: 'هَلْ سَجَّلَكَ جَاسُوسُ اللُّغَةِ فِي قَائِمَةِ المُخَالَفَاتِ؟', indonesian: 'Apakah pengawas bahasa mencatatmu dalam daftar pelanggaran?' },
        { speaker: 'زَيْد (Zaid)', arabic: 'نَعَمْ، وَأَعْطَانِي وَاجِبًا لِحِفْظِ المُفْرَدَاتِ وَمُمَارَسَةِ هَذَا الحِوَارِ.', indonesian: 'Ya, dan dia memberiku tugas menghafal kosakata serta mempraktikkan percakapan ini.' },
        { speaker: 'عُمَر (Umar)', arabic: 'لَا بَأْسَ يَا أَخِي، هَذَا لِمَصْلَحَتِنَا حَتَّى نَتَعَوَّدَ عَلَى الفَصَاحَةِ!', indonesian: 'Tidak apa-apa saudaraku, ini demi kebaikan kita agar terbiasa fasih berbahasa!' },
        { speaker: 'زَيْد (Zaid)', arabic: 'شُكْرًا لَكَ، هَيَّا بِنَا نَتَدَرَّبُ مَعًا الآنَ بِكُلِّ حَمَاسٍ.', indonesian: 'Terima kasih, mari kita berlatih bersama sekarang dengan penuh semangat.' },
      ],
      mufradat: [
        { arabic: 'حَزِينٌ', indonesian: 'sedih / murung' },
        { arabic: 'نَسِيَ - يَنْسَى', indonesian: 'lupa' },
        { arabic: 'المَهْجَعُ', indonesian: 'asrama / kamar tidur santri' },
        { arabic: 'جَاسُوسُ اللُّغَةِ', indonesian: 'pengawas bahasa / jasasus' },
        { arabic: 'مُخَالَفَةٌ', indonesian: 'pelanggaran disiplin' },
        { arabic: 'الفَصَاحَةُ', indonesian: 'kefasihan berbicara' },
      ],
      grammarNotes: [
        'Kata «لِمَاذَا» digunakan untuk menanyakan sebab atau alasan ("mengapa").',
        'Fi\'il madhi «نَسِيتُ» bersambung dengan dhomir ta\' fa\'il mutakallim ("aku telah lupa").',
        'Struktur «هَيَّا بِنَا» adalah ungkapan ajakan fushah yang bermakna "Mari kita bersama-sama".',
      ],
      practiceFillInBlanks: [
        { question: 'تَكَلَّمْتُ بِاللُّغَةِ العَرَبِيَّةِ فِي _______ كَيْ أَتَعَوَّدَ عَلَيْهَا.', blankWord: 'المَهْجَعِ', hint: 'Kosakata: asrama / kobong' },
        { question: 'هَيَّا بِنَا نَتَدَرَّبُ عَلَى الحِوَارِ بِكُلِّ _______.', blankWord: 'حَمَاسٍ', hint: 'Kosakata: semangat' },
      ],
      practiceTranslation: [
        { indonesian: 'Saya tidak akan melanggar disiplin bahasa lagi.', correctArabic: 'لَنْ أُخَالِفَ نِظَامَ اللُّغَةِ مَرَّةً أُخْرَى.' },
        { indonesian: 'Bahasa Arab adalah bahasa Al-Qur\'an.', correctArabic: 'اللُّغَةُ العَرَبِيَّةُ هِيَ لُغَةُ القُرْآنِ.' },
      ],
      answerKey: [
        'Jawaban Isian 1: المَهْجَعِ',
        'Jawaban Isian 2: حَمَاسٍ',
        'Jawaban Terjemahan 1: لَنْ أُخَالِفَ نِظَامَ اللُّغَةِ مَرَّةً أُخْرَى',
        'Jawaban Terjemahan 2: اللُّغَةُ العَرَبِيَّةُ هِيَ لُغَةُ القُرْآنِ',
      ],
    },
  }),
  item('hiwar', 'arabiyyah-hiwar-waktu-masjid', 'Ketepatan Waktu ke Masjid & Menyusun Sandal', {
    titleAr: 'حِوَارٌ: الاسْتِعْدَادُ لِلصَّلَاةِ وَتَرْتِيبُ النِّعَالِ',
    level: 'Beginner',
    pointsDeduction: 10,
    body: 'Dialog: Hasan mengajak Ibrahim segera ke masjid, mengingatkan peci dan penataan sandal di rak.',
    meta: {
      dialogue: [
        { speaker: 'حَسَن (Hasan)', arabic: 'أَسْرِعْ يَا إِبْرَاهِيمُ! لَقَدْ رُفِعَ أَذَانُ الظُّهْرِ.', indonesian: 'Cepatlah wahai Ibrahim! Adzan Dzuhur telah berkumandang.' },
        { speaker: 'إِبْرَاهِيم (Ibrahim)', arabic: 'أَنَا قَادِمٌ يَا حَسَنُ، أَنَا أَتَوَضَّأُ الآنَ فِي المِيضَأَةِ.', indonesian: 'Aku datang wahai Hasan, aku sedang berwudhu sekarang di tempat wudhu.' },
        { speaker: 'حَسَن (Hasan)', arabic: 'لَا تَنْسَ أَنْ تَرْتَدِيَ قَلَنْسُوَتَكَ البَيْضَاءَ قَبْلَ الدُّخُولِ.', indonesian: 'Jangan lupa mengenakan peci putihmu sebelum masuk masjid.' },
        { speaker: 'إِبْرَاهِيم (Ibrahim)', arabic: 'حَسَنًا، وَسَأُوَجِّهُ نَعْلِي نَحْوَ الخَارِجِ عَلَى الرَّفِّ.', indonesian: 'Baiklah, dan aku akan mengarahkan sandalku ke arah luar di atas rak.' },
        { speaker: 'حَسَن (Hasan)', arabic: 'أَحْسَنْتَ صَنِيعًا، تَرْتِيبُ الأَحْذِيَةِ يَدُلُّ عَلَى حُسْنِ الأَدَبِ.', indonesian: 'Bagus sekali perbuatanmu, menata alas kaki menunjukkan keindahan adab.' },
      ],
      mufradat: [
        { arabic: 'أَسْرِعْ', indonesian: 'bergegaslah / cepatlah' },
        { arabic: 'أَذَانٌ', indonesian: 'panggilan shalat' },
        { arabic: 'مِيضَأَةٌ', indonesian: 'tempat berwudhu' },
        { arabic: 'قَلَنْسُوَةٌ', indonesian: 'peci / kopiah' },
        { arabic: 'نَعْلٌ - نِعَالٌ', indonesian: 'sandal' },
        { arabic: 'رَفٌّ - رُفُوفٌ', indonesian: 'rak susun' },
      ],
      grammarNotes: [
        '«أَسْرِعْ»: Fi\'il amr mabni \'alas-sukun untuk dhomir anta.',
        '«لَا تَنْسَ»: «لَا» nahiyah (larangan), huruf illat alif dibuang.',
        '«قَلَنْسُوَةَكَ»: Isim maf\'ul bih manshub bersambung dengan dhomir kaf.',
      ],
      practiceFillInBlanks: [
        { question: 'وَضَعْتُ حِذَائِي عَلَى _______ المُخَصَّصِ لِلنِّعَالِ.', blankWord: 'الرَّفِّ', hint: 'Kosakata: rak' },
        { question: 'لَبِسَ الطَّالِبُ _______ عَلَى رَأْسِهِ عِنْدَ الصَّلَاةِ.', blankWord: 'القَلَنْسُوَةَ', hint: 'Kosakata: peci' },
      ],
      practiceTranslation: [
        { indonesian: 'Kami shalat berjamaah di shaf pertama.', correctArabic: 'نُصَلِّي جَمَاعَةً فِي الصَّفِّ الأَوَّلِ.' },
        { indonesian: 'Susunlah sandalmu dengan rapi.', correctArabic: 'رَتِّبْ نَعْلَكَ بِانْتِظَامٍ.' },
      ],
      answerKey: [
        'Jawaban Isian 1: الرَّفِّ',
        'Jawaban Isian 2: القَلَنْسُوَةَ',
        'Jawaban Terjemahan 1: نُصَلِّي جَمَاعَةً فِي الصَّفِّ الأَوَّلِ',
        'Jawaban Terjemahan 2: رَتِّبْ نَعْلَكَ بِانْتِظَامٍ',
      ],
    },
  }),
  item('hiwar', 'arabiyyah-hiwar-kantin-kelas', 'Tidak Terlambat dari Kantin Menuju Kelas', {
    titleAr: 'حِوَارٌ: الانْضِبَاطُ فِي الفَصْلِ بَعْدَ تَنَاوُلِ الطَّعَامِ',
    level: 'Intermediate',
    pointsDeduction: 15,
    body: 'Dialog: Ahmad mengingatkan Khalid agar segera menghabiskan minuman dan membereskan gelas seusai bel, karena terlambat dari pelajaran adalah pelanggaran.',
    meta: {
      dialogue: [
        { speaker: 'أَحْمَد (Ahmad)', arabic: 'يَا خَالِدُ، هَلْ سَمِعْتَ صَوْتَ الجَرَسِ يَدُقُّ مُنْذُ لَحَظَاتٍ؟', indonesian: 'Wahai Khalid, apakah engkau mendengar suara bel berbunyi beberapa saat yang lalu?' },
        { speaker: 'خَالِد (Khalid)', arabic: 'نَعَمْ سَمِعْتُهُ، وَلَكِنِّي لَمْ أَنْتَهِ مِنْ شُرْبِ هَذَا العَصِيرِ بَعْدُ.', indonesian: 'Ya aku mendengarnya, akan tetapi aku belum selesai meminum jus ini.' },
        { speaker: 'أَحْمَد (Ahmad)', arabic: 'اِشْرَبْهُ سَرِيعًا دُونَ عَجَلَةٍ، لِأَنَّ مُعَلِّمَ الفِقْهِ سَيَدْخُلُ الفَصْلَ حَالًا.', indonesian: 'Minumlah segera tanpa tergesa-gesa berlebihan, karena guru Fiqih akan segera memasuki kelas sekarang.' },
        { speaker: 'خَالِد (Khalid)', arabic: 'مَعَكَ الحَقُّ، التَّأَخُّرُ عَنِ الدَّرْسِ يُعَدُّ مُخَالَفَةً لِنِظَامِ المَعْهَدِ.', indonesian: 'Engkau benar, terlambat dari pelajaran dianggap pelanggaran terhadap tata tertib pondok.' },
        { speaker: 'أَحْمَد (Ahmad)', arabic: 'أَعِدِ الكُوبَ إِلَى مَكَانِهِ وَضَعِ القُمَامَةَ فِي سَلَّةِ المُهْمَلَاتِ، ثُمَّ لِنُسْرِعْ!', indonesian: 'Kembalikan gelas ke tempatnya dan masukkan sampah ke tong sampah, lalu mari bergegas!' },
      ],
      mufradat: [
        { arabic: 'جَرَسٌ', indonesian: 'bel tanda waktu' },
        { arabic: 'عَصِيرٌ', indonesian: 'minuman jus buah' },
        { arabic: 'عَجَلَةٌ', indonesian: 'tergesa-gesa / terburu-buru' },
        { arabic: 'مَعَكَ الحَقُّ', indonesian: 'kamu benar' },
        { arabic: 'تَأَخُّرٌ', indonesian: 'keterlambatan' },
        { arabic: 'سَلَّةُ المُهْمَلَاتِ', indonesian: 'tong / keranjang sampah' },
      ],
      grammarNotes: [
        '«سَمِعْتَ»: Dhomir mukhatab mudzakkar (kamu laki-laki telah mendengar).',
        '«لَمْ أَنْتَهِ»: «لَمْ» huruf jazam penafian masa lampau, huruf ya\' dibuang.',
        '«سَيَدْخُلُ»: Huruf sin tanfis menunjukkan perbuatan masa depan dekat ("akan segera masuk").',
      ],
      practiceFillInBlanks: [
        { question: 'يَرْمِي الطَّالِبُ القُمَامَةَ فِي سَلَّةِ _______.', blankWord: 'المُهْمَلَاتِ', hint: 'Kosakata: tong sampah' },
        { question: 'دَقَّ _______ مُعْلِنًا بَدْءَ الحِصَّةِ الأُولَى.', blankWord: 'الجَرَسُ', hint: 'Kosakata: bel' },
      ],
      practiceTranslation: [
        { indonesian: 'Saya mengembalikan piring ke tempat pencucian.', correctArabic: 'أُعِيدُ الصَّحْنَ إِلَى مَكَانِ الغَسْلِ.' },
        { indonesian: 'Ustadz telah masuk ke dalam kelas.', correctArabic: 'دَخَلَ الأُسْتَاذُ إِلَى الفَصْلِ.' },
      ],
      answerKey: [
        'Jawaban Isian 1: المُهْمَلَاتِ',
        'Jawaban Isian 2: الجَرَسُ',
        'Jawaban Terjemahan 1: أُعِيدُ الصَّحْنَ إِلَى مَكَانِ الغَسْلِ',
        'Jawaban Terjemahan 2: دَخَلَ الأُسْتَاذُ إِلَى الفَصْلِ',
      ],
    },
  }),
];

// ─── Mufradat (kosakata tematik) ──────────────────────────────────────────────

const MUFRADAT: ArabiyyahContentItem[] = [
  item('mufradat', 'arabiyyah-mufradat-fasilitas', 'Fasilitas Ma\'had', {
    titleAr: 'مُرَفَّاتُ المَعْهَدِ',
    level: 'Beginner',
    body: 'Kosakata fasilitas pondok: asrama, kantin, dan tempat wudhu beserta bentuk jamak dan contoh kalimatnya.',
    meta: {
      kategori: 'fasilitas',
      mufradat: [
        { arabic: 'مَهْجَعٌ', plural: 'مَهَاجِعُ', indonesian: 'Asrama / Kamar tidur santri', example: 'يَنَامُ الطُّلَّابُ فِي المَهْجَعِ بَعْدَ مُرَاجَعَةِ الدُّرُوسِ.', exampleId: 'Para santri tidur di asrama setelah mengulang pelajaran.' },
        { arabic: 'مَقْصَفٌ', plural: 'مَقَاصِفُ', indonesian: 'Kantin / Ruang makan', example: 'يَشْتَرِي زَيْدٌ وَجْبَةَ الإِفْطَارِ مِنَ المَقْصَفِ.', exampleId: 'Zaid membeli menu sarapan dari kantin.' },
        { arabic: 'مِيضَأَةٌ', plural: 'مَيَاضِئُ', indonesian: 'Tempat wudhu', example: 'يَتَوَضَّأُ المُصَلُّونَ فِي المِيضَأَةِ قَبْلَ دُخُولِ المَسْجِدِ.', exampleId: 'Orang-orang shalat berwudhu di tempat wudhu sebelum masuk masjid.' },
      ],
    },
  }),
  item('mufradat', 'arabiyyah-mufradat-alat-tulis', 'Perlengkapan Belajar', {
    titleAr: 'أَدَوَاتُ الدِّرَاسَةِ',
    level: 'Beginner',
    body: 'Kosakata alat tulis dan buku pelajaran.',
    meta: {
      kategori: 'alat_tulis',
      mufradat: [
        { arabic: 'قَلَمٌ', plural: 'أَقْلَامٌ', indonesian: 'Pena / Pulpen', example: 'يَكْتُبُ التِّلْمِيذُ الفَوَائِدَ بِالقَلَمِ فِي دَفْتَرِهِ.', exampleId: 'Santri menulis faedah-faedah ilmu dengan pulpen di bukunya.' },
        { arabic: 'كِتَابٌ', plural: 'كُتُبٌ', indonesian: 'Kitab / Buku pelajaran', example: 'حَمَلَ الطَّالِبُ كِتَابَ الفِقْهِ إِلَى الفَصْلِ.', exampleId: 'Santri membawa kitab Fiqih ke dalam ruang kelas.' },
        { arabic: 'دَفْتَرٌ', plural: 'دَفَاتِرُ', indonesian: 'Buku catatan / Tulis', example: 'قَيِّدْ صَيْدَ العِلْمِ فِي دَفْتَرِكَ كَيْ لَا تَنْسَاهُ.', exampleId: 'Ikatlah buruan ilmumu di buku catatarmu agar engkau tidak melupakannya.' },
      ],
    },
  }),
  item('mufradat', 'arabiyyah-mufradat-ibadah-busana', 'Ibadah & Busana', {
    titleAr: 'العِبَادَةُ وَالمَلَابِسُ',
    level: 'Beginner',
    body: 'Kosakata peci, sandal, dan sajadah — atribut yang juga menjadi objek pemeriksaan kedisiplinan pondok.',
    meta: {
      kategori: 'ibadah',
      mufradat: [
        { arabic: 'قَلَنْسُوَةٌ', plural: 'قَلَانِسُ', indonesian: 'Peci / Kopiah', example: 'يَرْتَدِي كُلُّ طَالِبٍ قَلَنْسُوَةً بَيْضَاءَ أَوْ سَوْدَاءَ.', exampleId: 'Setiap santri mengenakan peci putih atau hitam.' },
        { arabic: 'نَعْلٌ', plural: 'نِعَالٌ', indonesian: 'Sandal / Alas kaki', example: 'وَضَعَ عُمَرُ نَعْلَهُ عَلَى الرَّفِّ بِكُلِّ نِظَامٍ.', exampleId: 'Umar meletakkan sandalnya di rak dengan penuh ketertiban.' },
        { arabic: 'سَجَّادَةٌ', plural: 'سَجَّادَاتٌ', indonesian: 'Sajadah shalat', example: 'بَسَطَ المُؤَذِّنُ السَّجَّادَةَ فِي الصَّفِّ الأَوَّلِ.', exampleId: 'Muadzin membentangkan sajadah di shaf pertama.' },
      ],
    },
  }),
  item('mufradat', 'arabiyyah-mufradat-waktu-aktivitas', 'Waktu, Disiplin & Kata Kerja', {
    titleAr: 'الوَقْتُ وَالانْضِبَاطُ وَالأَفْعَالُ',
    level: 'Intermediate',
    body: 'Kosakata bel, pelanggaran, dan fi\'il aktif untuk percakapan harian.',
    meta: {
      kategori: 'waktu',
      mufradat: [
        { arabic: 'جَرَسٌ', plural: 'أَجْرَاسٌ', indonesian: 'Bel tanda waktu', example: 'دَقَّ الجَرَسُ فَتَوَجَّهَ الجَمِيعُ إِلَى قَاعَةِ الدَّرْسِ.', exampleId: 'Bel berbunyi lalu semua orang bergegas ke ruang belajar.' },
        { arabic: 'مُخَالَفَةٌ', plural: 'مُخَالَفَاتٌ', indonesian: 'Pelanggaran disiplin', example: 'احْرِصْ عَلَى النِّظَامِ لِتَتَجَنَّبَ أَيَّ مُخَالَفَةٍ لُغَوِيَّةٍ.', exampleId: 'Jagalah ketertiban agar terhindar dari segala pelanggaran bahasa.' },
        { arabic: 'تَكَلَّمَ - يَتَكَلَّمُ', plural: 'تَكَلُّمٌ (Mashdar)', indonesian: 'Berbicara / Mengobrol', example: 'نَتَكَلَّمُ بِاللُّغَةِ العَرَبِيَّةِ دَاخِلَ حَرَمِ المَعْهَدِ.', exampleId: 'Kami berbicara dengan bahasa Arab di dalam lingkungan ma\'had.' },
      ],
    },
  }),
];

// ─── Kalimat harian (kalimat praktis) ─────────────────────────────────────────

const KALIMAT_HARIAN: ArabiyyahContentItem[] = [
  item('kalimat_harian', 'arabiyyah-kalimat-izin-1', 'Izin & Keperluan', {
    titleAr: 'إِذْنٌ وَحَاجَةٌ',
    body: 'Wahai Ustadz, izinkan saya pergi ke kamar mandi, mohon perkenannya.',
    bodyAr: 'يَا أُسْتَاذُ، اسْمَحْ لِي أَنْ أَذْهَبَ إِلَى دَوْرَةِ المِيَاهِ مِنْ فَضْلِكَ.',
    meta: {
      kategori: 'izin',
      konteks: 'Meminta izin secara santun kepada guru saat jam belajar di kelas.',
      nahwuSingkat: '«اسْمَحْ»: Fi\'il amr mabni \'alas sukun. «أَنْ أَذْهَبَ»: Fi\'il mudhari\' manshub dengan an mashdariyyah.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-izin-2', 'Izin & Keperluan', {
    titleAr: 'الذَّهَابُ إِلَى العِيَادَةِ',
    body: 'Saya meminta izin kepadamu wahai pembina asrama untuk pergi ke klinik pondok karena saya sakit.',
    bodyAr: 'أَسْتَأْذِنُكَ يَا مُشْرِفَ المَهْجَعِ لِلذَّهَابِ إِلَى عِيَادَةِ المَعْهَدِ لِأَنِّي مَرِيضٌ.',
    meta: {
      kategori: 'izin',
      konteks: 'Izin ke poskestren / klinik asrama saat kondisi badan kurang sehat.',
      nahwuSingkat: '«أَسْتَأْذِنُكَ»: Fi\'il mudhari\' marfu\' bersambung dhomir kaf maf\'ul bih.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-masjid-1', 'Di Masjid & Ibadah', {
    titleAr: 'تَسْوِيَةُ الصُّفُوفِ',
    body: 'Luruskan dan rapatkan shaf-shaf kalian, karena merapikan shaf adalah kesempurnaan shalat.',
    bodyAr: 'سَوُّوا صُفُوفَكُمْ وَتَرَاصُّوا، فَإِنَّ تَسْوِيَةَ الصَّفِّ مِنْ تَمَامِ الصَّلَاةِ.',
    meta: {
      kategori: 'masjid',
      konteks: 'Aba-aba imam atau takmir masjid sebelum memulai shalat berjamaah.',
      nahwuSingkat: '«سَوُّوا»: Fi\'il amr mabni \'ala hadzfin nun. «إِنَّ تَسْوِيَةَ»: Isim inna manshub bil fathah.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-masjid-2', 'Di Masjid & Ibadah', {
    titleAr: 'تَرْتِيبُ النِّعَالِ',
    body: 'Susunlah sandal kalian di rak yang disediakan dan jangan biarkan berserakan.',
    bodyAr: 'رَتِّبُوا نِعَالَكُمْ عَلَى الرُّفُوفِ المُخَصَّصَةِ وَلَا تَتْرُكُوهَا مُبَعْثَرَةً.',
    meta: {
      kategori: 'masjid',
      konteks: 'Pengumuman takmir di serambi masjid menjelang waktu shalat.',
      nahwuSingkat: '«وَلَا تَتْرُكُوهَا»: La nahiyah + fi\'il mudhari\' majzum dengan hadzfin nun.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-kelas-1', 'Di Kelas & Belajar', {
    titleAr: 'فَتْحُ الكُتُبِ',
    body: 'Bukalah kitab-kitab kalian pada halaman kesepuluh dan bacalah teks dengan seksama.',
    bodyAr: 'افْتَحُوا كُتُبَكُمْ عَلَى الصَّفْحَةِ العَاشِرَةِ وَاقْرَؤُوا النَّصَّ بِتَأَنٍّ.',
    meta: {
      kategori: 'kelas',
      konteks: 'Instruksi guru saat membuka kajian kitab di kelas.',
      nahwuSingkat: '«افْتَحُوا»: Fi\'il amr lil jama\'ah. «بِتَأَنٍّ»: Jar wa majrur bermakna tenang/hati-hati.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-kelas-2', 'Di Kelas & Belajar', {
    titleAr: 'طَلَبُ تَكْرَارِ الشَّرْحِ',
    body: 'Mohon maaf wahai Ustadz, apakah engkau berkenan mengulang penjelasan sekali lagi?',
    bodyAr: 'عَفْوًا يَا أُسْتَاذُ، هَلْ يُمْكِنُكَ أَنْ تُعِيدَ الشَّرْحَ مَرَّةً أُخْرَى؟',
    meta: {
      kategori: 'kelas',
      konteks: 'Santri bertanya dengan adab mulia saat belum memahami materi.',
      nahwuSingkat: '«هَلْ يُمْكِنُكَ»: Istifham sopan. «أَنْ تُعِيدَ»: Fi\'il mudhari\' manshub.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-kantin-1', 'Di Kantin & Makan', {
    titleAr: 'طَلَبُ الطَّعَامِ',
    body: 'Berikan saya porsi makan siang dan segelas air jernih, semoga Allah membalasmu dengan kebaikan.',
    bodyAr: 'أَعْطِنِي وُجْبَةَ الغَدَاءِ وَكُوبًا مِنَ المَاءِ النَّقِيِّ، جَزَاكَ اللهُ خَيْرًا.',
    meta: {
      kategori: 'kantin',
      konteks: 'Memesan makanan di kasir kantin asrama dengan bahasa resmi.',
      nahwuSingkat: '«أَعْطِنِي»: Fi\'il amr mabni \'ala hadzfi harfil \'illah + ya\' mutakallim.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-kantin-2', 'Di Kantin & Makan', {
    titleAr: 'آدَابُ الطَّعَامِ',
    body: 'Santaplah makanan kalian dengan tangan kanan dan jangan berlebih-lebihan, sungguh mubazir itu tercela.',
    bodyAr: 'تَنَاوَلُوا طَعَامَكُمْ بِاليَدِ اليُمْنَى وَلَا تُسْرِفُوا، فَإِنَّ التَّبْذِيرَ مَذْمُومٌ.',
    meta: {
      kategori: 'kantin',
      konteks: 'Adab makan bersama santri di ruang makan / kantin.',
      nahwuSingkat: '«بِاليَدِ اليُمْنَى»: Na\'at majrur bil kasratil muqaddarah.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-asrama-1', 'Di Asrama & Tidur', {
    titleAr: 'وَقْتُ النَّوْمِ',
    body: 'Telah tiba waktu tidur, matikan lampu-lampu dan jagalah ketenangan di dalam kamar.',
    bodyAr: 'حَانَ وَقْتُ النَّوْمِ، أَطْفِئُوا المَصَابِيحَ وَالْزَمُوا الهُدُوءَ فِي الغُرَفِ.',
    meta: {
      kategori: 'asrama',
      konteks: 'Pemberitahuan piket asrama saat jam malam pukul 22.00 WIB.',
      nahwuSingkat: '«حَانَ وَقْتُ»: Fi\'il madhi + fa\'il marfu\'. «أَطْفِئُوا»: Fi\'il amr jama\'ah.',
    },
  }),
  item('kalimat_harian', 'arabiyyah-kalimat-tahiyyat-1', 'Sapaan & Adab Harian', {
    titleAr: 'صَبَاحُ الخَيْرِ',
    body: 'Selamat pagi wahai saudaraku, bagaimana kabarmu pagi hari ini dalam menuntut ilmu?',
    bodyAr: 'صَبَاحَ الخَيْرِ يَا أَخِي، كَيْفَ أَصْبَحْتَ اليَوْمَ فِي طَلَبِ العِلْمِ؟',
    meta: {
      kategori: 'tahiyyat',
      konteks: 'Sapaan hangat antar santri saat berangkat menuju masjid atau kelas.',
      nahwuSingkat: '«صَبَاحَ الخَيْرِ»: Zharaf zaman manshub. «كَيْفَ أَصْبَحْتَ»: Fi\'il madhi naqish.',
    },
  }),
];

export const ARABIYYAH_BAWAAN: ArabiyyahContentItem[] = [
  ...MAKLUMAT,
  ...KHUTBAH,
  ...NASEHAT,
  ...HIWAR,
  ...MUFRADAT,
  ...KALIMAT_HARIAN,
];

export function bawaanUntukKind(kind: ArabiyyahContentKind): ArabiyyahContentItem[] {
  return ARABIYYAH_BAWAAN.filter(i => i.kind === kind);
}
