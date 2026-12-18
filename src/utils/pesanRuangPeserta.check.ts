/**
 * Cek: redaksi pesan cek ruangan peserta — tautan, nama acara, contoh kode,
 * normalisasi origin, dan langkah panduan.
 * Jalankan: npm run check:pesan-ruang
 */
import { pesanCekRuangPeserta } from './pesanRuangPeserta.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures++;
    console.error(`FAIL  ${label}`);
  }
};

const dasar = {
  namaAcara: 'Workshop Kepengasuhan Pesantren',
  eventId: 'workshop-kepengasuhan-2026',
  origin: 'https://icentresmart.my.id',
};

const pesan = pesanCekRuangPeserta(dasar);

cek('memuat salam pembuka', pesan.startsWith("Assalamu'alaikum warahmatullahi wabarakatuh."));
cek('memuat nama acara', pesan.includes('kegiatan Workshop Kepengasuhan Pesantren,'));
cek('memuat tautan jadwal', pesan.includes('https://icentresmart.my.id/jadwal/workshop-kepengasuhan-2026'));
cek('memuat contoh kode bawaan', pesan.includes('(contoh: WKP-D001)'));
cek('memuat langkah "Lihat jadwal"', pesan.includes('Tekan "Lihat jadwal"'));
cek('memuat keterangan "Ruang Anda"', pesan.includes('"Ruang Anda"'));
cek('memuat catatan ruangan belum tentu tampil', pesan.includes('Ruangan hanya muncul setelah panitia menetapkannya.'));
cek('memuat penutup', pesan.endsWith('Terima kasih. Jazakumullahu khairan.'));
cek('berupa 12 baris (termasuk baris kosong)', pesan.split('\n').length === 12);

const originGarisMiring = pesanCekRuangPeserta({ ...dasar, origin: 'https://icentresmart.my.id///' });
cek('origin berakhiran garis miring dinormalkan', originGarisMiring.includes('.my.id/jadwal/') && !originGarisMiring.includes('.my.id//jadwal/'));

const kodeKustom = pesanCekRuangPeserta({ ...dasar, kodeContoh: '  WKP-D107 ' });
cek('contoh kode di-trim', kodeKustom.includes('(contoh: WKP-D107)'));

const tanpaKode = pesanCekRuangPeserta({ ...dasar, kodeContoh: '' });
cek('contoh kode kosong tetap punya nilai bawaan', tanpaKode.includes('(contoh: WKP-D001)'));

const idBerspasi = pesanCekRuangPeserta({ ...dasar, eventId: 'keg uji' });
cek('id acara di-encode pada tautan', idBerspasi.includes('/jadwal/keg%20uji'));

const namaBerspasi = pesanCekRuangPeserta({ ...dasar, namaAcara: '  Workshop Uji  ' });
cek('nama acara di-trim', namaBerspasi.includes('kegiatan Workshop Uji, panitia'));

if (failures > 0) {
  console.error(`\n${failures} cek gagal.`);
  process.exit(1);
}
console.log('\nSemua cek pesan ruang lolos.');
