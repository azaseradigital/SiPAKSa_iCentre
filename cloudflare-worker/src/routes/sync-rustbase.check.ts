/**
 * Cek: sinkronisasi D1 `students` → RustBase `santri`.
 * Jalankan: npm run check:sync-rustbase
 */
import {
  KOLOM_SANTRI_RUSTBASE,
  rustbaseTerkonfigurasi,
  barisKePayloadSantri,
  selisihIdUntukDihapus,
  daftarIdSantriRustbase,
  hapusSantriRustbase,
  upsertBatchSantriKeRustbase,
  performRustbaseSantriSync,
  handleSyncRustbase,
} from './sync-rustbase.ts';
import type { Env } from '../types.ts';

let gagal = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    gagal += 1;
    console.error(`FAIL  ${label}`);
  }
};

// ── Unit: deteksi konfigurasi ────────────────────────────────────────────────
cek('tanpa URL & key → belum terkonfigurasi',
  !rustbaseTerkonfigurasi({ RUSTBASE_URL: '', RUSTBASE_SERVICE_KEY: '' }));
cek('hanya URL → belum terkonfigurasi',
  !rustbaseTerkonfigurasi({ RUSTBASE_URL: 'https://rb.example', RUSTBASE_SERVICE_KEY: '' }));
cek('hanya key → belum terkonfigurasi',
  !rustbaseTerkonfigurasi({ RUSTBASE_URL: '', RUSTBASE_SERVICE_KEY: 'svc' }));
cek('spasi dianggap kosong',
  !rustbaseTerkonfigurasi({ RUSTBASE_URL: '   ', RUSTBASE_SERVICE_KEY: 'svc' }));
cek('URL + key terisi → terkonfigurasi',
  rustbaseTerkonfigurasi({ RUSTBASE_URL: 'https://rb.example', RUSTBASE_SERVICE_KEY: 'svc' }));

// ── Unit: pemetaan baris D1 → payload RustBase ───────────────────────────────
const barisD1 = {
  id: '2526.03.0001',
  id_santri: '2526.03.0001',
  nama: 'Ahmad',
  nis: '123',
  nisn: '0012345678',
  nik: '3201010101010001',
  jenisKelamin: 'L',
  kelas: '7A',
  tingkat: 'SMPITA',
  angkatan: '2025',
  namaHalaqah: 'Halaqah 1',
  guruHalaqah: 'Ustadz Fulan',
  totalHafalan: 5.5,
  targetJuz: 30,
  dormitory: 'Asrama A',
  points: 0,
  alamat: 'Jl. Rahasia',
  hpOrtu: '08123456789',
  nfcUid: 'ABC',
  status: 'Aktif',
  createdAt: '2025-07-01T00:00:00.000Z',
  updatedAt: '2026-12-16T00:00:00.000Z',
};
const payload = barisKePayloadSantri(barisD1);
cek('semua kolom pilot terkirim',
  KOLOM_SANTRI_RUSTBASE.every(k => Object.prototype.hasOwnProperty.call(payload, k)));
cek('kolom PII tidak ikut terkirim',
  !('nik' in payload) && !('alamat' in payload) && !('hpOrtu' in payload)
  && !('nfcUid' in payload) && !('namaAyah' in payload));
cek('angka tetap angka (points 0, totalHafalan 5.5)',
  payload.points === 0 && payload.totalHafalan === 5.5);
cek('kolom teks numerik (nis) tetap string',
  barisKePayloadSantri({ id: 123, nama: 'B', nis: 12345 }).nis === '12345'
  && barisKePayloadSantri({ id: 123, nama: 'B' }).id === '123');
cek('angka rusak di kolom angka jadi null',
  barisKePayloadSantri({ id: 'x', nama: 'B', points: 'abc' }).points === null);
cek('kolom kosong/undefined jadi null',
  barisKePayloadSantri({ id: 'x', nama: 'B' }).nis === null
  && barisKePayloadSantri({ id: 'x', nama: 'B' }).targetJuz === null);

