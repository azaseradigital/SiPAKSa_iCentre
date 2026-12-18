import { Santri, StaffMusyrif, LaporanMusyrif } from '../types';

export const INITIAL_STAFF_MUSYRIF: StaffMusyrif[] = [
  {
    id: 'sm-1',
    nip: '1988021001',
    nama: 'Ust. Ahmad Fauzi, S.Pd.I',
    peran: 'Koordinator Musyrif',
    asramaBinaan: 'Pusat Pengasuhan Asrama',
    noHp: '081234567801',
    status: 'Aktif'
  },
  {
    id: 'sm-2',
    nip: '1992051502',
    nama: 'Ust. Muhammad Rizky, Lc.',
    peran: 'Musyrif Asrama',
    asramaBinaan: 'Asrama Al-Fatih (Lantai 1)',
    noHp: '081234567802',
    status: 'Aktif'
  },
  {
    id: 'sm-3',
    nip: '1994082203',
    nama: 'Ust. Farhan Al-Ghifari, S.H.',
    peran: 'Musyrif Asrama',
    asramaBinaan: 'Asrama Al-Fatih (Lantai 2)',
    noHp: '081234567803',
    status: 'Aktif'
  },
  {
    id: 'sm-4',
    nip: '1991031904',
    nama: 'Ust. Salman Al-Farisi',
    peran: 'Musyrif Asrama',
    asramaBinaan: 'Asrama Salahuddin Al-Ayyubi',
    noHp: '081234567804',
    status: 'Aktif'
  },
  {
    id: 'sm-5',
    nip: '1993111205',
    nama: 'Ust. Zaid bin Tsabit, M.Ag.',
    peran: 'Musyrif Asrama',
    asramaBinaan: 'Asrama Khalid bin Walid',
    noHp: '081234567805',
    status: 'Aktif'
  },
  {
    id: 'sm-6',
    nip: '1989070406',
    nama: 'Ust. Syahrul Ramadhan, S.Kom.',
    peran: 'Staf Pengasuhan',
    asramaBinaan: 'Bidang Kedisiplinan & Takzir',
    noHp: '081234567806',
    status: 'Aktif'
  },
  {
    id: 'sm-7',
    nip: '1990091807',
    nama: 'Ust. Budi Santoso',
    peran: 'Staf Keamanan',
    asramaBinaan: 'Pos Keamanan & Portal Asrama',
    noHp: '081234567807',
    status: 'Aktif'
  },
  {
    id: 'sm-8',
    nip: '1995013008',
    nama: 'Ust. Hamzah Abdullah',
    peran: 'Staf Kesiswaan',
    asramaBinaan: 'Biro Konseling & Karakter',
    noHp: '081234567808',
    status: 'Aktif'
  }
];

