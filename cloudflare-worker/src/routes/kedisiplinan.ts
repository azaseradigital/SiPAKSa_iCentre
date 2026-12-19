/**
 * routes/kedisiplinan.ts
 * Menu Kedisiplinan — fondasi Kurikulum Adab ET 2026 (RUMUZ).
 *
 * Sub-resource (/api/kedisiplinan/...):
 *   GET  master                       — 50 adab + 155 indikator (Lampiran A)
 *   GET/POST/PATCH/DELETE prioritas   — adab prioritas per periode & lembaga
 *   GET/POST/PATCH/DELETE observasi   — lembar pantau per indikator (rubrik B0-B3 + BT)
 *   GET/POST/PATCH/DELETE pendampingan — Buku Catatan Pendampingan Santri
 *   GET/POST/PATCH/DELETE keteladanan — observasi Keteladanan Guru (Uswah)
 *   GET/POST/PATCH/DELETE evaluasi    — Lembar Evaluasi 90 Hari (TOOLS 4)
 *   GET  rekap-santri                 — agregat per santri & per indikator (tanpa peringkat)
 *   GET  rekap-guru                   — agregat disiplin guru dari data nyata
 *
 * Baca: staf & pengurus yayasan (wajib login). Tulis: staf; yayasan baca-saja.
 * Pengelolaan prioritas & evaluasi dibatasi admin/pimpinan/kepengasuhan.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import {
  Caller, resolveCaller, str, strOrNull, isValidDate, isValidPeriode, parseLimit,
  readJsonBody, indikatorAda, mapPrioritas, mapEvaluasi, mapMasterAdab,
} from './kedisiplinan-shared';
import { handleObservasi, handlePendampingan, handleKeteladanan } from './kedisiplinan-catatan';
import { rekapSantri, rekapGuru } from './kedisiplinan-rekap';

const RUMPUN_ADAB = ['guru', 'petugas', 'sesama_santri', 'tamu', 'orang_tua'];
const MAX_TEKS = 2000;

function toBool(v: unknown, def = false): boolean {
  if (v === undefined || v === null) return def;
  if (typeof v === 'string') return ['1', 'true', 'ya', 'yes'].includes(v.toLowerCase());
  return Boolean(v);
}

function tolakYayasan(caller: Caller, corsHeaders: Headers): Response | null {
  if (caller.isStaff) return null;
  return error('Forbidden: Akun yayasan hanya dapat membaca data kedisiplinan', 403, corsHeaders);
}

export async function handleKedisiplinan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id?: string | null,
  action?: string | null
): Promise<Response> {
  if (!user?.uid) {
    return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  }
  const caller = await resolveCaller(env, user);
  if (!caller.isStaff && !caller.isYayasan) {
    return error('Forbidden: Menu Kedisiplinan hanya untuk staf atau pengurus yayasan', 403, corsHeaders);
  }

  const sub = str(id);
  const recordId = str(action) || null;
  const method = request.method.toUpperCase();

  try {
    if (sub === 'master') {
      if (method !== 'GET') return error('Method tidak didukung', 405, corsHeaders);
      return getMaster(request, env, corsHeaders);
    }
    if (sub === 'prioritas') {
      return handlePrioritas(request, env, corsHeaders, caller, recordId, method);
    }
    if (sub === 'observasi') {
      return handleObservasi(request, env, corsHeaders, caller, recordId, method);
    }
    if (sub === 'pendampingan') {
      return handlePendampingan(request, env, corsHeaders, caller, recordId, method);
    }
    if (sub === 'keteladanan') {
      return handleKeteladanan(request, env, corsHeaders, caller, recordId, method);
    }
    if (sub === 'evaluasi') {
      return handleEvaluasi(request, env, corsHeaders, caller, recordId, method);
    }
    if (sub === 'rekap-santri') {
      if (method !== 'GET') return error('Method tidak didukung', 405, corsHeaders);
      return rekapSantri(request, env, corsHeaders);
    }
    if (sub === 'rekap-guru') {
      if (method !== 'GET') return error('Method tidak didukung', 405, corsHeaders);
      return rekapGuru(request, env, corsHeaders);
    }
    return error(
      'Sub-resource kedisiplinan tidak dikenal. Gunakan: master, prioritas, observasi, pendampingan, keteladanan, evaluasi, rekap-santri, rekap-guru',
      404,
      corsHeaders
    );
  } catch (err: any) {
    console.error('[kedisiplinan] error:', err);
    return error(`Gagal memproses data kedisiplinan: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/kedisiplinan/master ────────────────────────────────────────────

async function getMaster(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const rumpunFilter = str(url.searchParams.get('rumpun'));
  if (rumpunFilter && !RUMPUN_ADAB.includes(rumpunFilter)) {
    return error(`rumpun harus salah satu: ${RUMPUN_ADAB.join(', ')}`, 400, corsHeaders);
  }

  const { results: adabRows } = await env.DB
    .prepare('SELECT * FROM adab_master ORDER BY urutan ASC')
    .all<any>();
  const { results: indikatorRows } = await env.DB
    .prepare('SELECT * FROM adab_indikator ORDER BY adab_kode ASC, urutan ASC')
    .all<any>();

  const indikatorPerAdab = new Map<string, any[]>();
  for (const ind of (indikatorRows || []) as any[]) {
    const list = indikatorPerAdab.get(ind.adab_kode) || [];
    list.push(ind);
    indikatorPerAdab.set(ind.adab_kode, list);
  }

  const adab = ((adabRows || []) as any[])
    .filter(a => !rumpunFilter || a.rumpun === rumpunFilter)
    .map(a => mapMasterAdab(a, indikatorPerAdab.get(a.kode) || []));

  const totalIndikator = adab.reduce((n, a: any) => n + a.indikator.length, 0);
  return json({
    ok: true,
    data: {
      adab,
      totalAdab: adab.length,
      totalIndikator,
      rubrik: {
        status: ['B0', 'B1', 'B2', 'B3', 'BT'],
        bantuan: ['mandiri', 'pengingat', 'bimbingan'],
        jenisBukti: ['kebiasaan', 'latihan'],
        catatan: 'Rubrik pembinaan internal, bukan peringkat moral. B0 tidak dipublikasikan; BT dipakai saat bukti belum memadai.',
      },
    },
  }, 200, corsHeaders);
}

// ── Prioritas ───────────────────────────────────────────────────────────────

const PRIORITAS_SELECT = `
  SELECT p.*, i.indikator AS adab_indikator_teks, i.adab_kode AS adab_kode,
         m.judul AS adab_judul, m.rumpun AS adab_rumpun, m.rumpun_label AS adab_rumpun_label
    FROM adab_prioritas p
    JOIN adab_indikator i ON i.kode = p.indikator_kode
    JOIN adab_master m ON m.kode = i.adab_kode
`;

function tolakKelolaPrioritas(caller: Caller, corsHeaders: Headers): Response | null {
  const yayasan = tolakYayasan(caller, corsHeaders);
  if (yayasan) return yayasan;
  if (!caller.isManager) {
    return error('Forbidden: Hanya admin, pimpinan, atau kepengasuhan yang dapat mengatur adab prioritas', 403, corsHeaders);
  }
  return null;
}

async function handlePrioritas(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  recordId: string | null,
  method: string
): Promise<Response> {
  try {
    if (!recordId) {
      if (method === 'GET') return listPrioritas(request, env, corsHeaders);
      if (method === 'POST') {
        const tolak = tolakKelolaPrioritas(caller, corsHeaders);
        if (tolak) return tolak;
        return createPrioritas(request, env, corsHeaders, caller);
      }
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PATCH') {
      const tolak = tolakKelolaPrioritas(caller, corsHeaders);
      if (tolak) return tolak;
      return updatePrioritas(request, env, corsHeaders, recordId);
    }
    if (method === 'DELETE') {
      const tolak = tolakKelolaPrioritas(caller, corsHeaders);
      if (tolak) return tolak;
      return deletePrioritas(env, corsHeaders, recordId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[kedisiplinan:prioritas] error:', err);
    return error(`Gagal memproses adab prioritas: ${err.message}`, 500, corsHeaders);
  }
}

async function listPrioritas(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const periode = str(url.searchParams.get('periode'));
  const lembaga = str(url.searchParams.get('lembaga'));
  const indikatorKode = str(url.searchParams.get('indikator_kode'));
  const aktif = str(url.searchParams.get('aktif'));
  if (periode && !isValidPeriode(periode)) return error('periode harus berformat YYYY-MM', 400, corsHeaders);

  let query = `${PRIORITAS_SELECT} WHERE 1=1`;
  const params: (string | number)[] = [];
  if (periode) { query += ' AND p.periode = ?'; params.push(periode); }
  if (lembaga) { query += ' AND p.lembaga = ?'; params.push(lembaga); }
  if (indikatorKode) { query += ' AND p.indikator_kode = ?'; params.push(indikatorKode); }
  if (aktif === '1') query += ' AND p.is_active = 1';
  if (aktif === '0') query += ' AND p.is_active = 0';
  query += ' ORDER BY p.periode DESC, m.urutan ASC, i.urutan ASC LIMIT ?';
  params.push(parseLimit(url));

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  return json({ ok: true, data: (results || []).map(mapPrioritas) }, 200, corsHeaders);
}

interface PrioritasNilai {
  indikatorKode: string;
  periode: string;
  lembaga: string;
  pic: string;
  kesempatan: string;
  catatan: string | null;
  isActive: boolean;
}

function validasiPrioritas(n: PrioritasNilai): string | null {
  if (!n.indikatorKode) return 'Kode indikator wajib diisi';
  if (!isValidPeriode(n.periode)) return 'Periode wajib berformat YYYY-MM';
  if (!n.lembaga) return 'Lembaga wajib diisi (isi SEMUA untuk seluruh lembaga)';
  if (n.lembaga.length > 40) return 'Lembaga maksimal 40 karakter';
  if (n.pic.length > 150) return 'PIC maksimal 150 karakter';
  if (n.kesempatan.length > 300) return 'Kesempatan maksimal 300 karakter';
  if (n.catatan && n.catatan.length > MAX_TEKS) return `Catatan maksimal ${MAX_TEKS} karakter`;
  return null;
}

async function cariPrioritasBentrok(
  env: Env,
  indikatorKode: string,
  periode: string,
  lembaga: string,
  kecualiId: string | null
): Promise<any | null> {
  const row = await env.DB.prepare(`
    SELECT id FROM adab_prioritas
     WHERE indikator_kode = ? AND periode = ? AND lembaga = ?
  `).bind(indikatorKode, periode, lembaga).first<any>();
  if (!row) return null;
  if (kecualiId && row.id === kecualiId) return null;
  return row;
}

async function createPrioritas(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: PrioritasNilai = {
    indikatorKode: str(body.indikatorKode),
    periode: str(body.periode),
    lembaga: str(body.lembaga) || 'SEMUA',
    pic: str(body.pic),
    kesempatan: str(body.kesempatan),
    catatan: strOrNull(body.catatan),
    isActive: toBool(body.isActive, true),
  };
  const invalid = validasiPrioritas(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (!(await indikatorAda(env, nilai.indikatorKode))) {
    return error('Kode indikator tidak ditemukan di Kurikulum Adab', 400, corsHeaders);
  }
  if (await cariPrioritasBentrok(env, nilai.indikatorKode, nilai.periode, nilai.lembaga, null)) {
    return error('Indikator ini sudah menjadi adab prioritas pada periode dan lembaga tersebut', 409, corsHeaders);
  }

  const id = `adp_${crypto.randomUUID()}`;
  await env.DB.prepare(`
    INSERT INTO adab_prioritas
      (id, indikator_kode, periode, lembaga, pic, kesempatan, catatan, is_active,
       created_by, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
  `).bind(
    id, nilai.indikatorKode, nilai.periode, nilai.lembaga, nilai.pic, nilai.kesempatan,
    nilai.catatan, nilai.isActive ? 1 : 0, caller.user.uid
  ).run();

  const row = await env.DB.prepare(`${PRIORITAS_SELECT} WHERE p.id = ?`).bind(id).first<any>();
  return json({ ok: true, data: mapPrioritas(row) }, 201, corsHeaders);
}

async function updatePrioritas(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT * FROM adab_prioritas WHERE id = ?').bind(id).first<any>();
  if (!existing) return error('Adab prioritas tidak ditemukan', 404, corsHeaders);

  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: PrioritasNilai = {
    indikatorKode: body.indikatorKode === undefined ? existing.indikator_kode : str(body.indikatorKode),
    periode: body.periode === undefined ? existing.periode : str(body.periode),
    lembaga: body.lembaga === undefined ? existing.lembaga : (str(body.lembaga) || 'SEMUA'),
    pic: body.pic === undefined ? (existing.pic ?? '') : str(body.pic),
    kesempatan: body.kesempatan === undefined ? (existing.kesempatan ?? '') : str(body.kesempatan),
    catatan: body.catatan === undefined ? (existing.catatan ?? null) : strOrNull(body.catatan),
    isActive: body.isActive === undefined ? Boolean(existing.is_active) : toBool(body.isActive, true),
  };
  const invalid = validasiPrioritas(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (nilai.indikatorKode !== existing.indikator_kode && !(await indikatorAda(env, nilai.indikatorKode))) {
    return error('Kode indikator tidak ditemukan di Kurikulum Adab', 400, corsHeaders);
  }
  if (await cariPrioritasBentrok(env, nilai.indikatorKode, nilai.periode, nilai.lembaga, id)) {
    return error('Indikator ini sudah menjadi adab prioritas pada periode dan lembaga tersebut', 409, corsHeaders);
  }

  await env.DB.prepare(`
    UPDATE adab_prioritas
       SET indikator_kode = ?, periode = ?, lembaga = ?, pic = ?, kesempatan = ?,
           catatan = ?, is_active = ?, updated_at = datetime('now')
     WHERE id = ?
  `).bind(
    nilai.indikatorKode, nilai.periode, nilai.lembaga, nilai.pic, nilai.kesempatan,
    nilai.catatan, nilai.isActive ? 1 : 0, id
  ).run();

  const row = await env.DB.prepare(`${PRIORITAS_SELECT} WHERE p.id = ?`).bind(id).first<any>();
  return json({ ok: true, data: mapPrioritas(row) }, 200, corsHeaders);
}

async function deletePrioritas(
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM adab_prioritas WHERE id = ?').bind(id).first<any>();
  if (!existing) return error('Adab prioritas tidak ditemukan', 404, corsHeaders);
  await env.DB.prepare('DELETE FROM adab_prioritas WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}

// ── Evaluasi 90 hari ────────────────────────────────────────────────────────

function tolakKelolaEvaluasi(caller: Caller, corsHeaders: Headers): Response | null {
  const yayasan = tolakYayasan(caller, corsHeaders);
  if (yayasan) return yayasan;
  if (!caller.isEvaluator) {
    return error('Forbidden: Lembar evaluasi hanya dapat diisi admin atau pimpinan (kepala sekolah, kesiswaan, kurikulum)', 403, corsHeaders);
  }
  return null;
}

async function handleEvaluasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  recordId: string | null,
  method: string
): Promise<Response> {
  try {
    if (!recordId) {
      if (method === 'GET') return listEvaluasi(request, env, corsHeaders);
      if (method === 'POST') {
        const tolak = tolakKelolaEvaluasi(caller, corsHeaders);
        if (tolak) return tolak;
        return createEvaluasi(request, env, corsHeaders);
      }
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PATCH') {
      const tolak = tolakKelolaEvaluasi(caller, corsHeaders);
      if (tolak) return tolak;
      return updateEvaluasi(request, env, corsHeaders, recordId);
    }
    if (method === 'DELETE') {
      const tolak = tolakKelolaEvaluasi(caller, corsHeaders);
      if (tolak) return tolak;
      return deleteEvaluasi(env, corsHeaders, recordId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[kedisiplinan:evaluasi] error:', err);
    return error(`Gagal memproses evaluasi 90 hari: ${err.message}`, 500, corsHeaders);
  }
}

async function listEvaluasi(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const periodeMulai = str(url.searchParams.get('periode_mulai'));
  const faseRaw = str(url.searchParams.get('fase'));

  let query = 'SELECT * FROM kedisiplinan_evaluasi WHERE 1=1';
  const params: (string | number)[] = [];
  if (periodeMulai) {
    if (!isValidDate(periodeMulai)) return error('periode_mulai harus berformat YYYY-MM-DD', 400, corsHeaders);
    query += ' AND periode_mulai = ?';
    params.push(periodeMulai);
  }
  if (faseRaw) {
    const fase = Number(faseRaw);
    if (![1, 2, 3].includes(fase)) return error('fase harus 1, 2, atau 3', 400, corsHeaders);
    query += ' AND fase = ?';
    params.push(fase);
  }
  query += ' ORDER BY periode_mulai DESC, fase ASC, created_at ASC LIMIT ?';
  params.push(parseLimit(url));

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  return json({ ok: true, data: (results || []).map(mapEvaluasi) }, 200, corsHeaders);
}

interface EvaluasiNilai {
  periodeMulai: string;
  periodeSelesai: string | null;
  fase: number;
  indikator: string;
  target: string | null;
  realisasi: string | null;
  sudah: boolean;
  skor: number | null;
  catatan: string | null;
  penanggungJawab: string | null;
}

function validasiEvaluasi(n: EvaluasiNilai): string | null {
  if (!isValidDate(n.periodeMulai)) return 'Periode mulai wajib berformat YYYY-MM-DD';
  if (n.periodeSelesai !== null && !isValidDate(n.periodeSelesai)) {
    return 'Periode selesai wajib berformat YYYY-MM-DD';
  }
  if (n.periodeSelesai && n.periodeSelesai < n.periodeMulai) {
    return 'Periode selesai tidak boleh sebelum periode mulai';
  }
  if (![1, 2, 3].includes(n.fase)) return 'Fase harus 1, 2, atau 3';
  if (!n.indikator) return 'Indikator evaluasi wajib diisi';
  if (n.indikator.length > 300) return 'Indikator maksimal 300 karakter';
  if (n.target && n.target.length > MAX_TEKS) return `Target maksimal ${MAX_TEKS} karakter`;
  if (n.realisasi && n.realisasi.length > MAX_TEKS) return `Realisasi maksimal ${MAX_TEKS} karakter`;
  if (n.skor !== null && (!Number.isInteger(n.skor) || n.skor < 1 || n.skor > 5)) {
    return 'Skor harus bilangan bulat 1 sampai 5';
  }
  if (n.catatan && n.catatan.length > MAX_TEKS) return `Catatan maksimal ${MAX_TEKS} karakter`;
  if (n.penanggungJawab && n.penanggungJawab.length > 150) return 'Penanggung jawab maksimal 150 karakter';
  return null;
}

function parseFase(v: unknown): number {
  if (v === undefined || v === null || v === '') return NaN;
  return Number(v);
}

function parseSkor(v: unknown): number | null {
  if (v === undefined || v === null || v === '') return null;
  return Number(v);
}

async function createEvaluasi(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: EvaluasiNilai = {
    periodeMulai: str(body.periodeMulai),
    periodeSelesai: strOrNull(body.periodeSelesai),
    fase: parseFase(body.fase),
    indikator: str(body.indikator),
    target: strOrNull(body.target),
    realisasi: strOrNull(body.realisasi),
    sudah: toBool(body.sudah, false),
    skor: parseSkor(body.skor),
    catatan: strOrNull(body.catatan),
    penanggungJawab: strOrNull(body.penanggungJawab),
  };
  const invalid = validasiEvaluasi(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);

  const id = `evl_${crypto.randomUUID()}`;
  await env.DB.prepare(`
    INSERT INTO kedisiplinan_evaluasi
      (id, periode_mulai, periode_selesai, fase, indikator, target, realisasi, sudah,
       skor, catatan, penanggung_jawab, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
  `).bind(
    id, nilai.periodeMulai, nilai.periodeSelesai, nilai.fase, nilai.indikator, nilai.target,
    nilai.realisasi, nilai.sudah ? 1 : 0, nilai.skor, nilai.catatan, nilai.penanggungJawab
  ).run();

  const row = await env.DB.prepare('SELECT * FROM kedisiplinan_evaluasi WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapEvaluasi(row) }, 201, corsHeaders);
}

async function updateEvaluasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT * FROM kedisiplinan_evaluasi WHERE id = ?').bind(id).first<any>();
  if (!existing) return error('Baris evaluasi tidak ditemukan', 404, corsHeaders);

  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: EvaluasiNilai = {
    periodeMulai: body.periodeMulai === undefined ? existing.periode_mulai : str(body.periodeMulai),
    periodeSelesai: body.periodeSelesai === undefined ? (existing.periode_selesai ?? null) : strOrNull(body.periodeSelesai),
    fase: body.fase === undefined ? existing.fase : parseFase(body.fase),
    indikator: body.indikator === undefined ? existing.indikator : str(body.indikator),
    target: body.target === undefined ? (existing.target ?? null) : strOrNull(body.target),
    realisasi: body.realisasi === undefined ? (existing.realisasi ?? null) : strOrNull(body.realisasi),
    sudah: body.sudah === undefined ? Boolean(existing.sudah) : toBool(body.sudah, false),
    skor: body.skor === undefined ? (existing.skor ?? null) : parseSkor(body.skor),
    catatan: body.catatan === undefined ? (existing.catatan ?? null) : strOrNull(body.catatan),
    penanggungJawab: body.penanggungJawab === undefined ? (existing.penanggung_jawab ?? null) : strOrNull(body.penanggungJawab),
  };
  const invalid = validasiEvaluasi(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);

  await env.DB.prepare(`
    UPDATE kedisiplinan_evaluasi
       SET periode_mulai = ?, periode_selesai = ?, fase = ?, indikator = ?, target = ?,
           realisasi = ?, sudah = ?, skor = ?, catatan = ?, penanggung_jawab = ?,
           updated_at = datetime('now')
     WHERE id = ?
  `).bind(
    nilai.periodeMulai, nilai.periodeSelesai, nilai.fase, nilai.indikator, nilai.target,
    nilai.realisasi, nilai.sudah ? 1 : 0, nilai.skor, nilai.catatan, nilai.penanggungJawab, id
  ).run();

  const row = await env.DB.prepare('SELECT * FROM kedisiplinan_evaluasi WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapEvaluasi(row) }, 200, corsHeaders);
}

async function deleteEvaluasi(
  env: Env,
  corsHeaders: Headers,
  id: string
): Promise<Response> {
  const existing = await env.DB.prepare('SELECT id FROM kedisiplinan_evaluasi WHERE id = ?').bind(id).first<any>();
  if (!existing) return error('Baris evaluasi tidak ditemukan', 404, corsHeaders);
  await env.DB.prepare('DELETE FROM kedisiplinan_evaluasi WHERE id = ?').bind(id).run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}
