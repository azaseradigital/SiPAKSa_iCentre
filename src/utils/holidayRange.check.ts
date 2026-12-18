/**
 * Cek: aturan rentang pengisian tugas liburan (izin peran, saklar kapan saja,
 * validasi rentang, dan parameter tanggal buka hari ini).
 * Jalankan: npm run check:holiday-range
 */
import {
  resolveHolidayRange,
  isHolidayDayDisabled,
  getHolidayTodayState,
  getLocalDateStr,
  validateHolidayRangeInput,
  parseHolidayDateParam,
} from './holidayRange.ts';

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

const rentang = { startDate: '2026-12-20', endDate: '2027-01-05', allowOutsideRange: false };

// 1. Guru/admin tidak pernah dibatasi.
cek('admin selalu boleh', isHolidayDayDisabled('admin', rentang, '2026-10-01'), false);
cek('guru selalu boleh', isHolidayDayDisabled('guru', rentang, '2027-03-01'), false);
cek('resolve admin', resolveHolidayRange('admin', rentang), { mode: 'always', reason: 'admin' });

// 2. Ortu dibatasi di luar rentang, inklusif di batas.
cek('ortu sebelum mulai', isHolidayDayDisabled('ortu', rentang, '2026-12-19'), true);
cek('ortu tanggal mulai', isHolidayDayDisabled('ortu', rentang, '2026-12-20'), false);
cek('ortu di tengah', isHolidayDayDisabled('ortu', rentang, '2026-12-25'), false);
cek('ortu tanggal selesai', isHolidayDayDisabled('ortu', rentang, '2027-01-05'), false);
cek('ortu setelah selesai', isHolidayDayDisabled('ortu', rentang, '2027-01-06'), true);

// 3. Saklar "kapan saja" membuka semua tanggal untuk ortu.
const kapanSaja = { ...rentang, allowOutsideRange: true };
cek('ortu kapan saja di luar rentang', isHolidayDayDisabled('ortu', kapanSaja, '2026-10-01'), false);
cek('resolve kapan saja', resolveHolidayRange('ortu', kapanSaja), { mode: 'always', reason: 'allow-outside' });

// 4. Rentang kosong/tidak lengkap = terbuka (perilaku lama).
cek('ortu tanpa pengaturan', isHolidayDayDisabled('ortu', null, '2026-10-01'), false);
cek('ortu rentang kosong', isHolidayDayDisabled('ortu', { startDate: '', endDate: '' }, '2026-10-01'), false);
cek('ortu hanya tanggal mulai', isHolidayDayDisabled('ortu', { startDate: '2026-12-20' }, '2026-10-01'), false);
cek('resolve tanpa rentang', resolveHolidayRange('ortu', { startDate: '', endDate: '' }), { mode: 'always', reason: 'no-range' });

// 5. Status hari ini untuk banner ortu.
const infoRentang = resolveHolidayRange('ortu', rentang);
cek('hari ini sebelum mulai', getHolidayTodayState(infoRentang, '2026-12-16'), { state: 'before-start', startDate: '2026-12-20' });
cek('hari ini di dalam', getHolidayTodayState(infoRentang, '2026-12-25'), { state: 'open' });
cek('hari ini setelah selesai', getHolidayTodayState(infoRentang, '2027-01-10'), { state: 'after-end', startDate: '2026-12-20', endDate: '2027-01-05' });
cek('hari ini kapan saja', getHolidayTodayState(resolveHolidayRange('ortu', kapanSaja), '2027-01-10'), { state: 'open' });

// 6. Validasi input admin.
cek('valid', validateHolidayRangeInput('2026-12-20', '2027-01-05'), null);
cek('sama tanggal', validateHolidayRangeInput('2026-12-20', '2026-12-20'), null);
cek('kosong keduanya', validateHolidayRangeInput('', ''), null);
cek('terbalik', validateHolidayRangeInput('2027-01-05', '2026-12-20'), 'Tanggal mulai tidak boleh melebihi tanggal selesai.');
cek('hanya satu', validateHolidayRangeInput('2026-12-20', ''), 'Isi kedua tanggal (mulai dan selesai) atau kosongkan keduanya.');

// 7. Tanggal lokal WIB tidak memakai UTC.
cek('tanggal lokal', getLocalDateStr(new Date(2026, 11, 16, 0, 30)), '2026-12-16');
cek('dua digit', getLocalDateStr(new Date(2026, 0, 5, 23, 59)), '2026-01-05');

// 8. Param ?isi=YYYY-MM-DD.
cek('param valid', parseHolidayDateParam('2026-12-16'), '2026-12-16');
cek('param kosong', parseHolidayDateParam(null), null);
cek('param format salah', parseHolidayDateParam('16-12-2026'), null);
cek('param tanggal mustahil', parseHolidayDateParam('2026-02-30'), null);
cek('param 29 feb kabisat', parseHolidayDateParam('2028-02-29'), '2028-02-29');

if (failures > 0) {
  console.error(`\n${failures} cek gagal.`);
  process.exit(1);
}
console.log('\nSemua cek aturan rentang liburan lulus.');
