/**
 * Cek: selaraskan tanggal lahir santri dengan NIK dan format ISO.
 * Jalankan: npm run check:tanggal-lahir
 */
import {
  normalisasiTanggalLahir,
  rapikanTempatLahir,
  selaraskanTanggalLahir,
  tanggalLahirDariIsianManual,
  tanggalLahirDariNik,
  tanggalLahirHasilSync,
} from './tanggal-lahir.ts';

// NIK contoh (bukan data nyata): wilayah 19.01.01, perempuan 15 Mei 2010, urut 9999.
const NIK_CONTOH = '1901015505109999';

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

// Turunan NIK
cek('NIK laki-laki 17-06-2011', tanggalLahirDariNik('1971011706110003'), '2011-06-17');
cek('NIK perempuan tanggal +40', tanggalLahirDariNik('1971015706110001'), '2011-06-17');
cek('NIK tahun 99 → 1999', tanggalLahirDariNik('1971011512990001'), '1999-12-15');
cek('NIK tahun 30 → 2030', tanggalLahirDariNik('1971011501300001'), '2030-01-15');
cek('NIK kurang dari 16 digit ditolak', tanggalLahirDariNik('197101170611000'), null);
cek('NIK dengan pemisah tetap dibaca', tanggalLahirDariNik('1971 0117 0611 0003'), '2011-06-17');
cek('NIK kosong ditolak', tanggalLahirDariNik(null), null);
cek('NIK bulan 13 ditolak', tanggalLahirDariNik('1971011713110003'), null);
cek('NIK tanggal 31 Februari ditolak', tanggalLahirDariNik('1971011731020003'), null);

// Normalisasi format
cek('ISO utuh', normalisasiTanggalLahir('2011-06-17'), '2011-06-17');
cek('ISO dengan jam', normalisasiTanggalLahir('2011-06-17T00:00:00.000Z'), '2011-06-17');
cek('ISO garis miring', normalisasiTanggalLahir('2011/06/17'), '2011-06-17');
cek('DD/MM/YYYY', normalisasiTanggalLahir('17/06/2011'), '2011-06-17');
cek('DD-MM-YYYY', normalisasiTanggalLahir('17-06-2011'), '2011-06-17');
cek('17 Juni 2011', normalisasiTanggalLahir('17 Juni 2011'), '2011-06-17');
cek('17 Jun 2011', normalisasiTanggalLahir('17 Jun 2011'), '2011-06-17');
cek('17 Aug 2011', normalisasiTanggalLahir('17 Aug 2011'), '2011-08-17');
cek('tanggal mustahil ditolak', normalisasiTanggalLahir('31/02/2011'), null);
cek('kosong ditolak', normalisasiTanggalLahir(''), null);
cek('teks acak ditolak', normalisasiTanggalLahir('entah'), null);

// Selaraskan tanggal lahir
cek('NIK menang atas tanggal tersimpan yang salah', selaraskanTanggalLahir('2011-07-17', '1971011706110003'), '2011-06-17');
cek('NIK mengisi tanggal kosong', selaraskanTanggalLahir(null, '1971011706110003'), '2011-06-17');
cek('tanpa NIK format dinormalisasi', selaraskanTanggalLahir('17/06/2011', null), '2011-06-17');
cek('NIK tidak sah jatuh ke normalisasi', selaraskanTanggalLahir('17/06/2011', '123'), '2011-06-17');
cek('tanpa NIK dan kosong jadi null', selaraskanTanggalLahir(null, ''), null);
cek('format tak dikenal dipertahankan', selaraskanTanggalLahir('entah', null), 'entah');
cek('tanda strip dianggap kosong', selaraskanTanggalLahir('-', null), null);

// Isian manual pada satu santri (dialog Edit Data Santri / biodata wali)
// NIK contoh (bukan data nyata): wilayah 19.01.01, perempuan 15 Mei 2010, urut 9999.
cek('NIK contoh perempuan → 2010-05-15', tanggalLahirDariNik(NIK_CONTOH), '2010-05-15');
cek('isian ISO mengalahkan NIK', tanggalLahirDariIsianManual('2010-05-20', NIK_CONTOH), '2010-05-20');
cek('isian hh/bb/tttt mengalahkan NIK', tanggalLahirDariIsianManual('20/05/2010', NIK_CONTOH), '2010-05-20');
cek('isian nama bulan mengalahkan NIK', tanggalLahirDariIsianManual('20 Mei 2010', NIK_CONTOH), '2010-05-20');
cek('isian kosong jatuh ke NIK', tanggalLahirDariIsianManual(null, NIK_CONTOH), '2010-05-15');
cek('isian strip dianggap kosong', tanggalLahirDariIsianManual('-', NIK_CONTOH), '2010-05-15');
cek('isian tidak terbaca jatuh ke NIK', tanggalLahirDariIsianManual('entah', NIK_CONTOH), '2010-05-15');
cek('isian mustahil jatuh ke NIK', tanggalLahirDariIsianManual('31/02/2010', NIK_CONTOH), '2010-05-15');
cek('NIK tidak sah: isian manual tetap tersimpan', tanggalLahirDariIsianManual('20/05/2010', '123'), '2010-05-20');
cek('tanpa NIK sama sekali: isian manual tersimpan', tanggalLahirDariIsianManual('2010-05-20', null), '2010-05-20');
cek('kedua-duanya kosong jadi null', tanggalLahirDariIsianManual(null, null), null);

// Patokan Sync Hijrah: field tanggal_lahir Hijrah > nilai D1 > hitungan NIK
cek('Hijrah menang atas hitungan NIK', tanggalLahirHasilSync('2010-05-20', '2010-05-15', NIK_CONTOH), '2010-05-20');
cek('Hijrah hh/bb/tttt diterima', tanggalLahirHasilSync('20/05/2010', null, NIK_CONTOH), '2010-05-20');
cek('Hijrah kosong -> nilai D1 dipertahankan', tanggalLahirHasilSync(null, '2010-05-20', NIK_CONTOH), '2010-05-20');
cek('Hijrah tidak terbaca -> nilai D1', tanggalLahirHasilSync('-', '2010-05-20', NIK_CONTOH), '2010-05-20');
cek('Hijrah & D1 kosong -> hitungan NIK', tanggalLahirHasilSync(null, null, NIK_CONTOH), '2010-05-15');
cek('Hijrah mustahil -> hitungan NIK', tanggalLahirHasilSync('31/02/2010', null, NIK_CONTOH), '2010-05-15');
cek('tanpa sumber sama sekali -> null', tanggalLahirHasilSync(null, null, '123'), null);

// Rapikan tempat lahir
cek('tanggal di ujung tempat lahir dibuang', rapikanTempatLahir('PANGKALPINANG, 17 Jun 2011'), 'PANGKALPINANG');
cek('tanggal angka di ujung tempat lahir dibuang', rapikanTempatLahir('Bangka, 01-08-2019'), 'Bangka');
cek('tempat lahir biasa tidak berubah', rapikanTempatLahir('Pangkalpinang'), 'Pangkalpinang');
cek('koma bukan tanggal tidak dibuang', rapikanTempatLahir('Kab. Bangka, Sungailiat'), 'Kab. Bangka, Sungailiat');
cek('spasi ganda dirapikan', rapikanTempatLahir('  Pangkal   Pinang, 17 Juni 2011 '), 'Pangkal Pinang');
cek('tempat lahir kosong jadi null', rapikanTempatLahir(''), null);

if (failures > 0) {
  console.error(`\n${failures} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek tanggal lahir lulus');
