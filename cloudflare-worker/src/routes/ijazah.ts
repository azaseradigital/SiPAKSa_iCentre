/**
 * routes/ijazah.ts
 * Endpoints untuk modul Ijazah Tahfizh di Cloudflare D1
 *
 * GET    /api/ijazah/all          — Mengambil semua data gabungan (config, records, students, sessions)
 * GET    /api/ijazah/config       — Konfigurasi penomoran ijazah
 * PUT    /api/ijazah/config/:id   — Simpan konfigurasi penomoran
 * GET    /api/ijazah/records      — Riwayat ijazah yang sudah terbit
 * POST   /api/ijazah/records      — Simpan/terbitkan ijazah baru
 * DELETE /api/ijazah/records/:id  — Hapus nomor/terbitan ijazah santri
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

export async function handleIjazah(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  subResource?: string | null,
  id?: string | null
): Promise<Response> {
  const method = request.method;
  const url = new URL(request.url);

  // ── GET /api/ijazah/all ───────────────────────────────────────────────────
  if (subResource === 'all' && method === 'GET') {
    // 1. Configs
    const { results: configRows } = await env.DB.prepare('SELECT * FROM ijazah_config').all();
    const configMap: Record<string, any> = {};
    for (const r of configRows as any[]) {
      configMap[r.id] = r.raw_json ? JSON.parse(r.raw_json) : { nomor_awal: r.nomor_awal, prefix: r.prefix };
    }

    // 2. Records
    const { results: recordRows } = await env.DB.prepare('SELECT * FROM ijazah_records').all();
    const recordMap: Record<string, any> = {};
    for (const r of recordRows as any[]) {
      recordMap[r.student_id] = r.raw_json ? JSON.parse(r.raw_json) : r;
    }

    // 3. Students
    try {
      const { results: studentRows } = await env.DB.prepare(
        "SELECT id, nama, nama_arab, kelas, tingkat, totalHafalan, nisn, tempatLahir, tempat_lahir_arab, tanggalLahir, namaAyah, nama_ayah_arab, status FROM students WHERE status = 'Aktif'"
      ).all();
      const students = (studentRows as any[]).map(r => ({
        id: r.id,
        nama: r.nama,
        nama_arab: r.nama_arab || '',
        kelas: r.kelas || '',
        lembaga: (r.tingkat || 'SDITA'),
        nisn: r.nisn || '',
        tempat_lahir: r.tempatLahir || '',
        tempat_lahir_arab: r.tempat_lahir_arab || '',
        tanggal_lahir: r.tanggalLahir || '',
        nama_ayah: r.namaAyah || '',
        nama_ayah_arab: r.nama_ayah_arab || '',
        jumlah_hafalan: r.totalHafalan || 0
      }));

      // 4. Sesi Ujian (selesai & not deleted)
      const { results: sessionRows } = await env.DB.prepare(
        "SELECT id, juz, santri_id, santri_name, tipe_ujian, generated_at, locked_at, selesai_at, status, total_skor, rata_rata, keterangan FROM sesi_ujian WHERE status = 'selesai' AND deleted = 0"
      ).all();

      return json({
        ok: true,
        data: {
          configs: configMap,
          records: recordMap,
          students,
          sessions: sessionRows
        }
      }, 200, corsHeaders);
    } catch (e) {
      console.error('[Ijazah /all Error]:', e);
      return json({
        ok: true,
        data: {
          configs: configMap,
          records: recordMap,
          students: [],
          sessions: []
        },
        warning: (e as Error).message
      }, 200, corsHeaders);
    }
  }

  // ── /api/ijazah/config ────────────────────────────────────────────────────
  if (subResource === 'config') {
    if (method === 'GET') {
      const { results } = await env.DB.prepare('SELECT * FROM ijazah_config').all();
      const map: Record<string, any> = {};
      for (const r of results as any[]) {
        map[r.id] = r.raw_json ? JSON.parse(r.raw_json) : { nomor_awal: r.nomor_awal, prefix: r.prefix };
      }
      return json({ ok: true, data: map }, 200, corsHeaders);
    }

    if (method === 'PUT' && id) {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      const nomorAwal = body.nomor_awal || 1;
      const prefix = body.prefix || '';
      const rawJson = JSON.stringify(body);

      await env.DB.prepare(`
        INSERT OR REPLACE INTO ijazah_config (id, nomor_awal, prefix, raw_json, updated_at)
        VALUES (?, ?, ?, ?, datetime('now'))
      `).bind(id, nomorAwal, prefix, rawJson).run();

      return json({ ok: true, message: 'Config ijazah berhasil disimpan' }, 200, corsHeaders);
    }
  }

  // ── /api/ijazah/records ───────────────────────────────────────────────────
  if (subResource === 'records') {
    if (method === 'GET') {
      if (id) {
        const row: any = await env.DB.prepare('SELECT * FROM ijazah_records WHERE student_id = ?').bind(id).first();
        if (!row) return error('Record ijazah tidak ditemukan', 404, corsHeaders);
        const data = row.raw_json ? JSON.parse(row.raw_json) : row;
        return json({ ok: true, data }, 200, corsHeaders);
      }
      const { results } = await env.DB.prepare('SELECT * FROM ijazah_records').all();
      const map: Record<string, any> = {};
      for (const r of results as any[]) {
        map[r.student_id] = r.raw_json ? JSON.parse(r.raw_json) : r;
      }
      return json({ ok: true, data: map }, 200, corsHeaders);
    }

    if (method === 'POST') {
      const body: any = await request.json().catch(() => null);
      if (!body) return error('Payload tidak valid', 400, corsHeaders);

      const items = Array.isArray(body) ? body : [body];
      for (const item of items) {
        const studentId = item.student_id || item.id;
        if (!studentId) continue;
        const rawJson = JSON.stringify(item);

        await env.DB.prepare(`
          INSERT OR REPLACE INTO ijazah_records (
            student_id, nomor_urut, nomor_ijazah, student_name, kelas, lembaga,
            tahun_ajaran, tanggal_terbit, tanggal_terbit_hijriyah, raw_json, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        `).bind(
          studentId,
          item.nomor_urut || null,
          item.nomor_ijazah || '',
          item.student_name || '',
          item.kelas || '',
          item.lembaga || '',
          item.tahun_ajaran || '',
          item.tanggal_terbit || '',
          item.tanggal_terbit_hijriyah || '',
          rawJson
        ).run();
      }

      return json({ ok: true, count: items.length, message: 'Record ijazah berhasil disimpan' }, 200, corsHeaders);
    }

    if (method === 'DELETE' && id) {
      await env.DB.prepare('DELETE FROM ijazah_records WHERE student_id = ?').bind(id).run();
      return json({ ok: true, id, message: 'Record ijazah berhasil dihapus' }, 200, corsHeaders);
    }
  }

  return error('Method atau subresource ijazah tidak didukung', 405, corsHeaders);
}
