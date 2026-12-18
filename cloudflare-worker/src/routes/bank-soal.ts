/**
 * routes/bank-soal.ts
 * CRUD endpoints untuk bank soal hafalan Al-Qur'an
 *
 * GET    /api/bank-soal        — list (filter: juz, level, limit)
 * GET    /api/bank-soal/:id    — detail satu soal
 * POST   /api/bank-soal        — tambah soal baru
 * PUT    /api/bank-soal/:id    — update soal
 * DELETE /api/bank-soal/:id    — hapus permanen (admin only)
 * POST   /api/bank-soal/bulk   — upsert massal (auto-seed), mode skip/overwrite
 * POST   /api/bank-soal/bulk-delete — hapus massal berdasar daftar id
 */

import { Env, BankSoalItem } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function rowToSoal(row: Record<string, unknown>): BankSoalItem {
  return {
    id: row.id as string,
    juz: row.juz as number,
    surah: row.surah as string,
    nomor_surah: row.nomor_surah as number,
    nomor_ayat: row.nomor_ayat as number,
    halaman: row.halaman as number,
    teks_ayat: row.teks_ayat as string,
    potongan_tengah: row.potongan_tengah as string,
    level: row.level as BankSoalItem['level'],
    created_at: row.created_at as string,
  };
}

// ─── GET /api/bank-soal ───────────────────────────────────────────────────────

export async function listBankSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const juz    = url.searchParams.get('juz');
  const level  = url.searchParams.get('level');
  const limit  = Math.min(parseInt(url.searchParams.get('limit') || '200'), 10000);
  const offset = parseInt(url.searchParams.get('offset') || '0');
  const surah  = url.searchParams.get('surah');

  const conditions: string[] = [];
  const params: (string | number)[] = [];

  if (juz)   { conditions.push('juz = ?');   params.push(parseInt(juz)); }
  if (level) { conditions.push('level = ?'); params.push(level); }
  if (surah) { conditions.push('nomor_surah = ?'); params.push(parseInt(surah)); }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const sql = `
    SELECT * FROM bank_soal_quran
    ${where}
    ORDER BY juz ASC, nomor_surah ASC, nomor_ayat ASC
    LIMIT ? OFFSET ?
  `;

  const { results } = await env.DB.prepare(sql)
    .bind(...params, limit, offset)
    .all();

  const data = (results as Record<string, unknown>[]).map(rowToSoal);
  return json({ ok: true, data, meta: { limit, offset, count: data.length } }, 200, corsHeaders);
}

// ─── GET /api/bank-soal/:id ───────────────────────────────────────────────────

export async function getBankSoal(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM bank_soal_quran WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();

  if (!row) return error('Soal tidak ditemukan', 404, corsHeaders);
  return json({ ok: true, data: rowToSoal(row) }, 200, corsHeaders);
}

// ─── POST /api/bank-soal ─────────────────────────────────────────────────────

