/**
 * routes/spmb-config.ts
 * Konfigurasi SPMB dari Cloudflare D1 (rubrik, math questions, hafalan)
 *
 * GET /api/spmb-config                        → semua config (rubrik + math + hafalan)
 * GET /api/spmb-config?lembaga=SMPITA         → filter per lembaga
 * GET /api/spmb-config/rubrik?lembaga=SMPITA  → hanya rubrik
 * GET /api/spmb-config/math?lembaga=SMPITA    → hanya soal math
 * GET /api/spmb-config/hafalan?lembaga=SMPITA → hanya hafalan
 *
 * PUT /api/spmb-config/rubrik?lembaga=X   → ganti seluruh rubrik satu lembaga (Super Admin / Kepsek)
 * PUT /api/spmb-config/math?lembaga=X     → ganti seluruh soal math satu lembaga (Super Admin / Kepsek)
 * PUT /api/spmb-config/hafalan?lembaga=X  → ganti seluruh paket hafalan satu lembaga (Super Admin / Kepsek)
 *
 * Tulis bersifat "ganti seluruh daftar" (bulk replace) per lembaga, bukan per baris:
 * modal SPMB mengirim daftar lengkap setelah user menambah/mengubah/menghapus
 * item, jadi tambah & hapus ikut diterapkan. Daftar kosong ditolak — supaya
 * kesalahan kirim tidak menghapus satu lembaga sekaligus.
 *
 * Kenapa dikunci ke Super Admin / Kepsek: kriteria penilaian dan soal dipakai
 * bersama seluruh penguji, jadi panitianya (TU) tidak mengubahnya sepihak —
 * sama seperti gambar tanda tangan pejabat di routes/surat-ttd.ts.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { ambilPeranSurat, isSuperAdminOrKepsekValue } from './surat-access';

// ─── Row types ────────────────────────────────────────────────────────────────

interface RubrikRow {
  id: string;
  lembaga: string;
  category: string;
  name: string;
  order_no: number;
  active: number;
  criteria_json: string;
}

interface MathRow {
  id: string;
  lembaga: string;
  no: number;
  soal: string;
  pilihan_json: string;
  kunci: string;
  pembahasan: string | null;
  bagian: string | null;
}

interface HafalanRow {
  id: string;
  lembaga: string;
  paket_name: string;
  surah_name: string;
  surah_number: number;
  ayat_mulai: number;
  ayat_akhir: number;
  halaman: number;
  target_baris: number;
  catatan_penguji: string | null;
  urutan: number | null;
}

// ─── Mappers ──────────────────────────────────────────────────────────────────

function mapRubrik(r: RubrikRow) {
  let criteria: any = {};
  try { criteria = JSON.parse(r.criteria_json || '{}'); } catch {}
  const panduan = criteria.panduan || criteria._panduan || '';
  return {
    id: r.id,
    lembaga: r.lembaga,
    category: r.category,
    name: r.name,
    order: r.order_no,
    active: r.active === 1,
    criteria,
    panduan: panduan || undefined,
  };
}

function mapMath(r: MathRow) {
  let pilihan: any = {};
  try { pilihan = JSON.parse(r.pilihan_json || '{}'); } catch {}
  return {
    id: r.id,
    lembaga: r.lembaga,
    no: r.no,
    soal: r.soal,
    pilihan,
    kunci: r.kunci,
    pembahasan: r.pembahasan || '',
    // 'A' = peserta cukup mengerjakan satu butir di bagiannya; selain itu wajib.
    bagian: r.bagian === 'A' ? 'A' : 'B',
  };
}

function mapHafalan(r: HafalanRow) {
  return {
    id: r.id,
    lembaga: r.lembaga,
    paketName: r.paket_name,
    surahName: r.surah_name,
    surahNumber: r.surah_number,
    ayatMulai: r.ayat_mulai,
    ayatAkhir: r.ayat_akhir,
    halaman: r.halaman,
    targetBaris: r.target_baris,
    catatanPenguji: r.catatan_penguji || '',
    urutan: Number(r.urutan) || 0,
  };
}

// Baris warisan (dibuat sebelum migrasi 056 atau lewat routes/spmb-soal.ts) punya
// urutan NULL; mereka tampil setelah yang bernomor, tetap menurut nama paket.
const HAFALAN_ORDER = 'COALESCE(urutan, 1000000), paket_name';

// ─── Group by lembaga helper ──────────────────────────────────────────────────

function groupByLembaga<T extends { lembaga: string }>(items: T[]): Record<string, T[]> {
  return items.reduce((acc, item) => {
    if (!acc[item.lembaga]) acc[item.lembaga] = [];
    acc[item.lembaga].push(item);
    return acc;
  }, {} as Record<string, T[]>);
}

function groupRubrikByLembaga(items: ReturnType<typeof mapRubrik>[]) {
  const result: Record<string, { anak: any[]; ortu: any[] }> = {};
  items.forEach(item => {
    if (!result[item.lembaga]) result[item.lembaga] = { anak: [], ortu: [] };
    const cat = item.category === 'anak' ? 'anak' : 'ortu';
    result[item.lembaga][cat].push(item);
  });
  // Sort by order
  Object.values(result).forEach(r => {
    r.anak.sort((a, b) => a.order - b.order);
    r.ortu.sort((a, b) => a.order - b.order);
  });
  return result;
}

// ─── Main handler ─────────────────────────────────────────────────────────────

export async function handleSpmbConfig(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  subResource: string | null,
  id: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const lembaga = url.searchParams.get('lembaga');

  // ── GET /api/spmb-config (semua sekaligus) ───────────────────────────────
  if (!subResource && method === 'GET') {
    return getAllConfig(env, corsHeaders, lembaga);
  }

  // ── /api/spmb-config/rubrik ──────────────────────────────────────────────
  if (subResource === 'rubrik') {
    if (!id && method === 'GET') return getRubrik(env, corsHeaders, lembaga);
    if (!id && method === 'PUT') return replaceRubrik(request, env, corsHeaders, user, lembaga);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  // ── /api/spmb-config/math ────────────────────────────────────────────────
  if (subResource === 'math') {
    if (!id && method === 'GET') return getMath(env, corsHeaders, lembaga);
    if (!id && method === 'PUT') return replaceMath(request, env, corsHeaders, user, lembaga);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  // ── /api/spmb-config/hafalan ─────────────────────────────────────────────
  if (subResource === 'hafalan') {
    if (!id && method === 'GET') return getHafalan(env, corsHeaders, lembaga);
    if (!id && method === 'PUT') return replaceHafalan(request, env, corsHeaders, user, lembaga);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  return error('Sub-resource tidak ditemukan. Gunakan: rubrik | math | hafalan', 404, corsHeaders);
}

// ─── GET all config ───────────────────────────────────────────────────────────

async function getAllConfig(
  env: Env,
  corsHeaders: Headers,
  lembaga: string | null,
): Promise<Response> {
  try {
    const lembagaList = lembaga ? [lembaga] : ['TKTA', 'SDITA', 'SMPITA', 'SMAITA', 'MTA'];
    const placeholders = lembagaList.map(() => '?').join(',');

    const [rubrikRes, mathRes, hafalanRes] = await Promise.all([
      env.DB.prepare(`SELECT * FROM spmb_rubrik WHERE lembaga IN (${placeholders}) ORDER BY lembaga, category, order_no`)
        .bind(...lembagaList).all<RubrikRow>(),
      env.DB.prepare(`SELECT * FROM spmb_math_questions WHERE lembaga IN (${placeholders}) ORDER BY lembaga, no`)
        .bind(...lembagaList).all<MathRow>(),
      env.DB.prepare(`SELECT * FROM spmb_hafalan_questions WHERE lembaga IN (${placeholders}) ORDER BY lembaga, ${HAFALAN_ORDER}`)
        .bind(...lembagaList).all<HafalanRow>(),
    ]);

    const rubrikMapped = (rubrikRes.results || []).map(mapRubrik);
    const mathMapped = (mathRes.results || []).map(mapMath);
    const hafalanMapped = (hafalanRes.results || []).map(mapHafalan);

    return json({
      ok: true,
      data: {
        rubrik: groupRubrikByLembaga(rubrikMapped),
        mathQuestions: groupByLembaga(mathMapped),
        hafalanQuestions: groupByLembaga(hafalanMapped),
        updatedAt: new Date().toISOString(),
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat spmb-config: ${err.message}`, 500, corsHeaders);
  }
}

// ─── GET rubrik ───────────────────────────────────────────────────────────────

async function getRubrik(
  env: Env,
  corsHeaders: Headers,
  lembaga: string | null,
): Promise<Response> {
  try {
    const { results } = lembaga
      ? await env.DB.prepare('SELECT * FROM spmb_rubrik WHERE lembaga = ? ORDER BY category, order_no').bind(lembaga).all<RubrikRow>()
      : await env.DB.prepare('SELECT * FROM spmb_rubrik ORDER BY lembaga, category, order_no').all<RubrikRow>();

    const mapped = (results || []).map(mapRubrik);
    return json({ ok: true, data: groupRubrikByLembaga(mapped) }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat rubrik: ${err.message}`, 500, corsHeaders);
  }
}

// ─── GET math ─────────────────────────────────────────────────────────────────

async function getMath(
  env: Env,
  corsHeaders: Headers,
  lembaga: string | null,
): Promise<Response> {
  try {
    const { results } = lembaga
      ? await env.DB.prepare('SELECT * FROM spmb_math_questions WHERE lembaga = ? ORDER BY no').bind(lembaga).all<MathRow>()
      : await env.DB.prepare('SELECT * FROM spmb_math_questions ORDER BY lembaga, no').all<MathRow>();

    const mapped = (results || []).map(mapMath);
    return json({ ok: true, data: lembaga ? mapped : groupByLembaga(mapped) }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat soal math: ${err.message}`, 500, corsHeaders);
  }
}

// ─── GET hafalan ──────────────────────────────────────────────────────────────

async function getHafalan(
  env: Env,
  corsHeaders: Headers,
  lembaga: string | null,
): Promise<Response> {
  try {
    const { results } = lembaga
      ? await env.DB.prepare(`SELECT * FROM spmb_hafalan_questions WHERE lembaga = ? ORDER BY ${HAFALAN_ORDER}`).bind(lembaga).all<HafalanRow>()
      : await env.DB.prepare(`SELECT * FROM spmb_hafalan_questions ORDER BY lembaga, ${HAFALAN_ORDER}`).all<HafalanRow>();

    const mapped = (results || []).map(mapHafalan);
    return json({ ok: true, data: lembaga ? mapped : groupByLembaga(mapped) }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat hafalan: ${err.message}`, 500, corsHeaders);
  }
}

// ─── PUT rubrik (bulk replace per lembaga) ────────────────────────────────────

const LEMBAGA_VALID = ['TKTA', 'SDITA', 'SMPITA', 'SMAITA', 'MTA'];

async function gerbangTulis(
  env: Env,
  user: DecodedToken | null,
  lembaga: string | null,
  corsHeaders: Headers,
): Promise<Response | null> {
  // `x-api-key` hanyalah kredensial baca (lihat dispatcher `src/index.ts`), jadi
  // jalur tulis di sini selalu butuh sesi + peran. Dulu kunci yang sama
  // melompati cek peran — artinya pihak luar yang memegang kunci bisa mengubah
  // kriteria penilaian & soal tanpa identitas apa pun.
  if (!user) return error('Unauthorized', 401, corsHeaders);
  const { roles } = await ambilPeranSurat(env, user);
  if (!isSuperAdminOrKepsekValue(roles)) {
    return error(
      'Forbidden: kriteria penilaian & soal hanya dapat diubah oleh Super Admin atau Kepala Sekolah',
      403,
      corsHeaders
    );
  }
  if (!lembaga) return error('Query param lembaga wajib diisi', 400, corsHeaders);
  if (!LEMBAGA_VALID.includes(lembaga)) return error(`Lembaga tidak dikenal: ${lembaga}`, 400, corsHeaders);
  return null;
}

async function ambilDaftar(request: Request, corsHeaders: Headers): Promise<any[] | Response> {
  let body: any;
  try {
    body = await request.json();
  } catch {
    return error('Body harus JSON', 400, corsHeaders);
  }
  const items = Array.isArray(body?.items) ? body.items : null;
  if (!items) return error('Body { items: [...] } wajib diisi', 400, corsHeaders);
  if (items.length === 0) return error('Daftar kosong ditolak — supaya tidak ikut menghapus seluruh konfigurasi lembaga ini', 400, corsHeaders);
  if (items.some((it: any) => !it || typeof it.id !== 'string' || !it.id)) {
    return error('Setiap item wajib punya id', 400, corsHeaders);
  }
  return items;
}

async function replaceRubrik(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  lembaga: string | null,
): Promise<Response> {
  const tolak = await gerbangTulis(env, user, lembaga, corsHeaders);
  if (tolak) return tolak;

  const items = await ambilDaftar(request, corsHeaders);
  if (items instanceof Response) return items;

  const now = new Date().toISOString();
  try {
    const stmts = [env.DB.prepare('DELETE FROM spmb_rubrik WHERE lembaga = ?').bind(lembaga)];
    items.forEach((it: any, idx: number) => {
      const category = it.category === 'anak' ? 'anak' : 'ortu';
      stmts.push(env.DB.prepare(`
        INSERT INTO spmb_rubrik (id, lembaga, category, name, order_no, active, criteria_json, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        it.id,
        lembaga,
        category,
        String(it.name ?? ''),
        Number.isFinite(Number(it.order)) ? Number(it.order) : idx + 1,
        it.active === false ? 0 : 1,
        JSON.stringify({ ...(it.criteria ?? {}), ...(it.panduan ? { panduan: it.panduan } : {}) }),
        now,
        now,
      ));
    });
    await env.DB.batch(stmts);
    return json({ ok: true, data: { tersimpan: items.length }, message: `Rubrik ${lembaga} tersimpan (${items.length} kriteria)` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menyimpan rubrik: ${err.message}`, 500, corsHeaders);
  }
}

// ─── PUT math (bulk replace per lembaga) ──────────────────────────────────────

async function replaceMath(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  lembaga: string | null,
): Promise<Response> {
  const tolak = await gerbangTulis(env, user, lembaga, corsHeaders);
  if (tolak) return tolak;

  const items = await ambilDaftar(request, corsHeaders);
  if (items instanceof Response) return items;

  const now = new Date().toISOString();
  try {
    const stmts = [env.DB.prepare('DELETE FROM spmb_math_questions WHERE lembaga = ?').bind(lembaga)];
    items.forEach((it: any, idx: number) => {
      // `no` dinomori ulang urut daftar: UNIQUE(lembaga, no) akan menolak
      // nomor dobel kalau client mengirim daftar hasil tambah/hapus.
      stmts.push(env.DB.prepare(`
        INSERT INTO spmb_math_questions (id, lembaga, no, soal, pilihan_json, kunci, pembahasan, bagian, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        it.id,
        lembaga,
        idx + 1,
        String(it.soal ?? ''),
        JSON.stringify(it.pilihan ?? {}),
        String(it.kunci ?? 'A').toUpperCase(),
        it.pembahasan ?? '',
        String(it.bagian ?? 'B').toUpperCase() === 'A' ? 'A' : 'B',
        now,
        now,
      ));
    });
    await env.DB.batch(stmts);
    return json({ ok: true, data: { tersimpan: items.length }, message: `Soal matematika ${lembaga} tersimpan (${items.length} soal)` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menyimpan soal matematika: ${err.message}`, 500, corsHeaders);
  }
}

// ─── PUT hafalan (bulk replace per lembaga) ───────────────────────────────────

async function replaceHafalan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  lembaga: string | null,
): Promise<Response> {
  const tolak = await gerbangTulis(env, user, lembaga, corsHeaders);
  if (tolak) return tolak;

  const items = await ambilDaftar(request, corsHeaders);
  if (items instanceof Response) return items;

  const angka = (v: any, fallback = 0) => (Number.isFinite(Number(v)) ? Number(v) : fallback);
  const now = new Date().toISOString();
  try {
    const stmts = [env.DB.prepare('DELETE FROM spmb_hafalan_questions WHERE lembaga = ?').bind(lembaga)];
    items.forEach((it: any, idx: number) => {
      stmts.push(env.DB.prepare(`
        INSERT INTO spmb_hafalan_questions
          (id, lembaga, paket_name, surah_name, surah_number, ayat_mulai, ayat_akhir, halaman, target_baris, catatan_penguji, urutan, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).bind(
        it.id,
        lembaga,
        String(it.paketName ?? ''),
        String(it.surahName ?? ''),
        angka(it.surahNumber, 1),
        angka(it.ayatMulai, 1),
        angka(it.ayatAkhir, 1),
        angka(it.halaman, 1),
        angka(it.targetBaris, 15),
        it.catatanPenguji ?? '',
        Number.isFinite(Number(it.urutan)) && Number(it.urutan) > 0 ? Number(it.urutan) : idx + 1,
        now,
        now,
      ));
    });
    await env.DB.batch(stmts);
    return json({ ok: true, data: { tersimpan: items.length }, message: `Paket hafalan ${lembaga} tersimpan (${items.length} paket)` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menyimpan hafalan: ${err.message}`, 500, corsHeaders);
  }
}
