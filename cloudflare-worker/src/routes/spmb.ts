/**
 * routes/spmb.ts
 * CRUD & Sinkronisasi Calon Santri SPMB di Cloudflare D1
 *
 * GET   /api/spmb       — list semua pendaftar SPMB
 * GET   /api/spmb/:id   — detail pendaftar SPMB
 * PATCH /api/spmb/:id   — update nilai tes / evaluasi wawancara
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

export interface SpmbStudentRow {
  id: string;
  no_tes: string | null;
  lembaga: string;
  lembaga_name: string | null;
  kelulusan: string | null;
  status: string;
  penguji: string | null;
  math_correct: number;
  hafalan_benar: number;
  nilai_akhir: number;
  catatan_penguji: string | null;
  riwayat_penyakit: string | null;
  pekerjaan_orangtua: string | null;
  data_json: string;
  penilaian_anak_json: string;
  penilaian_ortu_json: string;
  created_at: string | null;
  updated_at: string | null;
  /** Centang panitia di tab Jadwal: 'YA' | 'TIDAK' | null (BELUM). */
  konfirmasi_hadir: string | null;
  konfirmasi_at: string | null;
  wa_sent_at: string | null;
  /** Penanda WA pengumuman hasil seleksi — terpisah dari `wa_sent_at` (jadwal tes). */
  wa_sent_kelulusan_at?: string | null;
  /** Penanda Surat Keterangan sudah diserahkan ke ortu — migrasi 065. */
  surat_sent_at?: string | null;
}

function normalisasiKelulusan(value: string | null): string | undefined {
  const upper = String(value ?? '').toUpperCase().replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (upper === 'TIDAK LULUS' || upper === 'GAGAL') return 'TIDAK LULUS';
  return upper || undefined;
}

function rowToSpmbStudent(r: SpmbStudentRow) {
  let data: any = {};
  let penilaianAnak: any = {};
  let penilaianOrtu: any = {};

  try { data = JSON.parse(r.data_json || '{}'); } catch {}
  try { penilaianAnak = JSON.parse(r.penilaian_anak_json || '{}'); } catch {}
  try { penilaianOrtu = JSON.parse(r.penilaian_ortu_json || '{}'); } catch {}

  return {
    id: r.id,
    noTes: r.no_tes || '',
    lembaga: r.lembaga,
    lembagaName: r.lembaga_name || '',
    kelulusan: normalisasiKelulusan(r.kelulusan),
    status: r.status,
    penguji: r.penguji || '',
    mathCorrect: r.math_correct,
    hafalanBenar: r.hafalan_benar,
    nilaiAkhir: r.nilai_akhir,
    catatanPenguji: r.catatan_penguji || '',
    riwayatPenyakit: r.riwayat_penyakit || '',
    pekerjaanOrangTua: r.pekerjaan_orangtua || '',
    data,
    penilaianAnak,
    penilaianOrtu,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    jadwalId: (r as any).jadwal_id || null,
    konfirmasiHadir: (r as any).konfirmasi_hadir || null,
    konfirmasiAt: (r as any).konfirmasi_at || null,
    waSentAt: (r as any).wa_sent_at || null,
    waSentKelulusanAt: (r as any).wa_sent_kelulusan_at || null,
    suratSentAt: (r as any).surat_sent_at || null,
  };
}

export async function listSpmb(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null
): Promise<Response> {
  const url = new URL(request.url);
  const lembaga = url.searchParams.get('lembaga');
  const status = url.searchParams.get('status');
  const q = url.searchParams.get('q');

  let sql = 'SELECT * FROM spmb_students WHERE 1=1';
  const params: (string | number)[] = [];

  if (lembaga && lembaga !== 'ALL') {
    sql += ' AND lembaga = ?';
    params.push(lembaga);
  }

  if (status && status !== 'ALL') {
    if (status === 'BELUM DIUJI') {
      sql += " AND (status != 'SUDAH DIUJI' OR status IS NULL)";
    } else {
      // Baris lama bisa menyimpan kelulusan dalam huruf kecil; bandingkan secara case-insensitive.
      sql += ' AND (status = ? OR UPPER(TRIM(kelulusan)) = ?)';
      params.push(status, String(status).toUpperCase().trim());
    }
  }

  if (q && q.trim()) {
    const term = `%${q.trim()}%`;
    sql += ' AND (id LIKE ? OR no_tes LIKE ? OR data_json LIKE ?)';
    params.push(term, term, term);
  }

  sql += ' ORDER BY created_at DESC, id DESC';

  try {
    const stmt = env.DB.prepare(sql).bind(...params);
    const { results } = await stmt.all<SpmbStudentRow>();
    const mapped = (results || []).map(rowToSpmbStudent);

    return json({
      ok: true,
      data: mapped,
      total: mapped.length,
    }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memuat data SPMB dari D1: ${err.message}`, 500, corsHeaders);
  }
}

export async function getSpmb(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const row = await env.DB.prepare('SELECT * FROM spmb_students WHERE id = ?')
      .bind(id)
      .first<SpmbStudentRow>();

    if (!row) {
      return error('Pendaftar SPMB tidak ditemukan', 404, corsHeaders);
    }

    return json({ ok: true, data: rowToSpmbStudent(row) }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Error mengambil data SPMB: ${err.message}`, 500, corsHeaders);
  }
}

