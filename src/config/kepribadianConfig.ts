export type LembagaCode = 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';

export interface KepribadianAspek {
  id: string;
  no: number;
  label: string;
  bagian: 'A' | 'B';
}

export interface KepribadianRubrikItem {
  arahan: string;
  indikator: Record<1 | 2 | 3 | 4, string>;
}

export const DEFAULT_KEPRIBADIAN_RUBRIK: Record<string, KepribadianRubrikItem> = {
  kedisiplinan: {
    arahan: 'Amati ketepatan waktu hadir di halaqah, kelas, shalat berjamaah, serta kepatuhan terhadap tata tertib pesantren.',
    indikator: {
      1: 'Sering terlambat, kerap melanggar tata tertib, dan perlu teguran berulang.',
      2: 'Sesekali terlambat atau melanggar aturan ringan, namun masih mau diarahkan.',
      3: 'Umumnya tepat waktu dan mematuhi sebagian besar tata tertib dengan baik.',
      4: 'Selalu tepat waktu, tertib, dan menjadi teladan kedisiplinan bagi santri lain.',
    },
  },
  kebersihan: {
    arahan: 'Amati kerapian berpakaian, kebersihan diri, serta kepedulian menjaga kebersihan kamar, kelas, dan lingkungan.',
    indikator: {
      1: 'Kurang menjaga kebersihan diri, pakaian, maupun kerapian tempat tinggal.',
      2: 'Kebersihan diri dan lingkungan cukup terjaga jika diingatkan oleh pembina.',
      3: 'Menjaga kebersihan diri, berpakaian rapi, dan ikut piket kebersihan dengan baik.',
      4: 'Sangat bersih, rapi, dan berinisiatif menjaga kebersihan lingkungan sekitar.',
    },
  },
  sopan_santun: {
    arahan: 'Amati adab berbicara dan bersikap terhadap ustadz/guru, orang tua, tamu, dan sesama santri.',
    indikator: {
      1: 'Sering berbicara atau bersikap kurang sopan terhadap guru maupun teman.',
      2: 'Bersikap sopan pada situasi tertentu, namun terkadang masih terbawa emosi.',
      3: 'Bertutur kata baik, menghormati ustadz/ustadzah, dan ramah kepada teman.',
      4: 'Sangat santun, berakhlak mulia, tawadhu, dan konsisten menjaga adab islami.',
    },
  },
  hubungan_sosial: {
    arahan: 'Amati kemampuan bekerja sama, kepedulian, empati, dan keharmonisan pergaulan dengan teman sebaya.',
    indikator: {
      1: 'Cenderung menyendiri atau sering terlibat perselisihan dengan teman.',
      2: 'Mau bergaul dengan teman tertentu, namun kerja sama kelompok masih terbatas.',
      3: 'Mudah bergaul, mau bekerja sama, dan menjaga hubungan baik dengan teman.',
      4: 'Sangat peduli, aktif membantu teman, serta mampu merangkul dan menenangkan sekitar.',
    },
  },
  kejujuran: {
    arahan: 'Amati kesesuaian ucapan dengan perbuatan, amanah dalam tugas, serta keberanian mengakui kesalahan.',
    indikator: {
      1: 'Pernah berkata tidak jujur atau menyembunyikan kesalahan saat ditanya.',
      2: 'Umumnya jujur, namun terkadang masih ragu mengakui kekeliruan sendiri.',
      3: 'Berkata jujur, dapat dipercaya dalam tugas harian, dan tidak curang.',
      4: 'Sangat amanah, jujur dalam kondisi apa pun, dan konsisten memegang kebenaran.',
    },
  },
  kegiatan_ibadah: {
    arahan: 'Amati kekhusyukan dan keaktifan shalat berjamaah, dzikir, tilawah Al-Qur’an, serta ibadah sunnah.',
    indikator: {
      1: 'Sering menunda atau kurang bersemangat mengikuti shalat berjamaah dan ibadah.',
      2: 'Mengikuti ibadah wajib, namun masih perlu dorongan untuk tepat waktu dan sunnah.',
      3: 'Rutin shalat berjamaah, menjaga tilawah, dan mengikuti kegiatan ibadah dengan baik.',
      4: 'Sangat bersemangat beribadah, menjaga shalat awal waktu, dan rajin amalan sunnah.',
    },
  },
  kesehatan: {
    arahan: 'Amati kebugaran fisik, pola makan/istirahat, serta kebiasaan menjaga kesehatan sehari-hari.',
    indikator: {
      1: 'Sering sakit atau kurang menjaga pola makan dan waktu istirahat.',
      2: 'Kondisi fisik cukup baik, namun pola istirahat atau makan masih kurang teratur.',
      3: 'Sehat, bugar, dan mampu mengikuti seluruh aktivitas belajar serta asrama.',
      4: 'Sangat bugar, menjaga pola hidup sehat, dan aktif berolahraga secara teratur.',
    },
  },
  tanggung_jawab: {
    arahan: 'Amati kesungguhan menyelesaikan amanah, piket, tugas belajar, dan menjaga barang pribadi maupun fasilitas.',
    indikator: {
      1: 'Sering mengabaikan tugas atau amanah yang diberikan tanpa alasan jelas.',
      2: 'Menyelesaikan tugas jika dipantau atau diingatkan berulang kali.',
      3: 'Menjalankan tugas dan amanah dengan baik serta tepat waktu.',
      4: 'Sangat bertanggung jawab, tuntas dalam amanah, dan peduli menjaga fasilitas.',
    },
  },
  percaya_diri: {
    arahan: 'Amati keberanian tampil di depan umum, menyampaikan pendapat, dan keyakinan saat ujian atau praktik.',
    indikator: {
      1: 'Sangat pemalu/ragu dan sering menolak saat diminta tampil atau berpendapat.',
      2: 'Mau tampil jika didampingi atau didorong terlebih dahulu oleh pembina.',
      3: 'Cukup berani tampil, mampu menyampaikan pendapat, dan tenang saat diuji.',
      4: 'Sangat percaya diri, komunikatif, dan mampu memimpin kegiatan di depan teman.',
    },
  },
  kesungguhan: {
    arahan: 'Amati semangat belajar, ketekunan menghafal/murajaah, dan usaha memperbaiki diri dari waktu ke waktu.',
    indikator: {
      1: 'Kurang bersemangat, mudah menyerah, dan sering menunda target belajar.',
      2: 'Menunjukkan usaha belajar, namun konsistensi dan fokusnya masih naik-turun.',
      3: 'Tekun, bersungguh-sungguh mengikuti pelajaran, dan berusaha mencapai target.',
      4: 'Sangat gigih, pantang menyerah, dan terus berupaya memberikan hasil terbaik.',
    },
  },
};

