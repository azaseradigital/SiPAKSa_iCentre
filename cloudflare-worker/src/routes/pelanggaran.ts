/**
 * routes/pelanggaran.ts
 * CRUD endpoints untuk pelanggaran, sanksi_records, dan arsip_sanksi
 *
 * GET    /api/pelanggaran              — list riwayat pelanggaran (filter: student_id, lembaga, kelas, limit, offset)
 * GET    /api/pelanggaran/:id          — detail satu pelanggaran
 * POST   /api/pelanggaran              — catat pelanggaran baru
 * PATCH  /api/pelanggaran/:id          — update pelanggaran
 * DELETE /api/pelanggaran/:id          — soft delete pelanggaran
 *
 * GET    /api/sanksi                   — list sanksi records (filter: student_id, status)
 * GET    /api/sanksi/arsip             — list arsip surat sanksi
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

// ── helpers ─────────────────────────────────────────────────────────────────

/**
 * Menemukan `students.id` untuk sebuah baris pelanggaran.
 *
 * Kolom `pelanggaran.student_id` NOT NULL, jadi tanpa id santri baris tidak bisa
 * ditulis. Klien lama ada yang mengirim id, id_santri, nis, atau hanya nama —
 * semuanya dicoba berurutan. Nama dicocokkan dengan kelas (bila dikirim) dan
 * diprioritaskan yang masih Aktif, karena pindahan/alumni bisa namanya sama.
 */
async function resolveStudentId(
  env: Env,
  hints: { studentId?: unknown; namaSantri?: unknown; kelas?: unknown }
): Promise<string | null> {
  const direct = typeof hints.studentId === 'string' ? hints.studentId.trim() : '';
  if (direct) {
    const hit = await env.DB.prepare(
      'SELECT id FROM students WHERE id = ? OR id_santri = ? OR nis = ? LIMIT 1'
    ).bind(direct, direct, direct).first<any>();
    return hit?.id || direct;
  }

  const nama = typeof hints.namaSantri === 'string' ? hints.namaSantri.trim() : '';
  if (!nama) return null;
  const kelas = typeof hints.kelas === 'string' ? hints.kelas.trim() : '';

  if (kelas) {
    const byNameClass = await env.DB.prepare(
      "SELECT id FROM students WHERE nama = ? AND kelas = ? ORDER BY (status = 'Aktif') DESC LIMIT 1"
    ).bind(nama, kelas).first<any>();
    if (byNameClass?.id) return byNameClass.id;
  }

  const byName = await env.DB.prepare(
    "SELECT id FROM students WHERE nama = ? ORDER BY (status = 'Aktif') DESC LIMIT 1"
  ).bind(nama).first<any>();
  return byName?.id || null;
}

const KATEGORI_SAH = ['Ringan', 'Sedang', 'Berat'];
const STATUS_PEMBINAAN_SAH = ['Baru', 'Dalam Pembinaan', 'Proses Takzir', 'Menunggu Sidang', 'Selesai'];

/** Nilai kategori/status pembinaan dari klien dinormalkan ke daftar sah; selain itu null. */
function normalisasiNilaiSah(nilai: unknown, daftarSah: string[]): string | null {
  if (typeof nilai !== 'string') return null;
  const teks = nilai.trim();
  return daftarSah.includes(teks) ? teks : null;
}

/** Baris D1 → bentuk camelCase yang dipakai frontend. */
function toRecord(row: any): any {
  return {
    id: row.id,
    studentId: row.student_id,
    namaSantri: row.nama_santri,
    kelas: row.kelas,
    lembaga: row.lembaga,
    jenisPelanggaran: row.jenis_pelanggaran,
    pointsAdded: row.points_added,
    keterangan: row.keterangan,
    pencatatId: row.pencatat_id,
    pencatatNama: row.pencatat_nama,
    status: row.status,
    kategori: row.kategori ?? null,
    statusPembinaan: row.status_pembinaan ?? null,
    isDraft: Boolean(row.is_draft),
    isDeleted: Boolean(row.is_deleted),
    deletedAt: row.deleted_at ?? null,
    deletedBy: row.deleted_by ?? null,
    tanggal: row.tanggal,
  };
}

