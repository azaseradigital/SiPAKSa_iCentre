/**
 * Cek: ringkasan kartu tugas liburan (hari terisi, pemotongan per pekan).
 * Jalankan: npm run check:holiday-card
 */
import {
  holidayDayHasData,
  cardWeekCount,
  weekOfDay,
  visibleCardDays,
} from './holidayCardView.ts';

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

const kosong = {
  sholat: { subuh: false, dhuhr: false, asr: false, maghrib: false, isya: false },
  tilawah: { juz: '', surat: '' },
  murojaah: { juz: '', surat: '' },
  ziyadah: { juz: '', surat: '' },
  tilawahSesi: {},
  murojaahSesi: {},
  catatan: '',
};

// 1. Hari tanpa isian dilaporkan kosong.
cek('hari kosong', holidayDayHasData(kosong), false);
cek('data tidak ada', holidayDayHasData(null), false);

// 2. Masing-masing komponen isian dianggap data.
cek('sholat satu waktu', holidayDayHasData({ ...kosong, sholat: { ...kosong.sholat, subuh: true } }), true);
cek('sesi tilawah berisi juz', holidayDayHasData({ ...kosong, tilawahSesi: { sesi1: { juz: 30, surat: 'An-Naba' } } }), true);
cek('murojaah lama berisi surat', holidayDayHasData({ ...kosong, murojaah: { juz: '', surat: 'Al-Mulk' } }), true);
cek('ziyadah berisi surat', holidayDayHasData({ ...kosong, ziyadah: { juz: '', surat: 'An-Nas' } }), true);
cek('catatan udzur', holidayDayHasData({ ...kosong, catatan: 'Sakit' }), true);
cek('sesi hanya keterangan tetap kosong', holidayDayHasData({ ...kosong, tilawahSesi: { sesi1: { keterangan: 'tanpa bacaan' } } }), false);

// 3. Pemetaan pekan.
cek('hari 1 pekan 1', weekOfDay('1'), 1);
cek('hari 7 pekan 1', weekOfDay('7'), 1);
cek('hari 8 pekan 2', weekOfDay('8'), 2);
cek('hari 31 pekan 5', weekOfDay('31'), 5);
cek('jumlah pekan 31 hari', cardWeekCount(['1', '31']), 5);
cek('jumlah pekan 28 hari', cardWeekCount(['1', '28']), 4);

// 4. Filter hari terisi dan pemotongan pekan.
const tasks: Record<string, unknown> = {
  '1': kosong,
  '2': { ...kosong, catatan: 'Izin' },
  '8': { ...kosong, sholat: { ...kosong.sholat, isya: true } },
  '31': { ...kosong, ziyadah: { juz: 29, surat: 'Nuh' } },
};
const hari = ['31', '8', '2', '1'];
cek('hari terisi urut numerik', visibleCardDays(hari, tasks, 'filled', 1), ['2', '8', '31']);
cek('pekan 1 berisi hari 1-7', visibleCardDays(hari, tasks, 'all', 1), ['1', '2']);
cek('pekan 2 berisi hari 8-14', visibleCardDays(hari, tasks, 'all', 2), ['8']);
cek('pekan 5 berisi hari 29-31', visibleCardDays(hari, tasks, 'all', 5), ['31']);
cek('pekan di luar batas dipotong ke pekan terakhir', visibleCardDays(hari, tasks, 'all', 9), ['31']);
cek('pekan nol dipotong ke pekan pertama', visibleCardDays(hari, tasks, 'all', 0), ['1', '2']);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');