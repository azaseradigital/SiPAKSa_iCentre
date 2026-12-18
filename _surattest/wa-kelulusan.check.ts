// Cek WA pengumuman kelulusan: kolom penanda per `jenis` + redaksi pesan per status.
// Jalankan: npx tsx _surattest/wa-kelulusan.check.ts
import { markWaSent, markWaSentBulk } from '../cloudflare-worker/src/routes/spmb-jadwal';
import { listSpmb } from '../cloudflare-worker/src/routes/spmb';
import { buildPesanWaKelulusan } from '../src/lib/spmbWaMessage';

// ─── Stub D1: merekam SQL + nilai yang diikat, jadi kolom target bisa dibuktikan ───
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

// ─── Redaksi ──────────────────────────────────────────────────────────────────
const smp = {
  noTes: 'SMPITA-2027-1045',
  lembaga: 'SMPITA',
  data: { namaSiswa: 'Ahmad Zaki', kontakOrtu: '081234567890', alumni: 'YA' },
};
const tk = {
  noTes: 'TKTA-2027-1001',
  lembaga: 'SDITA',
  data: { namaSiswa: 'Fatimah', unitName: 'TK A', kontakOrtu: '081234567890' },
};

type Kasus = [string, () => boolean, string];

const main = async () => {
  const hasil: Kasus[] = [];
  const cek = (nama: string, lolos: boolean, detail = '') => hasil.push([nama, () => lolos, detail]);

  // 1-4. jalur satu peserta
  for (const [label, body, harap] of [
    ['PATCH tanpa jenis (regresi tab Jadwal)', '{}', 'wa_sent_at'],
    ['PATCH jenis=jadwal', '{"jenis":"jadwal"}', 'wa_sent_at'],
    ['PATCH jenis=kelulusan', '{"jenis":"kelulusan"}', 'wa_sent_kelulusan_at'],
  ] as Array<[string, string, string]>) {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch(body), env, {} as any, null, 'santri-1');
    cek(`${label} → ${harap}`, res.status === 200 && tulisan.length === 1 && kolom(tulisan[0].sql) === harap,
      `${res.status} ${tulisan[0]?.sql ?? '(tidak ada UPDATE)'}`);
  }
  {
    const { env, tulisan } = stub();
    const res = await markWaSent(patch('{"jenis":"luar-negeri"}'), env, {} as any, null, 'santri-1');
    cek('PATCH jenis tak dikenal → 400 & tidak menulis', res.status === 400 && tulisan.length === 0, `${res.status}`);
  }

  // 5-6. jalur massal
  {
    const { env, tulisan } = stub();
    const res = await markWaSentBulk(post({ santri_ids: ['a', 'b', 'c'], jenis: 'kelulusan' }), env, {} as any, null);
    cek('BULK jenis=kelulusan → 3 UPDATE kolom baru', res.status === 200 && tulisan.length === 3
      && tulisan.every(t => kolom(t.sql) === 'wa_sent_kelulusan_at'), `${res.status} / ${tulisan.length} baris`);
  }
  {
    const { env, tulisan } = stub();
    const res = await markWaSentBulk(post({ santri_ids: [] }), env, {} as any, null);
    cek('BULK tanpa santri_ids → 400', res.status === 400 && tulisan.length === 0, `${res.status}`);
  }

  // 7. reader memetakan kolom baru ke `waSentKelulusanAt`
  {
    const { env } = stub([{
      id: 'a', no_tes: 'SMPITA-2027-1045', lembaga: 'SMPITA', lembaga_name: null, kelulusan: 'LULUS',
      status: 'SUDAH DIUJI', penguji: null, math_correct: 0, hafalan_benar: 0, nilai_akhir: 0,
      catatan_penguji: null, riwayat_penyakit: null, pekerjaan_orangtua: null,
      data_json: '{}', penilaian_anak_json: '{}', penilaian_ortu_json: '{}',
      created_at: null, updated_at: null, konfirmasi_hadir: null, konfirmasi_at: null,
      wa_sent_at: '2026-10-10T10:00:00Z', wa_sent_kelulusan_at: '2026-10-13T09:00:00Z',
    }]);
    const res = await listSpmb(new Request('https://x/api/spmb'), env, {} as any, null);
    const body: any = await res.json();
    const baris = body.data?.[0] ?? {};
    cek('GET /api/spmb → waSentAt & waSentKelulusanAt terpisah',
      baris.waSentAt === '2026-10-10T10:00:00Z' && baris.waSentKelulusanAt === '2026-10-13T09:00:00Z',
      `waSentAt=${baris.waSentAt} waSentKelulusanAt=${baris.waSentKelulusanAt}`);
  }

  // 8-13. redaksi per status
  const lulus = buildPesanWaKelulusan({ peserta: smp as any, kelulusan: 'LULUS' });
  const cadangan = buildPesanWaKelulusan({ peserta: smp as any, kelulusan: 'CADANGAN' });
  const tidakLulus = buildPesanWaKelulusan({ peserta: smp as any, kelulusan: 'TIDAK LULUS' });
  const gagal = buildPesanWaKelulusan({ peserta: smp as any, kelulusan: 'GAGAL' });
  const pesanTk = buildPesanWaKelulusan({ peserta: tk as any, kelulusan: 'LULUS' });

  cek('LULUS: status + no tes + ajakan daftar ulang', lulus.includes('✅ *LULUS*')
    && lulus.includes('Ahmad Zaki') && lulus.includes('SMPITA-2027-1045')
    && /daftar ulang/i.test(lulus) && lulus.includes('SIAP DAFTAR ULANG'), '');
  cek('LULUS: menyebut lembaga dengan nama baik', lulus.includes('SMP IT At-Tauhid'), '');
  cek('Semua status: tidak mencantumkan nilai angka',
    [lulus, cadangan, tidakLulus].every(p => !/75|Nilai Akhir/i.test(p)), '');
  cek('CADANGAN: waiting list + minta konfirmasi minat',
    cadangan.includes('⏳ *CADANGAN (WAITING LIST)*') && cadangan.includes('BERMINAT'), '');
  cek('TIDAK LULUS: jujur tapi halus, tanpa emoji keras & tanpa nama penguji',
    tidakLulus.includes('📋 *BELUM LULUS*') && tidakLulus.includes('Daya tampung yang terbatas')
    && !/❌|GAGAL|TIDAK LULUS/.test(tidakLulus), '');
  cek('GAGAL diperlakukan sama dengan TIDAK LULUS', gagal === tidakLulus, '');
  cek('TK terbaca "TK IT At-Tauhid", bukan SD', pesanTk.includes('TK IT At-Tauhid') && !pesanTk.includes('SD IT'), '');
  cek('Penutup sama untuk semua status',
    [lulus, cadangan, tidakLulus].every(p => p.trimEnd().endsWith('*Panitia SPMB SMP IT At-Tauhid*')), '');

  // ─── Laporan ───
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
