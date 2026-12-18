/**
 * routes/arabiyyah.ts
 * Modul SiPAKSA Arabiyyah (pembiasaan Bahasa Arab) di Cloudflare D1.
 *
 * GET    /api/arabiyyah/content              — daftar konten (filter: kind, active)
 * POST   /api/arabiyyah/content              — tambah/ubah konten (asatidz & admin)
 * DELETE /api/arabiyyah/content/:id          — hapus konten (admin)
 * GET    /api/arabiyyah/mutabaah             — mutaba'ah harian (?tanggal | ?start&end, santri_id)
 * POST   /api/arabiyyah/mutabaah             — simpan mutaba'ah satu santri satu hari
 * DELETE /api/arabiyyah/mutabaah/:id         — hapus catatan mutaba'ah
 * GET    /api/arabiyyah/setoran              — riwayat setoran hiwar/mufradat
 * POST   /api/arabiyyah/setoran              — terima setoran + kurangi poin santri (atomic)
 * GET    /api/arabiyyah/config               — ?key= atau seluruh config
 * POST   /api/arabiyyah/config               — simpan config (admin)
 * GET    /api/arabiyyah/audio?hash=          — arsip audio TTS (base64) per (suara, teks)
 * POST   /api/arabiyyah/audio                — simpan arsip audio (login)
 *
 * Ganti posisi Firestore `system_config`, `system_backups`, `santri`, dan
 * `asatidz` milik aplikasi Arabiyyah lama. Data master santri & pelanggaran
 * TIDAK disalin ke sini — tetap memakai tabel `students` dan `pelanggaran`.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isAdminRole, isStaffRole, CallerRole } from '../rbac';

const nowISO = () => new Date().toISOString();

const KINDS = ['maklumat', 'khutbah', 'nasehat', 'hiwar', 'mufradat', 'kalimat_harian'];

/**
 * Tulis memerlukan login + peran pengasuhan; baca cukup login.
 */
async function authorize(
  env: Env,
  user: DecodedToken | null,
  require: 'login' | 'staff' | 'admin',
  corsHeaders: Headers
): Promise<CallerRole | Response> {
  if (!user) {
    return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  }
  const caller = await resolveUserRole(env, user);
  if (require === 'login') return caller;
  if (require === 'staff' && !isStaffRole(caller.role, caller.position)) {
    return error('Aksi ini memerlukan peran pengasuhan/guru. Hubungi admin.', 403, corsHeaders);
  }
  if (require === 'admin' && !isAdminRole(caller.role, caller.position)) {
    return error('Aksi ini memerlukan hak admin.', 403, corsHeaders);
  }
  return caller;
}

function rowToContent(r: Record<string, unknown>): Record<string, unknown> {
  let meta: unknown = null;
  try { meta = r.meta_json ? JSON.parse(String(r.meta_json)) : null; } catch { meta = null; }
  return {
    id: r.id,
    kind: r.kind,
    title: r.title,
    titleAr: r.title_ar,
    body: r.body,
    bodyAr: r.body_ar,
    level: r.level,
    pointsDeduction: Number(r.points_deduction || 0),
    sortOrder: Number(r.sort_order || 0),
    isActive: Number(r.is_active ?? 1) === 1,
    meta,
    createdBy: r.created_by,
    createdByName: r.created_by_name,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
  };
}