export async function updateSpmb(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const body: any = await request.json();

    const existing = await env.DB.prepare('SELECT * FROM spmb_students WHERE id = ?')
      .bind(id)
      .first<SpmbStudentRow>();

    if (!existing) {
      return error('Pendaftar SPMB tidak ditemukan', 404, corsHeaders);
    }

    let existingData: any = {};
    try { existingData = JSON.parse(existing.data_json || '{}'); } catch {}

    const updatedData = body.data !== undefined ? { ...existingData, ...body.data } : existingData;

    let kelulusan = body.kelulusan !== undefined ? body.kelulusan : existing.kelulusan;
    if (kelulusan) {
      kelulusan = String(kelulusan).toUpperCase().trim();
      if (!['LULUS', 'CADANGAN', 'TIDAK LULUS'].includes(kelulusan)) {
        kelulusan = 'LULUS';
      }
    }

    const mathCorrect = body.mathCorrect !== undefined ? Math.round(Number(body.mathCorrect) || 0) : existing.math_correct;
    const hafalanBenar = body.hafalanBenar !== undefined ? Math.round(Number(body.hafalanBenar) || 0) : existing.hafalan_benar;
    const nilaiAkhir = body.nilaiAkhir !== undefined ? Math.round(Number(body.nilaiAkhir) || 0) : existing.nilai_akhir;
    const status = body.status !== undefined ? body.status : (body.nilaiAkhir !== undefined ? 'SUDAH DIUJI' : existing.status);
    const penguji = body.penguji !== undefined ? body.penguji : existing.penguji;
    const catatanPenguji = body.catatanPenguji !== undefined ? body.catatanPenguji : existing.catatan_penguji;
    const riwayatPenyakit = body.riwayatPenyakit !== undefined ? body.riwayatPenyakit : existing.riwayat_penyakit;
    const pekerjaanOrtu = body.pekerjaanOrangTua !== undefined ? body.pekerjaanOrangTua : existing.pekerjaan_orangtua;
    const penilaianAnakJson = body.penilaianAnak !== undefined ? JSON.stringify(body.penilaianAnak) : existing.penilaian_anak_json;
    const penilaianOrtuJson = body.penilaianOrtu !== undefined ? JSON.stringify(body.penilaianOrtu) : existing.penilaian_ortu_json;
    const now = new Date().toISOString();

    // Kehadiran dibuktikan oleh tes yang tersimpan: kalau status jadi 'SUDAH DIUJI',
    // centang panitia 'TIDAK' tidak boleh lagi tersisa di kolom mentah (aturan yang
    // sama dipakai UI lewat src/lib/spmbAttendance.ts). `konfirmasi_at` sengaja tidak
    // diubah — tidak ada konfirmasi baru yang bisa dicatat waktunya.
    const konfirmasiHadir = status === 'SUDAH DIUJI' ? 'YA' : existing.konfirmasi_hadir;

    await env.DB.prepare(`
      UPDATE spmb_students SET
        kelulusan = ?,
        status = ?,
        penguji = ?,
        math_correct = ?,
        hafalan_benar = ?,
        nilai_akhir = ?,
        catatan_penguji = ?,
        riwayat_penyakit = ?,
        pekerjaan_orangtua = ?,
        data_json = ?,
        penilaian_anak_json = ?,
        penilaian_ortu_json = ?,
        konfirmasi_hadir = ?,
        updated_at = ?
      WHERE id = ?
    `).bind(
      kelulusan,
      status,
      penguji,
      mathCorrect,
      hafalanBenar,
      nilaiAkhir,
      catatanPenguji,
      riwayatPenyakit,
      pekerjaanOrtu,
      JSON.stringify(updatedData),
      penilaianAnakJson,
      penilaianOrtuJson,
      konfirmasiHadir,
      now,
      id
    ).run();

    return json({ ok: true, message: 'Data evaluasi SPMB berhasil diperbarui' }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal memperbarui data evaluasi SPMB: ${err.message}`, 500, corsHeaders);
  }
}

export async function updateSpmbMilestone(
  request: Request,
  env: Env,
  corsHeaders: Record<string, string>,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    const body: any = await request.json().catch(() => null);
    if (!body || !body.action) {
      return error('Field action wajib diisi (tes, lulus, tidak_lulus)', 400, corsHeaders);
    }

    const action = String(body.action).toLowerCase();
    if (!['tes', 'lulus', 'tidak_lulus'].includes(action)) {
      return error('Action harus salah satu dari: tes, lulus, tidak_lulus', 400, corsHeaders);
    }

    let status = 'SUDAH DIUJI';
    let kelulusan = null;
    if (action === 'lulus') kelulusan = 'LULUS';
    if (action === 'tidak_lulus') kelulusan = 'TIDAK LULUS';

    const catatan = body.catatan || null;
    const now = new Date().toISOString();

    await env.DB.prepare(`
      UPDATE spmb_students SET
        status = ?,
        kelulusan = COALESCE(?, kelulusan),
        catatan_penguji = COALESCE(?, catatan_penguji),
        -- Milestone 'tes' berarti anak benar-benar diuji → kehadiran terbukti.
        konfirmasi_hadir = CASE WHEN ? = 'SUDAH DIUJI' THEN 'YA' ELSE konfirmasi_hadir END,
        updated_at = ?
      WHERE id = ?
    `).bind(status, kelulusan, catatan, status, now, id).run();

    return json({
      ok: true,
      message: `Status milestone SPMB untuk ${id} berhasil diperbarui menjadi ${action}`,
      action,
      kelulusan,
      status
    }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal update milestone SPMB: ${err.message}`, 500, corsHeaders);
  }
}

