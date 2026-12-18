/**
 * Cek: helper murni modul Panitia Kegiatan.
 * Jalankan: npm run check:kegiatan-panitia
 */
import {
  ABSENSI_SESI,
  cariKartuScan,
  cariKemungkinanDuplikat,
  cariPesertaScan,
  daftarTanggalAbsensi,
  formatRentangTanggal,
  formatTanggalId,
  gabungAnggotaKegiatan,
  hitungProgresTugas,
  hitungTercatatSesi,
  jamSesi,
  kelompokkanAnggota,
  kelompokkanRundown,
  kelompokPeran,
  labelSesi,
  nomorSertifikat,
  normalisasiKontak,
  pesertaBelumSesi,
  rekapAnggota,
  rekapHarian,
  rekapKehadiranPeserta,
  rekapPendaftaran,
  petaJenisKelaminPeserta,
  payloadPanitiaDariPeserta,
  rekapJenisKelaminPeserta,
  saringAbsensiHarian,
  saringAnggota,
  selisihHari,
  sesiDariJamWib,
  tanggalDalamRentang,
  urutkanPesertaPerNama,
  urutkanRundownPerJam,
  waktuKeMenit,
} from './kegiatanPanitia.ts';
import { pisahkanPesertaPanitia } from './kartuPesertaAnggota.ts';

let failures = 0;
const cek = (label: string, actual: unknown, expected: unknown) => {
  const a = JSON.stringify(actual);
  const e = JSON.stringify(expected);
  if (a !== e) {
    failures++;
    console.error(`FAIL  ${label}\n      harapan: ${e}\n      hasil   : ${a}`);
  } else {
    console.log(`ok    ${label}`);
  }
};

// ── Progres tugas ────────────────────────────────────────────────────────────
const TUGAS = [
  { status: 'selesai' as const, tenggat: '2026-12-08' },
  { status: 'proses' as const, tenggat: '2026-12-09' },
  { status: 'belum' as const, tenggat: '2026-12-07' },
  { status: 'belum' as const, tenggat: '' },
];
const progres = hitungProgresTugas(TUGAS, '2026-12-08');
cek('total tugas', progres.total, 4);
cek('tugas selesai', progres.selesai, 1);
cek('tugas proses', progres.proses, 1);
cek('tugas belum', progres.belum, 2);
cek('persen selesai', progres.persen, 25);
cek('terlambat hanya yang lewat tenggat dan belum selesai', progres.terlambat, 1);
cek('progres kosong', hitungProgresTugas([], '2026-12-08').persen, 0);

// ── Tanggal ──────────────────────────────────────────────────────────────────
cek('format hari lengkap', formatTanggalId('2026-12-14'), 'Senin, 14 Desember 2026');
cek('format hari Ahad', formatTanggalId('2026-12-13'), 'Ahad, 13 Desember 2026');
cek('format rentang satu bulan', formatRentangTanggal('2026-12-13', '2026-12-16'), '13–16 Desember 2026');
cek('format rentang beda bulan', formatRentangTanggal('2026-11-30', '2026-12-02'), '30 November – 2 Desember 2026');
cek('tanggal rentang inklusif', tanggalDalamRentang('2026-12-13', '2026-12-16'), [
  '2026-12-13', '2026-12-14', '2026-12-15', '2026-12-16',
]);
cek('selisih hari', selisihHari('2026-12-13', '2026-12-16'), 3);
cek('tanggal tidak valid', formatTanggalId('2026-02-30'), '2026-02-30');

// ── Absensi ──────────────────────────────────────────────────────────────────
const ABSENSI = [
  { peserta_id: 'a', tanggal: '2026-12-14', status: 'hadir' as const },
  { peserta_id: 'a', tanggal: '2026-12-15', status: 'izin' as const },
  { peserta_id: 'b', tanggal: '2026-12-14', status: 'hadir' as const },
  { peserta_id: 'b', tanggal: '2026-12-14', status: 'sakit' as const },
];
const rekapA = rekapKehadiranPeserta(ABSENSI, 'a');
cek('rekap peserta a', [rekapA.hadir, rekapA.izin, rekapA.total], [1, 1, 2]);
const harian = rekapHarian(ABSENSI, '2026-12-14');
cek('rekap harian 14 Des', [harian.hadir, harian.sakit, harian.total], [2, 1, 3]);
cek('tanggal absensi pakai rundown', daftarTanggalAbsensi(
  ['2026-12-16', '2026-12-14', '2026-12-14'],
  '2026-12-13',
  '2026-12-16',
), ['2026-12-14', '2026-12-16']);
cek('tanggal absensi fallback rentang', daftarTanggalAbsensi([], '2026-12-15', '2026-12-16'), [
  '2026-12-15', '2026-12-16',
]);

