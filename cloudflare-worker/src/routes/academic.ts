/**
 * routes/academic.ts
 * Endpoints untuk academic_years, classrooms, classroom_members, dan halaqah_groups
 *
 * GET    /api/classrooms                — list rombel kelas
 * POST   /api/classrooms                — buat/timpa rombel
 * GET    /api/classrooms/:id            — detail kelas
 * PATCH  /api/classrooms/:id            — ubah sebagian
 * DELETE /api/classrooms/:id            — soft delete
 * POST   /api/classrooms/ops            — beberapa perubahan dalam satu transaksi D1
 * GET    /api/classrooms/:id/members    — santri di dalam kelas
 *
 * GET    /api/classroom-members         — semua keanggotaan (filter year/institution/status)
 * POST   /api/classroom-members         — tambah/timpa keanggotaan
 * PATCH  /api/classroom-members/:id     — ubah status kepindahan, dll
 *
 * GET    /api/academic-years            — daftar tahun ajaran
 * POST   /api/academic-years            — buat/timpa tahun ajaran
 * PATCH  /api/academic-years/:id        — ubah (mis. setActive)
 * DELETE /api/academic-years/:id        — hapus
 *
 * GET    /api/halaqah                   — list kelompok halaqah
 * GET    /api/halaqah/:id               — detail halaqah
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isStaffRole } from '../rbac';
import { normNama } from './tahfizh-keaktifan';

/** Mutasi data akademik hanya untuk guru/admin — sama seperti jalur diniyah. */
async function bolehMenulisAkademik(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<Response | null> {
  if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  const caller = await resolveUserRole(env, user);
  if (!isStaffRole(caller.role, caller.position)) {
    return error('Hanya guru atau admin yang dapat mengubah data kelas.', 403, corsHeaders);
  }
  return null;
}

const newId = () => crypto.randomUUID();

const str = (v: unknown): string => (v === null || v === undefined ? '' : String(v));
const num = (v: unknown, dflt: number): number => {
  const n = Number(v);
  return Number.isFinite(n) ? n : dflt;
}
const boolInt = (v: unknown): number => (v === true || v === 1 || v === '1' || v === 'true' ? 1 : 0);

/** Kolom yang boleh ditulis klien — nama kolom lain diabaikan. */
const CLASSROOM_COLUMN: Record<string, string> = {
  name: 'name',
  level: 'level',
  institutionId: 'institution_id',
  academicYearId: 'academic_year_id',
  capacity: 'capacity',
  teacherId: 'teacher_id',
  teacherName: 'teacher_name',
  isDeleted: 'is_deleted',
  createdAt: 'created_at',
};

const MEMBER_COLUMN: Record<string, string> = {
  classroomId: 'classroom_id',
  studentId: 'student_id',
  studentName: 'student_name',
  academicYearId: 'academic_year_id',
  mutationStatus: 'mutation_status',
  joinedAt: 'joined_at',
  exitedAt: 'exited_at',
};

const YEAR_COLUMN: Record<string, string> = {
  name: 'name',
  isActive: 'is_active',
};

function memberRow(m: any) {
  return {
    id: m.id,
    classroomId: m.classroom_id,
    studentId: m.student_id,
    studentName: m.student_name,
    academicYearId: m.academic_year_id,
    mutationStatus: m.mutation_status,
    joinedAt: m.joined_at,
    exitedAt: m.exited_at,
  };
}

function yearRow(y: any) {
  return { id: y.id, name: y.name, isActive: y.is_active === 1 };
}

/** Nyatakan satu rombel sebagai statement UPSERT (dipakai sendiri dan di dalam batch). */
function upsertKelasStatement(env: Env, item: any, existingId?: string) {
  const id = str(item?.id || existingId) || newId();
  return env.DB.prepare(`
    INSERT INTO classrooms (
      id, name, level, institution_id, academic_year_id, capacity,
      teacher_id, teacher_name, is_deleted, raw_json, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      level = excluded.level,
      institution_id = excluded.institution_id,
      academic_year_id = excluded.academic_year_id,
      capacity = excluded.capacity,
      teacher_id = excluded.teacher_id,
      teacher_name = excluded.teacher_name,
      is_deleted = excluded.is_deleted,
      raw_json = excluded.raw_json
  `).bind(
    id,
    str(item?.name),
    str(item?.level),
    str(item?.institutionId),
    str(item?.academicYearId),
    num(item?.capacity, 30),
    str(item?.teacherId),
    str(item?.teacherName),
    boolInt(item?.isDeleted),
    JSON.stringify(item ?? {}),
    str(item?.createdAt) || new Date().toISOString()
  );
}

function upsertMemberStatement(env: Env, item: any, existingId?: string) {
  const id = str(item?.id || existingId) || newId();
  return env.DB.prepare(`
    INSERT INTO classroom_members (
      id, classroom_id, student_id, student_name, academic_year_id,
      mutation_status, joined_at, exited_at, raw_json
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      classroom_id = excluded.classroom_id,
      student_id = excluded.student_id,
      student_name = excluded.student_name,
      academic_year_id = excluded.academic_year_id,
      mutation_status = excluded.mutation_status,
      joined_at = excluded.joined_at,
      exited_at = excluded.exited_at,
      raw_json = excluded.raw_json
  `).bind(
    id,
    str(item?.classroomId),
    str(item?.studentId),
    str(item?.studentName),
    str(item?.academicYearId),
    str(item?.mutationStatus) || 'Aktif',
    str(item?.joinedAt) || new Date().toISOString(),
    item?.exitedAt === undefined || item?.exitedAt === null ? null : str(item.exitedAt),
    JSON.stringify(item ?? {})
  );
}

function upsertYearStatement(env: Env, item: any) {
  return env.DB.prepare(`
    INSERT INTO academic_years (id, name, is_active)
    VALUES (?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      name = excluded.name,
      is_active = excluded.is_active,
      updated_at = datetime('now')
  `).bind(str(item?.id), str(item?.name), boolInt(item?.isActive));
}

/** Bangun statement UPDATE dari patch; hanya kolom whitelisted yang dipakai. */
function patchStatement(
  env: Env,
  table: string,
  columnMap: Record<string, string>,
  id: string,
  patch: any
) {
  const sets: string[] = [];
  const values: (string | number | null)[] = [];

  for (const [key, col] of Object.entries(columnMap)) {
    if (!patch || !(key in patch)) continue;
    const raw = patch[key];
    let value: string | number | null;
    if (col === 'is_deleted') value = boolInt(raw);
    else if (col === 'capacity') value = num(raw, 30);
    else if (raw === null || raw === undefined) value = null;
    else if (col === 'mutation_status' || col === 'exited_at') value = String(raw);
    else value = String(raw);
    sets.push(`${col} = ?`);
    values.push(value);
  }

  if (table === 'academic_years' || table === 'halaqah_groups') {
    sets.push(`updated_at = datetime('now')`);
  }
  if (sets.length === 0) return null;
  values.push(id);
  return env.DB.prepare(`UPDATE ${table} SET ${sets.join(', ')} WHERE id = ?`).bind(...values);
}

// ── GET /api/classrooms ─────────────────────────────────────────────────────
export async function listClassrooms(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const institution = url.searchParams.get('institution')?.trim();
  const level = url.searchParams.get('level')?.trim();
  const year = url.searchParams.get('year')?.trim();

  let query = 'SELECT * FROM classrooms WHERE is_deleted = 0';
  const params: any[] = [];

  if (institution) {
    query += ' AND LOWER(institution_id) = LOWER(?)';
    params.push(institution);
  }
  if (level) {
    query += ' AND level = ?';
    params.push(level);
  }
  if (year) {
    query += ' AND academic_year_id = ?';
    params.push(year);
  }

  query += ' ORDER BY level ASC, name ASC';

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map((row: any) => ({
      id: row.id,
      name: row.name,
      level: row.level,
      institutionId: row.institution_id,
      academicYearId: row.academic_year_id,
      capacity: row.capacity,
      teacherId: row.teacher_id,
      teacherName: row.teacher_name,
      createdAt: row.created_at,
    }));

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listClassrooms] error:', err);
    return error(`Gagal mengambil data kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/classrooms/:id ─────────────────────────────────────────────────
export async function getClassroom(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string,
  action?: string | null
): Promise<Response> {
  try {
    if (action === 'members') {
      const { results } = await env.DB.prepare(
        'SELECT * FROM classroom_members WHERE classroom_id = ? ORDER BY student_name ASC'
      ).bind(id).all();

      const members = (results || []).map((m: any) => ({
        id: m.id,
        classroomId: m.classroom_id,
        studentId: m.student_id,
        studentName: m.student_name,
        academicYearId: m.academic_year_id,
        mutationStatus: m.mutation_status,
        joinedAt: m.joined_at,
        exitedAt: m.exited_at,
      }));

      return json({ ok: true, total: members.length, data: members }, 200, corsHeaders);
    }

    const row = await env.DB.prepare('SELECT * FROM classrooms WHERE id = ?').bind(id).first();
    if (!row) {
      return error('Kelas tidak ditemukan', 404, corsHeaders);
    }

    const { results: members } = await env.DB.prepare(
      'SELECT * FROM classroom_members WHERE classroom_id = ? ORDER BY student_name ASC'
    ).bind(id).all();

    return json({
      ok: true,
      data: {
        id: row.id,
        name: row.name,
        level: row.level,
        institutionId: row.institution_id,
        academicYearId: row.academic_year_id,
        capacity: row.capacity,
        teacherId: row.teacher_id,
        teacherName: row.teacher_name,
        createdAt: row.created_at,
        memberCount: members ? members.length : 0,
        members: members || [],
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getClassroom] error:', err);
    return error(`Gagal mengambil detail kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/halaqah ────────────────────────────────────────────────────────
export async function listHalaqah(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const lembaga = url.searchParams.get('lembaga')?.trim();
  const guru = url.searchParams.get('guru')?.trim();

  let query = 'SELECT * FROM halaqah_groups WHERE 1=1';
  const params: any[] = [];

  if (lembaga) {
    query += ' AND LOWER(lembaga) = LOWER(?)';
    params.push(lembaga);
  }
  if (guru) {
    query += ' AND (LOWER(guru_halaqah) LIKE ? OR LOWER(teacher) LIKE ?)';
    params.push(`%${guru.toLowerCase()}%`, `%${guru.toLowerCase()}%`);
  }

  query += ' ORDER BY name ASC';

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map((h: any) => ({
      id: h.id,
      name: h.name,
      code: h.code,
      lembaga: h.lembaga,
      guruHalaqah: h.guru_halaqah,
      teacher: h.teacher,
      createdAt: h.created_at,
      updatedAt: h.updated_at,
    }));

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listHalaqah] error:', err);
    return error(`Gagal mengambil data halaqah: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/halaqah/:id ────────────────────────────────────────────────────
export async function getHalaqah(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const row = await env.DB.prepare('SELECT * FROM halaqah_groups WHERE id = ?').bind(id).first();
    if (!row) {
      return error('Kelompok halaqah tidak ditemukan', 404, corsHeaders);
    }

    return json({
      ok: true,
      data: {
        id: row.id,
        name: row.name,
        code: row.code,
        lembaga: row.lembaga,
        guruHalaqah: row.guru_halaqah,
        teacher: row.teacher,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[getHalaqah] error:', err);
    return error(`Gagal mengambil detail halaqah: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/classrooms ────────────────────────────────────────────────────
export async function createClassroom(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const body: any = await request.json().catch(() => null);
  if (!body || !str(body.name)) return error('Nama kelas wajib diisi', 400, corsHeaders);

  try {
    await upsertKelasStatement(env, body).run();
    return json({ ok: true, id: str(body.id), message: 'Kelas tersimpan di Cloudflare D1' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[createClassroom] error:', err);
    return error(`Gagal menyimpan kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/classrooms/:id ───────────────────────────────────────────────
export async function updateClassroom(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const patch: any = await request.json().catch(() => null);
  if (!patch) return error('Payload tidak valid', 400, corsHeaders);

  try {
    const stmt = patchStatement(env, 'classrooms', CLASSROOM_COLUMN, id, patch);
    if (!stmt) return json({ ok: true, message: 'Tidak ada perubahan' }, 200, corsHeaders);
    await stmt.run();
    return json({ ok: true, id, message: 'Kelas diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateClassroom] error:', err);
    return error(`Gagal memperbarui kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── DELETE /api/classrooms/:id ──────────────────────────────────────────────
export async function deleteClassroom(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  try {
    await env.DB.prepare('UPDATE classrooms SET is_deleted = 1 WHERE id = ?').bind(id).run();
    return json({ ok: true, id, message: 'Kelas diarsipkan' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteClassroom] error:', err);
    return error(`Gagal menghapus kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/classrooms/ops ────────────────────────────────────────────────
/**
 * Beberapa perubahan kelas/keanggotaan dalam satu transaksi D1.
 * Dipakai halaman rombel untuk pola "tutup anggota lama + buka anggota baru",
 * yang sebelumnya dijalankan sebagai multi-path update di RTDB.
 *
 * body: { ops: [
 *   { type: 'classroom',       classroom },
 *   { type: 'classroomPatch',  id, patch },
 *   { type: 'classroomDelete', id },
 *   { type: 'member',          member },
 *   { type: 'memberPatch',     id, patch },
 *   { type: 'year',            year },
 *   { type: 'yearPatch',       id, patch },
 *   { type: 'yearDelete',      id }
 * ] }
 */
export async function classroomOps(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const body: any = await request.json().catch(() => null);
  const ops = Array.isArray(body?.ops) ? body.ops : null;
  if (!ops) return error('Payload tidak valid: ops wajib array', 400, corsHeaders);

  const generatedIds: string[] = [];
  const statements: D1PreparedStatement[] = [];

  try {
    for (const op of ops) {
      const type = str(op?.type);

      if (type === 'classroom') {
        statements.push(upsertKelasStatement(env, op?.classroom ?? {}));
        continue;
      }
      if (type === 'classroomPatch') {
        const stmt = patchStatement(env, 'classrooms', CLASSROOM_COLUMN, str(op?.id), op?.patch);
        if (stmt) statements.push(stmt);
        continue;
      }
      if (type === 'classroomDelete') {
        statements.push(env.DB.prepare('UPDATE classrooms SET is_deleted = 1 WHERE id = ?').bind(str(op?.id)));
        continue;
      }
      if (type === 'member') {
        const item = op?.member ?? {};
        const memberId = str(item.id) || newId();
        generatedIds.push(memberId);
        statements.push(upsertMemberStatement(env, { ...item, id: memberId }));
        continue;
      }
      if (type === 'memberPatch') {
        const stmt = patchStatement(env, 'classroom_members', MEMBER_COLUMN, str(op?.id), op?.patch);
        if (stmt) statements.push(stmt);
        continue;
      }
      if (type === 'year') {
        const item = op?.year ?? {};
        const yearId = str(item.id) || newId();
        statements.push(upsertYearStatement(env, { ...item, id: yearId }));
        continue;
      }
      if (type === 'yearPatch') {
        const stmt = patchStatement(env, 'academic_years', YEAR_COLUMN, str(op?.id), op?.patch);
        if (stmt) statements.push(stmt);
        continue;
      }
      if (type === 'yearDelete') {
        statements.push(env.DB.prepare('DELETE FROM academic_years WHERE id = ?').bind(str(op?.id)));
        continue;
      }
      return error(`Jenis operasi tidak dikenal: ${type}`, 400, corsHeaders);
    }

    if (statements.length > 0) await env.DB.batch(statements);
    return json({ ok: true, count: statements.length, ids: generatedIds }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[classroomOps] error:', err);
    return error(`Gagal menyimpan perubahan kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── GET /api/classroom-members ──────────────────────────────────────────────
export async function listClassroomMembers(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user?: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const year = url.searchParams.get('year')?.trim();
  const classroomId = url.searchParams.get('classroom_id')?.trim();
  const status = url.searchParams.get('status')?.trim();

  let query = 'SELECT * FROM classroom_members WHERE 1=1';
  const params: any[] = [];

  if (year) { query += ' AND academic_year_id = ?'; params.push(year); }
  if (classroomId) { query += ' AND classroom_id = ?'; params.push(classroomId); }
  if (status && status !== 'all') { query += ' AND mutation_status = ?'; params.push(status); }
  query += ' ORDER BY student_name ASC';

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all();
    const data = (results || []).map(memberRow);
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listClassroomMembers] error:', err);
    return error(`Gagal mengambil data anggota kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── POST /api/classroom-members ─────────────────────────────────────────────
export async function upsertClassroomMember(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const body: any = await request.json().catch(() => null);
  if (!body || !str(body.studentId) || !str(body.classroomId)) {
    return error('studentId dan classroomId wajib diisi', 400, corsHeaders);
  }

  try {
    await upsertMemberStatement(env, body).run();
    return json({ ok: true, id: str(body.id), message: 'Keanggotaan kelas tersimpan' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[upsertClassroomMember] error:', err);
    return error(`Gagal menyimpan anggota kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── PATCH /api/classroom-members/:id ────────────────────────────────────────
export async function updateClassroomMember(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const patch: any = await request.json().catch(() => null);
  if (!patch) return error('Payload tidak valid', 400, corsHeaders);

  try {
    const stmt = patchStatement(env, 'classroom_members', MEMBER_COLUMN, id, patch);
    if (!stmt) return json({ ok: true, message: 'Tidak ada perubahan' }, 200, corsHeaders);
    await stmt.run();
    return json({ ok: true, id, message: 'Keanggotaan kelas diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateClassroomMember] error:', err);
    return error(`Gagal memperbarui anggota kelas: ${err.message}`, 500, corsHeaders);
  }
}

// ── /api/academic-years ─────────────────────────────────────────────────────
export async function listAcademicYears(
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  try {
    const { results } = await env.DB.prepare('SELECT * FROM academic_years ORDER BY id ASC').all();
    const data = (results || []).map(yearRow);
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listAcademicYears] error:', err);
    return error(`Gagal mengambil tahun ajaran: ${err.message}`, 500, corsHeaders);
  }
}

export async function upsertAcademicYear(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const body: any = await request.json().catch(() => null);
  if (!body || !str(body.id) || !str(body.name)) {
    return error('id dan name wajib diisi', 400, corsHeaders);
  }

  try {
    await upsertYearStatement(env, body).run();
    return json({ ok: true, id: str(body.id), message: 'Tahun ajaran tersimpan' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[upsertAcademicYear] error:', err);
    return error(`Gagal menyimpan tahun ajaran: ${err.message}`, 500, corsHeaders);
  }
}

export async function updateAcademicYear(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const patch: any = await request.json().catch(() => null);
  if (!patch) return error('Payload tidak valid', 400, corsHeaders);

  try {
    const stmt = patchStatement(env, 'academic_years', YEAR_COLUMN, id, patch);
    if (!stmt) return json({ ok: true, message: 'Tidak ada perubahan' }, 200, corsHeaders);
    await stmt.run();
    return json({ ok: true, id, message: 'Tahun ajaran diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateAcademicYear] error:', err);
    return error(`Gagal memperbarui tahun ajaran: ${err.message}`, 500, corsHeaders);
  }
}

export async function deleteAcademicYear(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  try {
    await env.DB.prepare('DELETE FROM academic_years WHERE id = ?').bind(id).run();
    return json({ ok: true, id, message: 'Tahun ajaran dihapus' }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteAcademicYear] error:', err);
    return error(`Gagal menghapus tahun ajaran: ${err.message}`, 500, corsHeaders);
  }
}

// ── Halaqah: registry kelompok (D1 `halaqah_groups`) ────────────────────────
// Kelompok halaqah di UI diturunkan dari field santri (namaHalaqah/guruHalaqah),
// sedangkan tabel ini adalah registry resmi nama kelompok + pembimbingnya.
const HALAQAH_COLUMN: Record<string, string> = {
  name: 'name',
  code: 'code',
  lembaga: 'lembaga',
  guruHalaqah: 'guru_halaqah',
  teacher: 'teacher',
  createdAt: 'created_at',
};

function halaqahRow(h: any) {
  return {
    id: h.id,
    name: h.name,
    code: h.code,
    lembaga: h.lembaga,
    guruHalaqah: h.guru_halaqah,
    teacher: h.teacher,
    createdAt: h.created_at,
    updatedAt: h.updated_at,
  };
}

// ── Tautan guru <-> halaqah (D1 `guru_halaqah`) ─────────────────────────────
// Registry halaqah menyimpan TEKS guru, sedangkan laporan keaktifan membaca
// tabel tautan ini. Selama keduanya terpisah, menata halaqah di manajemen tidak
// pernah mengubah laporan — dan teks lama dari HR bisa "memiliki" grup yang
// bukan bagiannya. Nama yang tidak dikenal atau ambigu TIDAK boleh dipaksa menaut.
interface TautanGuru {
  status: 'taut' | 'lepas' | 'tak_dikenal' | 'ambigu' | 'tanpa_teks';
  staff_id: string | null;
  nama: string | null;
  catatan: string;
}

interface ReferensiNama {
  staf: { id: string; nama: string }[];
  alias: { alias_norm: string; staff_id: string }[];
}

async function muatReferensiNama(db: D1Database): Promise<ReferensiNama> {
  const [staf, alias] = await Promise.all([
    db.prepare("SELECT id, name AS nama FROM authorized_staff WHERE COALESCE(status,'') NOT IN ('nonaktif','keluar')").all<Record<string, string>>(),
    db.prepare('SELECT alias_norm, staff_id FROM guru_nama_alias').all<Record<string, string>>(),
  ]);
  return {
    staf: (staf.results || []) as { id: string; nama: string }[],
    alias: (alias.results || []) as { alias_norm: string; staff_id: string }[],
  };
}

function cariStaff(ref: ReferensiNama, teks: string): { id: string; nama: string }[] {
  const kunci = teks.trim().toLowerCase();
  const norm = normNama(kunci);
  if (!kunci || kunci === '-') return [];

  const namaOlehId = new Map(ref.staf.map(s => [s.id, s.nama]));
  const ketemu = new Map<string, string>();
  for (const s of ref.staf) {
    if (s.nama.trim().toLowerCase() === kunci || normNama(s.nama) === norm) ketemu.set(s.id, s.nama);
  }
  for (const a of ref.alias) {
    if (a.alias_norm === kunci || normNama(a.alias_norm) === norm) {
      ketemu.set(a.staff_id, namaOlehId.get(a.staff_id) || a.alias_norm);
    }
  }
  return [...ketemu].map(([id, nama]) => ({ id, nama }));
}

/** Samakan tautan aktif satu grup dengan teks guru yang baru disimpan.
 *  Satu grup boleh diampu lebih dari satu guru — registry menulis itu sebagai
 *  `"Muzalifah; Yusiana"`, jadi teks dipecah pada titik-koma lebih dulu. Koma
 *  BUKAN pemisah karena gelar ditulis dengan koma ("Dila Astriani Sari, S.Pd."). */
async function tautkanGuruHalaqah(db: D1Database, groupId: string, teks: string, lembaga: string | null): Promise<TautanGuru> {
  const bagian = teks.split(';').map(t => t.trim()).filter(t => t && t !== '-');
  if (bagian.length === 0) return { status: 'tanpa_teks', staff_id: null, nama: null, catatan: 'Teks guru kosong: tautan lama dibiarkan.' };

  const ref = await muatReferensiNama(db);
  const orang = new Map<string, string>();
  const bermasalah: string[] = [];
  let adaAmbigu = false;
  for (const b of bagian) {
    const kandidat = cariStaff(ref, b);
    if (kandidat.length === 1) orang.set(kandidat[0].id, kandidat[0].nama);
    else if (kandidat.length === 0) bermasalah.push(`"${b}" tidak ada di daftar staf aktif`);
    else {
      adaAmbigu = true;
      bermasalah.push(`"${b}" cocok ke ${kandidat.length} staf (${kandidat.map(k => k.nama).join(', ')})`);
    }
  }

  if (orang.size === 0) {
    const status = adaAmbigu ? 'ambigu' : 'tak_dikenal';
    const catatan = status === 'ambigu'
      ? `${bermasalah.join('; ')}. Pilih salah satu lewat tautan eksplisit, tidak bisa ditebak di sini — laporan keaktifan TIDAK ikut berubah.`
      : `${bermasalah.join('; ')}. Laporan keaktifan TIDAK ikut berubah; tambahkan stafnya atau betulkan ejaannya.`;
    return { status, staff_id: null, nama: null, catatan };
  }

  const idBaru = [...orang.keys()];
  const sekarang = await db
    .prepare("SELECT staff_id, sumber FROM guru_halaqah WHERE halaqah_group_id = ? AND status = 'aktif'")
    .bind(groupId).all<Record<string, string>>();
  const lama = (sekarang.results || []) as { staff_id: string; sumber: string }[];

  const pernyataan = new Date().toISOString();
  await db.batch([
    db.prepare(`UPDATE guru_halaqah SET status = 'selesai' WHERE halaqah_group_id = ? AND status = 'aktif' AND sumber = 'manual_admin' AND staff_id NOT IN (${idBaru.map(() => '?').join(',')})`)
      .bind(groupId, ...idBaru),
    ...idBaru.map(id => db.prepare(`
      INSERT INTO guru_halaqah (staff_id, halaqah_group_id, lembaga, sumber, status, tercatat_di, disahkan_oleh, disahkan_pada)
      VALUES (?, ?, ?, 'manual_admin', 'aktif', ?, 'manajemen-halaqah-ui', ?)
      ON CONFLICT(staff_id, halaqah_group_id) DO UPDATE SET
        status = 'aktif',
        lembaga = COALESCE(excluded.lembaga, guru_halaqah.lembaga),
        tercatat_di = excluded.tercatat_di
    `).bind(id, groupId, lembaga, teks.trim(), pernyataan)),
  ]);

  // Tautan beraudit (keputusan Kabid, auto_exact, typo_sah, hasil sinkron roster) tidak
  // pernah dipensiunkan oleh suntingan teks: menyalahkan guru lewat laporan adalah
  // tuduhan yang bisa dibantah, jadi keputusan tersirat harus tetap terlihat.
  const dipertahankan = lama.filter(l => l.sumber !== 'manual_admin' && !idBaru.includes(l.staff_id));
  const pindah = lama.filter(l => l.sumber === 'manual_admin' && !idBaru.includes(l.staff_id));
  const nama = idBaru.map(id => orang.get(id)!).join(' dan ');
  const catatan = [
    `Terhubung ke ${nama}.`,
    pindah.length ? `${pindah.length} pengampu lama ditandai selesai.` : '',
    dipertahankan.length ? `Tautan lama (${dipertahankan.map(l => l.sumber).join(', ')}) DIPERTAHANKAN karena tidak dibuat dari layar ini — laporkan ke Kabid bila grup ini memang pindah pengampu.` : '',
    bermasalah.length ? `Belum tertaut: ${bermasalah.join('; ')}.` : '',
  ].filter(Boolean).join(' ');

  return { status: 'taut', staff_id: idBaru[0], nama: orang.get(idBaru[0])!, catatan };
}

export async function upsertHalaqah(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const body: any = await request.json().catch(() => null);
  const name = str(body?.name).trim();
  if (!name) return error('Nama kelompok halaqah wajib diisi', 400, corsHeaders);

  const id = str(body?.id) || newId();
  const now = new Date().toISOString();
  const created = str(body?.createdAt) || now;

  try {
    await env.DB.prepare(`
      INSERT INTO halaqah_groups (id, name, code, lembaga, guru_halaqah, teacher, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = COALESCE(excluded.name, halaqah_groups.name),
        code = COALESCE(excluded.code, halaqah_groups.code),
        lembaga = COALESCE(excluded.lembaga, halaqah_groups.lembaga),
        guru_halaqah = COALESCE(excluded.guru_halaqah, halaqah_groups.guru_halaqah),
        teacher = COALESCE(excluded.teacher, halaqah_groups.teacher),
        updated_at = excluded.updated_at
    `).bind(
      id,
      name,
      str(body?.code) || name,
      str(body?.lembaga) || null,
      str(body?.guruHalaqah) || str(body?.teacher) || null,
      str(body?.teacher) || str(body?.guruHalaqah) || null,
      created,
      now
    ).run();

    const row = await env.DB.prepare('SELECT * FROM halaqah_groups WHERE id = ?').bind(id).first();
    const teksGuru = str(body?.teacher) || str(body?.guruHalaqah);
    const tautan = teksGuru
      ? await tautkanGuruHalaqah(env.DB, id, teksGuru, (row as any)?.lembaga || str(body?.lembaga) || null)
      : null;
    return json({ ok: true, data: { ...halaqahRow(row), tautan }, id }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[upsertHalaqah] error:', err);
    return error(`Gagal menyimpan kelompok halaqah: ${err.message}`, 500, corsHeaders);
  }
}

export async function updateHalaqah(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  const patch = await request.json().catch(() => null);
  if (!patch) return error('Payload tidak valid', 400, corsHeaders);

  try {
    const stmt = patchStatement(env, 'halaqah_groups', HALAQAH_COLUMN, id, patch);
    if (!stmt) return json({ ok: true, data: { id, message: 'Tidak ada perubahan', tautan: null } }, 200, corsHeaders);
    await stmt.run();
    const row = await env.DB.prepare('SELECT * FROM halaqah_groups WHERE id = ?').bind(id).first();
    const teksGuru = str((patch as any)?.teacher) || str((patch as any)?.guruHalaqah);
    const tautan = teksGuru
      ? await tautkanGuruHalaqah(env.DB, id, teksGuru, (row as any)?.lembaga || null)
      : null;
    return json({ ok: true, data: { id, message: 'Kelompok halaqah diperbarui', tautan } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[updateHalaqah] error:', err);
    return error(`Gagal memperbarui kelompok halaqah: ${err.message}`, 500, corsHeaders);
  }
}

export async function deleteHalaqah(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await bolehMenulisAkademik(env, user, corsHeaders);
  if (denied) return denied;

  try {
    // Tautan tidak ikut dihapus supaya riwayat laporan tetap bisa ditelusuri; cukup
    // ditandai selesai, dan itu mengembalikan `santriBinaan` guru ke hitungan benar.
    const sebelum = await env.DB
      .prepare("SELECT COUNT(*) AS n FROM guru_halaqah WHERE halaqah_group_id = ? AND status = 'aktif'")
      .bind(id).first<{ n: number }>();
    await env.DB.batch([
      env.DB.prepare("UPDATE guru_halaqah SET status = 'selesai' WHERE halaqah_group_id = ? AND status = 'aktif'").bind(id),
      env.DB.prepare('DELETE FROM halaqah_groups WHERE id = ?').bind(id),
    ]);
    return json({
      ok: true,
      data: {
        id,
        message: 'Kelompok halaqah dihapus',
        tautan: { status: 'lepas' as const, staff_id: null, nama: null,
          catatan: `${sebelum?.n || 0} tautan guru ditandai selesai.` },
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteHalaqah] error:', err);
    return error(`Gagal menghapus kelompok halaqah: ${err.message}`, 500, corsHeaders);
  }
}
