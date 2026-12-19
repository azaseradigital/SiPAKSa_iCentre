/**
 * Cek: ringkasan rekap tugas liburan (partisipasi santri terhalaqah, rerata
 * santri terisi, persentase verifikasi per hari terisi) dan rentang tanggal dinamis.
 * Jalankan: npm run check:holiday-overall
 */
import {
  computeInstitutionActivity,
  computeOverallMetrics,
  computeParticipation,
  shiftYearMonth,
  resolveHolidayWinnerRange,
  formatHolidayRangeLabel,
  matchesHolidaySearch,
  matchesFillFilter,
  statusPersen,
  periodDaysInMonth,
  hariPeriodeTerhitung,
  tanggalHariIniWib,
  hitungSkorLiburan,
  rataRataHariPerSantri,
  susunPeringkatSantri,
  susunPeringkatGuruAktif,
} from './holidayOverallMetrics.ts';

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

// 1. Satu santri mengisi, satu belum: rerata hanya dari yang mengisi.
const campuran = computeOverallMetrics([
  { sholatPercent: 40, bantuOrtuDays: 6, verifParentDays: 5, verifGuruDays: 2, activeDaysCount: 10 },
  { sholatPercent: 0, bantuOrtuDays: 0, verifParentDays: 0, verifGuruDays: 0, activeDaysCount: 0 },
]);
cek('total santri', campuran.total, 2);
cek('santri mengisi', campuran.filled, 1);
cek('persen partisipasi', campuran.filledPercent, 50);
cek('rerata sholat hanya santri terisi', campuran.avgSholat, 40);
cek('rerata bantu ortu hanya santri terisi', campuran.avgBantu, 6);
cek('hari terisi', campuran.entryDays, 10);
cek('verif wali per hari terisi', campuran.verifParentPercent, 50);
cek('verif guru per hari terisi', campuran.verifGuruPercent, 20);
cek('jumlah hari verif wali', campuran.verifParentDays, 5);
cek('jumlah hari verif guru', campuran.verifGuruDays, 2);

// 2. Belum ada data sama sekali.
cek('tanpa santri', computeOverallMetrics([]), {
  total: 0, filled: 0, filledPercent: 0, avgSholat: 0, avgBantu: 0,
  verifParentPercent: 0, verifGuruPercent: 0, entryDays: 0, verifParentDays: 0, verifGuruDays: 0,
});

// 3. Pergeseran bulan melewati pergantian tahun dan bulan pendek.
cek('Des 2026 + 1', shiftYearMonth('2026-12', 1), '2027-01');
cek('Jan 2026 - 1', shiftYearMonth('2026-01', -1), '2025-12');
cek('tanpa geser', shiftYearMonth('2026-12', 0), '2026-12');

// 4. Rentang juara mengikuti pengaturan libur.
cek(
  'rentang dari pengaturan',
  resolveHolidayWinnerRange({ startDate: '2026-12-13', endDate: '2027-01-06' }, '2026-12'),
  { startDate: '2026-12-13', endDate: '2027-01-06' },
);
cek(
  'pengaturan kosong -> sebulan penuh',
  resolveHolidayWinnerRange(null, '2026-02'),
  { startDate: '2026-02-01', endDate: '2026-02-28' },
);
cek(
  'Februari kabisat',
  resolveHolidayWinnerRange(undefined, '2024-02'),
  { startDate: '2024-02-01', endDate: '2024-02-29' },
);

// 5. Label rentang memakai bulan Indonesia singkat.
cek(
  'label rentang libur',
  formatHolidayRangeLabel({ startDate: '2026-12-13', endDate: '2027-01-06' }),
  '13 Des 2026 – 6 Jan 2027',
);

// 6. Pencarian menjangkau nama, NIS, dan NISN.
const santriSma = { nama: 'Yoanza Alkhaziem', nis: '', nisn: '0114621862', activeDaysCount: 4 };
const santriMta = { nama: 'Muhamad Hafizh', nis: '24001', nisn: '', activeDaysCount: 0 };
cek('cari nama', matchesHolidaySearch(santriSma, 'yoanza'), true);
cek('cari NISN walau NIS kosong', matchesHolidaySearch(santriSma, '011462'), true);
cek('cari NIS', matchesHolidaySearch(santriMta, '24001'), true);
cek('kata kunci spasi diabaikan', matchesHolidaySearch(santriMta, '   '), true);
cek('tidak cocok', matchesHolidaySearch(santriMta, '011462'), false);