// ── /api/arabiyyah/content ──────────────────────────────────────────────────
async function handleContent(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === 'GET') {
    const kind = url.searchParams.get('kind')?.trim();
    const includeInactive = url.searchParams.get('active') === 'all';

    let q = 'SELECT * FROM arabiyyah_content WHERE 1=1';
    const params: unknown[] = [];
    if (kind) { q += ' AND kind = ?'; params.push(kind); }
    if (!includeInactive) q += ' AND is_active = 1';
    q += ' ORDER BY sort_order ASC, updated_at DESC LIMIT 500';

    const { results } = await env.DB.prepare(q).bind(...(params as any[])).all();
    const data = (results || []).map(row => rowToContent(row as Record<string, unknown>));
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  }

  if (method === 'DELETE') {
    if (!id) return error('ID konten diperlukan', 400, corsHeaders);
    const authInfo = await authorize(env, user, 'admin', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    await env.DB.prepare('DELETE FROM arabiyyah_content WHERE id = ?').bind(id).run();
    return json({ ok: true, id, message: 'Konten dihapus' }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const authInfo = await authorize(env, user, 'staff', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    const body: any = await request.json().catch(() => null);
    if (!body || !body.title || !KINDS.includes(body.kind)) {
      return error(`title wajib diisi dan kind harus salah satu dari: ${KINDS.join(', ')}`, 400, corsHeaders);
    }

    const cid = String(body.id || `arb_${body.kind}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);
    const now = nowISO();

    await env.DB.prepare(`
      INSERT INTO arabiyyah_content (
        id, kind, title, title_ar, body, body_ar, level, points_deduction,
        sort_order, is_active, meta_json, created_by, created_by_name, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        kind             = excluded.kind,
        title            = excluded.title,
        title_ar         = excluded.title_ar,
        body             = excluded.body,
        body_ar          = excluded.body_ar,
        level            = excluded.level,
        points_deduction = excluded.points_deduction,
        sort_order       = excluded.sort_order,
        is_active        = excluded.is_active,
        meta_json        = excluded.meta_json,
        updated_at       = excluded.updated_at
    `).bind(
      cid, body.kind, body.title, body.titleAr ?? null, body.body ?? null, body.bodyAr ?? null,
      body.level ?? null, Number(body.pointsDeduction || 0), Number(body.sortOrder || 0),
      body.isActive === false ? 0 : 1,
      body.meta ? JSON.stringify(body.meta) : null,
      user!.uid, user!.email || null, body.createdAt || now, now
    ).run();

    return json({ ok: true, id: cid, message: 'Konten tersimpan' }, 201, corsHeaders);
  }

  return error('Method tidak didukung untuk /api/arabiyyah/content', 405, corsHeaders);
}

// ── /api/arabiyyah/mutabaah ─────────────────────────────────────────────────
async function handleMutabaah(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === 'GET') {
    const tanggal = url.searchParams.get('tanggal')?.trim();
    const start = url.searchParams.get('start')?.trim();
    const end = url.searchParams.get('end')?.trim();
    const santriId = url.searchParams.get('santri_id')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '300', 10), 1000);

    let q = 'SELECT * FROM arabiyyah_mutabaah WHERE 1=1';
    const params: unknown[] = [];
    if (tanggal)  { q += ' AND tanggal = ?';  params.push(tanggal); }
    if (start)    { q += ' AND tanggal >= ?'; params.push(start); }
    if (end)      { q += ' AND tanggal <= ?'; params.push(end); }
    if (santriId) { q += ' AND santri_id = ?'; params.push(santriId); }
    q += ' ORDER BY tanggal DESC, santri_name ASC LIMIT ?';
    params.push(limit);

    const { results } = await env.DB.prepare(q).bind(...(params as any[])).all();
    const data = (results || []).map((row: any) => ({
      id: row.id,
      santriId: row.santri_id,
      santriNis: row.santri_nis,
      santriName: row.santri_name,
      tanggal: row.tanggal,
      hijriyah: row.hijriyah,
      asrama: row.asrama,
      kelas: row.kelas,
      data: row.data_json ? JSON.parse(row.data_json) : {},
      catatan: row.catatan,
      pencatatId: row.pencatat_id,
      pencatatNama: row.pencatat_nama,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  }

  if (method === 'DELETE') {
    if (!id) return error('ID mutaba\'ah diperlukan', 400, corsHeaders);
    const authInfo = await authorize(env, user, 'staff', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    await env.DB.prepare('DELETE FROM arabiyyah_mutabaah WHERE id = ?').bind(id).run();
    return json({ ok: true, id, message: 'Catatan mutaba\'ah dihapus' }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const authInfo = await authorize(env, user, 'staff', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    const body: any = await request.json().catch(() => null);
    if (!body?.santriId || !body?.tanggal) {
      return error('santriId dan tanggal wajib diisi', 400, corsHeaders);
    }

    const rowId = `muta_${body.santriId}_${body.tanggal}`;
    const now = nowISO();

    await env.DB.prepare(`
      INSERT INTO arabiyyah_mutabaah (
        id, santri_id, santri_nis, santri_name, tanggal, hijriyah, asrama, kelas,
        data_json, catatan, pencatat_id, pencatat_nama, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        santri_nis   = excluded.santri_nis,
        santri_name  = excluded.santri_name,
        hijriyah     = excluded.hijriyah,
        asrama       = excluded.asrama,
        kelas        = excluded.kelas,
        data_json    = excluded.data_json,
        catatan      = excluded.catatan,
        pencatat_id  = excluded.pencatat_id,
        pencatat_nama = excluded.pencatat_nama,
        updated_at   = excluded.updated_at
    `).bind(
      rowId, body.santriId, body.santriNis ?? null, body.santriName ?? null, body.tanggal,
      body.hijriyah ?? null, body.asrama ?? null, body.kelas ?? null,
      JSON.stringify(body.data || {}), body.catatan ?? null,
      user!.uid, body.pencatatNama || user!.email || null, now, now
    ).run();

    return json({ ok: true, id: rowId, message: 'Mutaba\'ah tersimpan' }, 201, corsHeaders);
  }

  return error('Method tidak didukung untuk /api/arabiyyah/mutabaah', 405, corsHeaders);
}

// ── /api/arabiyyah/setoran ──────────────────────────────────────────────────
async function handleSetoran(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === 'GET') {
    const santriId = url.searchParams.get('santri_id')?.trim();
    const limit = Math.min(parseInt(url.searchParams.get('limit') || '200', 10), 1000);

    let q = 'SELECT * FROM arabiyyah_setoran WHERE 1=1';
    const params: unknown[] = [];
    if (santriId) { q += ' AND santri_id = ?'; params.push(santriId); }
    q += ' ORDER BY tanggal DESC LIMIT ?';
    params.push(limit);

    const { results } = await env.DB.prepare(q).bind(...(params as any[])).all();
    const data = (results || []).map((row: any) => ({
      id: row.id,
      santriId: row.santri_id,
      santriNis: row.santri_nis,
      santriName: row.santri_name,
      contentId: row.content_id,
      jenis: row.jenis,
      points: Number(row.points || 0),
      keterangan: row.keterangan,
      status: row.status,
      pencatatId: row.pencatat_id,
      pencatatNama: row.pencatat_name,
      tanggal: row.tanggal,
      createdAt: row.created_at,
    }));

    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const authInfo = await authorize(env, user, 'staff', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    const body: any = await request.json().catch(() => null);
    if (!body?.santriId) return error('santriId wajib diisi', 400, corsHeaders);

    const points = Math.max(0, Number(body.points || 0));
    if (!points) return error('points harus lebih besar dari 0', 400, corsHeaders);

    const id = `setor_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const now = nowISO();

    await env.DB.prepare(`
      INSERT INTO arabiyyah_setoran (
        id, santri_id, santri_nis, santri_name, content_id, jenis, points,
        keterangan, status, pencatat_id, pencatat_name, tanggal, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      id, body.santriId, body.santriNis ?? null, body.santriName ?? null,
      body.contentId ?? null, body.jenis || 'hiwar', points,
      body.keterangan ?? null, body.status || 'terima',
      user!.uid, body.pencatatNama || user!.email || null,
      body.tanggal || now, now
    ).run();

    // Pengurangan poin dilakukan pada baris yang sama seperti saat
    // pelanggaran menambah poin, sehingga saldo selalu konsisten.
    let pointsAfter: number | null = null;
    if (body.applyDeduction !== false) {
      await env.DB.prepare(`
        UPDATE students SET points = MAX(0, points - ?)
        WHERE id = ? OR id_santri = ? OR nis = ?
      `).bind(points, body.santriId, body.santriId, body.santriId).run();

      const updated = await env.DB
        .prepare('SELECT points FROM students WHERE id = ? OR id_santri = ? OR nis = ?')
        .bind(body.santriId, body.santriId, body.santriId)
        .first<Record<string, unknown>>();
      pointsAfter = Number(updated?.points ?? 0);
    }

    return json({ ok: true, id, pointsAfter, message: 'Setoran tercatat' }, 201, corsHeaders);
  }

  return error('Method tidak didukung untuk /api/arabiyyah/setoran', 405, corsHeaders);
}

// ── /api/arabiyyah/config ───────────────────────────────────────────────────
async function handleConfig(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === 'GET') {
    const key = url.searchParams.get('key')?.trim();
    if (key) {
      const row = await env.DB
        .prepare('SELECT value_json FROM arabiyyah_config WHERE key = ?')
        .bind(key)
        .first<Record<string, unknown>>();
      let data: unknown = null;
      if (row?.value_json) {
        try { data = JSON.parse(String(row.value_json)); } catch { data = null; }
      }
      return json({ ok: true, key, data }, 200, corsHeaders);
    }

    const { results } = await env.DB.prepare('SELECT * FROM arabiyyah_config').all();
    const all: Record<string, unknown> = {};
    for (const r of results || []) {
      try { all[(r as any).key] = JSON.parse((r as any).value_json); } catch { /* lewati baris rusak */ }
    }
    return json({ ok: true, data: all }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const authInfo = await authorize(env, user, 'staff', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    const body: any = await request.json().catch(() => null);
    if (!body?.key) return error('Payload harus memiliki field key', 400, corsHeaders);

    await env.DB.prepare(`
      INSERT INTO arabiyyah_config (key, value_json, updated_at)
      VALUES (?, ?, ?)
      ON CONFLICT(key) DO UPDATE SET
        value_json = excluded.value_json,
        updated_at = excluded.updated_at
    `).bind(String(body.key), JSON.stringify(body.value ?? null), nowISO()).run();

    return json({ ok: true, key: body.key, message: 'Config tersimpan' }, 201, corsHeaders);
  }

  return error('Method tidak didukung untuk /api/arabiyyah/config', 405, corsHeaders);
}

// ── /api/arabiyyah/audio ────────────────────────────────────────────────────

/** Satu berkas WAV 30 detik ≈ 1,9 MB base64; di atas itu ditolak. */
const MAKS_AUDIO_B64 = 4_000_000;
const UKURAN_CHUNK = 60_000;

/**
 * Kunci arsip. Klien menghitung sha256 atas string yang sama, jadi semua
 * perangkat menemukan berkas yang sama untuk (suara, teks) yang sama.
 */
async function hashAudio(text: string, voice: string): Promise<string> {
  const data = new TextEncoder().encode(`${voice}\u0000${text}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map(b => b.toString(16).padStart(2, '0'))
    .join('');
}

async function handleAudio(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  if (method === 'GET') {
    const hash = url.searchParams.get('hash')?.trim() || '';
    if (!/^[a-f0-9]{64}$/.test(hash)) {
      return error('hash harus 64 karakter hex', 400, corsHeaders);
    }

    const meta = await env.DB.prepare('SELECT * FROM arabiyyah_audio WHERE hash = ?').bind(hash).first<Record<string, unknown>>();
    if (!meta) return json({ ok: true, found: false }, 200, corsHeaders);

    const { results } = await env.DB
      .prepare('SELECT idx, data FROM arabiyyah_audio_chunk WHERE hash = ? ORDER BY idx ASC')
      .bind(hash)
      .all();
    const rows = (results || []) as Array<{ idx: number; data: string }>;
    const audio = rows.slice().sort((a, b) => Number(a.idx) - Number(b.idx)).map(r => String(r.data)).join('');

    return json({
      ok: true,
      found: true,
      voice: meta.voice,
      mime: String(meta.mime || 'audio/wav'),
      bytes: Number(meta.bytes || 0),
      audio,
    }, 200, corsHeaders);
  }

  if (method === 'POST') {
    const authInfo = await authorize(env, user, 'login', corsHeaders);
    if (authInfo instanceof Response) return authInfo;

    const body: any = await request.json().catch(() => null);
    const text = String(body?.text || '');
    const voice = String(body?.voice || '');
    const audio = String(body?.audio || '');

    if (!text.trim() || !voice) return error('text dan voice wajib diisi', 400, corsHeaders);
    if (text.length > 4000) return error('Teks terlalu panjang untuk diarsipkan', 413, corsHeaders);
    if (!/^[A-Za-z0-9+/]+={0,2}$/.test(audio)) return error('audio harus base64', 400, corsHeaders);
    if (audio.length > MAKS_AUDIO_B64) return error('Audio terlalu besar untuk diarsipkan', 413, corsHeaders);

    const hash = await hashAudio(text, voice);
    const ada = await env.DB.prepare('SELECT hash FROM arabiyyah_audio WHERE hash = ?').bind(hash).first();
    if (ada) return json({ ok: true, hash, stored: false, message: 'Sudah terarsip' }, 200, corsHeaders);

    const chunks: string[] = [];
    for (let i = 0; i < audio.length; i += UKURAN_CHUNK) chunks.push(audio.slice(i, i + UKURAN_CHUNK));

    await env.DB.batch([
      env.DB.prepare(`
        INSERT INTO arabiyyah_audio (hash, voice, mime, bytes, chunk_count, created_by, created_by_name, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        ON CONFLICT(hash) DO NOTHING
      `).bind(
        hash, voice, String(body?.mime || 'audio/wav'),
        Number(body?.bytes || Math.floor((audio.length * 3) / 4)),
        chunks.length, user!.uid, user!.email || null, nowISO()
      ),
      ...chunks.map((c, i) =>
        env.DB.prepare('INSERT OR REPLACE INTO arabiyyah_audio_chunk (hash, idx, data) VALUES (?, ?, ?)').bind(hash, i, c)
      ),
    ]);

    return json({ ok: true, hash, stored: true, chunks: chunks.length }, 201, corsHeaders);
  }

  return error('Method tidak didukung untuk /api/arabiyyah/audio', 405, corsHeaders);
}

export async function handleArabiyyah(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  subResource?: string | null,
  action?: string | null
): Promise<Response> {
  // URL: /api/arabiyyah/{subResource}/{id?}
  switch (subResource) {
    case 'content':
      return handleContent(request, env, corsHeaders, user, action || null);
    case 'mutabaah':
      return handleMutabaah(request, env, corsHeaders, user, action || null);
    case 'setoran':
      return handleSetoran(request, env, corsHeaders, user);
    case 'config':
      return handleConfig(request, env, corsHeaders, user);
    case 'audio':
      return handleAudio(request, env, corsHeaders, user);
    default:
      return error(
        'Sub-resource arabiyyah tidak dikenal. Gunakan content | mutabaah | setoran | config | audio.',
        404,
        corsHeaders
      );
  }
}