// ── GET /api/pelanggaran ────────────────────────────────────────────────────
export async function listPelanggaran(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const studentId = url.searchParams.get('student_id')?.trim();
  const lembaga = url.searchParams.get('lembaga')?.trim();
  const kelas = url.searchParams.get('kelas')?.trim();
  const search = url.searchParams.get('search')?.trim().toLowerCase();
  const startDate = url.searchParams.get('start_date')?.trim();
  const endDate = url.searchParams.get('end_date')?.trim();
  const limit = Math.min(parseInt(url.searchParams.get('limit') || '50', 10), 500);
  const offset = Math.max(parseInt(url.searchParams.get('offset') || '0', 10), 0);
  // include_deleted=1 dipakai tab laporan saat sakelar "tampilkan yang dihapus" aktif.
  const includeDeleted = ['1', 'true', 'ya'].includes((url.searchParams.get('include_deleted') || '').toLowerCase());

  let query = includeDeleted ? 'SELECT * FROM pelanggaran WHERE 1=1' : 'SELECT * FROM pelanggaran WHERE is_deleted = 0';
  const params: any[] = [];

  if (studentId) {
    query += ' AND student_id = ?';
    params.push(studentId);
  }
  if (lembaga) {
    query += ' AND LOWER(lembaga) = LOWER(?)';
    params.push(lembaga);
  }
  if (kelas) {
    query += ' AND kelas = ?';
    params.push(kelas);
  }
  if (search) {
    query += ' AND (LOWER(nama_santri) LIKE ? OR LOWER(jenis_pelanggaran) LIKE ?)';
    params.push(`%${search}%`, `%${search}%`);
  }
  if (startDate) {
    query += ' AND tanggal >= ?';
    params.push(startDate);
  }
  if (endDate) {
    query += ' AND tanggal <= ?';
    params.push(endDate + 'T23:59:59');
  }

  query += ' ORDER BY tanggal DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map(toRecord);

    return json({ ok: true, total: data.length, limit, offset, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listPelanggaran] error:', err);
    return error(`Gagal mengambil data pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/pelanggaran/:id ────────────────────────────────────────────────
export async function getPelanggaran(
  _request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const row = await env.DB.prepare('SELECT * FROM pelanggaran WHERE id = ?').bind(id).first();
    if (!row) {
      return error('Pelanggaran tidak ditemukan', 404, corsHeaders);
    }

    return json({
      ok: true,
      data: toRecord(row)
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getPelanggaran] error:', err);
    return error(`Gagal mengambil detail pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/pelanggaran ───────────────────────────────────────────────────
export async function createPelanggaran(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();
    if (!body.namaSantri || !body.jenisPelanggaran) {
      return error('namaSantri dan jenisPelanggaran wajib diisi', 400, corsHeaders);
    }

    // studentId boleh dikosongkan: dicari lewat id/id_santri/nis, lalu lewat nama.
    const studentId = await resolveStudentId(env, body);
    if (!studentId) {
      return error(
        `Santri "${body.namaSantri}" tidak ditemukan di basis data — pelanggaran tidak dicatat`,
        400,
        corsHeaders
      );
    }

    const id = body.id || `pel_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const tanggal = body.tanggal || new Date().toISOString();
    const points = typeof body.pointsAdded === 'number' ? body.pointsAdded : (typeof body.points === 'number' ? body.points : 0);
    const kategori = normalisasiNilaiSah(body.kategori, KATEGORI_SAH);
    const statusPembinaan = normalisasiNilaiSah(body.statusPembinaan, STATUS_PEMBINAAN_SAH);

    // ON CONFLICT: pemanggil yang memakai id tetap (mis. absensi terlambat) tidak
    // membuat salinan ganda dan tidak menaikkan poin dua kali kalau diulang.
    const inserted = await env.DB.prepare(`
      INSERT INTO pelanggaran (
        id, student_id, nama_santri, kelas, lembaga, jenis_pelanggaran,
        points_added, keterangan, pencatat_id, pencatat_nama, status,
        kategori, status_pembinaan, is_draft, is_deleted, tanggal, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(id) DO NOTHING
    `).bind(
      id,
      studentId,
      body.namaSantri,
      body.kelas || null,
      body.lembaga || null,
      body.jenisPelanggaran,
      points,
      body.keterangan || null,
      body.pencatatId || user?.uid || null,
      body.pencatatNama || user?.name || null,
      body.status || 'applied',
      kategori,
      statusPembinaan,
      body.isDraft ? 1 : 0,
      tanggal,
      JSON.stringify(body)
    ).run();

    const deduplicated = (inserted?.meta?.changes ?? 0) === 0;
    if (deduplicated) {
      // `data` wajib: apiFetch() di frontend mengembalikan body.data, jadi pemanggil
      // (laporanMusyrifService, scan mandiri wali) membaca created.id dari sana.
      return json({
        ok: true,
        data: { id, deduplicated: true, message: 'Pelanggaran sudah tercatat (id sama)' },
        message: 'Pelanggaran sudah tercatat (id sama)',
      }, 200, corsHeaders);
    }

    // Sesuaikan points ke tabel students jika ada (positif untuk pelanggaran, negatif untuk reward/remisi)
    if (points !== 0 && studentId) {
      await env.DB.prepare(`
        UPDATE students SET points = MAX(0, points + ?) WHERE id = ? OR id_santri = ? OR nis = ?
      `).bind(points, studentId, studentId, studentId).run();
    }

    return json({
      ok: true,
      data: { id, deduplicated: false, message: 'Pelanggaran berhasil dicatat' },
      message: 'Pelanggaran berhasil dicatat',
      id,
    }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[createPelanggaran] error:', err);
    return error(`Gagal mencatat pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/sanksi ─────────────────────────────────────────────────────────
export async function listSanksi(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user?: DecodedToken | null,
  action?: string | null
): Promise<Response> {
  try {
    if (action === 'arsip') {
      const { results } = await env.DB.prepare('SELECT * FROM arsip_sanksi ORDER BY created_at DESC').all();
      return json({ ok: true, total: results ? results.length : 0, data: results || [] }, 200, corsHeaders);
    }

    const url = new URL(request.url);
    const studentId = url.searchParams.get('student_id')?.trim();
    const status = url.searchParams.get('status')?.trim();

    let query = 'SELECT * FROM sanksi_records WHERE 1=1';
    const params: any[] = [];

    if (studentId) {
      query += ' AND student_id = ?';
      params.push(studentId);
    }
    if (status) {
      query += ' AND status = ?';
      params.push(status);
    }

    query += ' ORDER BY created_at DESC';

    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map((row: any) => ({
      id: row.id,
      studentId: row.student_id,
      studentName: row.student_name,
      threshold: row.threshold,
      triggerPoints: row.trigger_points,
      description: row.description,
      status: row.status,
      kepalaNote: row.kepala_note,
      noteUpdatedAt: row.note_updated_at,
      resolvedAt: row.resolved_at,
      createdAt: row.created_at,
    }));

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listSanksi] error:', err);
    return error(`Gagal mengambil data sanksi: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/pelanggaran/:id — Update pelanggaran ────────────────────────
export async function updatePelanggaran(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID pelanggaran diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB.prepare(
      'SELECT id, is_deleted, points_added, student_id, nama_santri, kelas FROM pelanggaran WHERE id = ?'
    ).bind(id).first<any>();
    if (!existing) return error('Pelanggaran tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();
    const setClauses: string[] = [];
    const params: any[] = [];

    let resolvedStudentId: string | null = null;
    if (body.studentId !== undefined) {
      resolvedStudentId = await resolveStudentId(env, {
        studentId: body.studentId,
        namaSantri: body.namaSantri ?? existing.nama_santri,
        kelas: body.kelas ?? existing.kelas,
      });
      if (!resolvedStudentId) {
        return error(
          `Santri "${body.namaSantri ?? existing.nama_santri ?? ''}" tidak ditemukan di basis data — pelanggaran tidak dipindahkan`,
          400,
          corsHeaders
        );
      }
      setClauses.push('student_id = ?');
      params.push(resolvedStudentId);
    }

    if (body.jenisPelanggaran !== undefined) { setClauses.push('jenis_pelanggaran = ?'); params.push(body.jenisPelanggaran); }
    if (body.keterangan !== undefined)       { setClauses.push('keterangan = ?');        params.push(body.keterangan); }
    if (body.pointsAdded !== undefined)      { setClauses.push('points_added = ?');      params.push(Number(body.pointsAdded) || 0); }
    if (body.status !== undefined)           { setClauses.push('status = ?');            params.push(body.status); }
    if (body.isDraft !== undefined)          { setClauses.push('is_draft = ?');          params.push(body.isDraft ? 1 : 0); }
    if (body.tanggal !== undefined)          { setClauses.push('tanggal = ?');           params.push(body.tanggal); }
    if (body.namaSantri !== undefined)       { setClauses.push('nama_santri = ?');       params.push(body.namaSantri); }
    if (body.kelas !== undefined)            { setClauses.push('kelas = ?');             params.push(body.kelas); }
    if (body.lembaga !== undefined)          { setClauses.push('lembaga = ?');           params.push(body.lembaga); }
    if (body.kategori !== undefined)         { setClauses.push('kategori = ?');          params.push(normalisasiNilaiSah(body.kategori, KATEGORI_SAH)); }
    if (body.statusPembinaan !== undefined)  { setClauses.push('status_pembinaan = ?');   params.push(normalisasiNilaiSah(body.statusPembinaan, STATUS_PEMBINAAN_SAH)); }

    // isDeleted dipakai tab laporan: true = arsipkan, false = kembalikan.
    // Poin hanya digeser pada perpindahan status (0->1 atau 1->0), memakai
    // selisih atomik, sehingga pemanggil tidak perlu menulis nilai absolut dari
    // cache browser — dan menekan hapus/pulihkan dua kali tidak dihitung dua kali.
    const wantsDeleted = body.isDeleted !== undefined ? (body.isDeleted ? 1 : 0) : undefined;
    if (wantsDeleted !== undefined) {
      setClauses.push('is_deleted = ?', 'deleted_at = ?', 'deleted_by = ?');
      params.push(wantsDeleted, wantsDeleted ? new Date().toISOString() : null, wantsDeleted ? (_user?.uid || 'system') : null);
    }

    if (setClauses.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    let merged: any = {};
    try {
      const current = await env.DB.prepare('SELECT raw_json FROM pelanggaran WHERE id = ?').bind(id).first<any>();
      merged = current?.raw_json ? JSON.parse(current.raw_json) : {};
    } catch { merged = {}; }
    setClauses.push('raw_json = ?');
    params.push(JSON.stringify({ ...merged, ...body }));
    params.push(id);

    await env.DB.prepare(`UPDATE pelanggaran SET ${setClauses.join(', ')} WHERE id = ?`)
      .bind(...params).run();

    // Poin santri mengikuti kontribusi baris ini: baris aktif memberi
    // points_added, arsip tidak. Selisih dihitung atomik dari kontribusi lama
    // ke baru agar edit nominal, arsipkan, dan pulihkan tidak menimpa poin
    // absolut dari cache browser dan menekan aksi yang sama dua kali tidak
    // dihitung ganda. Bila santri diganti, kontribusi lama ditarik dari santri
    // lama lalu kontribusi baru ditambahkan ke santri baru.
    const oldPoints = Number(existing.points_added) || 0;
    const newPoints = body.pointsAdded !== undefined ? (Number(body.pointsAdded) || 0) : oldPoints;
    const wasActive = Number(existing.is_deleted || 0) === 0;
    const isActive = wantsDeleted !== undefined ? wantsDeleted === 0 : wasActive;
    const oldContribution = wasActive ? oldPoints : 0;
    const newContribution = isActive ? newPoints : 0;
    const oldStudentId = existing.student_id as string | null;
    const targetStudentId = resolvedStudentId ?? oldStudentId;
    const geserPoin = async (studentId: string | null, delta: number) => {
      if (!studentId || delta === 0) return;
      await env.DB.prepare(`
        UPDATE students SET points = MAX(0, points + ?) WHERE id = ? OR id_santri = ? OR nis = ?
      `).bind(delta, studentId, studentId, studentId).run();
    };
    let pointsAdjusted = 0;
    if (resolvedStudentId && oldStudentId && resolvedStudentId !== oldStudentId) {
      await geserPoin(oldStudentId, -oldContribution);
      await geserPoin(resolvedStudentId, newContribution);
      pointsAdjusted = newContribution;
    } else {
      const delta = newContribution - oldContribution;
      await geserPoin(targetStudentId, delta);
      pointsAdjusted = delta;
    }

    return json({
      ok: true,
      data: { id, pointsAdjusted, message: 'Pelanggaran berhasil diperbarui' },
      message: 'Pelanggaran berhasil diperbarui',
      id,
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updatePelanggaran] error:', err);
    return error(`Gagal memperbarui pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/pelanggaran/:id — Soft delete pelanggaran ──────────────────
export async function deletePelanggaran(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID pelanggaran diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB.prepare('SELECT id, points_added, student_id, is_deleted FROM pelanggaran WHERE id = ?').bind(id).first<any>();
    if (!existing) return error('Pelanggaran tidak ditemukan', 404, corsHeaders);

    // Baris yang sudah terarsip: jawab sukses tanpa menarik poin lagi, supaya
    // "Hapus" berulang (atau bulk-delete yang kena baris arsip) tidak mengurangi
    // poin santri dua kali.
    if (Number(existing.is_deleted || 0) === 1) {
      return json({
        ok: true,
        data: { id, deleted: true, alreadyDeleted: true },
        id,
        deleted: true,
        alreadyDeleted: true,
      }, 200, corsHeaders);
    }

    const now = new Date().toISOString();
    await env.DB.prepare(`
      UPDATE pelanggaran SET is_deleted = 1, deleted_at = ?, deleted_by = ? WHERE id = ?
    `).bind(now, user?.uid || 'system', id).run();

    // Kembalikan poin santri jika ada poin yang diterapkan
    if (existing.points_added !== 0 && existing.student_id) {
      await env.DB.prepare(`
        UPDATE students SET points = MAX(0, points - ?) WHERE id = ? OR id_santri = ? OR nis = ?
      `).bind(existing.points_added, existing.student_id, existing.student_id, existing.student_id).run();
    }

    return json({ ok: true, data: { id, deleted: true }, id, deleted: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deletePelanggaran] error:', err);
    return error(`Gagal menghapus pelanggaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/sanksi — Buat sanksi record baru ─────────────────────────────
export async function createSanksi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();
    if (!body.studentId || !body.studentName) {
      return error('studentId dan studentName wajib diisi', 400, corsHeaders);
    }

    const id = body.id || `sanksi_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const now = new Date().toISOString();

    await env.DB.prepare(`
      INSERT INTO sanksi_records (
        id, student_id, student_name, threshold, trigger_points,
        description, status, kepala_note, note_updated_at, resolved_at, created_at, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        status       = excluded.status,
        kepala_note  = COALESCE(excluded.kepala_note, sanksi_records.kepala_note),
        resolved_at  = excluded.resolved_at,
        raw_json     = excluded.raw_json
    `).bind(
      id,
      body.studentId,
      body.studentName,
      body.threshold || null,
      body.triggerPoints || body.trigger_points || null,
      body.description || null,
      body.status || 'pending',
      body.kepalaNote || body.kepala_note || null,
      body.noteUpdatedAt || null,
      body.resolvedAt || null,
      now,
      JSON.stringify(body)
    ).run();

    return json({ ok: true, id, message: 'Sanksi berhasil dibuat' }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[createSanksi] error:', err);
    return error(`Gagal membuat sanksi: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/sanksi/:id — Update sanksi (status, catatan kepala) ──────────
export async function updateSanksi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID sanksi diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB.prepare('SELECT id FROM sanksi_records WHERE id = ?').bind(id).first();
    if (!existing) return error('Sanksi tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();
    const setClauses: string[] = [];
    const params: any[] = [];
    const now = new Date().toISOString();

    if (body.status !== undefined)     { setClauses.push('status = ?');          params.push(body.status); }
    if (body.kepalaNote !== undefined) { setClauses.push('kepala_note = ?');     params.push(body.kepalaNote);
                                         setClauses.push('note_updated_at = ?'); params.push(now); }
    if (body.resolvedAt !== undefined) { setClauses.push('resolved_at = ?');     params.push(body.resolvedAt); }

    if (setClauses.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    setClauses.push('raw_json = ?');
    params.push(JSON.stringify(body));
    params.push(id);

    await env.DB.prepare(`UPDATE sanksi_records SET ${setClauses.join(', ')} WHERE id = ?`)
      .bind(...params).run();

    return json({ ok: true, id, message: 'Sanksi berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateSanksi] error:', err);
    return error(`Gagal memperbarui sanksi: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/sanksi/arsip — Simpan surat sanksi ke arsip ──────────────────
export async function createArsipSanksi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user?: DecodedToken | null
): Promise<Response> {
  try {
    const body: any = await request.json();
    if (!body.namaSantri) return error('namaSantri wajib diisi', 400, corsHeaders);

    const id = body.id || `arsip_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`;
    const now = new Date().toISOString();

    await env.DB.prepare(`
      INSERT INTO arsip_sanksi (
        id, nama_santri, nis, tingkat, kelas, asrama, nama_wali, hp_wali,
        hubungan_wali, alamat_wali, jenis_pelanggaran, kronologi,
        poin_pelanggaran, total_poin, tahap_sanksi, tanggal_pertemuan,
        tanggal_skorsing_mulai, tanggal_skorsing_selesai,
        nama_musyrif, nama_kepala_sekolah, created_by, created_by_name, created_at, raw_json
      ) VALUES (
        ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?
      )
    `).bind(
      id, body.namaSantri, body.nis || null, body.tingkat || null, body.kelas || null,
      body.asrama || null, body.namaWali || null, body.hpWali || null,
      body.hubunganWali || null, body.alamatWali || null,
      body.jenisPelanggaran || null, body.kronologi || null,
      body.poinPelanggaran || 0, body.totalPoin || 0,
      body.tahapSanksi || null, body.tanggalPertemuan || null,
      body.tanggalSkorsingMulai || null, body.tanggalSkorsingSelesai || null,
      body.namaMusyrif || null, body.namaKepalaSekolah || null,
      user?.uid || null, user?.name || null, now,
      JSON.stringify(body)
    ).run();

    return json({ ok: true, id, message: 'Arsip sanksi berhasil disimpan' }, 201, corsHeaders);
  } catch (err: any) {
    console.error('[createArsipSanksi] error:', err);
    return error(`Gagal menyimpan arsip sanksi: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/sanksi/arsip/:id — Perbarui arsip surat sanksi ───────────────
const ARSIP_COLUMN: Record<string, string> = {
  namaSantri: 'nama_santri',
  nis: 'nis',
  tingkat: 'tingkat',
  kelas: 'kelas',
  asrama: 'asrama',
  namaWali: 'nama_wali',
  hpWali: 'hp_wali',
  hubunganWali: 'hubungan_wali',
  alamatWali: 'alamat_wali',
  jenisPelanggaran: 'jenis_pelanggaran',
  kronologi: 'kronologi',
  poinPelanggaran: 'poin_pelanggaran',
  totalPoin: 'total_poin',
  tahapSanksi: 'tahap_sanksi',
  tanggalPertemuan: 'tanggal_pertemuan',
  tanggalSkorsingMulai: 'tanggal_skorsing_mulai',
  tanggalSkorsingSelesai: 'tanggal_skorsing_selesai',
  namaMusyrif: 'nama_musyrif',
  namaKepalaSekolah: 'nama_kepala_sekolah',
};

const ARSIP_NUMBER_COLS = new Set(['poin_pelanggaran', 'total_poin']);

export async function updateArsipSanksi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID arsip sanksi diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB
      .prepare('SELECT id, raw_json FROM arsip_sanksi WHERE id = ?')
      .bind(id)
      .first<any>();
    if (!existing) return error('Arsip sanksi tidak ditemukan', 404, corsHeaders);

    const body: any = await request.json();
    const setClauses: string[] = [];
    const params: (string | number | null)[] = [];

    for (const [key, col] of Object.entries(ARSIP_COLUMN)) {
      if (body[key] === undefined) continue;
      setClauses.push(`${col} = ?`);
      params.push(ARSIP_NUMBER_COLS.has(col) ? Number(body[key]) : String(body[key]));
    }

    if (setClauses.length === 0) return error('Tidak ada field yang diupdate', 400, corsHeaders);

    let merged: any = {};
    try {
      merged = existing.raw_json ? JSON.parse(existing.raw_json) : {};
    } catch {
      merged = {};
    }
    setClauses.push('raw_json = ?');
    params.push(JSON.stringify({ ...merged, ...body }));

    params.push(id);
    await env.DB
      .prepare(`UPDATE arsip_sanksi SET ${setClauses.join(', ')} WHERE id = ?`)
      .bind(...params)
      .run();

    return json({ ok: true, id, message: 'Arsip sanksi berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateArsipSanksi] error:', err);
    return error(`Gagal memperbarui arsip sanksi: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/sanksi/arsip/:id — Hapus arsip surat sanksi ─────────────────
export async function deleteArsipSanksi(
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null,
  id?: string
): Promise<Response> {
  if (!id) return error('ID arsip sanksi diperlukan', 400, corsHeaders);
  try {
    const existing = await env.DB.prepare('SELECT id FROM arsip_sanksi WHERE id = ?').bind(id).first();
    if (!existing) return error('Arsip sanksi tidak ditemukan', 404, corsHeaders);

    await env.DB.prepare('DELETE FROM arsip_sanksi WHERE id = ?').bind(id).run();
    return json({ ok: true, id, deleted: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteArsipSanksi] error:', err);
    return error(`Gagal menghapus arsip sanksi: ${err.message}`, 500, corsHeaders);
  }
}
