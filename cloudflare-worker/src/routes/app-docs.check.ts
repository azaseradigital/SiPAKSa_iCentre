/**
 * Cek: GET /api/docs/:collection dengan >=100 dokumen (batas 100 parameter D1).
 * Fake DB meniru D1 yang menolak query dengan >100 parameter terikat.
 * Jalankan: npm run check:docs-hydrate
 */
import { handleDocs, koleksiWajibLogin } from './app-docs.ts';

let failures = 0;
const cek = (label: string, kondisi: boolean) => {
  if (kondisi) {
    console.log(`ok    ${label}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${label}`);
  }
};

const D1_MAX_PARAMS = 100;

interface FakeDoc {
  id: string;
  created_at: string;
  updated_at: string;
  size_bytes: number;
  chunk_count: number;
}

interface FakeChunk {
  doc_id: string;
  idx: number;
  data: string;
}

function buatDb(collectionName: string) {
  const docs: FakeDoc[] = [];
  const chunks: FakeChunk[] = [];

  for (let i = 0; i < 130; i++) {
    const id = `santri${String(i).padStart(3, '0')}/2026-12/13`;
    const payload = i === 50 ? '{"sholat":{"subuh":true}}' : JSON.stringify({ sholat: { subuh: true }, urutan: i });
    const parts = i === 50 ? ['{"sholat":{"subuh":', 'true}}'] : [payload];
    docs.push({
      id,
      created_at: '2026-12-14T00:00:00.000Z',
      updated_at: '2026-12-14T00:00:00.000Z',
      size_bytes: payload.length,
      chunk_count: parts.length,
    });
    parts.forEach((data, idx) => chunks.push({ doc_id: id, idx, data }));
  }

  const DB = {
    prepare(sql: string) {
      const s = sql.replace(/\s+/g, ' ').trim();
      let params: any[] = [];
      const api: any = {
        bind(...p: any[]) {
          params = p;
          return api;
        },
        async all() {
          if (params.length > D1_MAX_PARAMS) {
            throw new Error(`D1_ERROR: too many SQL variables: ${params.length} > ${D1_MAX_PARAMS}`);
          }
          if (s.includes('FROM app_document_chunks')) {
            const ids = new Set(params.slice(1));
            const results = chunks
              .filter(c => c.doc_id && ids.has(c.doc_id))
              .sort((a, b) => a.doc_id.localeCompare(b.doc_id) || a.idx - b.idx);
            return { results };
          }
          if (s.includes('FROM app_documents')) {
            const collection = params[0];
            const idListIdx = s.includes('id IN') ? 1 : -1;
            let rows = docs.filter(d => collection === collectionName);
            if (idListIdx >= 0) {
              const ids = new Set(params.slice(idListIdx, params.length - 2));
              rows = rows.filter(d => ids.has(d.id));
            }
            rows = [...rows].sort((a, b) => a.id.localeCompare(b.id));
            const limit = params[params.length - 2] as number;
            const offset = params[params.length - 1] as number;
            if (typeof limit === 'number' && typeof offset === 'number') {
              return { results: rows.slice(offset, offset + limit) };
            }
            return { results: rows };
          }
          return { results: [] };
        },
      };
      return api;
    },
  };
  return { env: { DB } as any, docs };
}

const cors = new Headers();

async function run() {
  const { env } = buatDb('holiday_tasks');
  const req = new Request('https://contoh/api/docs/holiday_tasks?limit=200', { method: 'GET' });
  let status = 0;
  let body: any = null;
  try {
    const res = await handleDocs(req, env, cors, 'holiday_tasks', null);
    status = res.status;
    body = await res.json();
  } catch (err) {
    console.error('      exception:', (err as Error).message);
  }

  cek('GET koleksi 130 dokumen tidak error', status === 200 && body?.ok === true);
  cek('semua 130 dokumen terhidrasi', Array.isArray(body?.data) && body.data.length === 130);
  cek('urutan id terjaga', body?.data?.[0]?.id === 'santri000/2026-12/13' && body?.data?.[129]?.id === 'santri129/2026-12/13');
  cek('payload dokumen utuh', body?.data?.[0]?.sholat?.subuh === true && body?.data?.[129]?.urutan === 129);
  cek('dokumen multi-chunk digabung sesuai urutan', body?.data?.[50]?.sholat?.subuh === true);

  const reqDefault = new Request('https://contoh/api/docs/holiday_tasks', { method: 'GET' });
  const resDefault = await handleDocs(reqDefault, env, cors, 'holiday_tasks', null);
  const bodyDefault: any = await resDefault.json();
  cek('permintaan tanpa limit tetap memuat semua dokumen', resDefault.status === 200 && bodyDefault?.data?.length === 130);

  // Koleksi berisi data pribadi wajib login untuk baca; koleksi biasa tetap terbuka.
  cek('koleksi laporan musyrif wajib login untuk baca', koleksiWajibLogin('laporan_koordinator_musyrif') === true);
  cek('nama koleksi laporan musyrif tidak peka huruf besar', koleksiWajibLogin('Laporan_Koordinator_Musyrif') === true);
  cek('koleksi biasa tidak wajib login', koleksiWajibLogin('holiday_tasks') === false && koleksiWajibLogin('settings') === false);
  cek('koleksi kosong/tidak valid tidak wajib login', koleksiWajibLogin(null) === false && koleksiWajibLogin('bad name!') === false);

  if (failures > 0) {
    console.error(`\n${failures} cek gagal.`);
    process.exit(1);
  }
  console.log('\nSemua cek lulus.');
}

run().catch(err => {
  console.error('Gagal menjalankan cek:', err);
  process.exit(1);
});