// ── Sesi absensi pagi/siang/pulang ───────────────────────────────────────────
cek('sesi 07.00 = pagi', sesiDariJamWib('07:00'), 'pagi');
cek('sesi 12.59 masih pagi', sesiDariJamWib('12:59'), 'pagi');
cek('sesi 13.00 = siang', sesiDariJamWib('13:00'), 'siang');
cek('sesi 16.59 masih siang', sesiDariJamWib('16:59'), 'siang');
cek('sesi 17.00 = pulang', sesiDariJamWib('17:00'), 'pulang');
cek('sesi 23.59 = pulang', sesiDariJamWib('23:59'), 'pulang');
cek('sesi jam kosong jatuh ke pagi', sesiDariJamWib(''), 'pagi');
cek('urutan label sesi', ABSENSI_SESI.map(item => item.label), [
  'Masuk pagi', 'Masuk siang', 'Pulang',
]);
cek('label sesi tunggal', labelSesi('siang'), 'Masuk siang');

const SESI_ROWS = [
  {
    peserta_id: 'a', tanggal: '2026-12-14', status: 'hadir' as const,
    jam_pagi: '06:40', jam_siang: '13:05', jam_pulang: '',
  },
  {
    peserta_id: 'b', tanggal: '2026-12-14', status: 'hadir' as const,
    jam_pagi: '06:55', jam_siang: '', jam_pulang: '',
  },
  {
    peserta_id: 'c', tanggal: '2026-12-14', status: 'izin' as const,
    jam_pagi: '', jam_siang: '', jam_pulang: '',
  },
  { peserta_id: 'd', tanggal: '2026-12-14', status: 'hadir' as const },
  {
    peserta_id: 'a', tanggal: '2026-12-15', status: 'hadir' as const,
    jam_pagi: '07:01', jam_siang: '', jam_pulang: '',
  },
];
cek('jam sesi pagi', jamSesi(SESI_ROWS[0], 'pagi'), '06:40');
cek('jam sesi kosong', jamSesi(SESI_ROWS[1], 'siang'), '');
cek('jam sesi baris kosong', jamSesi(null, 'pulang'), '');
cek('tercatat pagi 14 Des', hitungTercatatSesi(SESI_ROWS, '2026-12-14', 'pagi'), 2);
cek('tercatat siang 14 Des', hitungTercatatSesi(SESI_ROWS, '2026-12-14', 'siang'), 1);
cek('tercatat pulang 14 Des', hitungTercatatSesi(SESI_ROWS, '2026-12-14', 'pulang'), 0);
const PESERTA_SESI = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];
cek(
  'belum sesi siang: izin dikecualikan, baris lama ikut',
  pesertaBelumSesi(PESERTA_SESI, SESI_ROWS, '2026-12-14', 'siang').map(item => item.id),
  ['b', 'd'],
);
cek(
  'belum sesi pulang: semua yang hadir belum tercatat',
  pesertaBelumSesi(PESERTA_SESI, SESI_ROWS, '2026-12-14', 'pulang').map(item => item.id),
  ['a', 'b', 'd'],
);

const idAbsen = (filter: 'semua' | 'tercatat' | 'belum' | 'izin' | 'sakit' | 'alfa') =>
  saringAbsensiHarian(PESERTA_SESI, SESI_ROWS, '2026-12-14', 'siang', filter).map(item => item.id);
