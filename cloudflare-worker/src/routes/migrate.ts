/**
 * routes/migrate.ts
 * Endpoint admin-only untuk trigger schema migration
 * POST /api/admin/migrate  (sesi login DAN `API_SECRET_KEY`; non-production saja tanpa kunci)
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

const SCHEMA_VERSION = '001';

export async function runMigration(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  // Hanya boleh di non-production, atau di production dengan kunci yang benar-benar
  // terpasang. Bentuk lama membandingkan nilai mentah, jadi kunci kosong ikut dianggap
  // sah begitu `API_SECRET_KEY` di-set ke string kosong.
  const apiKey = request.headers.get('X-API-Key');
  const isProduction = env.ENVIRONMENT === 'production';
  const lewatKunci = Boolean(env.API_SECRET_KEY && apiKey === env.API_SECRET_KEY);

  if (isProduction && !lewatKunci) {
    return error('Forbidden: API key diperlukan di production', 403, corsHeaders);
  }

  const results: string[] = [];

  try {
    // Buat tabel sesi_ujian
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS sesi_ujian (
        id TEXT PRIMARY KEY,
        santri_id TEXT,
        santri_name TEXT NOT NULL,
        kelas TEXT,
        tingkat TEXT,
        juz INTEGER NOT NULL,
        tipe_ujian TEXT,
        marhalah TEXT,
        paket INTEGER DEFAULT 1,
        generated_at TEXT NOT NULL,
        locked_at TEXT NOT NULL,
        selesai_at TEXT,
        durasi_detik INTEGER,
        status TEXT NOT NULL DEFAULT 'aktif',
        total_skor REAL,
        nilai_hafalan REAL,
        nilai_tajwid REAL,
        rata_rata REAL,
        keterangan TEXT,
        examiner_name TEXT,
        penguji TEXT,
        soal_json TEXT NOT NULL DEFAULT '[]',
        tajwid_json TEXT,
        audit_log_json TEXT,
        surah_names_json TEXT,
        materi_display TEXT,
        catatan TEXT,
        deleted INTEGER NOT NULL DEFAULT 0,
        deleted_at TEXT,
        deleted_by TEXT,
        restored_at TEXT,
        restored_by TEXT,
        progress_errors_json TEXT,
        progress_question_index INTEGER,
        progress_timer INTEGER,
        progress_saved_at TEXT,
        created_at TEXT NOT NULL DEFAULT (datetime('now')),
        updated_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();
    results.push('✅ sesi_ujian table OK');

    // Buat tabel bank_soal_quran
    await env.DB.prepare(`
      CREATE TABLE IF NOT EXISTS bank_soal_quran (
        id TEXT PRIMARY KEY,
        juz INTEGER NOT NULL,
        surah TEXT NOT NULL,
        nomor_surah INTEGER NOT NULL,
        nomor_ayat INTEGER NOT NULL,
        halaman INTEGER NOT NULL,
        teks_ayat TEXT NOT NULL,
        potongan_tengah TEXT NOT NULL,
        level TEXT NOT NULL DEFAULT 'sedang',
        created_at TEXT NOT NULL DEFAULT (datetime('now'))
      )
    `).run();
    results.push('✅ bank_soal_quran table OK');

    // Buat indexes
    const indexes = [
      'CREATE INDEX IF NOT EXISTS idx_sesi_santri ON sesi_ujian(santri_id)',
      'CREATE INDEX IF NOT EXISTS idx_sesi_status ON sesi_ujian(status)',
      'CREATE INDEX IF NOT EXISTS idx_sesi_deleted ON sesi_ujian(deleted)',
      'CREATE INDEX IF NOT EXISTS idx_sesi_generated ON sesi_ujian(generated_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_soal_juz ON bank_soal_quran(juz)',
      'CREATE INDEX IF NOT EXISTS idx_soal_level ON bank_soal_quran(level)',
    ];

    for (const idx of indexes) {
      await env.DB.prepare(idx).run();
    }
    results.push(`✅ ${indexes.length} indexes OK`);

    return json({
      ok: true,
      data: {
        schema_version: SCHEMA_VERSION,
        results,
        migrated_at: new Date().toISOString(),
      }
    }, 200, corsHeaders);

  } catch (err) {
    return json({
      ok: false,
      error: `Migration failed: ${(err as Error).message}`,
      data: { results },
    }, 500, corsHeaders);
  }
}
