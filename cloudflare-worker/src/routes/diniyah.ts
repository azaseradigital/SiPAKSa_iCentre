/**
 * routes/diniyah.ts
 * Endpoints untuk Raport Diniyah & Input Nilai Diniyah di Cloudflare D1
 *
 * GET    /api/diniyah/raport    — Ambil data raport santri
 * POST   /api/diniyah/raport    — Simpan data raport santri (single atau batch)
 * GET    /api/diniyah/nilai     — Ambil nilai / draft yang diinput guru
 * POST   /api/diniyah/nilai     — Simpan nilai / draft dari input_nilai_diniyah
 * GET    /api/diniyah/drafts    — Daftar semua draft
 * DELETE /api/diniyah/draft     — Hapus draft
 * GET    /api/diniyah/settings  — Ambil settings diniyah (kop, walikelas, mapel)
 * POST   /api/diniyah/settings  — Simpan settings diniyah
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { resolveUserRole, isStaffRole } from '../rbac';

export async function handleDiniyah(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  user: DecodedToken | null,
  subResource?: string | null,
  _action?: string | null
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // `diniyah` tidak lagi masuk daftar pengecualian write-auth di index.ts,
  // jadi setiap mutasi sudah pasti membawa login. Peran diperiksa di sini
  // untuk menolak tulis oleh akun yang bukan pengasuhan/guru/admin.
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    if (!user) return error('Unauthorized: Login diperlukan', 401, corsHeaders);
    const caller = await resolveUserRole(env, user);
    if (!isStaffRole(caller.role, caller.position)) {
      return error('Hanya guru, musyrif, atau admin yang dapat menyimpan data diniyah.', 403, corsHeaders);
    }
  }

  // ── 1. Raport Diniyah Endpoints ───────────────────────────────────────────
  if (subResource === 'raport') {
    if (method === 'GET') {
      const tahunAjaran = url.searchParams.get('tahun_ajaran');
      const semester = url.searchParams.get('semester');
      const periode = url.searchParams.get('periode');
      const lembaga = url.searchParams.get('lembaga');
      const kelas = url.searchParams.get('kelas');
      const studentId = url.searchParams.get('student_id');

      let q = 'SELECT * FROM raport_diniyah WHERE 1=1';
      const params: any[] = [];

      if (tahunAjaran) { q += ' AND tahun_ajaran = ?'; params.push(tahunAjaran); }
      if (semester)    { q += ' AND semester = ?'; params.push(semester); }
      if (periode)     { q += ' AND periode = ?'; params.push(periode); }
      if (lembaga)     { q += ' AND LOWER(lembaga) = LOWER(?)'; params.push(lembaga); }
      if (kelas && kelas !== 'ALL') { q += ' AND LOWER(kelas) = LOWER(?)'; params.push(kelas); }
      if (studentId)   { q += ' AND student_id = ?'; params.push(studentId); }

      const { results } = await env.DB.prepare(q).bind(...params).all();
      const records = (results as any[]).map(r => {
        let parsed = r.raw_json ? JSON.parse(r.raw_json) : {};
        if (r.scores_json) {
          try { parsed.scores = JSON.parse(r.scores_json); } catch (_) {}
        }
        if (r.kehadiran_json) {
          try { parsed.kehadiran = JSON.parse(r.kehadiran_json); } catch (_) {}
        }
        return {
          ...r,
          ...parsed,
          student_id: r.student_id,
          nama: r.nama,
          kelas: r.kelas,
          lembaga: r.lembaga,
          tahun_ajaran: r.tahun_ajaran,
          semester: r.semester,
          periode: r.periode,
          catatan: r.catatan || parsed.catatan || ''
        };
      });

      return json({ ok: true, total: records.length, data: records }, 200, corsHeaders);
    }

    if (method === 'POST') {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      const items = Array.isArray(body) ? body : [body];
      let savedCount = 0;

      for (const item of items) {
        if (!item || !item.student_id) continue;
        const ta = item.tahun_ajaran || '2025/2026';
        const sem = String(item.semester || '1');
        const per = item.periode || 'PAS';
        const lem = item.lembaga || 'MTA';
        const kls = item.kelas || '';
        const sId = item.student_id;

        const id = `${ta.replace(/[\/\.]/g, '_')}_${sem}_${per}_${lem}_${kls.replace(/\s+/g, '_')}_${sId}`;
        const scoresJson = JSON.stringify(item.scores || {});
        const kehadiranJson = JSON.stringify(item.kehadiran || {});
        const rawJson = JSON.stringify(item);

        await env.DB.prepare(`
          INSERT INTO raport_diniyah (
            id, student_id, nis, nisn, nama, kelas, lembaga,
            tahun_ajaran, semester, periode, scores_json, kehadiran_json,
            catatan, raw_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
          ON CONFLICT(id) DO UPDATE SET
            nis = excluded.nis,
            nisn = excluded.nisn,
            nama = excluded.nama,
            kelas = excluded.kelas,
            lembaga = excluded.lembaga,
            scores_json = excluded.scores_json,
            kehadiran_json = excluded.kehadiran_json,
            catatan = excluded.catatan,
            raw_json = excluded.raw_json,
            updated_at = datetime('now')
        `).bind(
          id, sId, item.nis || '', item.nisn || '', item.nama || '', kls, lem,
          ta, sem, per, scoresJson, kehadiranJson,
          item.catatan || '', rawJson
        ).run();

        savedCount++;
      }

      return json({ ok: true, count: savedCount, message: 'Raport diniyah tersimpan' }, 200, corsHeaders);
    }
  }

  // ── 2. Nilai Diniyah & Draft Endpoints (Input Nilai Diniyah) ───────────────
  if (subResource === 'nilai') {
    if (method === 'GET') {
      const tahunAjaran = url.searchParams.get('tahun_ajaran');
      const semester = url.searchParams.get('semester');
      const tingkat = url.searchParams.get('tingkat');
      const kelas = url.searchParams.get('kelas');
      const mapel = url.searchParams.get('mapel');
      const type = url.searchParams.get('type'); // 'draft' | 'nilai' | null (all)

      let q = 'SELECT * FROM nilai_diniyah WHERE 1=1';
      const params: any[] = [];

      if (tahunAjaran) { q += ' AND tahun_ajaran = ?'; params.push(tahunAjaran); }
      if (semester)    { q += ' AND semester = ?'; params.push(semester); }
      if (tingkat)     { q += ' AND LOWER(tingkat) = LOWER(?)'; params.push(tingkat); }
      if (kelas)       { q += ' AND LOWER(kelas) = LOWER(?)'; params.push(kelas); }
      if (mapel)       { q += ' AND LOWER(mapel) = LOWER(?)'; params.push(mapel); }
      if (type)        { q += ' AND type = ?'; params.push(type); }

      const { results } = await env.DB.prepare(q).bind(...params).all();
      const records = (results as any[]).map(r => ({
        id: r.id,
        tahun_ajaran: r.tahun_ajaran,
        semester: r.semester,
        tingkat: r.tingkat,
        kelas: r.kelas,
        mapel: r.mapel,
        type: r.type,
        submitted: Boolean(r.submitted),
        data: r.data_json ? JSON.parse(r.data_json) : null,
        meta: r.meta_json ? JSON.parse(r.meta_json) : null,
        created_at: r.created_at,
        updated_at: r.updated_at
      }));

      return json({ ok: true, total: records.length, data: records }, 200, corsHeaders);
    }

    if (method === 'POST') {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      const meta = body.meta || {};
      const ta = meta.ta || body.tahun_ajaran || '2025/2026';
      const sem = String(meta.sem || body.semester || '1');
      const tkt = meta.tingkat || body.tingkat || '';
      const kls = meta.kelas || body.kelas || '';
      const mapel = meta.mapel || body.mapel || '';
      const type = body.type || 'draft'; // 'draft' | 'nilai'
      const submitted = body.submitted ? 1 : 0;

      const cleanKey = (s: string) => String(s || '').replace(/[\/\.\s]/g, '_').toUpperCase();
      const id = `${cleanKey(ta)}_${cleanKey(sem)}_${cleanKey(tkt)}_${cleanKey(kls)}_${cleanKey(mapel)}_${type}`;

      const dataJson = JSON.stringify(body.data || body.state || {});
      const metaJson = JSON.stringify(meta);

      await env.DB.prepare(`
        INSERT INTO nilai_diniyah (
          id, tahun_ajaran, semester, tingkat, kelas, mapel,
          type, submitted, data_json, meta_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(id) DO UPDATE SET
          submitted = excluded.submitted,
          data_json = excluded.data_json,
          meta_json = excluded.meta_json,
          updated_at = datetime('now')
      `).bind(
        id, ta, sem, tkt, kls, mapel,
        type, submitted, dataJson, metaJson
      ).run();

      return json({ ok: true, id, message: 'Nilai diniyah berhasil disimpan' }, 200, corsHeaders);
    }
  }

  // ── 3. Draft List & Delete ────────────────────────────────────────────────
  if (subResource === 'drafts' && method === 'GET') {
    const { results } = await env.DB.prepare(`
      SELECT * FROM nilai_diniyah WHERE type = 'draft' ORDER BY updated_at DESC
    `).all();

    const drafts = (results as any[]).map(r => ({
      fbKey: `${r.tahun_ajaran}|${r.semester}|${r.tingkat}|${r.kelas}|${r.mapel}`,
      id: r.id,
      meta: r.meta_json ? JSON.parse(r.meta_json) : null,
      data: {
        state: r.data_json ? JSON.parse(r.data_json) : {},
        ts: r.updated_at,
        submitted: Boolean(r.submitted),
        meta: r.meta_json ? JSON.parse(r.meta_json) : null
      }
    }));

    return json({ ok: true, total: drafts.length, data: drafts }, 200, corsHeaders);
  }

  if (subResource === 'draft' && method === 'DELETE') {
    const id = url.searchParams.get('id');
    const ta = url.searchParams.get('ta');
    const sem = url.searchParams.get('sem');
    const tingkat = url.searchParams.get('tingkat');
    const kelas = url.searchParams.get('kelas');
    const mapel = url.searchParams.get('mapel');

    if (id) {
      await env.DB.prepare('DELETE FROM nilai_diniyah WHERE id = ?').bind(id).run();
      return json({ ok: true, message: 'Draft berhasil dihapus' }, 200, corsHeaders);
    }

    if (ta && sem && tingkat && kelas && mapel) {
      await env.DB.prepare(`
        DELETE FROM nilai_diniyah 
        WHERE tahun_ajaran = ? AND semester = ? AND LOWER(tingkat) = LOWER(?) AND LOWER(kelas) = LOWER(?) AND LOWER(mapel) = LOWER(?)
      `).bind(ta, sem, tingkat, kelas, mapel).run();
      return json({ ok: true, message: 'Draft berhasil dihapus' }, 200, corsHeaders);
    }

    return error('Parameter id atau meta query tidak lengkap', 400, corsHeaders);
  }

  // ── 4. Settings (Mapel, Walikelas, Kop Raport Diniyah) ─────────────────────
  if (subResource === 'settings') {
    if (method === 'GET') {
      const key = url.searchParams.get('key');
      if (key) {
        const row: any = await env.DB.prepare('SELECT value_json FROM diniyah_settings WHERE key = ?').bind(key).first();
        const data = row?.value_json ? JSON.parse(row.value_json) : null;
        return json({ ok: true, key, data }, 200, corsHeaders);
      }

      const { results } = await env.DB.prepare('SELECT * FROM diniyah_settings').all();
      const allSettings: Record<string, any> = {};
      for (const r of results as any[]) {
        try { allSettings[r.key] = JSON.parse(r.value_json); } catch (_) { allSettings[r.key] = r.value_json; }
      }
      return json({ ok: true, data: allSettings }, 200, corsHeaders);
    }

    if (method === 'POST') {
      const body: any = await request.json().catch(() => null);
      if (!body || !body.key) return error('Payload harus memiliki field key', 400, corsHeaders);

      const valJson = JSON.stringify(body.value);
      await env.DB.prepare(`
        INSERT INTO diniyah_settings (key, value_json, updated_at)
        VALUES (?, ?, datetime('now'))
        ON CONFLICT(key) DO UPDATE SET
          value_json = excluded.value_json,
          updated_at = datetime('now')
      `).bind(body.key, valJson).run();

      return json({ ok: true, key: body.key, message: 'Settings diniyah tersimpan' }, 200, corsHeaders);
    }
  }

  return error('Method atau subresource diniyah tidak didukung', 405, corsHeaders);
}