// 7. Filter status mengisi.
cek('filter semua', matchesFillFilter(santriSma, 'all'), true);
cek('filter sudah mengisi', matchesFillFilter(santriSma, 'filled'), true);
cek('filter sudah mengisi menolak kosong', matchesFillFilter(santriMta, 'filled'), false);
cek('filter belum mengisi', matchesFillFilter(santriMta, 'empty'), true);
cek('filter belum mengisi menolak terisi', matchesFillFilter(santriSma, 'empty'), false);

// 8. Partisipasi hanya dari santri terhalaqah.
const partisipasi = computeParticipation([
  { id: 'a', nisn: '1111111111', guruHalaqah: 'Rahayu', activeDaysCount: 3 },
  { id: 'b', nisn: '2222222222', guruHalaqah: 'Rahayu', activeDaysCount: 0 },
  { id: 'c', nisn: '3333333333', guruHalaqah: 'Umum', activeDaysCount: 5 },
  { id: 'd', nisn: '4444444444', guruHalaqah: '', activeDaysCount: 0 },
]);
cek('penyebut tanpa santri belum terplot', partisipasi.total, 2);
cek('pembilang hanya yang mengisi', partisipasi.filled, 1);
cek('persen partisipasi terhalaqah', partisipasi.filledPercent, 50);

// 9. Baris kembar NISN dihitung satu santri; salah satu mengisi = terisi.
const partisipasiKembar = computeParticipation([
  { id: 'k1', nisn: '3144318227', guruHalaqah: 'Miranda', activeDaysCount: 0 },
  { id: 'k2', nisn: '3144318227 ', guruHalaqah: '', activeDaysCount: 4 },
]);
cek('kembar NISN tidak menggandakan penyebut', partisipasiKembar.total, 1);
cek('kembar NISN salah satu mengisi = terisi', partisipasiKembar.filled, 1);
cek('kembar NISN persen', partisipasiKembar.filledPercent, 100);

// 10. Nama halaqah menjadi cadangan saat guru kosong; placeholder tetap ditolak.
const partisipasiNama = computeParticipation([
  { id: 'n1', nisn: '5555555555', namaHalaqah: 'SD HQA-001', activeDaysCount: 0 },
  { id: 'n2', nisn: '6666666666', namaHalaqah: 'Belum Terplot', activeDaysCount: 2 },
]);
cek('nama halaqah valid dihitung', partisipasiNama.total, 1);
cek('placeholder nama halaqah tidak dihitung', partisipasiNama.filled, 0);

// 11. TKTA tidak memakai halaqah sehingga penyebutnya seluruh santri aktif.
const partisipasiTkta = computeParticipation(
  [
    { id: 't1', nisn: '7777777777', guruHalaqah: '', activeDaysCount: 1 },
    { id: 't2', nisn: '8888888888', guruHalaqah: '', activeDaysCount: 0 },
  ],
  () => false,
);
cek('TKTA penyebut semua santri', partisipasiTkta.total, 2);
cek('TKTA pembilang yang mengisi', partisipasiTkta.filled, 1);
cek('TKTA persen', partisipasiTkta.filledPercent, 50);

// 12. Input kosong aman.
cek('partisipasi tanpa baris', computeParticipation([]), { total: 0, filled: 0, filledPercent: 0 });