cek('filter semua: seluruh peserta', idAbsen('semua'), ['a', 'b', 'c', 'd']);
cek('filter tercatat siang', idAbsen('tercatat'), ['a']);
cek('filter belum siang: izin & sudah tercatat dikecualikan', idAbsen('belum'), ['b', 'd']);
cek('filter izin harian', idAbsen('izin'), ['c']);
cek('filter sakit tanpa baris', idAbsen('sakit'), []);
cek('filter alfa tanpa baris', idAbsen('alfa'), []);
cek(
  'filter mencocokkan tanggal terpilih',
  saringAbsensiHarian(PESERTA_SESI, SESI_ROWS, '2026-12-15', 'pagi', 'tercatat').map(item => item.id),
  ['a'],
);
cek(
  'filter mempertahankan urutan masukan',
  saringAbsensiHarian(
    [{ id: 'd' }, { id: 'b' }, { id: 'a' }],
    SESI_ROWS,
    '2026-12-14',
    'pagi',
    'tercatat',
  ).map(item => item.id),
  ['b', 'a'],
);

// ── Urut nama peserta A–Z ────────────────────────────────────────────────────
const NAMA_CAMPUR = [
  { id: 'p1', nama: 'Budi Santoso', urutan: 1 },
  { id: 'p2', nama: 'ahmad Fauzi', urutan: 2 },
  { id: 'p3', nama: 'Citra Dewi', urutan: 3 },
];
cek('urut nama A–Z abai huruf besar', urutkanPesertaPerNama(NAMA_CAMPUR).map(row => row.id), ['p2', 'p1', 'p3']);
cek('urut nama Z–A', urutkanPesertaPerNama(NAMA_CAMPUR, 'desc').map(row => row.id), ['p3', 'p1', 'p2']);
cek('nama sama mengikuti urutan simpan', urutkanPesertaPerNama([
  { id: 'x2', nama: 'Siti Aminah', urutan: 2 },
  { id: 'x1', nama: 'Siti Aminah', urutan: 1 },
]).map(row => row.id), ['x1', 'x2']);
cek('nama kosong tidak melempar', urutkanPesertaPerNama([
  { id: 'z1', nama: '' },
  { id: 'z2', nama: 'Ali' },
]).map(row => row.id), ['z1', 'z2']);
cek('daftar asli tidak diubah', NAMA_CAMPUR.map(row => row.id), ['p1', 'p2', 'p3']);
cek('peserta baru langsung masuk posisi abjad', urutkanPesertaPerNama([
  ...NAMA_CAMPUR,
  { id: 'p4', nama: 'Ana Rahma', urutan: 4 },
]).map(row => row.id), ['p2', 'p4', 'p1', 'p3']);

// ── Kelompok peran panitia ───────────────────────────────────────────────────
cek('kelompok: koordinator sie dilebur ke sie', kelompokPeran('Koordinator Sie Konsumsi'), 'Konsumsi');
cek('kelompok: sie biasa', kelompokPeran('Sie CS'), 'CS');
cek('kelompok: spasi ganda', kelompokPeran('Koordinator Sie  Hidmat Ustadzah'), 'Hidmat Ustadzah');
cek('kelompok: salah eja koordiantor', kelompokPeran('Sie Koordiantor Acara'), 'Acara');
cek('kelompok: ruang bernomor dilebur', kelompokPeran('Koordinator Ruang  5'), 'Ruang');
cek('kelompok: MC per hari dilebur', kelompokPeran('MC Hari 3'), 'MC Hari');
cek('kelompok: peran struktural tetap', kelompokPeran('Wakil Ketua'), 'Wakil Ketua');
cek('kelompok: peran kosong jadi Panitia', kelompokPeran('   '), 'Panitia');
cek('kelompok: huruf kecil dinaikkan', kelompokPeran('sie transportasi'), 'Transportasi');

const KELOMPOK_ANGGOTA = [
  { id: 'g1', nama: 'Rani', peran: 'Sie Konsumsi', urutan: 9 },
  { id: 'g2', nama: 'Azali', peran: 'Ketua', urutan: 3 },
  { id: 'g3', nama: 'Bagus', peran: 'Koordinator Sie Konsumsi', urutan: 8 },
  { id: 'g4', nama: 'Delly', peran: 'Wakil Ketua', urutan: 4 },
  { id: 'g5', nama: 'Aisyah', peran: 'sie konsumsi', urutan: 10 },
];
const kelompok = kelompokkanAnggota(KELOMPOK_ANGGOTA);
cek('kelompok: urutan mengikuti susunan kepanitiaan umum', kelompok.map(item => item.kelompok), [
  'Ketua', 'Wakil Ketua', 'Konsumsi',
]);
cek('kelompok: koordinator dan anggota sie satu grup', kelompok[2].items.map(row => row.id), ['g5', 'g3', 'g1']);
cek('kelompok: satu orang per peran tetap', kelompok[0].items.map(row => row.id), ['g2']);
cek('kelompok: jumlah anggota terjaga', kelompok.reduce((total, item) => total + item.items.length, 0), 5);
cek('kelompok: daftar asli tidak diubah', KELOMPOK_ANGGOTA.map(row => row.id), ['g1', 'g2', 'g3', 'g4', 'g5']);