export const ASPEK_AKHLAK: KepribadianAspek[] = [
  { id: 'kedisiplinan', no: 1, label: 'Kedisiplinan', bagian: 'A' },
  { id: 'kebersihan', no: 2, label: 'Kebersihan', bagian: 'A' },
  { id: 'sopan_santun', no: 3, label: 'Sopan Santun', bagian: 'A' },
  { id: 'hubungan_sosial', no: 4, label: 'Hubungan Sosial', bagian: 'A' },
  { id: 'kejujuran', no: 5, label: 'Kejujuran', bagian: 'A' },
  { id: 'kegiatan_ibadah', no: 6, label: 'Kegiatan Ibadah', bagian: 'A' },
];

export const ASPEK_KEPRIBADIAN: KepribadianAspek[] = [
  { id: 'kesehatan', no: 1, label: 'Kesehatan', bagian: 'B' },
  { id: 'tanggung_jawab', no: 2, label: 'Tanggung Jawab', bagian: 'B' },
  { id: 'percaya_diri', no: 3, label: 'Percaya Diri', bagian: 'B' },
  { id: 'kesungguhan', no: 4, label: 'Kesungguhan', bagian: 'B' },
];

export const ALL_ASPEK_KEPRIBADIAN: KepribadianAspek[] = [
  ...ASPEK_AKHLAK,
  ...ASPEK_KEPRIBADIAN,
];