// 13. Keaktifan per lembaga: partisipasi terhalaqah + rerata skor santri terisi.
const aktivitas = computeInstitutionActivity(
  [
    { id: 's1', nisn: '9100000001', guruHalaqah: 'Rahayu', activeDaysCount: 4, score: 80, tingkat: 'SMP' },
    { id: 's2', nisn: '9100000002', guruHalaqah: 'Rahayu', activeDaysCount: 2, score: 61, tingkat: 'SMP' },
    { id: 's3', nisn: '9100000003', guruHalaqah: 'Umum', activeDaysCount: 0, score: 0, tingkat: 'SMP' },
    { id: 'd1', nisn: '9100000004', guruHalaqah: 'Miranda', activeDaysCount: 0, score: 0, tingkat: 'SD' },
    { id: 't1', nisn: '9100000005', guruHalaqah: '', activeDaysCount: 3, score: 90, tingkat: 'TK' },
    { id: 't2', nisn: '9100000006', guruHalaqah: '', activeDaysCount: 0, score: 0, tingkat: 'TK' },
  ],
  (row) => (row.tingkat === 'TK' ? 'TKTA' : row.tingkat === 'SD' ? 'SDITA' : 'SMPITA'),
);
cek('urutan lembaga mengikuti jenjang', aktivitas.map((a) => a.lembaga), ['SDITA', 'SMPITA', 'TKTA']);
cek('SDITA partisipasi terhalaqah', aktivitas[0], { lembaga: 'SDITA', keaktifan: 0, total: 1, filled: 0, filledPercent: 0 });
cek('SMPITA keaktifan rerata santri terisi', aktivitas[1], { lembaga: 'SMPITA', keaktifan: 71, total: 2, filled: 2, filledPercent: 100 });
cek('TKTA seluruh santri aktif', aktivitas[2], { lembaga: 'TKTA', keaktifan: 90, total: 2, filled: 1, filledPercent: 50 });

// 14. Keaktifan tanpa baris aman.
cek('keaktifan tanpa baris', computeInstitutionActivity([], () => 'SDITA'), []);

// 15. Status persentase untuk badge kartu sorotan.
cek('status 0% kritis', statusPersen(0), { label: 'Kritis', tone: 'kritis' });
cek('status 24% kritis', statusPersen(24), { label: 'Kritis', tone: 'kritis' });
cek('status 25% rendah', statusPersen(25), { label: 'Rendah', tone: 'rendah' });
cek('status 32% rendah', statusPersen(32), { label: 'Rendah', tone: 'rendah' });
cek('status 49% rendah', statusPersen(49), { label: 'Rendah', tone: 'rendah' });
cek('status 50% cukup', statusPersen(50), { label: 'Cukup', tone: 'cukup' });
cek('status 79% cukup', statusPersen(79), { label: 'Cukup', tone: 'cukup' });
cek('status 80% baik', statusPersen(80), { label: 'Baik', tone: 'baik' });
cek('status 99% baik', statusPersen(99), { label: 'Baik', tone: 'baik' });

