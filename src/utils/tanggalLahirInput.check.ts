/**
 * Cek: mask input tanggal lahir wali (hh/bb/tttt) dan validasi kelengkapannya.
 * Jalankan: npm run check:tanggal-lahir
 */
import { maskTanggalLahir, tanggalLahirLengkap, formatTanggalLahirTampilan, tanggalLahirKeIso } from './tanggalLahirInput.ts';
import { formatIndoDateToNumeric } from '../../cloudflare-worker/src/lib/tanggal-lahir.ts';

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

cek('angka polos 07092010 -> 07/09/2010', maskTanggalLahir('07092010'), '07/09/2010');
cek('ketikan bertahap 7 -> 07 -> 07/ -> 07/09', maskTanggalLahir('07/09'), '07/09');
cek('hapus karakter setelah garis miring', maskTanggalLahir('07/'), '07');
cek('huruf dan simbol dibuang', maskTanggalLahir('07-09-2010'), '07/09/2010');
cek('lebih dari 8 digit dipotong', maskTanggalLahir('070920101234'), '07/09/2010');
cek('kosong tetap kosong', maskTanggalLahir(''), '');
cek('tempel ISO ikut dibalik ke hh/bb/tttt', maskTanggalLahir('2010-09-07'), '07/09/2010');

cek('07/09/2010 lengkap', tanggalLahirLengkap('07/09/2010'), true);
cek('09/07/2010 juga tanggal sah (7 Juli)', tanggalLahirLengkap('09/07/2010'), true);
cek('belum lengkap ditolak', tanggalLahirLengkap('07/09/20'), false);
cek('kosong ditolak', tanggalLahirLengkap(''), false);
cek('31 Februari ditolak', tanggalLahirLengkap('31/02/2010'), false);
cek('bulan 13 ditolak', tanggalLahirLengkap('07/13/2010'), false);

// Format yang diketik wali harus terbaca sama oleh parser numerik Worker.
cek('07/09/2010 -> 07092010', formatIndoDateToNumeric('07/09/2010'), '07092010');

// Tampilan Indonesia di form edit santri: ISO -> hh/bb/tttt dan sebaliknya.
cek('ISO 2000-10-13 -> 13/10/2000', formatTanggalLahirTampilan('2000-10-13'), '13/10/2000');
cek('ISO dengan jam tetap tampil tanggal', formatTanggalLahirTampilan('2000-10-13T00:00:00.000Z'), '13/10/2000');
cek('13-10-2000 -> 13/10/2000', formatTanggalLahirTampilan('13-10-2000'), '13/10/2000');
cek('teks bebas dipertahankan', formatTanggalLahirTampilan('13 Oktober 2000'), '13 Oktober 2000');
cek('kosong tetap kosong', formatTanggalLahirTampilan(''), '');
cek('13/10/2000 -> ISO', tanggalLahirKeIso('13/10/2000'), '2000-10-13');
cek('tanggal tidak sah -> kosong', tanggalLahirKeIso('31/02/2000'), '');
cek('belum lengkap -> kosong', tanggalLahirKeIso('13/10/20'), '');

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek tanggal lahir lulus');
