export type LembagaType = 'SDITA' | 'SMPITA' | 'SMAITA' | 'MTA';

export interface KurikulumRow {
  kelas: string;
  periode: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2';
  bulan: string;
  harian: string;
  materi: string;
  tkHal: number;
  tkJuz: number;
  tsHal: number;
  tsJuz: number;
  ujian: string;
}

export interface LembagaConfigItem {
  nama: string;
  label: string;
  dot: string;
  tahun: string;
  targetAkhir: string;
  kelas: string[];
  colors: string[];
}

export const LEMBAGA_CONFIG: Record<LembagaType, LembagaConfigItem> = {
  SDITA: {
    nama: "SD Islam Tahfizh Al-Qur'an At-Tauhid",
    label: 'Kelas',
    dot: '#10b981',
    tahun: '6 Tahun',
    targetAkhir: '5 Juz',
    kelas: ['1', '2', '3', '4', '5', '6'],
    colors: [
      'from-emerald-600 to-teal-700',
      'from-teal-600 to-emerald-700',
      'from-emerald-700 to-green-800',
      'from-cyan-600 to-teal-700',
      'from-teal-700 to-emerald-800',
      'from-emerald-800 to-green-900',
    ]
  },
  SMPITA: {
    nama: "SMP Islam Tahfizh Al-Qur'an At-Tauhid",
    label: 'Kelas',
    dot: '#3b82f6',
    tahun: '3 Tahun',
    targetAkhir: '5 Juz',
    kelas: ['7', '8', '9'],
    colors: [
      'from-blue-600 to-indigo-700',
      'from-indigo-600 to-blue-700',
      'from-sky-600 to-blue-800',
    ]
  },
  SMAITA: {
    nama: "SMA Islam Tahfizh Al-Qur'an At-Tauhid",
    label: 'Kelas',
    dot: '#8b5cf6',
    tahun: '3 Tahun',
    targetAkhir: '5 Juz',
    kelas: ['10', '11', '12'],
    colors: [
      'from-purple-600 to-indigo-700',
      'from-violet-600 to-purple-700',
      'from-indigo-600 to-purple-800',
    ]
  },
  MTA: {
    nama: "Manzhumah Takhoshush Al-Qur'an At-Tauhid",
    label: 'Tahun',
    dot: '#f59e0b',
    tahun: '6 Tahun',
    targetAkhir: '30 Juz (Mundur)',
    kelas: ['1', '2', '3', '4', '5', '6'],
    colors: [
      'from-amber-600 to-orange-700',
      'from-orange-600 to-amber-700',
      'from-amber-700 to-yellow-800',
      'from-orange-700 to-red-800',
      'from-yellow-700 to-amber-800',
      'from-amber-800 to-orange-900',
    ]
  }
};

