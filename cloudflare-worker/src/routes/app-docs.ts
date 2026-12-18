/**
 * routes/app-docs.ts
 * Penyimpanan dokumen JSON generik di Cloudflare D1 (tabel app_documents +
 * app_document_chunks). Ini adalah jalur pengganti untuk domain-domain yang
 * sebelumnya menulis ke Firestore / Realtime Database tetapi belum punya
 * tabel bertipe sendiri: settings, pedoman, homepage_slides, muroqobah,
 * kas_santri, halaqah_rules, staff_chats, piketData/{tanggal}, dan lainnya.
 *
 * GET     /api/docs                    → daftar koleksi + jumlah dokumen
 * GET     /api/docs/:collection        → semua dokumen (data penuh)
 *            ?meta=1        → hanya metadata (id, updated_at, size)
 *            ?prefix=...    → filter id berawalan tertentu (pengganti RTDB subtree)
 *            ?ids=a,b       → ambil beberapa id sekaligus
 *            ?limit=&offset=
 * GET     /api/docs/:collection/:id    → satu dokumen
 * POST    /api/docs/:collection        → upsert 1 objek atau {items:[...]}
 *                                          (id dibuat server bila kosong)
 * PUT     /api/docs/:collection/:id    → upsert dengan id eksplisit (menggantikan seluruh dokumen)
 * PATCH   /api/docs/:collection/:id    → gabungan dangkal (deep merge) ke dokumen yang ada
 * DELETE  /api/docs/:collection        → hapus banyak: ?id=a&?id=b atau ?all=1 (dengan ?confirm=nama)
 * DELETE  /api/docs/:collection/:id    → hapus satu dokumen
 *
 * Semua respons tulis dibungkus { ok: true, data: {...} } karena apiFetch() di
 * aplikasi mengembalikan `json.data`.
 */

import { Env } from '../types';
import { json, error } from '../cors';

type CorsHeaders = Headers;

const CHUNK_SIZE = 80_000;          // D1 menolak string >100KB (SQLITE_TOOBIG)
const MAX_DOC_CHARS = 4_000_000;    // ±4MB satu dokumen — cukup untuk lampiran kecil
const MAX_ITEMS_PER_REQUEST = 500;

/** Nama koleksi: huruf kecil/besar, angka, garis bawah, dash, titik, garis miring.
 *  Garis miring diizinkan karena path RTDB ("piketData/2026-10-11") dipakai apa adanya. */
const COLLECTION_RE = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;

function safeCollection(raw: string | null | undefined): string | null {
  const c = (raw || '').trim();
  return COLLECTION_RE.test(c) ? c : null;
}

/** Id dokumen tidak boleh kosong / terlalu panjang; karakter bebas (sudah di-decode router). */
function validId(id: unknown): string | null {
  const s = String(id ?? '').trim();
  if (!s || s.length > 300) return null;
  return s;
}

/**
 * Koleksi yang baca (GET) wajib sesi login staf karena memuat data pribadi:
 * laporan koordinator musyrif berisi nama santri, pelanggaran, perhatian khusus,
 * dan evaluasi musyrif — tidak boleh terbaca publik lewat /api/docs.
 */
const KOLEKSI_WAJIB_LOGIN = new Set(['laporan_koordinator_musyrif']);

export function koleksiWajibLogin(collectionRaw: string | null | undefined): boolean {
  const c = safeCollection(collectionRaw);
  return !!c && KOLEKSI_WAJIB_LOGIN.has(c.toLowerCase());
}

function now(): string { return new Date().toISOString(); }

function chunkText(text: string): string[] {
  const out: string[] = [];
  for (let i = 0; i < text.length; i += CHUNK_SIZE) out.push(text.slice(i, i + CHUNK_SIZE));
  return out.length ? out : [''];
}