export const INITIAL_SANTRI: Santri[] = [
  {
    id: 'st-1',
    nis: '202407001',
    nama: 'Muhammad Haidar Ali',
    kelas: 'VII-A (MTs)',
    asrama: 'Asrama Al-Fatih',
    kamar: 'Kamar 101',
    waliNama: 'H. Bambang Susilo',
    noHpWali: '081299887766'
  },
  {
    id: 'st-2',
    nis: '202407002',
    nama: 'Ahmad Bilal Al-Habasyi',
    kelas: 'VII-A (MTs)',
    asrama: 'Asrama Al-Fatih',
    kamar: 'Kamar 102',
    waliNama: 'Syamsul Arifin',
    noHpWali: '081388776655'
  },
  {
    id: 'st-3',
    nis: '202407015',
    nama: 'Fatih Robbani',
    kelas: 'VII-B (MTs)',
    asrama: 'Asrama Al-Fatih',
    kamar: 'Kamar 103',
    waliNama: 'H. Mulyadi',
    noHpWali: '081122334455'
  },
  {
    id: 'st-4',
    nis: '202307008',
    nama: 'Ibrahim Al-Husaini',
    kelas: 'VIII-A (MTs)',
    asrama: 'Asrama Salahuddin Al-Ayyubi',
    kamar: 'Kamar 201',
    waliNama: 'Drs. Hendrawan',
    noHpWali: '081377889900'
  },
  {
    id: 'st-5',
    nis: '202307021',
    nama: 'Naufal Zahiruddin',
    kelas: 'VIII-B (MTs)',
    asrama: 'Asrama Salahuddin Al-Ayyubi',
    kamar: 'Kamar 203',
    waliNama: 'Ir. Agus Wijaya',
    noHpWali: '081255443322'
  },
  {
    id: 'st-6',
    nis: '202207004',
    nama: 'Raihan Dzaki Pratama',
    kelas: 'IX-A (MTs)',
    asrama: 'Asrama Khalid bin Walid',
    kamar: 'Kamar 301',
    waliNama: 'Wawan Gunawan',
    noHpWali: '081766554433'
  },
  {
    id: 'st-7',
    nis: '202207019',
    nama: 'Abdullah Azzam',
    kelas: 'IX-B (MTs)',
    asrama: 'Asrama Khalid bin Walid',
    kamar: 'Kamar 302',
    waliNama: 'Ust. Khoirul Anam',
    noHpWali: '081988771122'
  },
  {
    id: 'st-8',
    nis: '202107003',
    nama: 'Zikri Al-Ghazi',
    kelas: 'X-IPA (MA)',
    asrama: 'Asrama Ibnu Sina',
    kamar: 'Kamar 401',
    waliNama: 'H. Dedi Prasetyo',
    noHpWali: '081311223388'
  },
  {
    id: 'st-9',
    nis: '202107012',
    nama: 'Faris Maulana Malik',
    kelas: 'X-IPS (MA)',
    asrama: 'Asrama Ibnu Sina',
    kamar: 'Kamar 402',
    waliNama: 'Eko Sulistyo',
    noHpWali: '081299112233'
  },
  {
    id: 'st-10',
    nis: '202007005',
    nama: 'Umar Daniyal Al-Khattab',
    kelas: 'XI-IPA (MA)',
    asrama: 'Asrama Al-Fatih',
    kamar: 'Kamar 105',
    waliNama: 'dr. H. Rahmat Hidayat',
    noHpWali: '081822334455'
  },
  {
    id: 'st-11',
    nis: '202007018',
    nama: 'Hafizh Shidqi Robbani',
    kelas: 'XII-Agama (MA)',
    asrama: 'Asrama Khalid bin Walid',
    kamar: 'Kamar 305',
    waliNama: 'K.H. Mustofa Kamal',
    noHpWali: '081277665544'
  }
];

export const DAFTAR_KELAS = [
  'VII-A (MTs)',
  'VII-B (MTs)',
  'VIII-A (MTs)',
  'VIII-B (MTs)',
  'IX-A (MTs)',
  'IX-B (MTs)',
  'X-IPA (MA)',
  'X-IPS (MA)',
  'XI-IPA (MA)',
  'XI-IPS (MA)',
  'XII-Agama (MA)',
  'XII-IPA (MA)'
];

export const DAFTAR_ASRAMA = [
  'Asrama Al-Fatih',
  'Asrama Salahuddin Al-Ayyubi',
  'Asrama Khalid bin Walid',
  'Asrama Ibnu Sina',
  'Semua Asrama / Gabungan'
];