const KELOMPOK_SUSUNAN = [
  { id: 's1', nama: 'Rani', peran: 'Koordinator Ruang 2' },
  { id: 's2', nama: 'Azali', peran: 'Sie Konsumsi' },
  { id: 's3', nama: 'Bagus', peran: 'Penanggung Jawab' },
  { id: 's4', nama: 'Delly', peran: 'Wakil Ketua' },
  { id: 's5', nama: 'Cici', peran: 'Panitia Absensi' },
  { id: 's6', nama: 'Budi', peran: 'Ketua Panitia' },
  { id: 's7', nama: 'Eki', peran: '' },
];
cek('kelompok: Penanggung Jawab di atas, lalu Ketua dan Wakil', kelompokkanAnggota(KELOMPOK_SUSUNAN).map(item => item.kelompok), [
  'Penanggung Jawab', 'Ketua Panitia', 'Wakil Ketua', 'Konsumsi', 'Panitia Absensi', 'Ruang', 'Panitia',
]);
cek('kelompok: salah eja sei dilebur', kelompokPeran('Sei Dokumentasi Ikhwan'), 'Dokumentasi Ikhwan');
cek('kelompok: tranportasi masuk urutan sie', kelompokkanAnggota([
  { nama: 'A', peran: 'Sie Tranportasi' },
  { nama: 'B', peran: 'Sie Acara' },
]).map(item => item.kelompok), ['Acara', 'Tranportasi']);

// ── Sertifikat ───────────────────────────────────────────────────────────────
cek('nomor sertifikat', nomorSertifikat('WKP', '2026', 1), 'WKP/2026/001');
cek('nomor sertifikat ke-42', nomorSertifikat('wkp', '2026', 42), 'WKP/2026/042');

// ── Pendaftaran publik ───────────────────────────────────────────────────────
cek('kontak spasi dan strip', normalisasiKontak('0812-3456 7890'), '081234567890');
cek('kontak awalan 62', normalisasiKontak('+62 812 3456 7890'), '081234567890');
cek('kontak terlalu pendek', normalisasiKontak('0812'), '');
cek('kontak huruf', normalisasiKontak('bukan nomor'), '');
const rekapDaftar = rekapPendaftaran([
  { status: 'baru', peserta_id: '' },
  { status: 'baru', peserta_id: '' },
  { status: 'dikonfirmasi', peserta_id: 'p1' },
  { status: 'ditolak', peserta_id: '' },
]);
cek('rekap pendaftaran status', [
  rekapDaftar.total, rekapDaftar.baru, rekapDaftar.dikonfirmasi, rekapDaftar.ditolak,
], [4, 2, 1, 1]);
cek('rekap pendaftaran sudah jadi peserta', rekapDaftar.sudahPeserta, 1);

// ── Rekap jenis kelamin peserta ──────────────────────────────────────────────
const PESERTA_GENDER = [{ id: 'p1' }, { id: 'p2' }, { id: 'p3' }, { id: 'p4' }];
const DAFTAR_GENDER = [
  { peserta_id: 'p1', jenis_kelamin: 'akhwat' as const },
  { peserta_id: 'p2', jenis_kelamin: 'ikhwan' as const },
  { peserta_id: 'p3', jenis_kelamin: 'akhwat' as const },
  { peserta_id: '', jenis_kelamin: 'ikhwan' as const },
  { peserta_id: 'p1', jenis_kelamin: 'ikhwan' as const },
];
cek('rekap gender peserta', rekapJenisKelaminPeserta(PESERTA_GENDER, DAFTAR_GENDER), {
  akhwat: 2, ikhwan: 1, tanpaData: 1,
});
cek('peta gender: baris pertama menang', petaJenisKelaminPeserta(DAFTAR_GENDER).get('p1'), 'akhwat');
cek('peta gender: tanpa peserta dilewati', petaJenisKelaminPeserta(DAFTAR_GENDER).has(''), false);
cek('rekap gender tanpa pendaftaran', rekapJenisKelaminPeserta(PESERTA_GENDER, []), {
  akhwat: 0, ikhwan: 0, tanpaData: 4,
});
cek('rekap gender kosong', rekapJenisKelaminPeserta([], DAFTAR_GENDER), {
  akhwat: 0, ikhwan: 0, tanpaData: 0,
});