// ── Unit: upsert HTTP ke RustBase REST ───────────────────────────────────────
interface PanggilanFetch { url: string; init?: RequestInit }
const fetchRekam = (respons?: Response | ((url: string, init?: RequestInit) => Response)): { panggilan: PanggilanFetch[]; fetchImpl: typeof fetch } => {
  const panggilan: PanggilanFetch[] = [];
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    panggilan.push({ url, init });
    if (typeof respons === 'function') return respons(url, init);
    if (respons) return respons;
    const method = (init?.method || 'GET').toUpperCase();
    if (method === 'GET') {
      return new Response('[]', { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('', { status: method === 'DELETE' ? 200 : 201 });
  }) as typeof fetch;
  return { panggilan, fetchImpl };
};

{
  const { panggilan, fetchImpl } = fetchRekam();
  await upsertBatchSantriKeRustbase('https://rb.example/', 'svc-key', [payload], fetchImpl);
  cek('URL benar, slash akhir tidak dobel',
    panggilan[0].url === 'https://rb.example/rest/v1/santri?on_conflict=id');
  const headers = panggilan[0].init?.headers as Record<string, string>;
  cek('header apikey & Authorization Bearer terisi service key',
    headers.apikey === 'svc-key' && headers.Authorization === 'Bearer svc-key');
  cek('Prefer merge-duplicates agar upsert tidak error duplikat',
    String(headers.Prefer).includes('resolution=merge-duplicates'));
  cek('method POST + body JSON array',
    panggilan[0].init?.method === 'POST'
    && Array.isArray(JSON.parse(String(panggilan[0].init?.body))));
}
{
  const { panggilan, fetchImpl } = fetchRekam();
  await upsertBatchSantriKeRustbase('https://rb.example', 'svc-key', [], fetchImpl);
  cek('batch kosong tidak memanggil fetch', panggilan.length === 0);
}
{
  const { fetchImpl } = fetchRekam(new Response('RLS menolak', { status: 401 }));
  let pesan = '';
  try {
    await upsertBatchSantriKeRustbase('https://rb.example', 'svc-key', [payload], fetchImpl);
  } catch (err) {
    pesan = (err as Error).message;
  }
  cek('respons gagal → error memuat status & isi', pesan.includes('401') && pesan.includes('RLS menolak'));
}

// ── Unit: selisih id untuk dihapus ───────────────────────────────────────────
cek('id RustBase yang tidak ada di D1 dihapus',
  selisihIdUntukDihapus(['a', 'b', 'c'], new Set(['a', 'b'])).join(',') === 'c');
cek('semua id masih ada di D1 → tidak ada yang dihapus',
  selisihIdUntukDihapus(['a', 'b'], ['a', 'b']).length === 0);
cek('id kosong di RustBase diabaikan',
  selisihIdUntukDihapus(['', 'x'], new Set(['x'])).length === 0);

// ── Unit: daftar id RustBase + hapus per batch ───────────────────────────────
{
  const semua = Array.from({ length: 1200 }, (_, i) => ({ id: `id-${String(i).padStart(4, '0')}` }));
  const urls: string[] = [];
  const fetchImpl = (async (input: RequestInfo | URL) => {
    const url = new URL(String(input));
    urls.push(String(input));
    const offset = Number(url.searchParams.get('offset') || 0);
    const limit = Number(url.searchParams.get('limit') || 0);
    return new Response(JSON.stringify(semua.slice(offset, offset + limit)), {
      status: 200, headers: { 'Content-Type': 'application/json' },
    });
  }) as typeof fetch;

  const ids = await daftarIdSantriRustbase('https://rb.example', 'svc-key', fetchImpl);
  cek('1200 id terbaca lewat 3 halaman (500+500+200)', ids.length === 1200 && urls.length === 3);
  cek('URL daftar id memakai select id + order + limit/offset',
    urls[0].includes('/rest/v1/santri?select=id&order=id.asc&limit=500&offset=0')
    && urls[1].includes('offset=500') && urls[2].includes('offset=1000'));
}
{
  const halaman = Array.from({ length: 500 }, (_, i) => ({ id: `id-${i}` }));
  let panggil = 0;
  const fetchImpl = (async () => {
    panggil += 1;
    return new Response(JSON.stringify(halaman), { status: 200, headers: { 'Content-Type': 'application/json' } });
  }) as typeof fetch;
  const ids = await daftarIdSantriRustbase('https://rb.example', 'svc-key', fetchImpl);
  cek('server mengabaikan offset → berhenti saat tidak ada id baru',
    ids.length === 500 && panggil === 2);
}
{
  const { fetchImpl } = fetchRekam(new Response('forbidden', { status: 403 }));
  let pesan = '';
  try {
    await daftarIdSantriRustbase('https://rb.example', 'svc-key', fetchImpl);
  } catch (err) {
    pesan = (err as Error).message;
  }
  cek('daftar id gagal → error (tidak lanjut hapus)', pesan.includes('403') && pesan.includes('forbidden'));
}
{
  const ids = Array.from({ length: 150 }, (_, i) => `id-${i}`);
  const { panggilan, fetchImpl } = fetchRekam();
  await hapusSantriRustbase('https://rb.example', 'svc-key', ids, fetchImpl);
  cek('150 id dihapus dalam 2 batch (100 + 50), method DELETE',
    panggilan.length === 2
    && panggilan.every(p => p.init?.method === 'DELETE')
    && (panggilan[0].url.match(/%22id-\d+%22/g) || []).length === 100
    && (panggilan[1].url.match(/%22id-\d+%22/g) || []).length === 50);
  cek('URL hapus memakai filter in.(...) dan berprefix /rest/v1/santri',
    panggilan[0].url.startsWith('https://rb.example/rest/v1/santri?id=in.(%22id-0%22'));
  const headers = panggilan[0].init?.headers as Record<string, string>;
  cek('header hapus membawa apikey & Authorization Bearer',
    headers.apikey === 'svc-key' && headers.Authorization === 'Bearer svc-key');
}
{
  const { panggilan, fetchImpl } = fetchRekam();
  await hapusSantriRustbase('https://rb.example', 'svc-key', [], fetchImpl);
  cek('daftar hapus kosong tidak memanggil fetch', panggilan.length === 0);
}
{
  const { fetchImpl } = fetchRekam(new Response('gagal', { status: 500 }));
  let pesan = '';
  try {
    await hapusSantriRustbase('https://rb.example', 'svc-key', ['a'], fetchImpl);
  } catch (err) {
    pesan = (err as Error).message;
  }
  cek('hapus gagal → error memuat status', pesan.includes('500') && pesan.includes('gagal'));
}

// ── Integrasi: performRustbaseSantriSync dengan D1 & fetch palsu ─────────────
interface QueryRekam { sql: string; binds: unknown[] }
function envPalsu(rows: Record<string, unknown>[], opts: { url?: string; key?: string } = {}): {
  env: Env; query: QueryRekam[];
} {
  const query: QueryRekam[] = [];
  const db = {
    prepare(sql: string) {
      const rec: QueryRekam = { sql, binds: [] };
      query.push(rec);
      const stmt = {
        bind(...args: unknown[]) {
          rec.binds = args;
          return stmt;
        },
        all: async () => {
          const [limit, offset] = rec.binds as [number, number];
          return { results: rows.slice(offset, offset + limit), success: true, meta: {} };
        },
      };
      return stmt;
    },
  };
  const env = {
    DB: db,
    ENVIRONMENT: 'test',
    ALLOWED_ORIGINS: '*',
    RUSTBASE_URL: opts.url ?? 'https://rb.example',
    RUSTBASE_SERVICE_KEY: opts.key ?? 'svc-key',
  } as unknown as Env;
  return { env, query };
}

{
  const { env } = envPalsu([], { url: '', key: '' });
  let pesan = '';
  try {
    await performRustbaseSantriSync(env, fetchRekam().fetchImpl);
  } catch (err) {
    pesan = (err as Error).message;
  }
  cek('belum dikonfigurasi → melempar pesan jelas', pesan.includes('belum dikonfigurasi'));
}
{
  const rows = Array.from({ length: 250 }, (_, i) => ({
    id: `id-${String(i).padStart(3, '0')}`,
    nama: `Santri ${i}`,
    nisn: `00${i}`,
  }));
  const { env, query } = envPalsu(rows);
  const { panggilan, fetchImpl } = fetchRekam();
  const hasil = await performRustbaseSantriSync(env, fetchImpl);

  cek('250 santri → total 250, 2 batch (200 + 50)', hasil.total === 250 && hasil.batch === 2);
  cek('dua halaman D1 di-query (LIMIT 200, OFFSET 0 lalu 200)',
    query.length === 2 && query[0].binds[0] === 200 && query[0].binds[1] === 0
    && query[1].binds[1] === 200);
  cek('kursor D1 berhenti saat hasil lebih pendek dari halaman',
    query[1].binds[1] === 200);
  cek('SQL hanya mengambil kolom pilot, tanpa kolom PII',
    query[0].sql.includes('FROM students ORDER BY id LIMIT ? OFFSET ?')
    && !query[0].sql.includes('nik') && !query[0].sql.includes('hpOrtu'));
  const kirim = panggilan.filter(p => p.init?.method === 'POST');
  const ukuranKirim = kirim.map(p => JSON.parse(String(p.init?.body)).length);
  cek('body dikirim dalam batch 200 lalu 50', ukuranKirim.join(',') === '200,50');
  cek('batch terakhir membawa baris ke-250', JSON.parse(String(kirim[1].init?.body))[49].id === 'id-249');
  cek('setelah upsert, daftar id RustBase dicek sekali (hasil kosong → 0 dihapus)',
    hasil.dihapus === 0 && panggilan.filter(p => (p.init?.method || 'GET') === 'GET').length === 1);
}
{
  const { env } = envPalsu([{ id: 'a', nama: 'A' }, { id: 'b', nama: 'B' }]);
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const method = (init?.method || 'GET').toUpperCase();
    if (method === 'GET') {
      return new Response(JSON.stringify([
        { id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' },
      ]), { status: 200, headers: { 'Content-Type': 'application/json' } });
    }
    return new Response('', { status: method === 'DELETE' ? 200 : 201 });
  }) as typeof fetch;

  const hapusUrl: string[] = [];
  const rekamFetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    if ((init?.method || '').toUpperCase() === 'DELETE') hapusUrl.push(String(input));
    return fetchImpl(input, init);
  }) as typeof fetch;

  const hasil = await performRustbaseSantriSync(env, rekamFetch);
  cek('santri yang dihapus di D1 ikut dihapus di RustBase (c, d)',
    hasil.total === 2 && hasil.dihapus === 2 && hapusUrl.length === 1);
  cek('id yang masih ada (a, b) tidak ikut dihapus',
    hapusUrl[0].includes('%22c%22') && hapusUrl[0].includes('%22d%22')
    && !hapusUrl[0].includes('%22a%22') && !hapusUrl[0].includes('%22b%22'));
}
{
  const { env } = envPalsu([]);
  const { panggilan, fetchImpl } = fetchRekam();
  const hasil = await performRustbaseSantriSync(env, fetchImpl);
  cek('D1 kosong → total 0, batch 0, tanpa request ke RustBase (tidak mengosongkan mirror)',
    hasil.total === 0 && hasil.batch === 0 && hasil.dihapus === 0 && panggilan.length === 0);
}

