/**
 * routes/kedisiplinan-catatan.ts
 * CRUD catatan kedisiplinan: observasi adab, pendampingan santri, keteladanan guru.
 *
 * Semua penulisan hanya untuk staf (pengurus yayasan baca-saja). Penghapusan
 * bersifat soft-delete dan hanya boleh dilakukan pencatat aslinya atau admin.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import {
  Caller, OBS_STATUS, OBS_BANTUAN, OBS_JENIS_BUKTI, KATEGORI_AKAR, EVALUASI_STATUS,
  KETELADANAN_INDIKATOR, KETELADANAN_NILAI, KETELADANAN_SUMBER,
  inList, str, strOrNull, isValidDate, isValidPeriode, parseLimit, pencatat, bolehKelola,
  readJsonBody, indikatorAda,
  mapObservasi, mapPendampingan, mapKeteladanan,
} from './kedisiplinan-shared';

const MAX_TEKS = 2000;

function terlaluPanjang(value: string | null, maks: number): boolean {
  return Boolean(value && value.length > maks);
}

function bolehTulis(caller: Caller): boolean {
  return caller.isStaff;
}

function tolakTulis(caller: Caller, corsHeaders: Headers): Response | null {
  if (bolehTulis(caller)) return null;
  return error('Forbidden: Akun yayasan hanya dapat membaca data kedisiplinan', 403, corsHeaders);
}

function dateRangeError(url: URL, corsHeaders: Headers): Response | null {
  const start = str(url.searchParams.get('start_date'));
  const end = str(url.searchParams.get('end_date'));
  if (start && !isValidDate(start)) return error('start_date harus berformat YYYY-MM-DD', 400, corsHeaders);
  if (end && !isValidDate(end)) return error('end_date harus berformat YYYY-MM-DD', 400, corsHeaders);
  return null;
}

// ── Observasi adab ──────────────────────────────────────────────────────────

interface ObservasiNilai {
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  indikatorKode: string;
  tanggal: string;
  kesempatan: string;
  perilaku: string;
  bantuan: string;
  status: string;
  alasan: string | null;
  jenisBukti: string;
  tindakLanjut: string | null;
}

function validasiObservasi(n: ObservasiNilai): string | null {
  if (!n.santriNama) return 'Nama santri wajib diisi';
  if (terlaluPanjang(n.santriNama, 200)) return 'Nama santri maksimal 200 karakter';
  if (!n.indikatorKode) return 'Kode indikator wajib diisi';
  if (!isValidDate(n.tanggal)) return 'Tanggal wajib berformat YYYY-MM-DD';
  if (!n.perilaku) return 'Perilaku yang diamati wajib diisi';
  if (terlaluPanjang(n.perilaku, MAX_TEKS)) return `Perilaku maksimal ${MAX_TEKS} karakter`;
  if (!inList(OBS_BANTUAN, n.bantuan)) return 'Bantuan harus salah satu: mandiri, pengingat, bimbingan';
  if (!inList(OBS_STATUS, n.status)) return 'Status harus salah satu: B0, B1, B2, B3, BT';
  if (!inList(OBS_JENIS_BUKTI, n.jenisBukti)) return 'Jenis bukti harus salah satu: kebiasaan, latihan';
  if (n.status === 'BT' && !n.alasan) return 'Alasan wajib diisi untuk status BT (bukti belum memadai)';
  if (terlaluPanjang(n.alasan, MAX_TEKS)) return `Alasan maksimal ${MAX_TEKS} karakter`;
  if (terlaluPanjang(n.tindakLanjut, MAX_TEKS)) return `Tindak lanjut maksimal ${MAX_TEKS} karakter`;
  return null;
}

export async function handleObservasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  recordId: string | null,
  method: string
): Promise<Response> {
  try {
    if (!recordId) {
      if (method === 'GET') return listObservasi(request, env, corsHeaders, caller);
      if (method === 'POST') {
        const tolak = tolakTulis(caller, corsHeaders);
        if (tolak) return tolak;
        return createObservasi(request, env, corsHeaders, caller);
      }
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PATCH') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return updateObservasi(request, env, corsHeaders, caller, recordId);
    }
    if (method === 'DELETE') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return deleteObservasi(env, corsHeaders, caller, recordId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[kedisiplinan:observasi] error:', err);
    return error(`Gagal memproses observasi adab: ${err.message}`, 500, corsHeaders);
  }
}

async function listObservasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller
): Promise<Response> {
  const url = new URL(request.url);
  const badDate = dateRangeError(url, corsHeaders);
  if (badDate) return badDate;

  const santriId = str(url.searchParams.get('santri_id'));
  const indikatorKode = str(url.searchParams.get('indikator_kode'));
  const status = str(url.searchParams.get('status')).toUpperCase();
  const lembaga = str(url.searchParams.get('lembaga'));
  const kelas = str(url.searchParams.get('kelas'));
  const startDate = str(url.searchParams.get('start_date'));
  const endDate = str(url.searchParams.get('end_date'));
  const includeDeleted = caller.isAdmin && str(url.searchParams.get('include_deleted')) === '1';

  let query = 'SELECT * FROM adab_observasi WHERE 1=1';
  const params: (string | number)[] = [];
  if (!includeDeleted) query += ' AND is_deleted = 0';
  if (santriId) { query += ' AND santri_id = ?'; params.push(santriId); }
  if (indikatorKode) { query += ' AND indikator_kode = ?'; params.push(indikatorKode); }
  if (status) { query += ' AND status = ?'; params.push(status); }
  if (lembaga) { query += ' AND lembaga = ?'; params.push(lembaga); }
  if (kelas) { query += ' AND kelas = ?'; params.push(kelas); }
  if (startDate) { query += ' AND tanggal >= ?'; params.push(startDate); }
  if (endDate) { query += ' AND tanggal <= ?'; params.push(endDate); }
  query += ' ORDER BY tanggal DESC, created_at DESC LIMIT ?';
  params.push(parseLimit(url));

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  const data = (results || []).map(mapObservasi);
  return json({ ok: true, data }, 200, corsHeaders);
}

async function createObservasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: ObservasiNilai = {
    santriId: strOrNull(body.santriId),
    santriNama: str(body.santriNama),
    kelas: strOrNull(body.kelas),
    lembaga: strOrNull(body.lembaga),
    indikatorKode: str(body.indikatorKode),
    tanggal: str(body.tanggal),
    kesempatan: str(body.kesempatan),
    perilaku: str(body.perilaku),
    bantuan: str(body.bantuan),
    status: str(body.status).toUpperCase(),
    alasan: strOrNull(body.alasan),
    jenisBukti: body.jenisBukti === undefined || body.jenisBukti === null ? 'kebiasaan' : str(body.jenisBukti),
    tindakLanjut: strOrNull(body.tindakLanjut),
  };
  const invalid = validasiObservasi(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (!(await indikatorAda(env, nilai.indikatorKode))) {
    return error('Kode indikator tidak ditemukan di Kurikulum Adab', 400, corsHeaders);
  }

  const id = `ado_${crypto.randomUUID()}`;
  const who = pencatat(caller);
  await env.DB.prepare(`
    INSERT INTO adab_observasi
      (id, santri_id, santri_nama, kelas, lembaga, indikator_kode, tanggal, kesempatan,
       perilaku, bantuan, status, alasan, jenis_bukti, tindak_lanjut,
       pencatat_uid, pencatat_nama, is_deleted, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))
  `).bind(
    id, nilai.santriId, nilai.santriNama, nilai.kelas, nilai.lembaga, nilai.indikatorKode,
    nilai.tanggal, nilai.kesempatan, nilai.perilaku, nilai.bantuan, nilai.status, nilai.alasan,
    nilai.jenisBukti, nilai.tindakLanjut, who.uid, who.nama
  ).run();

  const row = await env.DB.prepare('SELECT * FROM adab_observasi WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapObservasi(row) }, 201, corsHeaders);
}

async function updateObservasi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT * FROM adab_observasi WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Observasi tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat mengubah observasi ini', 403, corsHeaders);
  }

  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: ObservasiNilai = {
    santriId: body.santriId === undefined ? (existing.santri_id ?? null) : strOrNull(body.santriId),
    santriNama: body.santriNama === undefined ? existing.santri_nama : str(body.santriNama),
    kelas: body.kelas === undefined ? (existing.kelas ?? null) : strOrNull(body.kelas),
    lembaga: body.lembaga === undefined ? (existing.lembaga ?? null) : strOrNull(body.lembaga),
    indikatorKode: body.indikatorKode === undefined ? existing.indikator_kode : str(body.indikatorKode),
    tanggal: body.tanggal === undefined ? existing.tanggal : str(body.tanggal),
    kesempatan: body.kesempatan === undefined ? (existing.kesempatan ?? '') : str(body.kesempatan),
    perilaku: body.perilaku === undefined ? existing.perilaku : str(body.perilaku),
    bantuan: body.bantuan === undefined ? existing.bantuan : str(body.bantuan),
    status: body.status === undefined ? existing.status : str(body.status).toUpperCase(),
    alasan: body.alasan === undefined ? (existing.alasan ?? null) : strOrNull(body.alasan),
    jenisBukti: body.jenisBukti === undefined ? (existing.jenis_bukti ?? 'kebiasaan') : str(body.jenisBukti),
    tindakLanjut: body.tindakLanjut === undefined ? (existing.tindak_lanjut ?? null) : strOrNull(body.tindakLanjut),
  };
  const invalid = validasiObservasi(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (nilai.indikatorKode !== existing.indikator_kode && !(await indikatorAda(env, nilai.indikatorKode))) {
    return error('Kode indikator tidak ditemukan di Kurikulum Adab', 400, corsHeaders);
  }

  await env.DB.prepare(`
    UPDATE adab_observasi
       SET santri_id = ?, santri_nama = ?, kelas = ?, lembaga = ?, indikator_kode = ?,
           tanggal = ?, kesempatan = ?, perilaku = ?, bantuan = ?, status = ?, alasan = ?,
           jenis_bukti = ?, tindak_lanjut = ?, updated_at = datetime('now')
     WHERE id = ? AND is_deleted = 0
  `).bind(
    nilai.santriId, nilai.santriNama, nilai.kelas, nilai.lembaga, nilai.indikatorKode,
    nilai.tanggal, nilai.kesempatan, nilai.perilaku, nilai.bantuan, nilai.status, nilai.alasan,
    nilai.jenisBukti, nilai.tindakLanjut, id
  ).run();

  const row = await env.DB.prepare('SELECT * FROM adab_observasi WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapObservasi(row) }, 200, corsHeaders);
}

async function deleteObservasi(
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT id, pencatat_uid FROM adab_observasi WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Observasi tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat menghapus observasi ini', 403, corsHeaders);
  }
  await env.DB
    .prepare("UPDATE adab_observasi SET is_deleted = 1, deleted_at = datetime('now'), deleted_by = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(caller.user.uid, id)
    .run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}

// ── Pendampingan santri ─────────────────────────────────────────────────────

interface PendampinganNilai {
  santriId: string | null;
  santriNama: string;
  kelas: string | null;
  lembaga: string | null;
  tanggal: string;
  gejala: string;
  kategoriAkar: string;
  akarMasalah: string;
  tindakLanjut: string;
  evaluasiStatus: string;
  evaluasiTanggal: string | null;
  evaluasiCatatan: string | null;
  pelanggaranId: string | null;
}

function validasiPendampingan(n: PendampinganNilai): string | null {
  if (!n.santriNama) return 'Nama santri wajib diisi';
  if (terlaluPanjang(n.santriNama, 200)) return 'Nama santri maksimal 200 karakter';
  if (!isValidDate(n.tanggal)) return 'Tanggal wajib berformat YYYY-MM-DD';
  if (!n.gejala) return 'Gejala yang teramati wajib diisi';
  if (terlaluPanjang(n.gejala, MAX_TEKS)) return `Gejala maksimal ${MAX_TEKS} karakter`;
  if (!inList(KATEGORI_AKAR, n.kategoriAkar)) return 'Kategori akar masalah tidak dikenal';
  if (terlaluPanjang(n.akarMasalah, MAX_TEKS)) return `Akar masalah maksimal ${MAX_TEKS} karakter`;
  if (!n.tindakLanjut) return 'Tindak lanjut wajib diisi';
  if (terlaluPanjang(n.tindakLanjut, MAX_TEKS)) return `Tindak lanjut maksimal ${MAX_TEKS} karakter`;
  if (!inList(EVALUASI_STATUS, n.evaluasiStatus)) return 'Status evaluasi tidak dikenal';
  if (n.evaluasiTanggal !== null && !isValidDate(n.evaluasiTanggal)) {
    return 'Tanggal evaluasi wajib berformat YYYY-MM-DD';
  }
  if (n.evaluasiStatus !== 'belum' && !n.evaluasiTanggal) {
    return 'Tanggal evaluasi wajib diisi saat status evaluasi sudah dinilai';
  }
  if (n.evaluasiTanggal && n.evaluasiTanggal < n.tanggal) {
    return 'Tanggal evaluasi tidak boleh sebelum tanggal pendampingan';
  }
  if (terlaluPanjang(n.evaluasiCatatan, MAX_TEKS)) return `Catatan evaluasi maksimal ${MAX_TEKS} karakter`;
  return null;
}

export async function handlePendampingan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  recordId: string | null,
  method: string
): Promise<Response> {
  try {
    if (!recordId) {
      if (method === 'GET') return listPendampingan(request, env, corsHeaders);
      if (method === 'POST') {
        const tolak = tolakTulis(caller, corsHeaders);
        if (tolak) return tolak;
        return createPendampingan(request, env, corsHeaders, caller);
      }
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PATCH') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return updatePendampingan(request, env, corsHeaders, caller, recordId);
    }
    if (method === 'DELETE') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return deletePendampingan(env, corsHeaders, caller, recordId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[kedisiplinan:pendampingan] error:', err);
    return error(`Gagal memproses pendampingan santri: ${err.message}`, 500, corsHeaders);
  }
}

async function listPendampingan(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const badDate = dateRangeError(url, corsHeaders);
  if (badDate) return badDate;

  const santriId = str(url.searchParams.get('santri_id'));
  const status = str(url.searchParams.get('status'));
  const kategori = str(url.searchParams.get('kategori_akar'));
  const lembaga = str(url.searchParams.get('lembaga'));
  const kelas = str(url.searchParams.get('kelas'));
  const search = str(url.searchParams.get('search')).toLowerCase();
  const startDate = str(url.searchParams.get('start_date'));
  const endDate = str(url.searchParams.get('end_date'));

  let query = 'SELECT * FROM pendampingan_santri WHERE is_deleted = 0';
  const params: (string | number)[] = [];
  if (santriId) { query += ' AND santri_id = ?'; params.push(santriId); }
  if (status) { query += ' AND evaluasi_status = ?'; params.push(status); }
  if (kategori) { query += ' AND kategori_akar = ?'; params.push(kategori); }
  if (lembaga) { query += ' AND lembaga = ?'; params.push(lembaga); }
  if (kelas) { query += ' AND kelas = ?'; params.push(kelas); }
  if (startDate) { query += ' AND tanggal >= ?'; params.push(startDate); }
  if (endDate) { query += ' AND tanggal <= ?'; params.push(endDate); }
  query += ' ORDER BY tanggal DESC, created_at DESC LIMIT ?';
  params.push(parseLimit(url));

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  let data = (results || []).map(mapPendampingan);
  if (search) {
    data = data.filter((d: any) =>
      String(d.santriNama || '').toLowerCase().includes(search)
      || String(d.gejala || '').toLowerCase().includes(search)
      || String(d.tindakLanjut || '').toLowerCase().includes(search)
    );
  }
  return json({ ok: true, data }, 200, corsHeaders);
}

async function createPendampingan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: PendampinganNilai = {
    santriId: strOrNull(body.santriId),
    santriNama: str(body.santriNama),
    kelas: strOrNull(body.kelas),
    lembaga: strOrNull(body.lembaga),
    tanggal: str(body.tanggal),
    gejala: str(body.gejala),
    kategoriAkar: body.kategoriAkar === undefined || body.kategoriAkar === null ? 'lainnya' : str(body.kategoriAkar),
    akarMasalah: str(body.akarMasalah),
    tindakLanjut: str(body.tindakLanjut),
    evaluasiStatus: body.evaluasiStatus === undefined || body.evaluasiStatus === null ? 'belum' : str(body.evaluasiStatus),
    evaluasiTanggal: strOrNull(body.evaluasiTanggal),
    evaluasiCatatan: strOrNull(body.evaluasiCatatan),
    pelanggaranId: strOrNull(body.pelanggaranId),
  };
  const invalid = validasiPendampingan(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);

  const id = `pdp_${crypto.randomUUID()}`;
  const who = pencatat(caller);
  await env.DB.prepare(`
    INSERT INTO pendampingan_santri
      (id, santri_id, santri_nama, kelas, lembaga, tanggal, gejala, kategori_akar, akar_masalah,
       tindak_lanjut, evaluasi_status, evaluasi_tanggal, evaluasi_catatan, pelanggaran_id,
       pencatat_uid, pencatat_nama, is_deleted, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))
  `).bind(
    id, nilai.santriId, nilai.santriNama, nilai.kelas, nilai.lembaga, nilai.tanggal, nilai.gejala,
    nilai.kategoriAkar, nilai.akarMasalah, nilai.tindakLanjut, nilai.evaluasiStatus,
    nilai.evaluasiTanggal, nilai.evaluasiCatatan, nilai.pelanggaranId, who.uid, who.nama
  ).run();

  const row = await env.DB.prepare('SELECT * FROM pendampingan_santri WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapPendampingan(row) }, 201, corsHeaders);
}

async function updatePendampingan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT * FROM pendampingan_santri WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Catatan pendampingan tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat mengubah catatan ini', 403, corsHeaders);
  }

  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: PendampinganNilai = {
    santriId: body.santriId === undefined ? (existing.santri_id ?? null) : strOrNull(body.santriId),
    santriNama: body.santriNama === undefined ? existing.santri_nama : str(body.santriNama),
    kelas: body.kelas === undefined ? (existing.kelas ?? null) : strOrNull(body.kelas),
    lembaga: body.lembaga === undefined ? (existing.lembaga ?? null) : strOrNull(body.lembaga),
    tanggal: body.tanggal === undefined ? existing.tanggal : str(body.tanggal),
    gejala: body.gejala === undefined ? existing.gejala : str(body.gejala),
    kategoriAkar: body.kategoriAkar === undefined ? (existing.kategori_akar ?? 'lainnya') : str(body.kategoriAkar),
    akarMasalah: body.akarMasalah === undefined ? (existing.akar_masalah ?? '') : str(body.akarMasalah),
    tindakLanjut: body.tindakLanjut === undefined ? existing.tindak_lanjut : str(body.tindakLanjut),
    evaluasiStatus: body.evaluasiStatus === undefined ? (existing.evaluasi_status ?? 'belum') : str(body.evaluasiStatus),
    evaluasiTanggal: body.evaluasiTanggal === undefined ? (existing.evaluasi_tanggal ?? null) : strOrNull(body.evaluasiTanggal),
    evaluasiCatatan: body.evaluasiCatatan === undefined ? (existing.evaluasi_catatan ?? null) : strOrNull(body.evaluasiCatatan),
    pelanggaranId: body.pelanggaranId === undefined ? (existing.pelanggaran_id ?? null) : strOrNull(body.pelanggaranId),
  };
  const invalid = validasiPendampingan(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);

  await env.DB.prepare(`
    UPDATE pendampingan_santri
       SET santri_id = ?, santri_nama = ?, kelas = ?, lembaga = ?, tanggal = ?, gejala = ?,
           kategori_akar = ?, akar_masalah = ?, tindak_lanjut = ?, evaluasi_status = ?,
           evaluasi_tanggal = ?, evaluasi_catatan = ?, pelanggaran_id = ?, updated_at = datetime('now')
     WHERE id = ? AND is_deleted = 0
  `).bind(
    nilai.santriId, nilai.santriNama, nilai.kelas, nilai.lembaga, nilai.tanggal, nilai.gejala,
    nilai.kategoriAkar, nilai.akarMasalah, nilai.tindakLanjut, nilai.evaluasiStatus,
    nilai.evaluasiTanggal, nilai.evaluasiCatatan, nilai.pelanggaranId, id
  ).run();

  const row = await env.DB.prepare('SELECT * FROM pendampingan_santri WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapPendampingan(row) }, 200, corsHeaders);
}

async function deletePendampingan(
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT id, pencatat_uid FROM pendampingan_santri WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Catatan pendampingan tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat menghapus catatan ini', 403, corsHeaders);
  }
  await env.DB
    .prepare("UPDATE pendampingan_santri SET is_deleted = 1, deleted_at = datetime('now'), deleted_by = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(caller.user.uid, id)
    .run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}

// ── Keteladanan guru (Uswah) ────────────────────────────────────────────────

interface KeteladananNilai {
  uid: string;
  namaGuru: string;
  jabatan: string | null;
  lembaga: string | null;
  periode: string;
  tanggal: string;
  indikatorKey: string;
  nilai: string;
  sumber: string;
  catatan: string | null;
  tindakLanjut: string | null;
}

function validasiKeteladanan(n: KeteladananNilai): string | null {
  if (!n.uid) return 'UID guru wajib diisi';
  if (!n.namaGuru) return 'Nama guru wajib diisi';
  if (terlaluPanjang(n.namaGuru, 200)) return 'Nama guru maksimal 200 karakter';
  if (!isValidPeriode(n.periode)) return 'Periode wajib berformat YYYY-MM';
  if (!isValidDate(n.tanggal)) return 'Tanggal wajib berformat YYYY-MM-DD';
  if (n.tanggal.slice(0, 7) !== n.periode) return 'Tanggal harus berada dalam periode yang dipilih';
  if (!inList(KETELADANAN_INDIKATOR, n.indikatorKey)) return 'Indikator keteladanan tidak dikenal';
  if (!inList(KETELADANAN_NILAI, n.nilai)) return 'Nilai harus salah satu: terlaksana, sebagian, belum';
  if (!inList(KETELADANAN_SUMBER, n.sumber)) return 'Sumber harus salah satu: pimpinan, koordinator, rekan, diri_sendiri';
  if (terlaluPanjang(n.catatan, MAX_TEKS)) return `Catatan maksimal ${MAX_TEKS} karakter`;
  if (terlaluPanjang(n.tindakLanjut, MAX_TEKS)) return `Tindak lanjut maksimal ${MAX_TEKS} karakter`;
  return null;
}

export async function handleKeteladanan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  recordId: string | null,
  method: string
): Promise<Response> {
  try {
    if (!recordId) {
      if (method === 'GET') return listKeteladanan(request, env, corsHeaders);
      if (method === 'POST') {
        const tolak = tolakTulis(caller, corsHeaders);
        if (tolak) return tolak;
        return createKeteladanan(request, env, corsHeaders, caller);
      }
      return error('Method tidak didukung', 405, corsHeaders);
    }
    if (method === 'PATCH') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return updateKeteladanan(request, env, corsHeaders, caller, recordId);
    }
    if (method === 'DELETE') {
      const tolak = tolakTulis(caller, corsHeaders);
      if (tolak) return tolak;
      return deleteKeteladanan(env, corsHeaders, caller, recordId);
    }
    return error('Method tidak didukung', 405, corsHeaders);
  } catch (err: any) {
    console.error('[kedisiplinan:keteladanan] error:', err);
    return error(`Gagal memproses keteladanan guru: ${err.message}`, 500, corsHeaders);
  }
}

async function listKeteladanan(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  const url = new URL(request.url);
  const badDate = dateRangeError(url, corsHeaders);
  if (badDate) return badDate;

  const uid = str(url.searchParams.get('uid'));
  const periode = str(url.searchParams.get('periode'));
  const lembaga = str(url.searchParams.get('lembaga'));
  const indikatorKey = str(url.searchParams.get('indikator_key'));
  const nilai = str(url.searchParams.get('nilai'));
  const startDate = str(url.searchParams.get('start_date'));
  const endDate = str(url.searchParams.get('end_date'));
  if (periode && !isValidPeriode(periode)) {
    return error('periode harus berformat YYYY-MM', 400, corsHeaders);
  }

  let query = 'SELECT * FROM guru_keteladanan WHERE is_deleted = 0';
  const params: (string | number)[] = [];
  if (uid) { query += ' AND uid = ?'; params.push(uid); }
  if (periode) { query += ' AND periode = ?'; params.push(periode); }
  if (lembaga) { query += ' AND lembaga = ?'; params.push(lembaga); }
  if (indikatorKey) { query += ' AND indikator_key = ?'; params.push(indikatorKey); }
  if (nilai) { query += ' AND nilai = ?'; params.push(nilai); }
  if (startDate) { query += ' AND tanggal >= ?'; params.push(startDate); }
  if (endDate) { query += ' AND tanggal <= ?'; params.push(endDate); }
  query += ' ORDER BY tanggal DESC, created_at DESC LIMIT ?';
  params.push(parseLimit(url));

  const { results } = await env.DB.prepare(query).bind(...params).all<any>();
  return json({ ok: true, data: (results || []).map(mapKeteladanan) }, 200, corsHeaders);
}

async function createKeteladanan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller
): Promise<Response> {
  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: KeteladananNilai = {
    uid: str(body.uid),
    namaGuru: str(body.namaGuru),
    jabatan: strOrNull(body.jabatan),
    lembaga: strOrNull(body.lembaga) || caller.institution || null,
    periode: str(body.periode),
    tanggal: str(body.tanggal),
    indikatorKey: str(body.indikatorKey),
    nilai: str(body.nilai),
    sumber: body.sumber === undefined || body.sumber === null ? 'pimpinan' : str(body.sumber),
    catatan: strOrNull(body.catatan),
    tindakLanjut: strOrNull(body.tindakLanjut),
  };
  const invalid = validasiKeteladanan(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (nilai.sumber === 'diri_sendiri' && nilai.uid !== caller.user.uid) {
    return error('Forbidden: Penilaian diri sendiri hanya untuk akun sendiri', 403, corsHeaders);
  }

  const id = `ktl_${crypto.randomUUID()}`;
  const who = pencatat(caller);
  await env.DB.prepare(`
    INSERT INTO guru_keteladanan
      (id, uid, nama_guru, jabatan, lembaga, periode, tanggal, indikator_key, nilai, sumber,
       catatan, tindak_lanjut, pencatat_uid, pencatat_nama, is_deleted, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, datetime('now'), datetime('now'))
  `).bind(
    id, nilai.uid, nilai.namaGuru, nilai.jabatan, nilai.lembaga, nilai.periode, nilai.tanggal,
    nilai.indikatorKey, nilai.nilai, nilai.sumber, nilai.catatan, nilai.tindakLanjut, who.uid, who.nama
  ).run();

  const row = await env.DB.prepare('SELECT * FROM guru_keteladanan WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapKeteladanan(row) }, 201, corsHeaders);
}

async function updateKeteladanan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT * FROM guru_keteladanan WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Catatan keteladanan tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat mengubah catatan ini', 403, corsHeaders);
  }

  const body = await readJsonBody(request);
  if (!body) return error('Body JSON wajib diisi', 400, corsHeaders);

  const nilai: KeteladananNilai = {
    uid: body.uid === undefined ? existing.uid : str(body.uid),
    namaGuru: body.namaGuru === undefined ? existing.nama_guru : str(body.namaGuru),
    jabatan: body.jabatan === undefined ? (existing.jabatan ?? null) : strOrNull(body.jabatan),
    lembaga: body.lembaga === undefined ? (existing.lembaga ?? null) : strOrNull(body.lembaga),
    periode: body.periode === undefined ? existing.periode : str(body.periode),
    tanggal: body.tanggal === undefined ? existing.tanggal : str(body.tanggal),
    indikatorKey: body.indikatorKey === undefined ? existing.indikator_key : str(body.indikatorKey),
    nilai: body.nilai === undefined ? existing.nilai : str(body.nilai),
    sumber: body.sumber === undefined ? (existing.sumber ?? 'pimpinan') : str(body.sumber),
    catatan: body.catatan === undefined ? (existing.catatan ?? null) : strOrNull(body.catatan),
    tindakLanjut: body.tindakLanjut === undefined ? (existing.tindak_lanjut ?? null) : strOrNull(body.tindakLanjut),
  };
  const invalid = validasiKeteladanan(nilai);
  if (invalid) return error(invalid, 400, corsHeaders);
  if (nilai.sumber === 'diri_sendiri' && nilai.uid !== caller.user.uid && !caller.isAdmin) {
    return error('Forbidden: Penilaian diri sendiri hanya untuk akun sendiri', 403, corsHeaders);
  }

  await env.DB.prepare(`
    UPDATE guru_keteladanan
       SET uid = ?, nama_guru = ?, jabatan = ?, lembaga = ?, periode = ?, tanggal = ?,
           indikator_key = ?, nilai = ?, sumber = ?, catatan = ?, tindak_lanjut = ?,
           updated_at = datetime('now')
     WHERE id = ? AND is_deleted = 0
  `).bind(
    nilai.uid, nilai.namaGuru, nilai.jabatan, nilai.lembaga, nilai.periode, nilai.tanggal,
    nilai.indikatorKey, nilai.nilai, nilai.sumber, nilai.catatan, nilai.tindakLanjut, id
  ).run();

  const row = await env.DB.prepare('SELECT * FROM guru_keteladanan WHERE id = ?').bind(id).first<any>();
  return json({ ok: true, data: mapKeteladanan(row) }, 200, corsHeaders);
}

async function deleteKeteladanan(
  env: Env,
  corsHeaders: Headers,
  caller: Caller,
  id: string
): Promise<Response> {
  const existing = await env.DB
    .prepare('SELECT id, pencatat_uid FROM guru_keteladanan WHERE id = ? AND is_deleted = 0')
    .bind(id)
    .first<any>();
  if (!existing) return error('Catatan keteladanan tidak ditemukan', 404, corsHeaders);
  if (!bolehKelola(caller, existing.pencatat_uid)) {
    return error('Forbidden: Hanya pencatat atau admin yang dapat menghapus catatan ini', 403, corsHeaders);
  }
  await env.DB
    .prepare("UPDATE guru_keteladanan SET is_deleted = 1, deleted_at = datetime('now'), deleted_by = ?, updated_at = datetime('now') WHERE id = ?")
    .bind(caller.user.uid, id)
    .run();
  return json({ ok: true, data: { id, deleted: true } }, 200, corsHeaders);
}