/** Deep merge dangkal: objek digabung rekursif, array dan primitif menggantikan. */
function mergeShallow(base: unknown, patch: unknown): unknown {
  if (!base || typeof base !== 'object' || Array.isArray(base)) return patch;
  if (!patch || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out: Record<string, unknown> = { ...(base as Record<string, unknown>) };
  for (const [k, v] of Object.entries(patch as Record<string, unknown>)) {
    out[k] = k in out ? mergeShallow(out[k], v) : v;
  }
  return out;
}

// ── baca ─────────────────────────────────────────────────────────────────────

async function readData(env: Env, collection: string, docId: string): Promise<unknown | null> {
  const { results } = await env.DB
    .prepare(`SELECT data FROM app_document_chunks WHERE collection = ? AND doc_id = ? ORDER BY idx ASC`)
    .bind(collection, docId)
    .all<{ data: string }>();
  if (!results || results.length === 0) return null;
  const text = results.map(r => r.data ?? '').join('');
  try { return JSON.parse(text); } catch { return text; }
}

interface DocRow {
  collection: string; id: string; created_at: string; updated_at: string;
  size_bytes: number; chunk_count: number;
}

// D1 membatasi 100 parameter terikat per query; satu slot untuk `collection`.
const HYDRATE_ID_BATCH = 90;

/**
 * Daftar koleksi (metadata saja) siap diisi payload-nya. Satu query untuk
 * metadata + query gabungan chunk per batch id, supaya list 50 dokumen tidak
 * menjadi 50 round-trip dan daftar yang lebih dari 99 dokumen tetap jalan.
 */
async function hydrate(env: Env, collection: string, rows: DocRow[]): Promise<unknown[]> {
  if (rows.length === 0) return [];
  const ids = rows.map(r => r.id);

  const grouped = new Map<string, string[]>();
  for (let i = 0; i < ids.length; i += HYDRATE_ID_BATCH) {
    const batch = ids.slice(i, i + HYDRATE_ID_BATCH);
    const placeholders = batch.map(() => '?').join(',');
    const { results } = await env.DB
      .prepare(`SELECT doc_id, idx, data FROM app_document_chunks
                WHERE collection = ? AND doc_id IN (${placeholders})
                ORDER BY doc_id ASC, idx ASC`)
      .bind(collection, ...batch)
      .all<{ doc_id: string; idx: number; data: string }>();

    for (const r of results || []) {
      const arr = grouped.get(r.doc_id) || [];
      arr.push(r.data ?? '');
      grouped.set(r.doc_id, arr);
    }
  }

  return rows.map(row => {
    const meta = {
      id: row.id,
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
    const raw = (grouped.get(row.id) || []).join('');
    if (!raw) return meta;
    let parsed: unknown;
    try { parsed = JSON.parse(raw); } catch { return { ...meta, value: raw, __raw: true }; }
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      // Dokumen objek: kolom id/updated_at Firestore tetap ikut terkandung di
      // payload, metadata hanya menjadi pelengkap.
      return { ...meta, ...(parsed as Record<string, unknown>) };
    }
    // Array / primitif: ditandai __raw supaya klien tahu `value` adalah seluruh isinya.
    return { ...meta, value: parsed, __raw: true };
  });
}

// ── tulis ────────────────────────────────────────────────────────────────────

/** Tulis/salin satu dokumen. Mengembalikan id akhir. */
async function putDoc(
  env: Env,
  collection: string,
  id: string,
  data: unknown,
  opts: { createdAt?: string } = {},
): Promise<{ id: string; created: boolean }> {
  const text = typeof data === 'string' ? data : JSON.stringify(data ?? null);
  if (text.length > MAX_DOC_CHARS) throw new Error(`payload terlalu besar (${text.length} karakter, maks ${MAX_DOC_CHARS})`);

  const existing = await env.DB
    .prepare(`SELECT created_at FROM app_documents WHERE collection = ? AND id = ?`)
    .bind(collection, id)
    .first<{ created_at: string }>();

  const ts = now();
  const createdAt = existing?.created_at || opts.createdAt || ts;
  const parts = chunkText(text);

  const stmts = [
    env.DB.prepare(
      `INSERT INTO app_documents (collection, id, created_at, updated_at, size_bytes, chunk_count)
       VALUES (?, ?, ?, ?, ?, ?)
       ON CONFLICT(collection, id) DO UPDATE SET
         updated_at = excluded.updated_at,
         size_bytes = excluded.size_bytes,
         chunk_count = excluded.chunk_count`
    ).bind(collection, id, createdAt, ts, text.length, parts.length),
    env.DB.prepare(`DELETE FROM app_document_chunks WHERE collection = ? AND doc_id = ?`).bind(collection, id),
  ];
  parts.forEach((chunk, idx) => {
    stmts.push(
      env.DB.prepare(`INSERT INTO app_document_chunks (collection, doc_id, idx, data) VALUES (?, ?, ?, ?)`)
        .bind(collection, id, idx, chunk)
    );
  });

  await env.DB.batch(stmts);
  return { id, created: !existing };
}

// ── handler ──────────────────────────────────────────────────────────────────

/** GET /api/docs — peta koleksi, untuk pengecekan "apa saja yang ada di D1". */
export async function listCollections(env: Env, cors: CorsHeaders): Promise<Response> {
  const { results } = await env.DB.prepare(
    `SELECT collection,
            COUNT(*) AS docs,
            SUM(size_bytes) AS bytes,
            MAX(updated_at) AS last_updated
       FROM app_documents GROUP BY collection ORDER BY collection ASC`
  ).all<{ collection: string; docs: number; bytes: number; last_updated: string }>();
  return json({ ok: true, data: results || [] }, 200, cors);
}

export async function handleDocs(
  req: Request,
  env: Env,
  cors: CorsHeaders,
  collectionRaw: string | null,
  docIdRaw: string | null,
): Promise<Response> {
  const method = req.method.toUpperCase();
  const collection = safeCollection(collectionRaw);

  // /api/docs (tanpa koleksi) — hanya daftar koleksi.
  if (!collectionRaw) {
    if (method === 'GET') return listCollections(env, cors);
    return error('Gunakan /api/docs/:collection', 405, cors);
  }
  if (!collection) return error('Nama koleksi tidak valid', 400, cors);

  const url = new URL(req.url);
  const id = validId(docIdRaw);
  if (docIdRaw && !id) return error('Id dokumen tidak valid', 400, cors);

  // ── satu dokumen ──────────────────────────────────────────────────────────
  if (id) {
    if (method === 'GET') {
      const row = await env.DB.prepare(
        `SELECT collection, id, created_at, updated_at, size_bytes, chunk_count
           FROM app_documents WHERE collection = ? AND id = ?`
      ).bind(collection, id).first<DocRow>();
      if (!row) {
        if (url.searchParams.get('allow_null') === '1' || url.searchParams.get('silent') === '1') {
          return json({ ok: true, data: null, notFound: true }, 200, cors);
        }
        return error('Dokumen tidak ditemukan', 404, cors);
      }
      const data = await readData(env, collection, id);
      const isPlainObject = !!data && typeof data === 'object' && !Array.isArray(data);
      const doc = isPlainObject
        ? { ...(data as Record<string, unknown>), id, created_at: row.created_at, updated_at: row.updated_at }
        : { id, created_at: row.created_at, updated_at: row.updated_at, value: data, __raw: true };
      return json({ ok: true, data: doc }, 200, cors);
    }

    if (method === 'DELETE') {
      const [del, chunks] = await env.DB.batch([
        env.DB.prepare(`DELETE FROM app_documents WHERE collection = ? AND id = ?`).bind(collection, id),
        env.DB.prepare(`DELETE FROM app_document_chunks WHERE collection = ? AND doc_id = ?`).bind(collection, id),
      ]);
      const removed = ((del as { meta?: { changes?: number } }).meta?.changes) || 0;
      return json({ ok: true, data: { id, removed, chunksRemoved: (chunks as { meta?: { changes?: number } }).meta?.changes || 0 } }, 200, cors);
    }

    let body: any;
    try { body = await req.json(); } catch { return error('Body harus JSON', 400, cors); }

    if (method === 'PATCH') {
      const current = await readData(env, collection, id);
      const merged = mergeShallow(current ?? {}, body ?? {});
      const r = await putDoc(env, collection, id, merged);
      return json({ ok: true, data: { id, created: r.created, merged: true } }, 200, cors);
    }

    if (method === 'PUT' || method === 'POST') {
      // Body boleh dokumen langsung atau { data: {...}, created_at } (bentuk impor).
      const payload = (body && typeof body === 'object' && 'data' in body && !Array.isArray(body) && Object.keys(body).length <= 3)
        ? body.data
        : body;
      const r = await putDoc(env, collection, id, payload, { createdAt: body?.created_at });
      return json({ ok: true, data: { id, created: r.created } }, 200, cors);
    }

    return error('Method tidak didukung', 405, cors);
  }

  // ── koleksi ───────────────────────────────────────────────────────────────
  if (method === 'GET') {
    const limitRaw = url.searchParams.get('limit');
    const limit = Math.min(Math.max(parseInt(limitRaw || '1000', 10) || 1000, 1), 5000);
    const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10) || 0, 0);
    const idsParam = url.searchParams.get('ids');
    const prefix = url.searchParams.get('prefix');

    let q = `SELECT collection, id, created_at, updated_at, size_bytes, chunk_count FROM app_documents WHERE collection = ?`;
    const p: (string | number)[] = [collection];
    if (idsParam) {
      const list = idsParam.split(',').map(s => s.trim()).filter(Boolean).slice(0, MAX_ITEMS_PER_REQUEST);
      if (list.length === 0) return json({ ok: true, data: [] }, 200, cors);
      q += ` AND id IN (${list.map(() => '?').join(',')})`;
      p.push(...list);
    } else if (prefix) {
      // ESCAPE supaya '_' pada prefix tidak menjadi wildcard LIKE.
      q += ` AND id LIKE ? ESCAPE '!'`;
      p.push(`${prefix.replace(/[!%_]/g, c => '!' + c)}%`);
    }
    q += ' ORDER BY id ASC LIMIT ? OFFSET ?';
    p.push(limit, offset);

    const { results } = await env.DB.prepare(q).bind(...p).all<DocRow>();
    const rows = results || [];
    if (url.searchParams.get('meta') === '1') {
      return json({ ok: true, data: rows.map(r => ({ id: r.id, created_at: r.created_at, updated_at: r.updated_at, size_bytes: r.size_bytes })) }, 200, cors);
    }
    const docs = await hydrate(env, collection, rows);
    return json({ ok: true, data: docs }, 200, cors);
  }

  if (method === 'POST') {
    let body: any;
    try { body = await req.json(); } catch { return error('Body harus JSON', 400, cors); }

    // Bentuk body: objek tunggal, { items: [...] }, atau array langsung.
    let items: any[];
    if (Array.isArray(body)) items = body;
    else if (body && Array.isArray(body.items)) items = body.items;
    else items = [body];

    if (items.length === 0) return json({ ok: true, data: { ids: [], written: 0 } }, 200, cors);
    if (items.length > MAX_ITEMS_PER_REQUEST) {
      return error(`Maksimal ${MAX_ITEMS_PER_REQUEST} dokumen per permintaan`, 400, cors);
    }

    const ids: string[] = [];
    let created = 0;
    for (const item of items) {
      if (!item || typeof item !== 'object') {
        return error('Setiap dokumen harus berupa objek', 400, cors);
      }
      const candidate = validId(item.id ?? item._id ?? item.docId ?? '');
      const docId = candidate || crypto.randomUUID();
      const payload: Record<string, unknown> = { ...item };
      delete payload.id; delete payload._id; delete payload.docId;
      // created_at bawaan (impor data lama) dihormati bila ada.
      const r = await putDoc(env, collection, docId, payload, { createdAt: item.created_at });
      if (r.created) created++;
      ids.push(docId);
    }
    return json({ ok: true, data: { ids, written: ids.length, created } }, 200, cors);
  }

  if (method === 'DELETE') {
    const idsParam = url.searchParams.getAll('id').flatMap(s => s.split(',')).map(s => s.trim()).filter(Boolean);
    if (idsParam.length === 0 && url.searchParams.get('all') !== '1') {
      return error('Berikan ?id=... atau ?all=1', 400, cors);
    }
    if (idsParam.length === 0) {
      // Penghapusan satu koleksi penuh butuh konfirmasi eksplisit memakai nama koleksi.
      if (url.searchParams.get('confirm') !== collection) {
        return error(`Penghapusan seluruh koleksi memerlukan confirm=${collection}`, 400, cors);
      }
      const [docs, chunks] = await env.DB.batch([
        env.DB.prepare(`DELETE FROM app_documents WHERE collection = ?`).bind(collection),
        env.DB.prepare(`DELETE FROM app_document_chunks WHERE collection = ?`).bind(collection),
      ]);
      return json({ ok: true, data: { removed: (docs as { meta?: { changes?: number } }).meta?.changes || 0, chunksRemoved: (chunks as { meta?: { changes?: number } }).meta?.changes || 0 } }, 200, cors);
    }
    const stmts = [
      env.DB.prepare(`DELETE FROM app_documents WHERE collection = ? AND id IN (${idsParam.map(() => '?').join(',')})`).bind(collection, ...idsParam),
      env.DB.prepare(`DELETE FROM app_document_chunks WHERE collection = ? AND doc_id IN (${idsParam.map(() => '?').join(',')})`).bind(collection, ...idsParam),
    ];
    const [docs, chunks] = await env.DB.batch(stmts);
    return json({ ok: true, data: { ids: idsParam, removed: (docs as { meta?: { changes?: number } }).meta?.changes || 0, chunksRemoved: (chunks as { meta?: { changes?: number } }).meta?.changes || 0 } }, 200, cors);
  }

  return error('Method tidak didukung', 405, cors);
}