// ── Penanda kemungkinan duplikat ─────────────────────────────────────────────
const daftarDuplikat = [
  {
    id: 'd1', kode: 'WKP-D072', nama: 'Tarmizi', asal_instansi: 'SMA IT Al-Fatih',
    kontak: '081376793549', email: 'tarmizi@example.com',
  },
  {
    id: 'd2', kode: 'WKP-D073', nama: 'Tarmizi ', asal_instansi: 'SMA IT Al-Fatih',
    kontak: '081379673549', email: 'tarmizi@example.com',
  },
  {
    id: 'd3', kode: 'WKP-D074', nama: 'Nur Aisyah', asal_instansi: 'MTs IC At-Tauhid',
    kontak: '081200000001', email: '',
  },
  {
    id: 'd4', kode: 'WKP-D075', nama: 'Nur Aisyah', asal_instansi: 'SMP IT Al-Fatih',
    kontak: '081200000002', email: 'aisyah@example.com',
  },
  {
    id: 'd5', kode: 'WKP-D076', nama: 'Budi', asal_instansi: 'SMA IT Al-Fatih',
    kontak: '+62 813-9999-0000', email: '',
  },
  {
    id: 'd6', kode: 'WKP-D077', nama: 'Budi', asal_instansi: 'SMP IC At-Tauhid',
    kontak: '081399990000', email: '',
  },
];
const duplikat = cariKemungkinanDuplikat(daftarDuplikat);
cek('duplikat: pasangan ditandai dua arah', Object.fromEntries(duplikat), {
  d1: ['WKP-D073'],
  d2: ['WKP-D072'],
  d5: ['WKP-D077'],
  d6: ['WKP-D076'],
});
cek('duplikat: nama sama tanpa penanda lain tidak ditandai', duplikat.has('d3'), false);
cek('duplikat: instansi sama beda nama tidak ditandai', duplikat.has('d3') || duplikat.has('d4'), false);
cek('duplikat: daftar kosong', Object.fromEntries(cariKemungkinanDuplikat([])), {});
cek('duplikat: satu baris tidak dobel', (duplikat.get('d5') || []).length, 1);

// ── Pencocokan hasil pindai QR ───────────────────────────────────────────────
const PESERTA_SCAN = [
  { id: 'psrt_1', nama: 'Ahmad Fauzi' },
  { id: 'psrt_2', nama: 'Nur Aisyah' },
  { id: 'psrt_3', nama: 'Nur Aisyah' },
];
const DAFTAR_SCAN = [
  { kode: 'WKP-D001', peserta_id: 'psrt_1' },
  { kode: 'WKP-D009', peserta_id: '' },
];
cek('scan input kosong', cariPesertaScan('   ', PESERTA_SCAN, DAFTAR_SCAN), { ok: false, alasan: 'kosong' });
cek('scan via ID peserta', cariPesertaScan('psrt_2', PESERTA_SCAN, DAFTAR_SCAN), { ok: true, peserta: PESERTA_SCAN[1] });
cek('scan via kode pendaftaran huruf kecil', cariPesertaScan('wkp-d001', PESERTA_SCAN, DAFTAR_SCAN), { ok: true, peserta: PESERTA_SCAN[0] });
cek('scan kode pendaftar yang belum jadi peserta', cariPesertaScan('WKP-D009', PESERTA_SCAN, DAFTAR_SCAN), { ok: false, alasan: 'tidak_ditemukan' });
cek('scan nama unik', cariPesertaScan('Ahmad Fauzi', PESERTA_SCAN, DAFTAR_SCAN), { ok: true, peserta: PESERTA_SCAN[0] });
cek('scan nama ganda', cariPesertaScan('Nur Aisyah', PESERTA_SCAN, DAFTAR_SCAN), { ok: false, alasan: 'ganda' });
cek('scan tidak dikenal', cariPesertaScan('psrt_9', PESERTA_SCAN, DAFTAR_SCAN), { ok: false, alasan: 'tidak_ditemukan' });

