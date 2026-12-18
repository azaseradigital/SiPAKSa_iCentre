/**
 * routes/spmb-soal.ts
 * Endpoint soal ujian SPMB: pilihan ganda, analisis suara, hafalan
 *
 * GET /api/spmb-soal/pilihan-ganda          — list semua soal PG
 * GET /api/spmb-soal/analisis-suara         — list semua soal analisis suara
 * GET /api/spmb-soal/hafalan                — list semua paket hafalan
 * GET /api/spmb-soal/hafalan?lembaga=MTA    — filter per lembaga
 *
 * POST   /api/spmb-soal/pilihan-ganda       — tambah soal PG (auth required)
 * PUT    /api/spmb-soal/pilihan-ganda/:no   — update soal PG (auth required)
 * DELETE /api/spmb-soal/pilihan-ganda/:no   — hapus soal PG (auth required)
 *
 * POST   /api/spmb-soal/analisis-suara      — tambah soal analisis (auth required)
 * PUT    /api/spmb-soal/analisis-suara/:no  — update soal analisis (auth required)
 * DELETE /api/spmb-soal/analisis-suara/:no  — hapus soal analisis (auth required)
 *
 * POST   /api/spmb-soal/hafalan             — tambah paket hafalan (auth required)
 * PUT    /api/spmb-soal/hafalan/:id         — update paket hafalan (auth required)
 * DELETE /api/spmb-soal/hafalan/:id         — hapus paket hafalan (auth required)
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

// ─── Types ───────────────────────────────────────────────────────────────────

export interface SoalPilihanGandaRow {
  id: number;
  no: number;
  pertanyaan: string;
  opsi_json: string;
  kunci: string;
  penjelasan: string | null;
  tindakan_penguji: string | null;
  created_at: string;
  updated_at: string;
}

export interface SoalAnalisisSuaraRow {
  id: number;
  no: number;
  judul: string;
  instruksi: string;
  kunci_json: string;
  tindakan_penguji: string | null;
  created_at: string;
  updated_at: string;
}

export interface HafalanQuestionRow {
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
  created_at: string;
  updated_at: string;
}

// ─── Row mappers ─────────────────────────────────────────────────────────────

function mapPG(r: SoalPilihanGandaRow) {
  let opsi: any[] = [];
  try { opsi = JSON.parse(r.opsi_json || '[]'); } catch {}
  return {
    id: r.id,
    no: r.no,
    pertanyaan: r.pertanyaan,
    opsi,
    kunci: r.kunci,
    penjelasan: r.penjelasan || '',
    tindakanPenguji: r.tindakan_penguji || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapAS(r: SoalAnalisisSuaraRow) {
  let kunci: string[] = [];
  try { kunci = JSON.parse(r.kunci_json || '[]'); } catch {}
  return {
    id: r.id,
    no: r.no,
    judul: r.judul,
    instruksi: r.instruksi,
    kunci,
    tindakanPenguji: r.tindakan_penguji || '',
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

function mapHafalan(r: HafalanQuestionRow) {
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
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ─── Handlers utama ──────────────────────────────────────────────────────────

export async function handleSpmbSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  subResource: string | null,
  id: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();

  // ── /api/spmb-soal/pilihan-ganda ─────────────────────────────────────────
  if (subResource === 'pilihan-ganda') {
    if (!id) {
      if (method === 'GET')  return listPilihanGanda(request, env, corsHeaders);
      if (method === 'POST') return createPilihanGanda(request, env, corsHeaders, user);
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PUT')    return updatePilihanGanda(request, env, corsHeaders, user, id);
    if (method === 'DELETE') return deletePilihanGanda(request, env, corsHeaders, user, id);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  // ── /api/spmb-soal/analisis-suara ────────────────────────────────────────
  if (subResource === 'analisis-suara') {
    if (!id) {
      if (method === 'GET')  return listAnalisisSuara(request, env, corsHeaders);
      if (method === 'POST') return createAnalisisSuara(request, env, corsHeaders, user);
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PUT')    return updateAnalisisSuara(request, env, corsHeaders, user, id);
    if (method === 'DELETE') return deleteAnalisisSuara(request, env, corsHeaders, user, id);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  // ── /api/spmb-soal/hafalan ───────────────────────────────────────────────
  if (subResource === 'hafalan') {
    if (!id) {
      if (method === 'GET')  return listHafalan(request, env, corsHeaders);
      if (method === 'POST') return createHafalan(request, env, corsHeaders, user);
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PUT')    return updateHafalan(request, env, corsHeaders, user, id);
    if (method === 'DELETE') return deleteHafalan(request, env, corsHeaders, user, id);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  // ── /api/spmb-soal (semua sekaligus) ─────────────────────────────────────
  if (!subResource && method === 'GET') {
    return getAllSpmbSoal(request, env, corsHeaders);
  }

  return error('Sub-resource tidak ditemukan. Gunakan: pilihan-ganda | analisis-suara | hafalan', 404, corsHeaders);
}

// ─── GET all (pilihan-ganda + analisis-suara + hafalan sekaligus) ─────────────

async function getAllSpmbSoal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
): Promise<Response> {
  const url = new URL(request.url);
  const lembaga = url.searchParams.get('lembaga');

  try {
    const [pgResult, asResult, hqResult] = await Promise.all([
      env.DB.prepare('SELECT * FROM spmb_soal_pilihan_ganda ORDER BY no ASC').all<SoalPilihanGandaRow>(),
      env.DB.prepare('SELECT * FROM spmb_soal_analisis_suara ORDER BY no ASC').all<SoalAnalisisSuaraRow>(),
      lembaga
        ? env.DB.prepare('SELECT * FROM spmb_hafalan_questions WHERE lembaga = ? ORDER BY COALESCE(urutan, 1000000), paket_name ASC').bind(lembaga).all<HafalanQuestionRow>()
        : env.DB.prepare('SELECT * FROM spmb_hafalan_questions ORDER BY lembaga ASC, COALESCE(urutan, 1000000), paket_name ASC').all<HafalanQuestionRow>(),
    ]);

    return json({
      ok: true,
      data: {
        pilihanGanda: (pgResult.results || []).map(mapPG),
        analisisSuara: (asResult.results || []).map(mapAS),
        hafalan: (hqResult.results || []).map(mapHafalan),
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat soal SPMB: ${err.message}`, 500, corsHeaders);
  }
}

// ─── Pilihan Ganda ────────────────────────────────────────────────────────────

async function listPilihanGanda(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
): Promise<Response> {
  try {
    const { results } = await env.DB.prepare(
      'SELECT * FROM spmb_soal_pilihan_ganda ORDER BY no ASC'
    ).all<SoalPilihanGandaRow>();

    return json({ ok: true, data: (results || []).map(mapPG), total: results?.length ?? 0 }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat soal pilihan ganda: ${err.message}`, 500, corsHeaders);
  }
}

async function createPilihanGanda(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const { no, pertanyaan, opsi, kunci, penjelasan, tindakanPenguji } = body;

    if (!no || !pertanyaan || !opsi || !kunci) {
      return error('Field wajib: no, pertanyaan, opsi, kunci', 400, corsHeaders);
    }
    if (!['A', 'B', 'C', 'D'].includes(String(kunci).toUpperCase())) {
      return error('Kunci harus A, B, C, atau D', 400, corsHeaders);
    }

    await env.DB.prepare(`
      INSERT INTO spmb_soal_pilihan_ganda (no, pertanyaan, opsi_json, kunci, penjelasan, tindakan_penguji)
      VALUES (?, ?, ?, ?, ?, ?)
    `).bind(
      Number(no),
      String(pertanyaan),
      JSON.stringify(opsi),
      String(kunci).toUpperCase(),
      penjelasan || null,
      tindakanPenguji || null,
    ).run();

    return json({ ok: true, message: 'Soal pilihan ganda berhasil ditambahkan' }, 201, corsHeaders);
  } catch (err: any) {
    if (err.message?.includes('UNIQUE')) {
      return error('Nomor soal sudah ada. Gunakan nomor lain atau PUT untuk update.', 409, corsHeaders);
    }
    return error(`Gagal menambah soal: ${err.message}`, 500, corsHeaders);
  }
}

async function updatePilihanGanda(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  no: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const existing = await env.DB.prepare(
      'SELECT * FROM spmb_soal_pilihan_ganda WHERE no = ?'
    ).bind(Number(no)).first<SoalPilihanGandaRow>();

    if (!existing) return error(`Soal no ${no} tidak ditemukan`, 404, corsHeaders);

    const pertanyaan = body.pertanyaan ?? existing.pertanyaan;
    const opsi = body.opsi ?? JSON.parse(existing.opsi_json || '[]');
    const kunci = body.kunci ? String(body.kunci).toUpperCase() : existing.kunci;
    const penjelasan = body.penjelasan !== undefined ? body.penjelasan : existing.penjelasan;
    const tindakan = body.tindakanPenguji !== undefined ? body.tindakanPenguji : existing.tindakan_penguji;
    const now = new Date().toISOString();

    await env.DB.prepare(`
      UPDATE spmb_soal_pilihan_ganda
      SET pertanyaan = ?, opsi_json = ?, kunci = ?, penjelasan = ?, tindakan_penguji = ?, updated_at = ?
      WHERE no = ?
    `).bind(pertanyaan, JSON.stringify(opsi), kunci, penjelasan, tindakan, now, Number(no)).run();

    return json({ ok: true, message: `Soal pilihan ganda no ${no} berhasil diperbarui` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memperbarui soal: ${err.message}`, 500, corsHeaders);
  }
}

async function deletePilihanGanda(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  no: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const result = await env.DB.prepare(
      'DELETE FROM spmb_soal_pilihan_ganda WHERE no = ?'
    ).bind(Number(no)).run();

    if (!result.meta?.changes) return error(`Soal no ${no} tidak ditemukan`, 404, corsHeaders);

    return json({ ok: true, message: `Soal pilihan ganda no ${no} berhasil dihapus` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menghapus soal: ${err.message}`, 500, corsHeaders);
  }
}

// ─── Analisis Suara ───────────────────────────────────────────────────────────

async function listAnalisisSuara(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
): Promise<Response> {
  try {
    const { results } = await env.DB.prepare(
      'SELECT * FROM spmb_soal_analisis_suara ORDER BY no ASC'
    ).all<SoalAnalisisSuaraRow>();

    return json({ ok: true, data: (results || []).map(mapAS), total: results?.length ?? 0 }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat soal analisis suara: ${err.message}`, 500, corsHeaders);
  }
}

async function createAnalisisSuara(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const { no, judul, instruksi, kunci, tindakanPenguji } = body;

    if (!no || !judul || !instruksi || !kunci) {
      return error('Field wajib: no, judul, instruksi, kunci', 400, corsHeaders);
    }

    await env.DB.prepare(`
      INSERT INTO spmb_soal_analisis_suara (no, judul, instruksi, kunci_json, tindakan_penguji)
      VALUES (?, ?, ?, ?, ?)
    `).bind(
      Number(no),
      String(judul),
      String(instruksi),
      JSON.stringify(Array.isArray(kunci) ? kunci : [kunci]),
      tindakanPenguji || null,
    ).run();

    return json({ ok: true, message: 'Soal analisis suara berhasil ditambahkan' }, 201, corsHeaders);
  } catch (err: any) {
    if (err.message?.includes('UNIQUE')) {
      return error('Nomor soal sudah ada.', 409, corsHeaders);
    }
    return error(`Gagal menambah soal: ${err.message}`, 500, corsHeaders);
  }
}

async function updateAnalisisSuara(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  no: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const existing = await env.DB.prepare(
      'SELECT * FROM spmb_soal_analisis_suara WHERE no = ?'
    ).bind(Number(no)).first<SoalAnalisisSuaraRow>();

    if (!existing) return error(`Soal no ${no} tidak ditemukan`, 404, corsHeaders);

    const judul = body.judul ?? existing.judul;
    const instruksi = body.instruksi ?? existing.instruksi;
    const kunci = body.kunci !== undefined
      ? (Array.isArray(body.kunci) ? body.kunci : [body.kunci])
      : JSON.parse(existing.kunci_json || '[]');
    const tindakan = body.tindakanPenguji !== undefined ? body.tindakanPenguji : existing.tindakan_penguji;
    const now = new Date().toISOString();

    await env.DB.prepare(`
      UPDATE spmb_soal_analisis_suara
      SET judul = ?, instruksi = ?, kunci_json = ?, tindakan_penguji = ?, updated_at = ?
      WHERE no = ?
    `).bind(judul, instruksi, JSON.stringify(kunci), tindakan, now, Number(no)).run();

    return json({ ok: true, message: `Soal analisis suara no ${no} berhasil diperbarui` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memperbarui soal: ${err.message}`, 500, corsHeaders);
  }
}

async function deleteAnalisisSuara(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  no: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const result = await env.DB.prepare(
      'DELETE FROM spmb_soal_analisis_suara WHERE no = ?'
    ).bind(Number(no)).run();

    if (!result.meta?.changes) return error(`Soal no ${no} tidak ditemukan`, 404, corsHeaders);

    return json({ ok: true, message: `Soal analisis suara no ${no} berhasil dihapus` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menghapus soal: ${err.message}`, 500, corsHeaders);
  }
}

// ─── Hafalan ──────────────────────────────────────────────────────────────────

async function listHafalan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
): Promise<Response> {
  const url = new URL(request.url);
  const lembaga = url.searchParams.get('lembaga');

  try {
    const { results } = lembaga
      ? await env.DB.prepare(
          'SELECT * FROM spmb_hafalan_questions WHERE lembaga = ? ORDER BY COALESCE(urutan, 1000000), paket_name ASC'
        ).bind(lembaga).all<HafalanQuestionRow>()
      : await env.DB.prepare(
          'SELECT * FROM spmb_hafalan_questions ORDER BY lembaga ASC, COALESCE(urutan, 1000000), paket_name ASC'
        ).all<HafalanQuestionRow>();

    return json({ ok: true, data: (results || []).map(mapHafalan), total: results?.length ?? 0 }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat paket hafalan: ${err.message}`, 500, corsHeaders);
  }
}

async function createHafalan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const { id, lembaga, paketName, surahName, surahNumber, ayatMulai, ayatAkhir, halaman, targetBaris, catatanPenguji } = body;

    if (!id || !lembaga || !paketName || !surahName || !surahNumber || !ayatMulai || !ayatAkhir || !halaman || !targetBaris) {
      return error('Field wajib: id, lembaga, paketName, surahName, surahNumber, ayatMulai, ayatAkhir, halaman, targetBaris', 400, corsHeaders);
    }

    await env.DB.prepare(`
      INSERT INTO spmb_hafalan_questions (id, lembaga, paket_name, surah_name, surah_number, ayat_mulai, ayat_akhir, halaman, target_baris, catatan_penguji)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      String(id), String(lembaga), String(paketName), String(surahName),
      Number(surahNumber), Number(ayatMulai), Number(ayatAkhir),
      Number(halaman), Number(targetBaris), catatanPenguji || null,
    ).run();

    return json({ ok: true, message: 'Paket hafalan berhasil ditambahkan' }, 201, corsHeaders);
  } catch (err: any) {
    if (err.message?.includes('UNIQUE')) {
      return error('ID paket hafalan sudah ada.', 409, corsHeaders);
    }
    return error(`Gagal menambah paket hafalan: ${err.message}`, 500, corsHeaders);
  }
}

async function updateHafalan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const body: any = await request.json();
    const existing = await env.DB.prepare(
      'SELECT * FROM spmb_hafalan_questions WHERE id = ?'
    ).bind(id).first<HafalanQuestionRow>();

    if (!existing) return error(`Paket hafalan ${id} tidak ditemukan`, 404, corsHeaders);

    const now = new Date().toISOString();
    await env.DB.prepare(`
      UPDATE spmb_hafalan_questions
      SET lembaga = ?, paket_name = ?, surah_name = ?, surah_number = ?,
          ayat_mulai = ?, ayat_akhir = ?, halaman = ?, target_baris = ?,
          catatan_penguji = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      body.lembaga ?? existing.lembaga,
      body.paketName ?? existing.paket_name,
      body.surahName ?? existing.surah_name,
      body.surahNumber != null ? Number(body.surahNumber) : existing.surah_number,
      body.ayatMulai != null ? Number(body.ayatMulai) : existing.ayat_mulai,
      body.ayatAkhir != null ? Number(body.ayatAkhir) : existing.ayat_akhir,
      body.halaman != null ? Number(body.halaman) : existing.halaman,
      body.targetBaris != null ? Number(body.targetBaris) : existing.target_baris,
      body.catatanPenguji !== undefined ? body.catatanPenguji : existing.catatan_penguji,
      now,
      id,
    ).run();

    return json({ ok: true, message: `Paket hafalan ${id} berhasil diperbarui` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memperbarui paket hafalan: ${err.message}`, 500, corsHeaders);
  }
}

async function deleteHafalan(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string,
): Promise<Response> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);

  try {
    const result = await env.DB.prepare(
      'DELETE FROM spmb_hafalan_questions WHERE id = ?'
    ).bind(id).run();

    if (!result.meta?.changes) return error(`Paket hafalan ${id} tidak ditemukan`, 404, corsHeaders);

    return json({ ok: true, message: `Paket hafalan ${id} berhasil dihapus` }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal menghapus paket hafalan: ${err.message}`, 500, corsHeaders);
  }
}
