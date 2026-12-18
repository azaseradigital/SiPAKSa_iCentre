/**
 * Cek: Capaian Sekolah + keterangan + kesungguhan selalu turunan total hafalan
 * (1 Juz = 20 halaman), bukan nilai lama dari raport_data.
 * Kasus utama: rapor menampilkan 4,9 Juz tetapi Capaian Sekolah 79.
 * Jalankan: npm run check:raport-capaian
 */
import { HALAMAN_PER_JUZ, getKesungguhan, resolveCapaianSekolah } from './tahfizhPredikat.ts';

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

cek('1 Juz = 20 halaman', HALAMAN_PER_JUZ, 20);

// 1. Kasus Muhammad Thariq Ramadan: hafalan 4,9 Juz, capaian tersimpan 79, target 96.
const thariq = resolveCapaianSekolah(4.9, 96, 79);
cek('hafalan 4,9 Juz -> capaian 98', thariq.capaian, 98);
cek('capaian 98 vs target 96 -> Terlampaui', thariq.keterangan, 'Terlampaui');
cek('capaian 98 vs target 96 -> Baik Sekali', thariq.kesungguhan, 'Baik Sekali');

// 2. Kasus Hafina Millata Zila: hafalan 6 Juz, capaian tersimpan 123, target 76.
const hafina = resolveCapaianSekolah(6, 76, 123);
cek('hafalan 6 Juz -> capaian 120', hafina.capaian, 120);
cek('capaian 120 vs target 76 -> Terlampaui', hafina.keterangan, 'Terlampaui');
cek('capaian 120 vs target 76 -> Baik Sekali', hafina.kesungguhan, 'Baik Sekali');

// 3. Hafalan string ("4.9") tetap dihitung.
cek('hafalan string "4.9" -> 98', resolveCapaianSekolah('4.9', 96, 79).capaian, 98);

// 4. Hafalan 0 -> pakai capaian tersimpan (santri baru / tahsin).
const manual = resolveCapaianSekolah(0, 60, 55);
cek('hafalan 0 memakai nilai tersimpan', manual.capaian, 55);
cek('55 vs target 60 -> Tidak Tercapai', manual.keterangan, 'Tidak Tercapai');
cek('55 vs target 60 -> Kurang', manual.kesungguhan, 'Kurang');

// 5. Tanpa hafalan dan tanpa nilai tersimpan.
const kosong = resolveCapaianSekolah(0, 60, 0);
cek('tanpa hafalan & nilai -> capaian 0', kosong.capaian, 0);
cek('tanpa hafalan & nilai -> tanpa keterangan', kosong.keterangan, '');
cek('tanpa hafalan & nilai -> tanpa kesungguhan', kosong.kesungguhan, '');

// 6. Hafalan kosong/negatif/NaN tidak dianggap hafalan.
cek('hafalan "" dianggap 0', resolveCapaianSekolah('', 60, 40).capaian, 40);
cek('hafalan negatif dianggap 0', resolveCapaianSekolah(-3, 60, 40).capaian, 40);
cek('hafalan NaN dianggap 0', resolveCapaianSekolah('abc' as unknown as string, 60, 40).capaian, 40);

// 7. Tepat 100% target -> Tercapai / Baik.
const pas = resolveCapaianSekolah(4, 80, 0);
cek('4 Juz -> 80', pas.capaian, 80);
cek('80 vs target 80 -> Tercapai', pas.keterangan, 'Tercapai');
cek('80 vs target 80 -> Baik', pas.kesungguhan, 'Baik');

// 8. Target 0 -> tanpa keterangan/kesungguhan.
const tanpaTarget = resolveCapaianSekolah(2, 0, 0);
cek('tanpa target -> tanpa keterangan', tanpaTarget.keterangan, '');
cek('tanpa target -> tanpa kesungguhan', tanpaTarget.kesungguhan, '');

// 9. Panggilan langsung getKesungguhan.
cek('kesungguhan 90/100 = Kurang', getKesungguhan(90, 100), 'Kurang');
cek('kesungguhan 100/100 = Baik', getKesungguhan(100, 100), 'Baik');
cek('kesungguhan 101/100 = Baik Sekali', getKesungguhan(101, 100), 'Baik Sekali');
cek('kesungguhan 0/100 = kosong', getKesungguhan(0, 100), '');

if (failures > 0) {
  throw new Error(`${failures} cek raport-capaian gagal`);
}
console.log('\nSemua cek raport-capaian lolos');