export const TEMPLATE_PELANGGARAN = [
  { teks: 'Terlambat shalat shubuh berjamaah di masjid', kategori: 'Ringan', tindakan: 'Teguran lisan dan membaca dzikir pagi bersama musyrif' },
  { teks: 'Tidak mengikuti apel malam & piket kebersihan kamar', kategori: 'Ringan', tindakan: 'Membersihkan selasar asrama selama 2 hari' },
  { teks: 'Membawa HP / perangkat elektronik tanpa izin pengasuhan', kategori: 'Sedang', tindakan: 'Penyitaan barang selama 1 bulan dan pemanggilan wali' },
  { teks: 'Keluar area pondok tanpa surat izin resmi (kabur)', kategori: 'Berat', tindakan: 'Sidang dewan disiplin & takzir skorsing pembinaan 3 hari' },
  { teks: 'Terlambat masuk kelas tahsin / tahfidz asrama', kategori: 'Ringan', tindakan: 'Menambah setoran ziyadah 1/2 halaman' },
  { teks: 'Tidur di luar kamar yang telah ditentukan', kategori: 'Ringan', tindakan: 'Peringatan dan pembinaan oleh musyrif kamar' },
  { teks: 'Merokok di lingkungan asrama', kategori: 'Berat', tindakan: 'Pemanggilan orang tua & takzir pembersihan masjid 1 minggu' }
];

export const TEMPLATE_MASALAH_ASRAMA = [
  'Kran air di lantai 2 asrama Al-Fatih patah dan debit air pompa berkurang saat jam 05.00 pagi.',
  'Lampu penerangan tangga timur padam, membutuhkan penggantian bohlam 24W.',
  'Saluran pembuangan air wudhu kamar mandi barat tersumbat sampah plastik.',
  'Dua unit ranjang di Kamar 203 goyang bautnya, perlu pengelasan atau pengencangan teknisi.',
  'Kondisi ventilasi kamar asrama lembab saat musim hujan, perlu penambahan jadwal jemur kasur.'
];

export const TEMPLATE_EVALUASI_MUSYRIF = [
  'Musyrif hadir tepat waktu pada piket subuh dan mengontrol kamar santri dengan teliti.',
  'Diperlukan musyrif pengganti (inval) pada jadwal piket malam Jumat karena ada agenda kajian luar.',
  'Pencatatan mutabaah yaumiyah santri sudah berjalan 90%, perlu ditingkatkan untuk santri baru kelas VII.',
  'Komunikasi antar musyrif dan wali santri berjalan kondusif, laporan mingguan terkirim tepat waktu.'
];

export const TEMPLATE_REKOMENDASI = [
  'Mohon penambahan armada teknisi untuk perbaikan pompa air asrama sebelum waktu shubuh.',
  'Perlu diadakan pelatihan konseling penanganan santri homesick (kangen rumah) bagi musyrif muda.',
  'Direkomendasikan pengecekan rutin instalasi listrik asrama oleh staf sarpras guna antisipasi korsleting.',
  'Perlu penyegaran sosialisasi tata tertib santri bersama bagian kesiswaan menjelang ujian semester.'
];