export const DEFAULT_CURRICULUM_DATA: Record<LembagaType, KurikulumRow[]> = {
  SDITA: [
    { kelas:'1', periode:'PTS 1', bulan:'Jul–Sept', harian:'1 baris', materi:"Juz 30: An-Nas → Al-Maun",            tkHal:2,  tkJuz:0.10, tsHal:2,   tsJuz:0.10, ujian:"Juz 30 (An-Nas – Al-Maun)" },
    { kelas:'1', periode:'PAS 1', bulan:'Okt–Des',  harian:'1 baris', materi:"Juz 30: Al-Quraisy → Al-'Adiyat",    tkHal:3,  tkJuz:0.15, tsHal:3,   tsJuz:0.15, ujian:"Juz 30 (An-Nas – Al-'Adiyat)" },
    { kelas:'1', periode:'PTS 2', bulan:'Jan–Mar',  harian:'2 baris', materi:"Juz 30: Al-Zalzalah → Asy-Syam",     tkHal:4,  tkJuz:0.20, tsHal:7,   tsJuz:0.35, ujian:"Juz 30 (An-Nas – Asy-Syam)" },
    { kelas:'1', periode:'PAS 2', bulan:'Apr–Jun',  harian:'2 baris', materi:"Juz 30: Al-Balad → Al-Ghasyiyah",    tkHal:7,  tkJuz:0.35, tsHal:10,  tsJuz:0.50, ujian:"Juz 30 (An-Nas – Al-Ghasyiyah)" },
    { kelas:'2', periode:'PTS 1', bulan:'Jul–Sept', harian:'2 baris', materi:"Juz 30: Al-A'la → Al-Muthaffifin",   tkHal:4,  tkJuz:0.20, tsHal:14,  tsJuz:0.70, ujian:"Juz 30 (An-Nas – Al-Muthaffifin)" },
    { kelas:'2', periode:'PAS 1', bulan:'Okt–Des',  harian:'2 baris', materi:"Juz 30: Al-Infithar → An-Naazi'at",  tkHal:8,  tkJuz:0.40, tsHal:18,  tsJuz:0.90, ujian:"Juz 30 (An-Nas – An-Naazi'at)" },
    { kelas:'2', periode:'PTS 2', bulan:'Jan–Mar',  harian:'2 baris', materi:"Juz 30: An-Naba + Juz 29: Al-Mulk",  tkHal:4,  tkJuz:0.20, tsHal:22,  tsJuz:1.10, ujian:"Juz 30 (An-Nas – An-Naba) + Juz 29 (Al-Mulk)" },
    { kelas:'2', periode:'PAS 2', bulan:'Apr–Jun',  harian:'2 baris', materi:"Juz 29: Al-Qalam → Al-Haaqah:35",    tkHal:8,  tkJuz:0.40, tsHal:26,  tsJuz:1.30, ujian:"Juz 30 + Juz 29 (Al-Mulk – Al-Haaqah:35)" },
    { kelas:'3', periode:'PTS 1', bulan:'Jul–Sept', harian:'2 baris', materi:"Juz 29: Al-Haaqah:36 → Nuh:10",      tkHal:4,  tkJuz:0.20, tsHal:30,  tsJuz:1.50, ujian:"Juz 30 + Juz 29 (Al-Mulk – Nuh)" },
    { kelas:'3', periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 29: Nuh:11 → Al-Muddatstsir:18", tkHal:8,  tkJuz:0.40, tsHal:34,  tsJuz:1.70, ujian:"Juz 30 + Juz 29 (Al-Mulk – Al-Muddatstsir:18)" },
    { kelas:'3', periode:'PTS 2', bulan:'Jan–Mar',  harian:'3 baris', materi:"Juz 29: Al-Muddatstsir:19 → Al-Insan:25", tkHal:4, tkJuz:0.20, tsHal:38, tsJuz:1.90, ujian:"Juz 30 + Juz 29 (Al-Mulk:19 – Al-Insan:25)" },
    { kelas:'3', periode:'PAS 2', bulan:'Apr–Jun',  harian:'3 baris', materi:"Juz 29: Al-Insan:26 → Juz 1: Al-Baqarah:29", tkHal:10, tkJuz:0.50, tsHal:44, tsJuz:2.20, ujian:"Juz 30 + Juz 29 + Juz 1 (Al-Baqarah:1–29)" },
    { kelas:'4', periode:'PTS 1', bulan:'Jul–Sept', harian:'3 baris', materi:"Juz 1: Al-Baqarah:30–69",            tkHal:5,  tkJuz:0.25, tsHal:49,  tsJuz:2.45, ujian:"Juz 29, 30 s.d Juz 1 (Al-Baqarah:1–69)" },
    { kelas:'4', periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 1: Al-Baqarah:70–101",           tkHal:10, tkJuz:0.50, tsHal:54,  tsJuz:2.70, ujian:"Juz 29, 30 s.d Juz 1 (Al-Baqarah:1–101)" },
    { kelas:'4', periode:'PTS 2', bulan:'Jan–Mar',  harian:'4 baris', materi:"Juz 1: Al-Baqarah:102–141",          tkHal:6,  tkJuz:0.30, tsHal:60,  tsJuz:3.00, ujian:"Juz 29, 30 s.d Juz 1 (Al-Baqarah:1–141)" },
    { kelas:'4', periode:'PAS 2', bulan:'Apr–Jun',  harian:'4 baris', materi:"Juz 2: Al-Baqarah:142–181",          tkHal:12, tkJuz:0.60, tsHal:66,  tsJuz:3.30, ujian:"Juz 29, 30, 1 s.d Juz 2 (Al-Baqarah:142–181)" },
    { kelas:'5', periode:'PTS 1', bulan:'Jul–Sept', harian:'3 baris', materi:"Juz 2: Al-Baqarah:182–210",          tkHal:5,  tkJuz:0.25, tsHal:71,  tsJuz:3.55, ujian:"Juz 29, 30, 1 s.d Juz 2 (Al-Baqarah:142–210)" },
    { kelas:'5', periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 2: Al-Baqarah:211–233",          tkHal:10, tkJuz:0.50, tsHal:76,  tsJuz:3.80, ujian:"Juz 29, 30, 1 s.d Juz 2 (Al-Baqarah:142–233)" },
    { kelas:'5', periode:'PTS 2', bulan:'Jan–Mar',  harian:'3 baris', materi:"Juz 2: Al-Baqarah:234–256",          tkHal:5,  tkJuz:0.25, tsHal:81,  tsJuz:4.05, ujian:"Juz 29, 30, 1, 2" },
    { kelas:'5', periode:'PAS 2', bulan:'Apr–Jun',  harian:'4 baris', materi:"Juz 3: Al-Baqarah:257–281",          tkHal:10, tkJuz:0.50, tsHal:86,  tsJuz:4.30, ujian:"Juz 29, 30, 1, 2 s.d Juz 3 (Al-Baqarah:253–281)" },
    { kelas:'6', periode:'PTS 1', bulan:'Jul–Sept', harian:'3 baris', materi:"Juz 3: Al-Baqarah:282–286 + Ali Imran:1–22", tkHal:5, tkJuz:0.25, tsHal:91, tsJuz:4.55, ujian:"Juz 29, 30, 1, 2 s.d Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–22)" },
    { kelas:'6', periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 3: Ali Imran:23–61",             tkHal:10, tkJuz:0.50, tsHal:96,  tsJuz:4.80, ujian:"Juz 29, 30, 1, 2 s.d Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–61)" },
    { kelas:'6', periode:'PTS 2', bulan:'Jan–Mar',  harian:'3 baris', materi:"Juz 3: Ali Imran:62–91",             tkHal:4,  tkJuz:0.20, tsHal:100, tsJuz:5.00, ujian:"Juz 29, 30, 1, 2 s.d Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–91)" },
    { kelas:'6', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—',       materi:"UJIAN AKHIR",                        tkHal:100,tkJuz:5.00, tsHal:100, tsJuz:5.00, ujian:"Juz 29, 30, 1, 2 s.d Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–91) (UJIAN AKHIR)" }
  ],

  SMPITA: [
    { kelas:'7',  periode:'PTS 1', bulan:'Jul–Sept', harian:'3 baris', materi:"Juz 30: An-Nas → Al-'Alaq",          tkHal:5,   tkJuz:0.30, tsHal:5,   tsJuz:0.30, ujian:"Juz 30 (An-Nas – Al-'Alaq)" },
    { kelas:'7',  periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 30: At-Tin → Al-A'la",           tkHal:10,  tkJuz:0.60, tsHal:10,  tsJuz:0.60, ujian:"Juz 30 (An-Nas – Al-A'la)" },
    { kelas:'7',  periode:'PTS 2', bulan:'Jan–Mar',  harian:'5 baris', materi:"Juz 30: At-Thariq → An-Naba",        tkHal:10,  tkJuz:0.50, tsHal:20,  tsJuz:1.00, ujian:"Juz 30 (An-Nas – An-Naba)" },
    { kelas:'7',  periode:'PAS 2', bulan:'Apr–Jun',  harian:'5 baris', materi:"Juz 29: Al-Mulk → Nuh",            tkHal:10,  tkJuz:0.50, tsHal:30,  tsJuz:1.50, ujian:"Juz 30 (An-Nas – An-Naba) + Juz 29 (Al-Mulk – Nuh)" },
    { kelas:'8',  periode:'PTS 1', bulan:'Jul–Sept', harian:'6 baris', materi:"Juz 29: Nuh:11 → Al-Mursalat",       tkHal:10,  tkJuz:0.50, tsHal:40,  tsJuz:2.00, ujian:"Juz 30 + Juz 29 (Al-Mulk – Al-Mursalat)" },
    { kelas:'8',  periode:'PAS 1', bulan:'Okt–Des',  harian:'6 baris', materi:"Juz 1: Al-Baqarah:1–76",             tkHal:20,  tkJuz:1.00, tsHal:50,  tsJuz:2.50, ujian:"Juz 30 + Juz 29 + Juz 1 (Al-Baqarah:1–76)" },
    { kelas:'8',  periode:'PTS 2', bulan:'Jan–Mar',  harian:'7 baris', materi:"Juz 1: Al-Baqarah:77–141",           tkHal:10,  tkJuz:0.50, tsHal:60,  tsJuz:3.00, ujian:"Juz 30 + Juz 29 + Juz 1 (Al-Baqarah:1–141)" },
    { kelas:'8',  periode:'PAS 2', bulan:'Apr–Jun',  harian:'7 baris', materi:"Juz 2: Al-Baqarah:142–202",          tkHal:20,  tkJuz:1.00, tsHal:70,  tsJuz:3.50, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 (Al-Baqarah:142–202)" },
    { kelas:'9',  periode:'PTS 1', bulan:'Jul–Sept', harian:'6 baris', materi:"Juz 2: Al-Baqarah:203–252",          tkHal:10,  tkJuz:0.50, tsHal:80,  tsJuz:4.00, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 (Al-Baqarah:142–252)" },
    { kelas:'9',  periode:'PAS 1', bulan:'Okt–Des',  harian:'6 baris', materi:"Juz 3: Al-Baqarah:253 → Ali Imran:15", tkHal:20, tkJuz:1.00, tsHal:90, tsJuz:4.50, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 + Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–15)" },
    { kelas:'9',  periode:'PTS 2', bulan:'Jan–Mar',  harian:'6 baris', materi:"Juz 3: Ali Imran:16–91",             tkHal:10,  tkJuz:0.50, tsHal:100, tsJuz:5.00, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 + Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–91)" },
    { kelas:'9',  periode:'PAS 2', bulan:'Apr–Jun',  harian:'—',       materi:"UJIAN AKHIR",                        tkHal:100, tkJuz:5.00, tsHal:100, tsJuz:5.00, ujian:"Juz 29, 30, 1, 2, 3 (UJIAN AKHIR)" }
  ],

  SMAITA: [
    { kelas:'10', periode:'PTS 1', bulan:'Jul–Sept', harian:'3 baris', materi:"Juz 30: An-Nas → Al-'Alaq",          tkHal:5,   tkJuz:0.30, tsHal:5,   tsJuz:0.30, ujian:"Juz 30 (An-Nas – Al-'Alaq)" },
    { kelas:'10', periode:'PAS 1', bulan:'Okt–Des',  harian:'3 baris', materi:"Juz 30: At-Tin → Al-A'la",           tkHal:10,  tkJuz:0.60, tsHal:10,  tsJuz:0.60, ujian:"Juz 30 (An-Nas – Al-A'la)" },
    { kelas:'10', periode:'PTS 2', bulan:'Jan–Mar',  harian:'5 baris', materi:"Juz 30: At-Thariq → An-Naba",        tkHal:10,  tkJuz:0.50, tsHal:20,  tsJuz:1.00, ujian:"Juz 30 (An-Nas – An-Naba)" },
    { kelas:'10', periode:'PAS 2', bulan:'Apr–Jun',  harian:'5 baris', materi:"Juz 29: Al-Mulk → Nuh",            tkHal:10,  tkJuz:0.50, tsHal:30,  tsJuz:1.50, ujian:"Juz 30 (An-Nas – An-Naba) + Juz 29 (Al-Mulk – Nuh)" },
    { kelas:'11', periode:'PTS 1', bulan:'Jul–Sept', harian:'6 baris', materi:"Juz 29: Al-Jinn → Al-Mursalat",      tkHal:10,  tkJuz:0.50, tsHal:40,  tsJuz:2.00, ujian:"Juz 30 + Juz 29 (Al-Mulk – Al-Mursalat)" },
    { kelas:'11', periode:'PAS 1', bulan:'Okt–Des',  harian:'6 baris', materi:"Juz 1: Al-Baqarah:1–76",             tkHal:20,  tkJuz:1.00, tsHal:50,  tsJuz:2.50, ujian:"Juz 30 + Juz 29 + Juz 1 (Al-Baqarah:1–76)" },
    { kelas:'11', periode:'PTS 2', bulan:'Jan–Mar',  harian:'7 baris', materi:"Juz 1: Al-Baqarah:77–141",           tkHal:10,  tkJuz:0.50, tsHal:60,  tsJuz:3.00, ujian:"Juz 30 + Juz 29 + Juz 1 (Al-Baqarah:1–141)" },
    { kelas:'11', periode:'PAS 2', bulan:'Apr–Jun',  harian:'7 baris', materi:"Juz 2: Al-Baqarah:142–202",          tkHal:20,  tkJuz:1.00, tsHal:70,  tsJuz:3.50, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 (Al-Baqarah:142–202)" },
    { kelas:'12', periode:'PTS 1', bulan:'Jul–Sept', harian:'6 baris', materi:"Juz 2: Al-Baqarah:203–252",          tkHal:10,  tkJuz:0.50, tsHal:80,  tsJuz:4.00, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 (Al-Baqarah:142–252)" },
    { kelas:'12', periode:'PAS 1', bulan:'Okt–Des',  harian:'6 baris', materi:"Juz 3: Al-Baqarah:253 → Ali Imran:15", tkHal:20, tkJuz:1.00, tsHal:90, tsJuz:4.50, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 + Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–15)" },
    { kelas:'12', periode:'PTS 2', bulan:'Jan–Mar',  harian:'6 baris', materi:"Juz 3: Ali Imran:16–91",             tkHal:10,  tkJuz:0.50, tsHal:100, tsJuz:5.00, ujian:"Juz 30 + Juz 29 + Juz 1 + Juz 2 + Juz 3 (Al-Baqarah:253–286 + Ali Imran:1–91)" },
    { kelas:'12', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—',       materi:"UJIAN AKHIR",                        tkHal:100, tkJuz:5.00, tsHal:100, tsJuz:5.00, ujian:"Juz 29, 30, 1, 2, 3 (UJIAN AKHIR)" }
  ],

  MTA: [
    { kelas:'1', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 30: Al-Fajr → An-Nas",         tkHal:12, tkJuz:0.60, tsHal:12,  tsJuz:0.60,  ujian:"Juz 30 (Al-Fajr – An-Nas)" },
    { kelas:'1', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 30: An-Naba → Al-Ghasyiyah",  tkHal:11, tkJuz:0.55, tsHal:23,  tsJuz:1.15,  ujian:"Juz 30 (An-Naba – Al-Ghasyiyah)" },
    { kelas:'1', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 29: Al-Mulk → Al-Mursalat",   tkHal:20, tkJuz:1.00, tsHal:43,  tsJuz:2.15,  ujian:"Juz 29-30 (Al-Mulk – An-Nas)" },
    { kelas:'1', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—', materi:"Juz 28: Al-Mujadilah → At-Tahrim",tkHal:17, tkJuz:0.85, tsHal:60,  tsJuz:3.00,  ujian:"Juz 28-30 (Al-Mujadilah – An-Nas)" },
    { kelas:'2', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 26-28: Qaf → Al-Mujadilah",   tkHal:25, tkJuz:1.25, tsHal:85,  tsJuz:4.25,  ujian:"Juz 27-30 (Qaf – An-Nas)" },
    { kelas:'2', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 25-26: Az-Zukhruf → Qaf",     tkHal:25, tkJuz:1.25, tsHal:110, tsJuz:5.50,  ujian:"Juz 26-30 (Az-Zukhruf – An-Nas)" },
    { kelas:'2', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 24-25: Ghafir → Az-Zukhruf",  tkHal:25, tkJuz:1.25, tsHal:135, tsJuz:6.75,  ujian:"Juz 25-30 (Ghafir – An-Nas)" },
    { kelas:'2', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—', materi:"Juz 23-24: Ya-Sin → Ghafir",      tkHal:25, tkJuz:1.25, tsHal:160, tsJuz:8.00,  ujian:"Juz 24-30 (Ya-Sin – An-Nas)" },
    { kelas:'3', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 21-23: Al-Ahzab → Ya-Sin",    tkHal:25, tkJuz:1.25, tsHal:185, tsJuz:9.25,  ujian:"Juz 23-30 (Al-Ahzab – An-Nas)" },
    { kelas:'3', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 20-21: Al-Qasas → Al-Ahzab",  tkHal:25, tkJuz:1.25, tsHal:210, tsJuz:10.50, ujian:"Juz 22-30 (Al-Qasas – An-Nas)" },
    { kelas:'3', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 19-20: Asy-Syu'ara → Al-Qasas",tkHal:25,tkJuz:1.25, tsHal:235, tsJuz:11.75, ujian:"Juz 21-30 (Asy-Syu'ara – An-Nas)" },
    { kelas:'3', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—', materi:"Juz 18-19: Al-Mu'minun → Asy-Syu'ara",tkHal:25,tkJuz:1.25,tsHal:260,tsJuz:13.00,ujian:"Juz 20-30 (Al-Mu'minun – An-Nas)" },
    { kelas:'4', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 16-18: Thaha → Al-Mu'minun",   tkHal:25, tkJuz:1.25, tsHal:285, tsJuz:14.25, ujian:"Juz 19-30 (Thaha – An-Nas)" },
    { kelas:'4', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 15-16: Al-Kahfi → Thaha",      tkHal:25, tkJuz:1.25, tsHal:310, tsJuz:15.50, ujian:"Juz 18-30 (Al-Kahfi – An-Nas)" },
    { kelas:'4', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 14-15: An-Nahl → Al-Kahfi",    tkHal:25, tkJuz:1.25, tsHal:335, tsJuz:16.75, ujian:"Juz 17-30 (An-Nahl – An-Nas)" },
    { kelas:'4', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—', materi:"Juz 13-14: Yusuf → An-Nahl",       tkHal:25, tkJuz:1.25, tsHal:360, tsJuz:18.00, ujian:"Juz 16-30 (Yusuf – An-Nas)" },
    { kelas:'5', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 11-13: Yunus → Yusuf",         tkHal:30, tkJuz:1.50, tsHal:390, tsJuz:19.50, ujian:"Juz 15-30 (Yunus – An-Nas)" },
    { kelas:'5', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 9-11: Al-Anfal → Yunus",       tkHal:30, tkJuz:1.50, tsHal:420, tsJuz:21.00, ujian:"Juz 13-30 (Al-Anfal – An-Nas)" },
    { kelas:'5', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 7-9: Al-A'raf",                tkHal:30, tkJuz:1.50, tsHal:450, tsJuz:22.50, ujian:"Juz 10-30 (Al-A'raf – An-Nas)" },
    { kelas:'5', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—', materi:"Juz 5-7: Al-Maidah → Al-An'am",   tkHal:30, tkJuz:1.50, tsHal:480, tsJuz:24.00, ujian:"Juz 8-30 (Al-Maidah – An-Nas)" },
    { kelas:'6', periode:'PTS 1', bulan:'Jul–Sept', harian:'—', materi:"Juz 4-5: An-Nisa → Al-Maidah",     tkHal:30, tkJuz:1.50, tsHal:510, tsJuz:25.50, ujian:"Juz 6-30 (An-Nisa – An-Nas)" },
    { kelas:'6', periode:'PAS 1', bulan:'Okt–Des',  harian:'—', materi:"Juz 2-3: Al-Baqarah 142–Ali Imran", tkHal:30,tkJuz:1.50, tsHal:540, tsJuz:27.00, ujian:"Juz 4-30 (Al-Baqarah – An-Nas)" },
    { kelas:'6', periode:'PTS 2', bulan:'Jan–Mar',  harian:'—', materi:"Juz 1: Al-Fatihah → Al-Baqarah:141",tkHal:25,tkJuz:1.25, tsHal:565, tsJuz:28.25, ujian:"Juz 2-30 (Al-Baqarah – An-Nas)" },
    { kelas:'6', periode:'PAS 2', bulan:'Apr–Jun',  harian:'—',       materi:"UJIAN AKHIR",                       tkHal:604,tkJuz:30.0, tsHal:604, tsJuz:30.00, ujian:"30 Juz (UJIAN AKHIR)" }
  ]
};

export const normalizeKurikulumKelas = (rawKelas: string): string => {
  if (!rawKelas) return '';
  const clean = rawKelas.trim().toUpperCase();

  // Khusus MTA
  const mtaMatch = clean.match(/MTA\s*(\d+|I{1,6}|IV|V|VI)/i);
  if (mtaMatch) {
    const val = mtaMatch[1].toUpperCase();
    const romanToArabic: Record<string, string> = { 'I': '1', 'II': '2', 'III': '3', 'IV': '4', 'V': '5', 'VI': '6' };
    const num = romanToArabic[val] || val;
    return `MTA ${num}`;
  }

  // Non-MTA: Hapus prefix lembaga & kata kelas
  const normalized = clean
    .replace(/\s+/g, '')
    .replace(/^(SDITA|SMPITA|SMAITA|SD|SMP|SMA)/, '')
    .replace(/^KELAS/, '');

  const overrideMatch = normalized.match(/(?:TARGET|KURIKULUM|T|K)[:\s]?(?:KELAS)?[:\s]?(\d+|XII|XI|X|IX|VIII|VII|VI|IV|V|I{1,3})/i);
  const source = overrideMatch ? overrideMatch[1] : normalized;

  const arabicMatch = source.match(/^(\d+)/);
  if (arabicMatch) return arabicMatch[1];

  const romanMatch = source.match(/^(XII|XI|X|IX|VIII|VII|VI|IV|V|I{1,3})/);
  if (romanMatch) {
    const romanToArabic: Record<string, string> = { 'I': '1', 'II': '2', 'III': '3', 'IV': '4', 'V': '5', 'VI': '6', 'VII': '7', 'VIII': '8', 'IX': '9', 'X': '10', 'XI': '11', 'XII': '12' };
    return romanToArabic[romanMatch[1]] || source;
  }

  return rawKelas;
};

export const getExpectedJuzList = (lembaga: LembagaType, targetJuzCount: number): number[] => {
  const count = Math.min(30, Math.max(1, Math.ceil(targetJuzCount)));
  if (lembaga === 'MTA') {
    const list: number[] = [];
    for (let j = 30; j >= 31 - count; j--) {
      if (j >= 1) list.push(j);
    }
    return list;
  }

  // SDITA, SMPITA, SMAITA: urutan 30, 29, 1, 2, 3, 4, ...
  const seq = [30, 29];
  for (let j = 1; j <= 28; j++) {
    seq.push(j);
  }
  return seq.slice(0, count);
};

export interface EffectiveCurriculumResult {
  kelasEfektif: string;
  normalizedKelasEfektif: string;
  normalizedKelasAsli: string;
  isPindahan: boolean;
  tahunMasukNum: number | null;
}

/**
 * Membandingkan dua label kelas kurikulum (tahan terhadap variasi "MTA 1" vs "1", "4A" vs "4").
 */
export const matchesKurikulumKelas = (recordKelas: string, targetKelas: string): boolean => {
  if (!recordKelas || !targetKelas) return false;
  if (recordKelas === targetKelas) return true;
  const normA = normalizeKurikulumKelas(recordKelas);
  const normB = normalizeKurikulumKelas(targetKelas);
  if (normA === normB) return true;
  // Cocokkan "MTA 1" dengan "1" pada DEFAULT_CURRICULUM_DATA.MTA
  const stripMta = (v: string) => v.replace(/^MTA\s+/i, '').trim();
  return stripMta(normA) === stripMta(normB);
};

/**
 * Menghitung kelas kurikulum efektif untuk santri (termasuk santri pindahan).
 * Santri pindahan yang memiliki tahun masuk 4 digit (>= 2000) pada field `tahun_masuk` atau `angkatan`
 * akan dihitung progresif mulai dari kelas awal lembaga (1 untuk SDITA/MTA, 7 untuk SMPITA, 10 untuk SMAITA).
 * Nomor angkatan MTA (1-2 digit, mis. "7", "8") diabaikan agar tidak salah dihitung sebagai tahun kalender.
 */
export const resolveEffectiveCurriculumClass = (
  student: {
    kelas?: string | null;
    lembaga?: string | null;
    tingkat?: string | null;
    tahun_masuk?: string | null;
    angkatan?: string | null;
  },
  activeTahunAjaran?: string | null,
  lembagaFallback?: string | null
): EffectiveCurriculumResult => {
  const rawKelas = student.kelas || '';
  const normalizedKelasAsli = normalizeKurikulumKelas(rawKelas);

  const studentLembaga = ((student.lembaga || student.tingkat || lembagaFallback) as LembagaType) || 'SDITA';
  const isMTA =
    studentLembaga === 'MTA' ||
    lembagaFallback === 'MTA' ||
    rawKelas.toUpperCase().includes('MTA');

  const fallbackResult: EffectiveCurriculumResult = {
    kelasEfektif: rawKelas,
    normalizedKelasEfektif: normalizedKelasAsli,
    normalizedKelasAsli,
    isPindahan: false,
    tahunMasukNum: null,
  };

  const rawTahunMasuk = student.tahun_masuk || student.angkatan;
  if (!rawTahunMasuk) return fallbackResult;

  const yearMatch = String(rawTahunMasuk).trim().match(/^(\d{4})/);
  if (!yearMatch) return fallbackResult;
  const tahunMasukNum = parseInt(yearMatch[1], 10);
  if (isNaN(tahunMasukNum) || tahunMasukNum < 2000) return fallbackResult;

  const ajMatch = String(activeTahunAjaran || '').trim().match(/^(\d{4})/);
  const tahunAjaranNum = ajMatch ? parseInt(ajMatch[1], 10) : new Date().getFullYear();
  if (isNaN(tahunAjaranNum)) return fallbackResult;

  const selisihTahun = tahunAjaranNum - tahunMasukNum;
  if (selisihTahun < 0) return fallbackResult;

  let kelasEfektif = rawKelas;
  if (isMTA) {
    kelasEfektif = String(Math.max(1, Math.min(6, 1 + selisihTahun)));
  } else if (studentLembaga === 'SMPITA' || lembagaFallback === 'SMPITA') {
    kelasEfektif = String(Math.max(7, Math.min(9, 7 + selisihTahun)));
  } else if (studentLembaga === 'SMAITA' || lembagaFallback === 'SMAITA') {
    kelasEfektif = String(Math.max(10, Math.min(12, 10 + selisihTahun)));
  } else if (studentLembaga === 'SDITA' || lembagaFallback === 'SDITA') {
    kelasEfektif = String(Math.max(1, Math.min(6, 1 + selisihTahun)));
  }

  const normalizedKelasEfektif = isMTA
    ? `MTA ${kelasEfektif}`
    : normalizeKurikulumKelas(kelasEfektif);

  const isPindahan = !matchesKurikulumKelas(kelasEfektif, rawKelas);

  return {
    kelasEfektif,
    normalizedKelasEfektif,
    normalizedKelasAsli,
    isPindahan,
    tahunMasukNum,
  };
};