// ─── PUSH MILESTONE KE APLIKASI HIJRAH ────────────────────────────────────────

const HIJRAH_HOST = 'https://app.hijrah-attauhid.or.id';

async function sendHijrahMilestone(pendaftaranId: string, action: string, token: string) {
  const res = await fetch(`${HIJRAH_HOST}/api/v1/pendaftaran/${encodeURIComponent(pendaftaranId)}/milestone`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ action }),
  });
  const text = await res.text().catch(() => '');
  return { ok: res.ok, status: res.status, text };
}

/**
 * Kirim milestone hasil seleksi ke aplikasi Hijrah, lalu simpan penandanya
 * (hijrahMilestone) ke data_json D1 agar status sinkronisasi di UI ikut berubah.
 */
export async function pushSpmbMilestoneHijrah(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  try {
    if (!env.HIJRAH_TOKEN) {
      return error('HIJRAH_TOKEN belum dikonfigurasi di Cloudflare Worker', 500, corsHeaders);
    }

    const row = await env.DB.prepare('SELECT * FROM spmb_students WHERE id = ?')
      .bind(id)
      .first<SpmbStudentRow>();
    if (!row) {
      return error('Pendaftar SPMB tidak ditemukan', 404, corsHeaders);
    }

    const kelulusan = String(row.kelulusan || '').toUpperCase().trim();
    if (row.status !== 'SUDAH DIUJI' && !kelulusan) {
      return error('Pendaftar belum diuji — tidak ada milestone yang bisa dikirim.', 400, corsHeaders);
    }

    // Hijrah menerima 'tes' lebih dulu, lalu 'lulus' bila dinyatakan lulus.
    const sent: string[] = [];
    const tesRes = await sendHijrahMilestone(id, 'tes', env.HIJRAH_TOKEN);
    if (!tesRes.ok) {
      return error(`Gagal mengirim milestone 'tes' ke Hijrah (HTTP ${tesRes.status}): ${tesRes.text.slice(0, 200)}`, 502, corsHeaders);
    }
    sent.push('tes');

    if (kelulusan === 'LULUS') {
      const lulusRes = await sendHijrahMilestone(id, 'lulus', env.HIJRAH_TOKEN);
      if (!lulusRes.ok) {
        return error(`Milestone 'tes' terkirim, tetapi 'lulus' gagal (HTTP ${lulusRes.status}): ${lulusRes.text.slice(0, 200)}`, 502, corsHeaders);
      }
      sent.push('lulus');
    }

    let data: Record<string, unknown> = {};
    try { data = JSON.parse(row.data_json || '{}'); } catch {}
    const milestoneNote = sent.join(' + ');
    const now = new Date().toISOString();
    const merged = { ...data, hijrahSyncedAt: now, hijrahMilestone: milestoneNote };

    await env.DB.prepare('UPDATE spmb_students SET data_json = ?, updated_at = ? WHERE id = ?')
      .bind(JSON.stringify(merged), now, id)
      .run();

    return json({
      ok: true,
      message: `Milestone '${milestoneNote}' berhasil dikirim ke Hijrah`,
      milestone: milestoneNote,
      data: merged,
    }, 200, corsHeaders);
  } catch (err: any) {
    return error(`Gagal push milestone ke Hijrah: ${err.message}`, 500, corsHeaders);
  }
}