export type KepribadianScoresMap = Record<string, number>;

export interface KepribadianPenaltyRule {
  graceThreshold: number; // Batas toleransi poin pelanggaran (default: 5)
  penaltyWeight: number;  // Bobot pengurang per poin di atas batas (default: 0.5)
}

export interface KepribadianLembagaKop {
  namaYayasan: string;
  namaLembagaKop: string;
  namaLembagaJudul: string;
  alamat: string;
  telpEmail: string;
  kepalaMadrasah: string;
}

export interface KepribadianSettings {
  tempatDefault: string;
  tanggalDefault: string;
  penaltyRule: KepribadianPenaltyRule;
  lembagaKop: Record<LembagaCode, KepribadianLembagaKop>;
  waliKelasOverride: Record<string, string>;
  rubrikCustom?: Record<string, KepribadianRubrikItem>;
}

export interface StudentKepribadianRecord {
  studentId: string;
  nis: string;
  nama: string;
  kelas: string;
  lembaga: string;
  tahunAjaran: string;
  semester: '1' | '2';
  scores: KepribadianScoresMap;
  poinPelanggaranOverride?: number | null;
  waliKelas?: string;
  updatedAt?: string;
  updatedBy?: string;
}

export const DEFAULT_PENALTY_RULE: KepribadianPenaltyRule = {
  graceThreshold: 5,
  penaltyWeight: 0.5,
};

export const DEFAULT_LEMBAGA_KOP: Record<LembagaCode, KepribadianLembagaKop> = {
  MTA: {
    namaYayasan: 'PONDOK PESANTREN\nISLAMIC CENTER AT-TAUHID BANGKA BELITUNG',
    namaLembagaKop: "MA'HAD TAHFIDZ AL-QUR'AN AT-TAUHID PANGKALPINANG",
    namaLembagaJudul: 'MTA At-Tauhid Pangkalpinang',
    alamat: 'Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang',
    telpEmail: 'Telp. 0852-6868-0049 E-mail : mtaattauhid@gmail.com',
    kepalaMadrasah: 'Azali',
  },
  SDITA: {
    namaYayasan: 'PONDOK PESANTREN\nISLAMIC CENTER AT-TAUHID BANGKA BELITUNG',
    namaLembagaKop: "SD ISLAM TAHFIZH AL-QUR'AN AT-TAUHID PANGKALPINANG",
    namaLembagaJudul: 'SDITA At-Tauhid Pangkalpinang',
    alamat: 'Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang',
    telpEmail: 'Telp. 0852-6868-0049 E-mail : sditaattauhid@gmail.com',
    kepalaMadrasah: 'Kepala Sekolah SDITA',
  },
  SMPITA: {
    namaYayasan: 'PONDOK PESANTREN\nISLAMIC CENTER AT-TAUHID BANGKA BELITUNG',
    namaLembagaKop: "SMP ISLAM TAHFIZH AL-QUR'AN AT-TAUHID PANGKALPINANG",
    namaLembagaJudul: 'SMPITA At-Tauhid Pangkalpinang',
    alamat: 'Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang',
    telpEmail: 'Telp. 0852-6868-0049 E-mail : smpitaattauhid@gmail.com',
    kepalaMadrasah: 'Kepala Sekolah SMPITA',
  },
  SMAITA: {
    namaYayasan: 'PONDOK PESANTREN\nISLAMIC CENTER AT-TAUHID BANGKA BELITUNG',
    namaLembagaKop: "SMA ISLAM TAHFIZH AL-QUR'AN AT-TAUHID PANGKALPINANG",
    namaLembagaJudul: 'SMAITA At-Tauhid Pangkalpinang',
    alamat: 'Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang',
    telpEmail: 'Telp. 0852-6868-0049 E-mail : smaitaattauhid@gmail.com',
    kepalaMadrasah: 'Kepala Sekolah SMAITA',
  },
};

