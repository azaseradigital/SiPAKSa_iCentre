// Cek penanda "Surat Keterangan sudah diserahkan ke ortu" (kolom surat_sent_at, migrasi 065).
// Jalankan: npx tsx _surattest/surat-terkirim.check.ts
import { markWaSent, markWaSentBulk } from '../cloudflare-worker/src/routes/spmb-jadwal';
import { listSpmb } from '../cloudflare-worker/src/routes/spmb';

type Tulisan = { sql: string; nilai: any[] };

const stub = (rows: any[] = []) => {
  const tulisan: Tulisan[] = [];
  const buat = (sql: string) => {
    const stmt: any = {
      sql,
      bind: (...nilai: any[]) => { stmt.nilai = nilai; return stmt; },
      run: async () => { tulisan.push({ sql, nilai: stmt.nilai ?? [] }); return { success: true }; },
      all: async () => ({ results: rows }),
      first: async () => rows[0] ?? null,
    };
    return stmt;
  };
  const env = {
    DB: {
      prepare: (sql: string) => buat(sql),
      batch: async (stmts: any[]) => { for (const s of stmts) tulisan.push({ sql: s.sql, nilai: s.nilai ?? [] }); return []; },
    },
  } as any;
  return { env, tulisan };
};

const patch = (body: string) =>
  new Request('https://x/api/spmb/abc/wa-sent', { method: 'PATCH', body, headers: { 'content-type': 'application/json' } });
const post = (body: any) =>
  new Request('https://x/api/spmb-jadwal/bulk-wa-sent', { method: 'POST', body: JSON.stringify(body), headers: { 'content-type': 'application/json' } });

const kolom = (sql: string) => (sql.match(/SET (\w+) =/) || [])[1];

type Kasus = [string, () => boolean, string];

const main = async () => {
  const hasil: Kasus[] = [];
  const cek = (nama: string, lolos: boolean, detail = '') => hasil.push([nama, () => lolos, detail]);

  // 1. jenis=surat menulis kolom BARU, bukan kolom WA
  {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch('{"jenis":"surat"}'), env, {} as any, null, 'santri-1');
    cek('PATCH jenis=surat → surat_sent_at (bukan kolom WA)', res.status === 200
      && tulisan.length === 1 && kolom(tulisan[0].sql) === 'surat_sent_at'
      && typeof tulisan[0].nilai[0] === 'string',
      `${res.status} ${tulisan[0]?.sql ?? '(tidak ada UPDATE)'}`);
  }

  // 2. membatalkan penanda = menulis NULL, bukan menghapus baris
  {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch('{"jenis":"surat","hapus":true}'), env, {} as any, null, 'santri-1');
    cek('PATCH jenis=surat hapus=true → surat_sent_at = NULL', res.status === 200
      && kolom(tulisan[0].sql) === 'surat_sent_at' && tulisan[0].nilai[0] === null,
      `${res.status} nilai=${JSON.stringify(tulisan[0]?.nilai)}`);
  }

  // 3. regresi: penanda lama tidak berubah kolom
  for (const [label, body, harap] of [
    ['PATCH tanpa jenis (tab Jadwal)', '{}', 'wa_sent_at'],
    ['PATCH jenis=kelulusan', '{"jenis":"kelulusan"}', 'wa_sent_kelulusan_at'],
  ] as Array<[string, string, string]>) {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch(body), env, {} as any, null, 'santri-1');
    cek(`${label} → ${harap}`, res.status === 200 && kolom(tulisan[0].sql) === harap, `${res.status}`);
  }

  // 4. jenis asing tetap ditolak tanpa menulis
  {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch('{"jenis":"surat-keterangan"}'), env, {} as any, null, 'santri-1');
    cek('PATCH jenis tak dikenal → 400 & tidak menulis', res.status === 400 && tulisan.length === 0, `${res.status}`);
  }

  // 5. jalur massal satu batch untuk semua id
  {
    const { env, tulisan } = stub();
    const res = await markWaSentBulk(post({ santri_ids: ['a', 'b', 'c', 'd'], jenis: 'surat' }), env, {} as any, null);
    cek('BULK jenis=surat → 4 UPDATE surat_sent_at', res.status === 200 && tulisan.length === 4
      && tulisan.every(t => kolom(t.sql) === 'surat_sent_at'), `${res.status} / ${tulisan.length} baris`);
  }
  {
    const { env, tulisan } = stub();
    const res = await markWaSentBulk(post({ santri_ids: ['a', 'b'], jenis: 'surat', hapus: true }), env, {} as any, null);
    cek('BULK jenis=surat hapus=true → semua NULL', res.status === 200
      && tulisan.every(t => kolom(t.sql) === 'surat_sent_at' && t.nilai[0] === null), `${res.status}`);
  }

  // 6. reader memetakan kolom baru ke `suratSentAt`
  {
    const { env } = stub([{
      id: 'a', no_tes: 'SMPITA-2027-1040', lembaga: 'SMPITA', lembaga_name: null, kelulusan: 'LULUS',
      status: 'SUDAH DIUJI', penguji: null, math_correct: 0, hafalan_benar: 0, nilai_akhir: 82,
      catatan_penguji: null, riwayat_penyakit: null, pekerjaan_orangtua: null,
      data_json: '{}', penilaian_anak_json: '{}', penilaian_ortu_json: '{}',
      created_at: null, updated_at: null, konfirmasi_hadir: null, konfirmasi_at: null,
      wa_sent_at: '2026-10-10T10:00:00Z', wa_sent_kelulusan_at: '2026-10-13T09:00:00Z',
      surat_sent_at: '2026-10-20T02:00:00Z',
    }]);
    const res = await listSpmb(new Request('https://x/api/spmb'), env, {} as any, null);
    const body: any = await res.json();
    const baris = body.data?.[0] ?? {};
    cek('GET /api/spmb → suratSentAt ikut ketiga penanda lainnya',
      baris.suratSentAt === '2026-10-20T02:00:00Z' && baris.waSentAt === '2026-10-10T10:00:00Z'
      && baris.waSentKelulusanAt === '2026-10-13T09:00:00Z',
      `suratSentAt=${baris.suratSentAt}`);
  }
  {
    const { env } = stub([{
      id: 'b', no_tes: 'SMPITA-2027-1041', lembaga: 'SMPITA', lembaga_name: null, kelulusan: null,
      status: null, penguji: null, math_correct: 0, hafalan_benar: 0, nilai_akhir: 0,
      catatan_penguji: null, riwayat_penyakit: null, pekerjaan_orangtua: null,
      data_json: '{}', penilaian_anak_json: '{}', penilaian_ortu_json: '{}',
      created_at: null, updated_at: null, konfirmasi_hadir: null, konfirmasi_at: null,
      wa_sent_at: null,
    }]);
    const res = await listSpmb(new Request('https://x/api/spmb'), env, {} as any, null);
    const body: any = await res.json();
    const baris = body.data?.[0] ?? {};
    cek('Baris tanpa kolom surat → suratSentAt null (bukan undefined)', baris.suratSentAt === null,
      `suratSentAt=${JSON.stringify(baris.suratSentAt)}`);
  }

  let gagalCount = 0;
  for (const [nama, fn, detail] of hasil) {
    const ok = fn();
    if (!ok) gagalCount++;
    console.log(`${ok ? 'OK  ' : 'SALAH'} ${nama}${detail ? ` — ${detail}` : ''}`);
  }
  console.log(`\n${hasil.length - gagalCount}/${hasil.length} lolos`);
  if (gagalCount) process.exit(1);
};

main();