// ── Kartu panitia yang sudah tercetak ───────────────────────────────────────
const ANGGOTA_SCAN = [
  { id: 'pnt_aaaaaaaa-1111-2222-3333-444444444444', nama: 'Ustadz Fulan', peserta_id: 'psrt_1' },
  { id: 'pnt_bbbbbbbb-1111-2222-3333-444444444444', nama: 'Ustadzah Aminah', peserta_id: '' },
  { id: 'pnt_cccccccc-1111-2222-3333-444444444444', nama: 'Ustadz Tamu', peserta_id: 'psrt_hilang' },
  { id: 'pnt_ffffffff-1111-2222-3333-444444444444', nama: 'Ustadz Kembar', peserta_id: '' },
  { id: 'pnt_ffffffff-9999-2222-3333-444444444444', nama: 'Ustadz Kembar', peserta_id: '' },
  { id: 'pnt_eeeeeeee-1111-2222-3333-444444444444', nama: 'Panitia E1', peserta_id: '' },
  { id: 'pnt_eeeeeeee-2222-2222-3333-444444444444', nama: 'Panitia E2', peserta_id: '' },
];
cek('kartu: ID peserta tetap dikenali', cariKartuScan('psrt_2', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: true, jenis: 'peserta', peserta: PESERTA_SCAN[1],
});
cek('kartu: QR panitia tertaut dicatat sebagai peserta', cariKartuScan(ANGGOTA_SCAN[0].id, PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: true, jenis: 'panitia', peserta: PESERTA_SCAN[0], anggota: ANGGOTA_SCAN[0],
});
cek('kartu: teks PNT panitia tertaut', cariKartuScan('PNT-AAAAAAAA', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: true, jenis: 'panitia', peserta: PESERTA_SCAN[0], anggota: ANGGOTA_SCAN[0],
});
cek('kartu: teks PNT huruf kecil', cariKartuScan('pnt-aaaaaaaa', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: true, jenis: 'panitia', peserta: PESERTA_SCAN[0], anggota: ANGGOTA_SCAN[0],
});
cek('kartu: panitia tanpa tautan dikenali', cariKartuScan(ANGGOTA_SCAN[1].id, PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'panitia_tanpa_tautan', anggota: ANGGOTA_SCAN[1],
});
cek('kartu: nama panitia tanpa tautan dikenali', cariKartuScan('Ustadzah Aminah', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'panitia_tanpa_tautan', anggota: ANGGOTA_SCAN[1],
});
cek('kartu: tautan ke peserta yang sudah tidak ada', cariKartuScan(ANGGOTA_SCAN[2].id, PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'panitia_tanpa_tautan', anggota: ANGGOTA_SCAN[2],
});
cek('kartu: ID panitia asing', cariKartuScan('pnt_zzzzzzzz-0000', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'tidak_ditemukan',
});
cek('kartu: nama panitia kembar', cariKartuScan('Ustadz Kembar', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'ganda',
});
cek('kartu: teks PNT kembar', cariKartuScan('PNT-EEEEEEEE', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'ganda',
});
cek('kartu: input kosong', cariKartuScan('  ', PESERTA_SCAN, DAFTAR_SCAN, ANGGOTA_SCAN), {
  ok: false, alasan: 'kosong',
});