export async function createBankSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  let body: Partial<BankSoalItem>;
  try {
    body = await request.json();
  } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  if (!body.id)              return error('id wajib', 400, corsHeaders);
  if (!body.surah)           return error('surah wajib', 400, corsHeaders);
  if (body.juz == null)      return error('juz wajib', 400, corsHeaders);
  if (body.nomor_surah == null) return error('nomor_surah wajib', 400, corsHeaders);
  if (body.nomor_ayat == null)  return error('nomor_ayat wajib', 400, corsHeaders);
  if (!body.teks_ayat)       return error('teks_ayat wajib', 400, corsHeaders);
  if (!body.potongan_tengah) return error('potongan_tengah wajib', 400, corsHeaders);

  await env.DB.prepare(`
    INSERT INTO bank_soal_quran
      (id, juz, surah, nomor_surah, nomor_ayat, halaman, teks_ayat, potongan_tengah, level, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    body.id,
    body.juz,
    body.surah,
    body.nomor_surah,
    body.nomor_ayat,
    body.halaman ?? 0,
    body.teks_ayat,
    body.potongan_tengah,
    body.level ?? 'sedang',
    new Date().toISOString()
  ).run();

  const created = await env.DB.prepare('SELECT * FROM bank_soal_quran WHERE id = ?')
    .bind(body.id)
    .first<Record<string, unknown>>();

  return json({ ok: true, data: rowToSoal(created!) }, 201, corsHeaders);
}

// ─── PUT /api/bank-soal/:id ───────────────────────────────────────────────────

export async function updateBankSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM bank_soal_quran WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) return error('Soal tidak ditemukan', 404, corsHeaders);

  let body: Partial<BankSoalItem>;
  try {
    body = await request.json();
  } catch {
    return error('Body tidak valid', 400, corsHeaders);
  }

  await env.DB.prepare(`
    UPDATE bank_soal_quran SET
      juz = COALESCE(?, juz),
      surah = COALESCE(?, surah),
      nomor_surah = COALESCE(?, nomor_surah),
      nomor_ayat = COALESCE(?, nomor_ayat),
      halaman = COALESCE(?, halaman),
      teks_ayat = COALESCE(?, teks_ayat),
      potongan_tengah = COALESCE(?, potongan_tengah),
      level = COALESCE(?, level)
    WHERE id = ?
  `).bind(
    body.juz ?? null,
    body.surah ?? null,
    body.nomor_surah ?? null,
    body.nomor_ayat ?? null,
    body.halaman ?? null,
    body.teks_ayat ?? null,
    body.potongan_tengah ?? null,
    body.level ?? null,
    id
  ).run();

  const updated = await env.DB.prepare('SELECT * FROM bank_soal_quran WHERE id = ?')
    .bind(id)
    .first<Record<string, unknown>>();

  return json({ ok: true, data: rowToSoal(updated!) }, 200, corsHeaders);
}

// ─── DELETE /api/bank-soal/:id ───────────────────────────────────────────────

export async function deleteBankSoal(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM bank_soal_quran WHERE id = ?')
    .bind(id)
    .first();
  if (!existing) return error('Soal tidak ditemukan', 404, corsHeaders);

  await env.DB.prepare('DELETE FROM bank_soal_quran WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}

// ─── Bulk ────────────────────────────────────────────────────────────────────

const BULK_MAX = 6000;
const BULK_CHUNK = 50;

// Id lama berupa push key Firebase yang tidak bisa diturunkan dari isi ayatnya,
// jadi duplikat dikenali dari pasangan (nomor_surah, nomor_ayat).
const kunciAyat = (nomorSurah: number, nomorAyat: number) => `${nomorSurah}:${nomorAyat}`;
const idAyatBaru = (nomorSurah: number, nomorAyat: number) => `bsq_${nomorSurah}_${nomorAyat}`;

// POST /api/bank-soal/bulk — { items: BankSoalItem[], mode?: 'skip' | 'overwrite' }
export async function bulkUpsertBankSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  const body = await request.json().catch(() => null) as
    { items?: Partial<BankSoalItem>[]; mode?: string } | null;

  const items = body?.items;
  if (!Array.isArray(items) || items.length === 0) {
    return error('items wajib berupa array yang tidak kosong', 400, corsHeaders);
  }
  if (items.length > BULK_MAX) {
    return error(`Maksimal ${BULK_MAX} soal per permintaan`, 400, corsHeaders);
  }
  const overwrite = body?.mode === 'overwrite';

  const { results } = await env.DB
    .prepare('SELECT id, nomor_surah, nomor_ayat FROM bank_soal_quran')
    .all<Record<string, unknown>>();
  const idTerkenai = new Map<string, string>();
  (results || []).forEach(r => idTerkenai.set(kunciAyat(Number(r.nomor_surah), Number(r.nomor_ayat)), String(r.id)));

  let added = 0;
  let updated = 0;
  let skipped = 0;
  let invalid = 0;

  for (let i = 0; i < items.length; i += BULK_CHUNK) {
    const statements: D1PreparedStatement[] = [];

    for (const it of items.slice(i, i + BULK_CHUNK)) {
      const juz = Number(it?.juz);
      const nomorSurah = Number(it?.nomor_surah);
      const nomorAyat = Number(it?.nomor_ayat);

      if (!it?.surah || !it.teks_ayat || !it.potongan_tengah ||
          !Number.isFinite(juz) || !Number.isFinite(nomorSurah) || !Number.isFinite(nomorAyat)) {
        invalid++;
        continue;
      }

      const key = kunciAyat(nomorSurah, nomorAyat);
      const knownId = idTerkenai.get(key);
      if (knownId && !overwrite) { skipped++; continue; }

      const id = knownId || String(it.id || idAyatBaru(nomorSurah, nomorAyat));
      if (knownId) updated++; else { added++; idTerkenai.set(key, id); }

      statements.push(env.DB.prepare(`
        INSERT INTO bank_soal_quran
          (id, juz, surah, nomor_surah, nomor_ayat, halaman, teks_ayat, potongan_tengah, level, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(id) DO UPDATE SET
          juz             = excluded.juz,
          surah           = excluded.surah,
          nomor_surah     = excluded.nomor_surah,
          nomor_ayat      = excluded.nomor_ayat,
          halaman         = excluded.halaman,
          teks_ayat       = excluded.teks_ayat,
          potongan_tengah = excluded.potongan_tengah,
          level           = excluded.level
      `).bind(
        id, juz, String(it.surah), nomorSurah, nomorAyat,
        Number(it.halaman ?? 0), String(it.teks_ayat), String(it.potongan_tengah),
        it.level ?? 'sedang', it.created_at || new Date().toISOString()
      ));
    }

    if (statements.length > 0) await env.DB.batch(statements);
  }

  return json(
    { ok: true, data: { added, updated, skipped, invalid, total: items.length } },
    201,
    corsHeaders
  );
}

// POST /api/bank-soal/bulk-delete — { ids: string[] }
export async function bulkDeleteBankSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  const body = await request.json().catch(() => null) as { ids?: unknown } | null;
  const raw = Array.isArray(body?.ids) ? (body!.ids as unknown[]) : [];
  const ids = Array.from(new Set(raw.map(String).filter(x => x.length > 0)));

  if (ids.length === 0) return error('ids wajib berupa array yang tidak kosong', 400, corsHeaders);
  if (ids.length > BULK_MAX) return error(`Maksimal ${BULK_MAX} id per permintaan`, 400, corsHeaders);

  let deleted = 0;
  for (let i = 0; i < ids.length; i += 100) {
    const chunk = ids.slice(i, i + 100);
    const placeholders = chunk.map(() => '?').join(', ');
    const res = await env.DB
      .prepare(`DELETE FROM bank_soal_quran WHERE id IN (${placeholders})`)
      .bind(...chunk)
      .run();
    deleted += Number(res.meta?.changes ?? 0);
  }

  return json({ ok: true, data: { deleted, requested: ids.length } }, 200, corsHeaders);
}