// 16. Hari periode libur yang jatuh di bulan terpilih menjadi penyebut.
const periodeLibur = { startDate: '2026-12-13', endDate: '2027-01-06' };
const desember = periodDaysInMonth(periodeLibur, '2026-12');
cek('Desember punya 19 hari periode', desember.length, 19);
cek('hari pertama Desember = 13', desember[0], 13);
cek('hari terakhir Desember = 31', desember[desember.length - 1], 31);
const januari = periodDaysInMonth(periodeLibur, '2027-01');
cek('Januari periode = 1..6', januari, [1, 2, 3, 4, 5, 6]);
cek('bulan di luar periode kosong', periodDaysInMonth(periodeLibur, '2026-11'), []);
cek(
  'rentang sebulan penuh (pengaturan kosong)',
  periodDaysInMonth(resolveHolidayWinnerRange(null, '2026-02'), '2026-02').length,
  28,
);
cek(
  'rentang lintas tahun jatuh di Januari',
  periodDaysInMonth({ startDate: '2025-12-20', endDate: '2026-01-10' }, '2026-01'),
  [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
);

// 17. Pembilang hanya hari periode sampai hari ini (WIB).
cek(
  '17 Des: hari periode terhitung 13..17',
  hariPeriodeTerhitung(periodeLibur, '2026-12', '2026-12-17'),
  [13, 14, 15, 16, 17],
);
cek(
  '14 Des: baru 13..14 yang terhitung',
  hariPeriodeTerhitung(periodeLibur, '2026-12', '2026-12-14'),
  [13, 14],
);
cek(
  'sebelum periode mulai: tidak ada yang terhitung',
  hariPeriodeTerhitung(periodeLibur, '2026-12', '2026-12-01'),
  [],
);
cek(
  'masa depan (Desember dilihat awal Des) tetap tak terhitung',
  hariPeriodeTerhitung(periodeLibur, '2027-01', '2026-12-18'),
  [],
);
cek(
  'bulan yang sudah lewat: seluruh hari periode terhitung',
  hariPeriodeTerhitung(periodeLibur, '2026-12', '2027-02-01').length,
  19,
);

// 18. Tanggal hari ini menurut WIB, bukan zona waktu perangkat/UTC.
cek('WIB 23:59 masih hari yang sama', tanggalHariIniWib(new Date('2026-12-17T16:59:00Z')), '2026-12-17');
cek('WIB 00:30 sudah hari berikutnya', tanggalHariIniWib(new Date('2026-12-17T17:30:00Z')), '2026-12-18');
cek('WIB 00:00 tepat ganti hari', tanggalHariIniWib(new Date('2026-12-31T17:00:00Z')), '2027-01-01');

// 19. Skor keaktifan memakai penyebut hari periode di bulan terpilih.
const sempurna5Hari = {
  sholatChecked: 25, quranActiveDays: 5, bantuOrtuDays: 5,
  dzikirPagiDays: 5, dzikirSoreDays: 5, activeDaysCount: 5,
};
cek('5 hari penuh dari 19 hari periode', hitungSkorLiburan(sempurna5Hari, 19), { sholatPercent: 26, score: 26 });
const sempurna19Hari = {
  sholatChecked: 95, quranActiveDays: 19, bantuOrtuDays: 19,
  dzikirPagiDays: 19, dzikirSoreDays: 19, activeDaysCount: 19,
};
cek('19 hari penuh dari 19 hari periode = 100', hitungSkorLiburan(sempurna19Hari, 19), { sholatPercent: 100, score: 100 });
cek(
  'penyebut nol (bulan di luar periode) aman',
  hitungSkorLiburan(sempurna5Hari, 0),
  { sholatPercent: 0, score: 0 },
);
cek(
  'belum ada hari terisi = skor 0',
  hitungSkorLiburan(
    { sholatChecked: 0, quranActiveDays: 0, bantuOrtuDays: 0, dzikirPagiDays: 0, dzikirSoreDays: 0, activeDaysCount: 0 },
    19,
  ),
  { sholatPercent: 0, score: 0 },
);
cek(
  'komponen timpang dirata-rata 4 komponen',
  hitungSkorLiburan(
    { sholatChecked: 19, quranActiveDays: 19, bantuOrtuDays: 0, dzikirPagiDays: 19, dzikirSoreDays: 0, activeDaysCount: 19 },
    19,
  ),
  { sholatPercent: 20, score: 43 },
);

// 20. Rata-rata hari verifikasi guru per santri terverifikasi.
cek('51 verifikasi untuk 17 santri = 3 hari/santri', rataRataHariPerSantri(51, 17), 3);
cek('pembagian tidak bulat dibulatkan 1 desimal', rataRataHariPerSantri(4, 3), 1.3);
cek('sebaran setengah', rataRataHariPerSantri(10, 4), 2.5);
cek('tanpa santri aman', rataRataHariPerSantri(0, 0), 0);
cek('penyebut negatif aman', rataRataHariPerSantri(5, -1), 0);

// 21. Susunan peringkat untuk unduhan PDF.
const kandidatSantri = [
  { nama: 'Budi', activeDaysCount: 0, score: 0 },
  { nama: 'Ani', activeDaysCount: 3, score: 80 },
  { nama: 'Cici', activeDaysCount: 2, score: 80 },
  { nama: 'Dodi', activeDaysCount: 5, score: 95 },
];
cek('peringkat santri hanya yang mengisi, urut skor lalu nama', susunPeringkatSantri(kandidatSantri).map((s) => s.nama), ['Dodi', 'Ani', 'Cici']);
cek('peringkat santri kosong aman', susunPeringkatSantri([]), []);
const kandidatGuru = [
  { name: 'Naysha', verifications: 51 },
  { name: 'Kosong', verifications: 0 },
  { name: 'Kirana', verifications: 9 },
  { name: 'Tamrin', verifications: 1 },
];
cek('peringkat guru hanya verifikasi > 0 urut terbanyak', susunPeringkatGuruAktif(kandidatGuru).map((g) => g.name), ['Naysha', 'Kirana', 'Tamrin']);
cek('peringkat guru kosong aman', susunPeringkatGuruAktif([]), []);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');