// ── Direktori anggota (panitia + peserta) ────────────────────────────────────
const ANGGOTA_DIREKTORI = [
  { id: 'a1', nama: 'Ustadz Fulan', peran: 'Ketua', lembaga: 'MTA', user_email: 'fulan@example.com' },
  { id: 'a2', nama: 'Ustadzah Aminah', peran: 'Sekretaris', lembaga: '', user_email: '' },
];
const PESERTA_DIREKTORI = [
  { id: 'p1', nama: 'Ibu Salma', lembaga: 'SMPITA', unit: '7A', kontak: '081200000001', status_konfirmasi: 'hadir' as const },
  { id: 'p2', nama: 'Ibu Rina', lembaga: '', unit: '', kontak: '', status_konfirmasi: 'belum' as const },
];
const direktori = gabungAnggotaKegiatan(ANGGOTA_DIREKTORI, PESERTA_DIREKTORI);
cek('direktori: panitia lebih dulu, lalu peserta', direktori.map(row => row.jenis), [
  'panitia', 'panitia', 'peserta', 'peserta',
]);
cek('direktori: kunci baris unik', new Set(direktori.map(row => row.key)).size, 4);
cek('direktori: email panitia dipakai sebagai kontak', direktori[0].kontak, 'fulan@example.com');
cek('direktori: status konfirmasi peserta ikut', direktori[2].status_konfirmasi, 'hadir');
cek('direktori: panitia tanpa status konfirmasi', direktori[0].status_konfirmasi, undefined);
cek('rekap direktori', rekapAnggota(direktori), { total: 4, panitia: 2, peserta: 2 });
cek('saring semua tanpa kata kunci', saringAnggota(direktori, 'semua', '').length, 4);
cek('saring panitia', saringAnggota(direktori, 'panitia', '').map(row => row.nama), [
  'Ustadz Fulan', 'Ustadzah Aminah',
]);
cek('saring peserta', saringAnggota(direktori, 'peserta', '').map(row => row.nama), [
  'Ibu Salma', 'Ibu Rina',
]);
cek('saring nama (huruf kecil)', saringAnggota(direktori, 'semua', 'salma').map(row => row.nama), ['Ibu Salma']);
cek('saring peran panitia', saringAnggota(direktori, 'semua', 'sekretaris').map(row => row.nama), [
  'Ustadzah Aminah',
]);
cek('saring unit peserta', saringAnggota(direktori, 'semua', '7a').map(row => row.nama), ['Ibu Salma']);
cek('saring filter dan kata kunci digabung', saringAnggota(direktori, 'peserta', 'ustadz').length, 0);
cek('direktori kosong', gabungAnggotaKegiatan([], []).length, 0);
cek('saring kata kunci spasi saja', saringAnggota(direktori, 'semua', '   ').length, 4);

// ── Direktori: peserta yang sudah panitia tidak tercatat ganda ──────────────
const ANGGOTA_TAUTAN = [
  { id: 'a1', nama: 'Achmad Surya', peran: 'Koordinator', lembaga: 'MTA', user_email: '', peserta_id: 'p1' },
] as never;
const PESERTA_TAUTAN = [
  { id: 'p1', nama: 'Achmad Surya', lembaga: 'MTA', unit: '', kontak: '', status_konfirmasi: 'hadir' as const },
  { id: 'p2', nama: 'Ibu Salma', lembaga: 'SMPITA', unit: '', kontak: '', status_konfirmasi: 'belum' as const },
] as never;
const pisahTautan = pisahkanPesertaPanitia(PESERTA_TAUTAN, ANGGOTA_TAUTAN);
cek('direktori: peserta tertaut dikeluarkan', pisahTautan.pesertaUnik.map(row => row.id), ['p2']);
cek('direktori: pasangan tertaut dilaporkan', pisahTautan.ganda.length, 1);
const direktoriTautan = gabungAnggotaKegiatan(ANGGOTA_TAUTAN, pisahTautan.pesertaUnik);
cek('direktori: satu orang satu baris', rekapAnggota(direktoriTautan), { total: 2, panitia: 1, peserta: 1 });
cek('direktori: peserta tertaut hilang dari kelompok peserta', saringAnggota(
  direktoriTautan, 'peserta', '',
).map(row => row.nama), ['Ibu Salma']);

