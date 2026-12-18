/**
 * Cek: definisi resmi santri terhalaqah dan hitungan kartu per lembaga.
 * Jalankan: npm run check:santri-terhalaqah
 */
import {
  hitungStatistikSantri,
  isNilaiHalaqahValid,
  kunciHalaqahSantri,
  normalisasiNamaHalaqah,
  punyaHalaqah,
} from './santriTerhalaqah.ts';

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

const santri = (patch: Record<string, unknown>) => ({
  id: 'std_1',
  nama: 'Santri',
  tingkat: 'SDITA',
  kelas: '5A',
  status: 'Aktif',
  ...patch,
});

// 1. Validitas nilai halaqah
cek('guru terisi valid', isNilaiHalaqahValid('Ustadzah Rahayu'), true);
cek('spasi saja tidak valid', isNilaiHalaqahValid('   '), false);
cek('null tidak valid', isNilaiHalaqahValid(null), false);
cek('strip tidak valid', isNilaiHalaqahValid('-'), false);
cek('Belum Terplot tidak valid', isNilaiHalaqahValid('Belum Terplot'), false);
cek('belum ditentukan (huruf kecil) tidak valid', isNilaiHalaqahValid(' belum ditentukan '), false);
cek('Umum tidak valid', isNilaiHalaqahValid('Umum'), false);
cek('umum huruf kecil tidak valid', isNilaiHalaqahValid('umum'), false);

// 2. Punya halaqah: guru atau nama valid
cek('guru valid dihitung', punyaHalaqah(santri({ guruHalaqah: 'Rahayu' })), true);
cek('nama valid saja dihitung', punyaHalaqah(santri({ namaHalaqah: 'SD HQA-001' })), true);
cek('guru Umum + nama kosong tidak dihitung', punyaHalaqah(santri({ guruHalaqah: 'Umum', namaHalaqah: '' })), false);
cek('semua kosong tidak dihitung', punyaHalaqah(santri({ guruHalaqah: null, namaHalaqah: null })), false);
cek('kunci pakai guru valid', kunciHalaqahSantri(santri({ guruHalaqah: 'Rahayu', namaHalaqah: 'SD HQA-001' })), 'Rahayu');
cek('kunci fallback nama valid saat guru Umum', kunciHalaqahSantri(santri({ guruHalaqah: 'Umum', namaHalaqah: 'SD HQA-001' })), 'SD HQA-001');

// 3. Statistik: placeholder dan nonaktif tidak dihitung
const dasar = [
  santri({ id: 'a', nisn: '1111111111', guruHalaqah: 'Rahayu' }),
  santri({ id: 'b', nisn: '2222222222', guruHalaqah: 'Belum Terplot' }),
  santri({ id: 'c', nisn: '3333333333', guruHalaqah: 'Umum' }),
  santri({ id: 'd', nisn: '4444444444', status: 'Lulus', guruHalaqah: 'Rahayu' }),
  santri({ id: 'e', nisn: '5555555555', kelas: 'Calon', guruHalaqah: 'Rahayu' }),
  santri({ id: 'f', nisn: '', nik: '', nama: 'Tanpa Identitas', guruHalaqah: 'Rahayu' }),
];
cek('statistik dasar', hitungStatistikSantri(dasar), { aktif: 4, terhalaqah: 2, belumTerhalaqah: 2 });

// 4. Baris kembar NISN: satu punya halaqah, satu belum → dihitung satu dan terhalaqah
const kembarNisn = [
  santri({ id: 'k1', nisn: '3144318227', guruHalaqah: 'Miranda' }),
  santri({ id: 'k2', nisn: '3144318227 ', guruHalaqah: '' }),
];
cek('kembar NISN digabung', hitungStatistikSantri(kembarNisn), { aktif: 1, terhalaqah: 1, belumTerhalaqah: 0 });

// 5. Kembar NIK saat NISN kosong
const kembarNik = [
  santri({ id: 'n1', nik: '1901010112180003', guruHalaqah: 'Rahayu' }),
  santri({ id: 'n2', nik: '1901-0101-1218-0003', guruHalaqah: '' }),
];
cek('kembar NIK digabung', hitungStatistikSantri(kembarNik), { aktif: 1, terhalaqah: 1, belumTerhalaqah: 0 });

// 6. Kembar NISN sama-sama terhalaqah tetap satu
const kembarSama = [
  santri({ id: 's1', nisn: '3183456008', guruHalaqah: 'Annisa Novia' }),
  santri({ id: 's2', nisn: '3183456008', guruHalaqah: 'Annisa Novia' }),
];
cek('kembar dua-duanya terhalaqah jadi satu', hitungStatistikSantri(kembarSama), { aktif: 1, terhalaqah: 1, belumTerhalaqah: 0 });

// 7. Fallback id bila NISN/NIK kosong
const fallbackId = [
  santri({ id: 'x1', nisn: null, nik: null, guruHalaqah: 'Rahayu' }),
  santri({ id: 'x2', nisn: null, nik: null, guruHalaqah: '' }),
];
cek('fallback id memisahkan santri berbeda', hitungStatistikSantri(fallbackId), { aktif: 2, terhalaqah: 1, belumTerhalaqah: 1 });

// 8. Input kosong / bukan array aman
cek('input kosong', hitungStatistikSantri([]), { aktif: 0, terhalaqah: 0, belumTerhalaqah: 0 });
cek('input bukan array', hitungStatistikSantri(null as any), { aktif: 0, terhalaqah: 0, belumTerhalaqah: 0 });

// 9. Normalisasi format nama halaqah
cek('SD spasi jadi strip', normalisasiNamaHalaqah('SD HQA 006'), 'SD HQA-006');
cek('MT spasi jadi strip', normalisasiNamaHalaqah('MT HQ 001'), 'MT HQ-001');
cek('SA spasi jadi strip', normalisasiNamaHalaqah('SA HQI 001'), 'SA HQI-001');
cek('huruf kecil & angka pendek dipad', normalisasiNamaHalaqah(' sd hqa 6 '), 'SD HQA-006');
cek('format sudah baku tetap', normalisasiNamaHalaqah('SM HQI-003'), 'SM HQI-003');
cek('nama guru bukan kode dikembalikan apa adanya', normalisasiNamaHalaqah('Ustadzah Rahayu'), 'Ustadzah Rahayu');
cek('nilai kosong jadi string kosong', normalisasiNamaHalaqah(null), '');
cek('placeholder dikembalikan apa adanya', normalisasiNamaHalaqah('Umum'), 'Umum');

if (failures > 0) {
  throw new Error(`${failures} cek santri-terhalaqah gagal`);
}
console.log('\nSemua cek santri-terhalaqah lolos');