export const DEFAULT_KEPRIBADIAN_SETTINGS: KepribadianSettings = {
  tempatDefault: 'Pangkalpinang',
  tanggalDefault: '19 Desember 2025',
  penaltyRule: { ...DEFAULT_PENALTY_RULE },
  lembagaKop: DEFAULT_LEMBAGA_KOP,
  waliKelasOverride: {},
};

export const getItemPredikatLabel = (skor?: number): string => {
  if (!skor || skor <= 0) return '-';
  if (skor >= 4) return 'Sangat Baik';
  if (skor === 3) return 'Baik';
  if (skor === 2) return 'Cukup';
  return 'Kurang';
};

export const getPredikatHuruf = (nilai: number): 'A' | 'B' | 'C' | 'D' => {
  if (nilai >= 90) return 'A';
  if (nilai >= 80) return 'B';
  if (nilai >= 70) return 'C';
  return 'D';
};

export const getPredikatHurufLabel = (huruf: string): string => {
  switch (huruf) {
    case 'A':
      return 'Sangat Baik';
    case 'B':
      return 'Baik';
    case 'C':
      return 'Cukup';
    default:
      return 'Kurang';
  }
};

export interface KepribadianSummary {
  totalA: number;
  skorA: number;
  predikatA: 'A' | 'B' | 'C' | 'D';
  totalB: number;
  skorB: number;
  predikatB: 'A' | 'B' | 'C' | 'D';
  skorAwal: number;
  poinPelanggaran: number;
  poinKenaPotong: number;
  potonganNilai: number;
  skorAkhir: number;
  predikatAkhir: 'A' | 'B' | 'C' | 'D';
  isComplete: boolean;
}

export const calculateKepribadianSummary = (
  scores: KepribadianScoresMap = {},
  poinPelanggaran = 0,
  penaltyRule: KepribadianPenaltyRule = DEFAULT_PENALTY_RULE
): KepribadianSummary => {
  const safeScore = (id: string) => {
    const val = Number(scores[id]);
    if (!Number.isFinite(val) || val <= 0) return 0;
    return Math.min(4, Math.max(1, val));
  };

  const totalA = ASPEK_AKHLAK.reduce((sum, item) => sum + safeScore(item.id), 0);
  const totalB = ASPEK_KEPRIBADIAN.reduce((sum, item) => sum + safeScore(item.id), 0);

  const filledCount = ALL_ASPEK_KEPRIBADIAN.filter((item) => safeScore(item.id) > 0).length;
  const isComplete = filledCount === ALL_ASPEK_KEPRIBADIAN.length;

  const maxA = ASPEK_AKHLAK.length * 4; // 24
  const maxB = ASPEK_KEPRIBADIAN.length * 4; // 16
  const maxTotal = maxA + maxB; // 40

  const skorA = Number(((totalA / maxA) * 100).toFixed(1));
  const skorB = Number(((totalB / maxB) * 100).toFixed(1));
  const skorAwal = Number((((totalA + totalB) / maxTotal) * 100).toFixed(1));

  const poin = Math.max(0, Number(poinPelanggaran) || 0);
  const grace = Math.max(0, Number(penaltyRule.graceThreshold) || 0);
  const weight = Math.max(0, Number(penaltyRule.penaltyWeight) || 0);

  const poinKenaPotong = Math.max(0, poin - grace);
  const potonganNilai = Number((poinKenaPotong * weight).toFixed(1));
  const skorAkhir = Math.max(0, Number((skorAwal - potonganNilai).toFixed(1)));

  return {
    totalA,
    skorA,
    predikatA: getPredikatHuruf(skorA),
    totalB,
    skorB,
    predikatB: getPredikatHuruf(skorB),
    skorAwal,
    poinPelanggaran: poin,
    poinKenaPotong,
    potonganNilai,
    skorAkhir,
    predikatAkhir: getPredikatHuruf(skorAkhir),
    isComplete,
  };
};

export const normalizeLembagaCode = (raw?: string): LembagaCode => {
  const upper = String(raw || '').toUpperCase();
  if (upper.includes('SDITA')) return 'SDITA';
  if (upper.includes('SMPITA')) return 'SMPITA';
  if (upper.includes('SMAITA')) return 'SMAITA';
  return 'MTA';
};