// ── Panitia baru dari peserta ────────────────────────────────────────────────
const PESERTA_BUAT = { id: 'p1', nama: '  Ibu Salma  ', lembaga: 'SMPITA' };
const buatDefault = payloadPanitiaDariPeserta(PESERTA_BUAT, { peran: 'Panitia', urutan: 3 });
cek('buat panitia: nama dirapikan', buatDefault.nama, 'Ibu Salma');
cek('buat panitia: peran', buatDefault.peran, 'Panitia');
cek('buat panitia: lembaga ikut peserta', buatDefault.lembaga, 'SMPITA');
cek('buat panitia: peserta_id tertaut', buatDefault.peserta_id, 'p1');
cek('buat panitia: urutan diteruskan', buatDefault.urutan, 3);
cek('buat panitia: tanpa akun pengguna', [buatDefault.user_uid, buatDefault.user_email], ['', '']);
const buatLembagaLain = payloadPanitiaDariPeserta(PESERTA_BUAT, { peran: '  Koordinator  ', lembaga: '', urutan: 1 });
cek('buat panitia: peran dirapikan', buatLembagaLain.peran, 'Koordinator');
cek('buat panitia: lembaga kosong dihormati', buatLembagaLain.lembaga, '');
cek('buat panitia: lembaga pengganti', payloadPanitiaDariPeserta(PESERTA_BUAT, { lembaga: 'MTA', urutan: 1 }).lembaga, 'MTA');

// ── Rundown publik ───────────────────────────────────────────────────────────
const RUNDOWN = [
  { tanggal: '2026-12-14', agenda: 'Pembukaan' },
  { tanggal: '2026-12-14', agenda: 'Sesi 1' },
  { tanggal: '2026-12-16', agenda: 'Penutupan' },
];
const hariRundown = kelompokkanRundown(RUNDOWN);
cek('kelompok rundown jumlah hari', hariRundown.length, 2);
cek('kelompok rundown hari pertama', hariRundown[0].tanggal, '2026-12-14');
cek('kelompok rundown isi berurutan', hariRundown[0].items.map(row => row.agenda), [
  'Pembukaan', 'Sesi 1',
]);
cek('kelompok rundown kosong', kelompokkanRundown([]), []);

// ── Urut rundown per jam ─────────────────────────────────────────────────────
cek('jam: format titik', waktuKeMenit('08.00'), 480);
cek('jam: format titik dua', waktuKeMenit('8:05'), 485);
cek('jam: teks bukan jam', waktuKeMenit('Pagi'), null);
cek('jam: jam tidak valid', waktuKeMenit('24.00'), null);
cek('jam: kosong', waktuKeMenit(''), null);

const RUNDOWN_JAM = [
  { agenda: 'Kaizen', waktu_mulai: '13.00', waktu_selesai: '14.30', urutan: 7 },
  { agenda: 'Penyerahan Sertifikat', waktu_mulai: '09.30', waktu_selesai: '09.45', urutan: 6 },
  { agenda: 'Emotional Management', waktu_mulai: '09.30', waktu_selesai: '11.00', urutan: 4 },
  { agenda: 'Opening', waktu_mulai: '08.00', waktu_selesai: '08.15', urutan: 1 },
];
cek('urut jam: kronologis, jam mulai seri pakai jam selesai', urutkanRundownPerJam(RUNDOWN_JAM).map(row => row.agenda), [
  'Opening', 'Penyerahan Sertifikat', 'Emotional Management', 'Kaizen',
]);

const RUNDOWN_TEKS = [
  { agenda: 'Malam', waktu_mulai: 'Malam', urutan: 3 },
  { agenda: 'Pagi', waktu_mulai: 'Pagi', urutan: 1 },
  { agenda: 'Siang', waktu_mulai: 'Siang', urutan: 2 },
];
cek('urut jam: entri non-jam mengikuti urutan', urutkanRundownPerJam(RUNDOWN_TEKS).map(row => row.agenda), [
  'Pagi', 'Siang', 'Malam',
]);

const hariUrut = kelompokkanRundown([
  { tanggal: '2026-12-16', agenda: 'Penutupan', waktu_mulai: '13.00', urutan: 2 },
  { tanggal: '2026-12-16', agenda: 'Pembukaan', waktu_mulai: '08.00', urutan: 1 },
  { tanggal: '2026-12-14', agenda: 'Hari pertama', waktu_mulai: '09.00', urutan: 1 },
]);
cek('kelompok rundown: hari menaik', hariUrut.map(hari => hari.tanggal), ['2026-12-14', '2026-12-16']);
cek('kelompok rundown: isi urut jam', hariUrut[1].items.map(row => row.agenda), ['Pembukaan', 'Penutupan']);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek kegiatan-panitia lolos');