// ── Integrasi: handler HTTP /api/sync/rustbase ───────────────────────────────
const userPalsu = { uid: 'u1', email: 'staf@example.test' } as never;
const corsHeaders = new Headers();

const bacaJson = async (res: Response) => JSON.parse(await res.text()) as Record<string, any>;

{
  const { env } = envPalsu([]);
  const res = await handleSyncRustbase(new Request('https://w.example/api/sync/rustbase', { method: 'GET' }), env, corsHeaders, userPalsu);
  cek('GET → 405', res.status === 405);
}
{
  const { env } = envPalsu([]);
  const res = await handleSyncRustbase(new Request('https://w.example/api/sync/rustbase', { method: 'POST' }), env, corsHeaders, null);
  cek('tanpa login → 401', res.status === 401);
}
{
  const { env } = envPalsu([], { url: '', key: '' });
  const res = await handleSyncRustbase(new Request('https://w.example/api/sync/rustbase', { method: 'POST' }), env, corsHeaders, userPalsu);
  const body = await bacaJson(res);
  cek('belum dikonfigurasi → 503 dengan pesan jelas',
    res.status === 503 && String(body.error).includes('belum dikonfigurasi'));
}

const fetchAsli = globalThis.fetch;
try {
  {
    const { env } = envPalsu([{ id: 's1', nama: 'Ahmad', status: 'Aktif' }]);
    const { fetchImpl } = fetchRekam();
    globalThis.fetch = fetchImpl;
    const res = await handleSyncRustbase(new Request('https://w.example/api/sync/rustbase', { method: 'POST' }), env, corsHeaders, userPalsu);
    const body = await bacaJson(res);
    cek('POST login → 200, ok true, data total 1 batch 1',
      res.status === 200 && body.ok === true && body.data.total === 1 && body.data.batch === 1
      && body.data.table === 'santri');
  }
  {
    const { env } = envPalsu([{ id: 's1', nama: 'Ahmad' }]);
    const { fetchImpl } = fetchRekam(new Response('bad request', { status: 400 }));
    globalThis.fetch = fetchImpl;
    const res = await handleSyncRustbase(new Request('https://w.example/api/sync/rustbase', { method: 'POST' }), env, corsHeaders, userPalsu);
    const body = await bacaJson(res);
    cek('RustBase menolak → 500 dengan detail',
      res.status === 500 && String(body.error).includes('400') && String(body.error).includes('bad request'));
  }
} finally {
  globalThis.fetch = fetchAsli;
}

if (gagal > 0) {
  console.error(`\n${gagal} cek GAGAL`);
  process.exit(1);
} else {
  console.log('\nSemua cek lulus');
}
