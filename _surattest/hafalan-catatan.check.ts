import { calculateKelulusan, bersihkanCatatanAlamat } from '../src/services/spmbService';
import { maxBarisHafalan, HAFALAN_MAX_RUJUKAN } from '../src/services/spmbTestConfigService';

let pass = 0, fail = 0;
const ok = (label: string, cond: boolean, extra?: unknown) => {
  if (cond) { pass++; console.log('  LULUS  ' + label); }
  else { fail++; console.log('  GAGAL  ' + label, extra ?? ''); }
};

// ── 1. batas baris ikut target_baris paket ──────────────────────────────────
ok('SMP paket 10 -> 10', maxBarisHafalan([{ targetBaris: 10 }], 'SMPITA') === 10);
ok('MTA paket 15 -> 15', maxBarisHafalan([{ targetBaris: 15 }], 'MTA') === 15);
ok('paket 0 diabaikan', maxBarisHafalan([{ targetBaris: 0 }], 'SMPITA') === 10);
ok('tanpa paket: SMP fallback 10', maxBarisHafalan(undefined, 'SMPITA') === 10);
ok('tanpa paket: SMA fallback 10', maxBarisHafalan([], 'SMAITA') === 10);
ok('tanpa paket: MTA fallback 15', maxBarisHafalan([], 'MTA') === 15);
ok('tanpa paket: lembaga asing fallback 15', maxBarisHafalan([], 'SDITA') === 15);
ok('rujukan SPMB = 10/10/15', HAFALAN_MAX_RUJUKAN.SMPITA === 10 && HAFALAN_MAX_RUJUKAN.SMAITA === 10 && HAFALAN_MAX_RUJUKAN.MTA === 15);

// ── 2. rumus nilai pakai batas baru ─────────────────────────────────────────
const anak = { a: 5, b: 5 };            // wawancara 100%
const ortu = { x: 5 };                  // 100%
const smp12 = calculateKelulusan(anak, ortu, 5, 12, 'SMPITA', 10);
ok('SMP 12 baris dengan maks 10 = hafalan 100%', smp12.breakdown.hafalan === 100, smp12.breakdown);
ok('SMP 12/10 nilai akhir 100', smp12.finalScore === 100 && smp12.status === 'LULUS', smp12.finalScore);
const smp8 = calculateKelulusan(anak, ortu, 5, 8, 'SMPITA', 10);
ok('SMP 8 dari 10 = 80%', smp8.breakdown.hafalan === 80 && smp8.finalScore === 93, smp8.finalScore);
const mta8 = calculateKelulusan(anak, ortu, 5, 8, 'MTA', 15);
ok('MTA 8 dari 15 = 53.3% (berbeda dari SMP)', mta8.breakdown.hafalan === 53.33, mta8.breakdown);
const tanpaArg = calculateKelulusan(anak, ortu, 5, 8, 'MTA');
ok('tanpa argumen tetap pakai skala 15', tanpaArg.breakdown.hafalan === 53.33, tanpaArg.breakdown);
const sd = calculateKelulusan(anak, ortu, 0, 0, 'SDITA', 10);
ok('SD/TK tetap wawancara 100% (hafalan tidak ikut rumus)', sd.finalScore === 100 && sd.status === 'LULUS', sd.finalScore);
const nol = calculateKelulusan({}, {}, 0, 0, 'SMPITA', 10);
ok('batas 0 baris tidak menimbulkan pembagian nol', Number.isFinite(nol.finalScore), nol.finalScore);

// ── 3. alamat berhenti jadi catatan penguji ─────────────────────────────────
const ALAMAT = 'Alamat: Jl. Padat Karyaperum. Indo Griya RT 005 RW 002 Kel. Jerambah Gantung Kec. Gabek';
ok('alamat polos jadi kosong', bersihkanCatatanAlamat(ALAMAT) === '');
ok('null tetap kosong', bersihkanCatatanAlamat(null) === '');
ok('kosong tetap kosong', bersihkanCatatanAlamat('') === '');
ok('alamat + lanjutan berjarak baris kosong mempertahankan lanjutan',
  bersihkanCatatanAlamat(ALAMAT + '\n\nRiwayat: asma') === 'Riwayat: asma',
  JSON.stringify(bersihkanCatatanAlamat(ALAMAT + '\n\nRiwayat: asma')));
ok('sambungan alamat (tanpa baris kosong) ikut dianggap alamat',
  bersihkanCatatanAlamat(ALAMAT + '\nKel. Jerambah Gantung\nKec. Gabek\nKota Pangkalpinang') === '',
  JSON.stringify(bersihkanCatatanAlamat(ALAMAT + '\nKel. Jerambah Gantung')));
// bentuk nyata di D1 (7 baris multi-baris)
const D1_1002 = 'Alamat: Kp.DUL Gang Asoka, RT:07 RW:03\nKecamatan : Pangkalan Baru\nKabupaten: Bangka Tengah\nProvinsi : Bangkabelitung\n\nCatatan : anaknya aktif, tidak bisa diam.';
ok('SDITA-1002: alamat hilang, catatan tetap utuh',
  bersihkanCatatanAlamat(D1_1002) === 'Catatan : anaknya aktif, tidak bisa diam.',
  JSON.stringify(bersihkanCatatanAlamat(D1_1002)));
const D1_1012 = 'Alamat: Perumahan damai lestari 9 kace,\n\n\nCatatan : perlu bimbingan dalam membaca dan menulis,';
ok('SDITA-1012: tiga baris kosong tetap menyisakan catatan',
  bersihkanCatatanAlamat(D1_1012) === 'Catatan : perlu bimbingan dalam membaca dan menulis,',
  JSON.stringify(bersihkanCatatanAlamat(D1_1012)));
const D1_1013 = 'Alamat: Perumahan Pelangi Residence blok B.38\n\nQ.s maryam ayat 77 - 88\nmacet setor hafalan, masih dibantu.';
ok('SMPITA-1013: catatan multi-baris utuh',
  bersihkanCatatanAlamat(D1_1013) === 'Q.s maryam ayat 77 - 88\nmacet setor hafalan, masih dibantu.',
  JSON.stringify(bersihkanCatatanAlamat(D1_1013)));
ok('catatan asli tidak berubah', bersihkanCatatanAlamat('Anak aktif menjawab') === 'Anak aktif menjawab');
ok('catatan asli multi-baris tidak berubah',
  bersihkanCatatanAlamat('Baris 1\nBaris 2') === 'Baris 1\nBaris 2');
ok('hanya kata "alamat" di tengah tidak ikut terhapus',
  bersihkanCatatanAlamat('Rumah dekat pasar, alamat: JL. X') === 'Rumah dekat pasar, alamat: JL. X');
ok('spasi depan + huruf besar tetap dikenali', bersihkanCatatanAlamat('  ALAMAT: X') === '');

console.log(`\n${pass} lulus, ${fail} gagal`);
process.exit(fail ? 1 : 0);
