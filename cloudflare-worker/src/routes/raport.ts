/**
 * routes/raport.ts
 * Endpoints untuk modul Raport Tahfizh di Cloudflare D1
 *
 * GET  /api/raport/all          — Mengambil semua data gabungan untuk RaportPage (sessions, kurikulum, settings, data)
 * GET  /api/raport/settings     — Raport settings per lembaga
 * PUT  /api/raport/settings/:id — Update raport settings
 * GET  /api/raport/kurikulum    — Daftar kurikulum raport
 * GET  /api/raport/data         — Custom raport data
 * POST /api/raport/data         — Simpan/update custom raport data
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function safeJsonParse<T>(val: any, fallback: T): T {
  if (!val || typeof val !== 'string') return fallback;
  try {
    return JSON.parse(val) as T;
  } catch {
    return fallback;
  }
}

export async function handleRaport(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  subResource?: string | null,
  id?: string | null
): Promise<Response> {
  const method = request.method;
  const url = new URL(request.url);

  // ── GET /api/raport/all ───────────────────────────────────────────────────
  if (subResource === 'all' && method === 'GET') {
    // 1. Settings
    const { results: settingsRows } = await env.DB.prepare(
      'SELECT * FROM raport_settings'
    ).all();
    const settingsMap: Record<string, any> = {};
    for (const r of settingsRows as any[]) {
      settingsMap[r.lembaga] = r.raw_json ? safeJsonParse(r.raw_json, r) : r;
    }

    // 2. Kurikulum
    const { results: kurikulumRows } = await env.DB.prepare(
      'SELECT * FROM kurikulum_raport ORDER BY bulan_ke ASC'
    ).all();
    const kurikulumRecords = (kurikulumRows as any[]).map(r => ({
      id: r.id,
      lembaga: r.lembaga,
      kelas: r.kelas,
      periode: r.periode,
      tipe_target: r.tipe_target,
      bulan_ke: r.bulan_ke,
      durasi_hari: r.durasi_hari,
      hari_aktif: r.hari_aktif,
      kurikulum_detail: safeJsonParse(r.kurikulum_detail_json, {}),
      ...(r.raw_json ? safeJsonParse(r.raw_json, {}) : {})
    }));

    // 3. Raport data map — flat, key dinormalisasi (/ dan spasi → _)
    // RaportPage mencari key format: studentId_PTS_1_1_2026_2027
    const { results: dataRows } = await env.DB.prepare(
      'SELECT * FROM raport_data ORDER BY updated_at ASC'
    ).all();
    const savedRaportData: Record<string, any> = {};
    for (const r of dataRows as any[]) {
      if (!r.id) continue;
      const record = r.raw_json ? safeJsonParse(r.raw_json, r) : r;
      // Normalisasi key: ganti / dan spasi dengan _
      const normalizedKey = r.id.replace(/\//g, '_').replace(/\s+/g, '_');
      // Jika sudah ada key yang sama, menang yang lebih baru ATAU yang punya catatan lebih lengkap
      const existing = savedRaportData[normalizedKey];
      if (existing) {
        const existingUpdated = existing.updated_at || '';
        const newUpdated = record.updated_at || '';
        // Prioritaskan yang punya catatan_pembimbing non-default lebih lengkap
        const exCat = typeof existing.catatan_pembimbing === 'string' ? existing.catatan_pembimbing : '';
        const newCat = typeof record.catatan_pembimbing === 'string' ? record.catatan_pembimbing : '';
        const existingHasManual = exCat && 
          !exCat.includes('istiqomah') && 
          !exCat.includes('Hasanakallah');
        const newHasManual = newCat && 
          !newCat.includes('istiqomah') && 
          !newCat.includes('Hasanakallah');
        // Jika yang baru punya catatan manual tapi yang lama tidak → pakai yang baru
        // Jika yang lama punya catatan manual tapi yang baru tidak → pertahankan yang lama
        // Jika keduanya manual atau keduanya tidak → pakai yang lebih baru
        if (existingHasManual && !newHasManual) continue; // pertahankan existing
        if (newUpdated > existingUpdated || (!existingHasManual && newHasManual)) {
          savedRaportData[normalizedKey] = record;
        }
      } else {
        savedRaportData[normalizedKey] = record;
      }
    }

    // 4. Sesi Ujian (hanya selesai dan belum didelete)
    // OPTIMASI PERFORMA: Hanya ambil kolom yang dibutuhkan RaportPage.
    // DILARANG SELECT * atau soal_json karena total soal_json mencapai ~19MB
    // dan memperlambat worker atau menyebabkan memory/timeout crash.
    const { results: sesiRows } = await env.DB.prepare(
      `SELECT id, santri_id, santri_name, kelas, tingkat, juz, tipe_ujian, marhalah, paket,
              generated_at, locked_at, selesai_at, durasi_detik, status, total_skor,
              nilai_hafalan, nilai_tajwid, rata_rata, keterangan, examiner_name, penguji,
              tajwid_json, materi_display, catatan, deleted
       FROM sesi_ujian 
       WHERE status = 'selesai' AND deleted = 0 
       ORDER BY generated_at DESC`
    ).all();
    const sessions = (sesiRows as any[]).map(r => ({
      ...r,
      soal: [],
      tajwid: safeJsonParse(r.tajwid_json, null)
    }));

    return json({
      ok: true,
      data: {
        settings: settingsMap,
        kurikulum: kurikulumRecords,
        savedRaportData,
        sessions
      }
    }, 200, corsHeaders);
  }

  // ── /api/raport/settings ──────────────────────────────────────────────────
  if (subResource === 'settings') {
    if (method === 'GET') {
      const { results } = await env.DB.prepare('SELECT * FROM raport_settings').all();
      const map: Record<string, any> = {};
      for (const r of results as any[]) {
        map[r.lembaga] = r.raw_json ? JSON.parse(r.raw_json) : r;
      }
      return json({ ok: true, data: map }, 200, corsHeaders);
    }

    if (method === 'PUT' && id) {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      const rawJson = JSON.stringify(body);
      await env.DB.prepare(`
        INSERT OR REPLACE INTO raport_settings (
          lembaga, nama_sekolah, nama_sekolah_kop, alamat_sekolah, kepala_sekolah,
          niy_kepala_sekolah, tahun_ajaran_aktif, semester_aktif, periode_ujian_aktif,
          tanggal_raport_default, tempat_raport_default, catatan_umum_raport, raw_json, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
      `).bind(
        id,
        body.nama_sekolah || '',
        body.nama_sekolah_kop || '',
        body.alamat_sekolah || '',
        body.kepala_sekolah || '',
        body.niy_kepala_sekolah || '',
        body.tahun_ajaran_aktif || '2026/2027',
        body.semester_aktif || '1',
        body.periode_ujian_aktif || 'PTS 1',
        body.tanggal_raport_default || '',
        body.tempat_raport_default || '',
        body.catatan_umum_raport || '',
        rawJson
      ).run();

      return json({ ok: true, message: 'Settings berhasil disimpan' }, 200, corsHeaders);
    }
  }

  // ── /api/raport/kurikulum ─────────────────────────────────────────────────
  if (subResource === 'kurikulum' && method === 'GET') {
    const lembaga = url.searchParams.get('lembaga');
    let q = 'SELECT * FROM kurikulum_raport WHERE 1=1';
    const params: any[] = [];
    if (lembaga) {
      q += ' AND LOWER(lembaga) = LOWER(?)';
      params.push(lembaga);
    }
    q += ' ORDER BY bulan_ke ASC';
    const { results } = await env.DB.prepare(q).bind(...params).all();
    return json({
      ok: true,
      total: results.length,
      data: (results as any[]).map(r => ({
        ...r,
        kurikulum_detail: r.kurikulum_detail_json ? JSON.parse(r.kurikulum_detail_json) : {}
      }))
    }, 200, corsHeaders);
  }

  // ── /api/raport/kurikulum POST — upsert satu record ───────────────────────
  if (subResource === 'kurikulum' && method === 'POST') {
    const body: any = await request.json().catch(() => null);
    if (!body) return error('Payload tidak valid', 400, corsHeaders);

    const items = Array.isArray(body) ? body : [body];
    let upserted = 0;

    for (const item of items) {
      const id = item.id || crypto.randomUUID();
      const rawJson = JSON.stringify(item);
      await env.DB.prepare(`
        INSERT OR REPLACE INTO kurikulum_raport
          (id, lembaga, kelas, periode, tipe_target, bulan_ke, durasi_hari, hari_aktif, kurikulum_detail_json, raw_json, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE((SELECT created_at FROM kurikulum_raport WHERE id = ?), datetime('now')))
      `).bind(
        id,
        item.lembaga ?? null,
        item.kelas ?? null,
        item.periode ?? null,
        item.tipe_target ?? null,
        item.bulan_ke ?? 1,
        item.durasi_hari ?? 90,
        item.hari_aktif ?? 60,
        item.kurikulum_detail ? JSON.stringify(item.kurikulum_detail) : (item.kurikulum_detail_json ?? null),
        rawJson,
        id
      ).run();
      upserted++;
    }

    return json({ ok: true, upserted }, 200, corsHeaders);
  }

  // ── /api/raport/kurikulum DELETE — hapus per lembaga atau per ID ──────────
  if (subResource === 'kurikulum' && method === 'DELETE') {
    const lembaga = url.searchParams.get('lembaga');
    const id = url.searchParams.get('id');

    if (id) {
      await env.DB.prepare('DELETE FROM kurikulum_raport WHERE id = ?').bind(id).run();
      return json({ ok: true, deleted: id }, 200, corsHeaders);
    }

    if (lembaga) {
      const result = await env.DB.prepare('DELETE FROM kurikulum_raport WHERE lembaga = ?').bind(lembaga).run();
      return json({ ok: true, deleted_lembaga: lembaga, count: result.meta?.changes ?? 0 }, 200, corsHeaders);
    }

    return error('Sertakan parameter id atau lembaga', 400, corsHeaders);
  }

  // ── /api/raport/data ──────────────────────────────────────────────────────
  if (subResource === 'data') {
    if (method === 'GET') {
      const studentId = url.searchParams.get('student_id');
      const tahunAjaran = url.searchParams.get('tahun_ajaran');
      const semester = url.searchParams.get('semester');
      const examType = url.searchParams.get('exam_type');

      let q = 'SELECT * FROM raport_data WHERE 1=1';
      const params: any[] = [];

      if (studentId) {
        q += ' AND student_id = ?';
        params.push(studentId);
      }
      if (tahunAjaran) {
        q += ' AND tahun_ajaran = ?';
        params.push(tahunAjaran);
      }
      if (semester) {
        q += ' AND semester = ?';
        params.push(semester);
      }
      if (examType) {
        q += ' AND exam_type = ?';
        params.push(examType);
      }

      const { results } = await env.DB.prepare(q).bind(...params).all();
      return json({
        ok: true,
        total: results.length,
        data: (results as any[]).map(r => r.raw_json ? JSON.parse(r.raw_json) : r)
      }, 200, corsHeaders);
    }

    if (method === 'POST') {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      // Support single save or bulk save
      const items = Array.isArray(body) ? body : [body];

      for (const item of items) {
        const studentId = item.student_id;
        const examType = item.exam_type || 'PTS 1';
        const semester = item.semester || '1';
        const tahunAjaran = item.tahun_ajaran || '2026/2027';
        const fullId = item.id || `${studentId}_${examType}_${semester}_${tahunAjaran.replace(/\//g, '_')}`;
        const rawJson = JSON.stringify(item);

        await env.DB.prepare(`
          INSERT OR REPLACE INTO raport_data (
            id, student_id, exam_type, semester, tahun_ajaran,
            catatan_makhraj, catatan_shifatul, catatan_tajwid, catatan_pembimbing,
            catatan_ghunnah, catatan_mad, catatan_waqaf,
            makhraj_huruf, shifatul_huruf, ghunnah_huruf, mad_huruf, waqaf_huruf,
            sakit, izin, alpa, capaian_target_pts, capaian_target_sekolah_pts,
            keterangan_pts, keterangan_sekolah_pts, etika, kesungguhan, peringkat,
            tanggal_raport, tempat_raport, raw_json, updated_at
          ) VALUES (
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?,
            ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, ?, ?,
            ?, ?, ?, datetime('now')
          )
        `).bind(
          fullId, studentId, examType, semester, tahunAjaran,
          item.catatan_makhraj || null, item.catatan_shifatul || null, item.catatan_tajwid || null, item.catatan_pembimbing || null,
          item.catatan_ghunnah || null, item.catatan_mad || null, item.catatan_waqaf || null,
          item.makhraj_huruf ?? null, item.shifatul_huruf ?? null, item.ghunnah_huruf ?? null, item.mad_huruf ?? null, item.waqaf_huruf ?? null,
          item.sakit || 0, item.izin || 0, item.alpa || 0, item.capaian_target_pts ?? null, item.capaian_target_sekolah_pts ?? null,
          item.keterangan_pts || null, item.keterangan_sekolah_pts || null, item.etika || null, item.kesungguhan || null, item.peringkat || null,
          item.tanggal_raport || null, item.tempat_raport || null, rawJson
        ).run();
      }

      return json({ ok: true, count: items.length, message: 'Raport data tersimpan' }, 200, corsHeaders);
    }
  }

  return error('Method atau subresource tidak didukung', 405, corsHeaders);
}