export const SAMPLE_INITIAL_LAPORAN: LaporanMusyrif = {
  id: 'lap-001',
  periode: 'Pekan Ke-3 September 2026',
  tanggal: '2026-09-20',
  koordinatorId: 'sm-1',
  namaKoordinator: 'Ust. Ahmad Fauzi, S.Pd.I',
  asramaGedung: 'Asrama Al-Fatih & Salahuddin',
  kehadiranMusyrifTeks: 'Semua musyrif (4 orang) hadir piket shalat 5 waktu dan ronda malam. 1 staf (Ust. Hamzah) izin tugas luar halaqah koordinasi daerah.',
  kehadiranMusyrifDetail: [
    { staffId: 'sm-2', nama: 'Ust. Muhammad Rizky, Lc.', peran: 'Musyrif Asrama', status: 'Hadir', keterangan: 'Piket shubuh & isya lengkap' },
    { staffId: 'sm-3', nama: 'Ust. Farhan Al-Ghifari, S.H.', peran: 'Musyrif Asrama', status: 'Hadir', keterangan: 'Ronda malam standby' },
    { staffId: 'sm-4', nama: 'Ust. Salman Al-Farisi', peran: 'Musyrif Asrama', status: 'Hadir', keterangan: 'Mengisi pembinaan tahfidz malam' },
    { staffId: 'sm-5', nama: 'Ust. Zaid bin Tsabit, M.Ag.', peran: 'Musyrif Asrama', status: 'Hadir', keterangan: 'Pendampingan shalat berjamaah' },
    { staffId: 'sm-8', nama: 'Ust. Hamzah Abdullah', peran: 'Staf Kesiswaan', status: 'Tugas Luar', keterangan: 'Agenda rapat kesiswaan ponpes' }
  ],
  pelanggaranSantri: [
    {
      id: 'plg-1',
      santriId: 'st-1',
      namaSantri: 'Muhammad Haidar Ali',
      kelas: 'VII-A (MTs)',
      pelanggaran: 'Terlambat shalat shubuh berjamaah di masjid',
      kategori: 'Ringan',
      tindakan: 'Teguran lisan dan membaca dzikir pagi bersama musyrif',
      status: 'Selesai',
      tanggal: '2026-09-19'
    },
    {
      id: 'plg-2',
      santriId: 'st-5',
      namaSantri: 'Naufal Zahiruddin',
      kelas: 'VIII-B (MTs)',
      pelanggaran: 'Membawa HP / perangkat elektronik tanpa izin pengasuhan',
      kategori: 'Sedang',
      tindakan: 'Penyitaan sementara di kantor pengasuhan santri dan pembinaan',
      status: 'Dalam Pembinaan',
      tanggal: '2026-09-18'
    }
  ],
  santriPerhatianKhususTeks: '1. Fatih Robbani (Kelas VII-B): Mengalami demam ringan dan batuk sejak kemarin sore, sudah diistirahatkan di UKS dan diperiksa perawat pondok.\n2. Ibrahim Al-Husaini (Kelas VIII-A): Masih adaptasi kembali pasca liburan, setoran hafalan agak menurun, butuh motivasi privat dari musyrif kamar.',
  santriPerhatianKhususItems: [
    {
      id: 'pkh-1',
      santriId: 'st-3',
      namaSantri: 'Fatih Robbani',
      kelas: 'VII-B (MTs)',
      alasan: 'Demam ringan & batuk, istirahat di UKS dan telah diberikan obat',
      tindakLanjut: 'Kontrol berkala oleh musyrif lantai 1'
    },
    {
      id: 'pkh-2',
      santriId: 'st-4',
      namaSantri: 'Ibrahim Al-Husaini',
      kelas: 'VIII-A (MTs)',
      alasan: 'Setoran hafalan menurun pasca kepulangan libur',
      tindakLanjut: 'Sesi bimbingan tatap muka bersama musyrif tahfidz'
    }
  ],
  masalahAsrama: 'Kran air wudhu di kamar mandi barat lantai 1 bocor kecil sehingga pompa terus menyala. Saklar lampu lorong utama asrama Al-Fatih sedikit longgar.',
  evaluasiMusyrifTeks: 'Kekompakan musyrif asrama sangat baik, piket bangun shubuh santri tepat waktu pukul 04.00 WIB. Disarankan rolling jadwal ronda malam di akhir pekan agar stamina musyrif tetap terjaga.',
  evaluasiMusyrifItems: [
    {
      id: 'ev-1',
      musyrifId: 'sm-2',
      namaMusyrif: 'Ust. Muhammad Rizky, Lc.',
      catatan: 'Sangat sigap mendampingi santri shalat dan cek kebersihan kamar.',
      aspek: 'Kedisiplinan & Pendampingan'
    }
  ],
  rekomendasi: '1. Mohon bagian Sarpras segera memperbaiki instalasi pipa kran kamar mandi lantai 1.\n2. Jadwal medical checkup rutin UKS untuk santri kelas VII yang sedang penyesuaian cuaca asrama.\n3. Rapat evaluasi bulanan gabungan staf pengasuhan dan musyrif hari Ahad jam 09.00 WIB.',
  createdAt: '2026-09-19T20:00:00.000Z',
  updatedAt: '2026-09-19T20:00:00.000Z'
};
