/**
 * Cek: rencana sinkron pelanggaran dua arah (edit ikut, hapus menarik poin,
 * id baris unik) dan pengkabelannya di App/service/Worker.
 * Jalankan: npm run check:sinkron-musyrif
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import {
  rencanaSinkronPelanggaran,
  barisPelanggaranLayakSinkron,
  idDokumenPusat,
  buatIdPelanggaranBaris,
} from './sinkronPelanggaran.ts';
import { susunPayloadPelanggaranPusat, tanggalLokalIso } from './payloadPelanggaranPusat.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

function baris(extra: Record<string, unknown> = {}) {
  return {
    id: 'plg-1',
    santriId: 'st1',
    namaSantri: 'Santri Satu',
    kelas: 'VII-A',
    pelanggaran: 'Terlambat',
    tindakan: '',
    status: 'Baru',
    points: 2,
    ...extra,
  } as any;
}

// ── validasi baris & id ─────────────────────────────────────────────────────
cek('baris lengkap layak sinkron', barisPelanggaranLayakSinkron(baris()));
cek('baris tanpa id / nama / jenis tidak layak sinkron', !barisPelanggaranLayakSinkron(baris({ id: '' })) && !barisPelanggaranLayakSinkron(baris({ namaSantri: '  ' })) && !barisPelanggaranLayakSinkron(baris({ pelanggaran: '' })));
cek('id dokumen pusat deterministik', idDokumenPusat('plg-1') === 'musyrif_plg-1' && idDokumenPusat(' plg-9 ') === 'musyrif_plg-9');

const idA = buatIdPelanggaranBaris(1700000000000, 0.123456);
const idB = buatIdPelanggaranBaris(1700000000000, 0.654321);
cek('id baris memuat waktu & kode acak', /^plg-1700000000000-[0-9a-z]{6}$/.test(idA));
cek('id baris beda saat waktu sama (anti-bentrok)', idA !== idB);
cek('id baris stabil untuk input sama', buatIdPelanggaranBaris(1700000000000, 0.123456) === idA);

// ── rencana: laporan baru ───────────────────────────────────────────────────
const rencanaBaru = rencanaSinkronPelanggaran(null, [baris()]);
cek('laporan baru: tanpa pencabutan', rencanaBaru.dicabut.length === 0);
cek('laporan baru: baris ditulis mode baru dengan id deterministik', rencanaBaru.ditulis.length === 1 && rencanaBaru.ditulis[0]?.mode === 'baru' && rencanaBaru.ditulis[0]?.docId === 'musyrif_plg-1' && rencanaBaru.ditulis[0]?.index === 0);

// ── rencana: edit baris tersinkron ──────────────────────────────────────────
const lama = {
  pelanggaranSantri: [
    baris({ id: 'plg-1', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-1' }),
    baris({ id: 'plg-2', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-2' }),
    baris({ id: 'plg-3', syncedToPelanggaran: false }),
  ],
};
const rencanaEdit = rencanaSinkronPelanggaran(lama, [
  baris({ id: 'plg-1', pelanggaran: 'Terlambat sholat', points: 5, syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-1' }),
  baris({ id: 'plg-2', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-2' }),
  baris({ id: 'plg-3' }),
  baris({ id: 'plg-4' }),
]);
cek('edit baris tersinkron: mode perbarui dengan docId tersimpan', rencanaEdit.ditulis[0]?.mode === 'perbarui' && rencanaEdit.ditulis[0]?.docId === 'musyrif_plg-1');
cek('baris belum tersinkron & baru: mode baru', rencanaEdit.ditulis[2]?.mode === 'baru' && rencanaEdit.ditulis[3]?.mode === 'baru');
cek('tidak ada pencabutan saat semua baris lama masih ada', rencanaEdit.dicabut.length === 0);

// ── rencana: hapus baris tersinkron ─────────────────────────────────────────
const rencanaHapus = rencanaSinkronPelanggaran(lama, [
  baris({ id: 'plg-1', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-1' }),
  baris({ id: 'plg-3' }),
]);
cek('baris tersinkron yang dihapus dicabut dari pusat', rencanaHapus.dicabut.length === 1 && rencanaHapus.dicabut[0]?.rowId === 'plg-2' && rencanaHapus.dicabut[0]?.docId === 'musyrif_plg-2');
cek('baris belum tersinkron yang dihapus tidak dicabut', rencanaHapus.dicabut.every(c => c.rowId !== 'plg-3'));

const rencanaDocGanda = rencanaSinkronPelanggaran(
  {
    pelanggaranSantri: [
      baris({ id: 'plg-a', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_sama' }),
      baris({ id: 'plg-b', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_sama' }),
    ],
  },
  [],
);
cek('docId ganda hanya dicabut sekali', rencanaDocGanda.dicabut.length === 1);

// ── rencana: baris tidak valid ──────────────────────────────────────────────
const rencanaRusak = rencanaSinkronPelanggaran(lama, [
  baris({ id: 'plg-2', pelanggaran: '  ', syncedToPelanggaran: true, pelanggaranDocId: 'musyrif_plg-2' }),
]);
cek('baris tidak valid dilewati dari penulisan', rencanaRusak.ditulis.length === 0);
cek('baris tersinkron yang dikosongkan tidak dicabut (masih ada di laporan)', rencanaRusak.dicabut.every(c => c.rowId !== 'plg-2'));

const rencanaTanpaDoc = rencanaSinkronPelanggaran(lama, [baris({ id: 'plg-5', syncedToPelanggaran: true, pelanggaranDocId: '' })]);
cek('flag tersinkron tanpa docId diperlakukan sebagai baru', rencanaTanpaDoc.ditulis[0]?.mode === 'baru' && rencanaTanpaDoc.ditulis[0]?.docId === 'musyrif_plg-5');

// ── payload pusat: status pembinaan & kategori ikut diteruskan ──────────────
const payloadLengkap = susunPayloadPelanggaranPusat(
  baris({ kategori: 'Sedang', status: 'Dalam Pembinaan', tindakan: 'Teguran lisan', tanggalPelanggaran: '2026-12-18' }),
  { id: 'st1', lembaga: 'SMPITA' },
);
cek('payload meneruskan kategori', payloadLengkap.kategori === 'Sedang');
cek('payload meneruskan status pembinaan', payloadLengkap.statusPembinaan === 'Dalam Pembinaan');
cek('payload tidak menulis status pembinaan ke kolom status sinkron', !('status' in payloadLengkap));
cek('payload tetap membawa field dasar', payloadLengkap.studentId === 'st1' && payloadLengkap.namaSantri === 'Santri Satu' && payloadLengkap.jenisPelanggaran === 'Terlambat' && payloadLengkap.pointsAdded === 2 && payloadLengkap.lembaga === 'SMPITA');
cek('payload menulis tindakan di keterangan', payloadLengkap.keterangan === 'Tindakan: Teguran lisan');
cek('tanggal payload memakai tanggal lokal', payloadLengkap.tanggal === '2026-12-18');

const payloadKosong = susunPayloadPelanggaranPusat(baris({ kategori: '  ', status: undefined }));
cek('kategori kosong/tidak ada -> null', payloadKosong.kategori === null);
cek('status pembinaan tidak ada -> null', payloadKosong.statusPembinaan === null);
cek('tanggal kosong tetap terisi hari ini (format YYYY-MM-DD)', /^\d{4}-\d{2}-\d{2}$/.test(tanggalLokalIso(undefined)));
cek('tanggal rusak jatuh ke hari ini', /^\d{4}-\d{2}-\d{2}$/.test(tanggalLokalIso('bukan-tanggal')));

// ── sumber kode: pengkabelan App, service, Worker ───────────────────────────
const here = dirname(fileURLToPath(import.meta.url));
const app = readFileSync(join(here, '..', 'App.tsx'), 'utf8');
const service = readFileSync(join(here, '..', '..', 'services', 'laporanMusyrifService.ts'), 'utf8');
const worker = readFileSync(join(here, '..', '..', '..', 'cloudflare-worker', 'src', 'routes', 'pelanggaran.ts'), 'utf8');

cek('App memakai rencana sinkron & service baru', app.includes('rencanaSinkronPelanggaran') && app.includes('terapkanPelanggaranKePusat') && app.includes('removeViolationFromCentralDB'));
cek('App memakai id baris unik, bukan plg-Date.now()', app.includes('buatIdPelanggaranBaris()') && !app.includes('`plg-${Date.now()}`'));
cek('hapus laporan di arsip menarik pelanggaran pusat', app.includes('removeViolationFromCentralDB(v.pelanggaranDocId'));
cek('service mem-PATCH catatan pusat dan menyelaraskan hasil dedup', service.includes('pelanggaranApi.update') && service.includes('created.deduplicated'));
cek('service menarik catatan pusat lewat delete', service.includes('pelanggaranApi.delete'));
cek('service menyusun payload lewat util bersama', service.includes('susunPayloadPelanggaranPusat'));
cek('App meneruskan kategori baris ke service', app.includes('kategori: v.kategori'));
cek('Worker PATCH menerima perpindahan studentId', worker.includes('resolvedStudentId') && worker.includes("setClauses.push('student_id = ?')"));
cek('Worker menyimpan kolom kategori & status_pembinaan', worker.includes('kategori, status_pembinaan') && worker.includes('kategori = ?') && worker.includes('status_pembinaan = ?'));
cek('Worker mengembalikan kategori & statusPembinaan di toRecord', worker.includes('kategori: row.kategori') && worker.includes('statusPembinaan: row.status_pembinaan'));
cek('Worker memvalidasi nilai kategori & status pembinaan', worker.includes('normalisasiNilaiSah') && worker.includes('KATEGORI_SAH') && worker.includes('STATUS_PEMBINAAN_SAH'));

const migrasi095 = readFileSync(join(here, '..', '..', '..', 'cloudflare-worker', 'migrations', '095_pelanggaran_kategori_status_pembinaan.sql'), 'utf8');
cek('migrasi 095 menambah kolom kategori & status_pembinaan', migrasi095.includes('ADD COLUMN kategori') && migrasi095.includes('ADD COLUMN status_pembinaan'));

if (gagal > 0) {
  console.error(`\n${gagal} cek gagal`);
  process.exit(1);
}
console.log('\nSemua cek lulus');
