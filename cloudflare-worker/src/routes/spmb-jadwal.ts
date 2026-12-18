/**
 * routes/spmb-jadwal.ts
 * Jadwal Tes SPMB, Tugas Hafalan, Dokumen Persyaratan, Assign Santri & Konfirmasi
 *
 * GET    /api/spmb-jadwal                    — list slot jadwal
 * POST   /api/spmb-jadwal                    — buat slot baru (auth)
 * PUT    /api/spmb-jadwal/:id                — edit slot (auth)
 * DELETE /api/spmb-jadwal/:id                — hapus slot (auth)
 *
 * GET    /api/spmb-tugas-hafalan             — list tugas hafalan
 * PUT    /api/spmb-tugas-hafalan/:id         — update tugas hafalan (auth)
 * POST   /api/spmb-tugas-hafalan             — tambah tugas hafalan (auth)
 * DELETE /api/spmb-tugas-hafalan/:id         — hapus tugas hafalan (auth)
 *
 * GET    /api/spmb-dokumen-persyaratan       — list dokumen
 * PUT    /api/spmb-dokumen-persyaratan/:id   — update dokumen (auth)
 * POST   /api/spmb-dokumen-persyaratan       — tambah dokumen (auth)
 * DELETE /api/spmb-dokumen-persyaratan/:id   — hapus dokumen (auth)
 *
 * PATCH  /api/spmb/:id/jadwal                — assign/unassign slot ke santri (auth)
 * PATCH  /api/spmb/:id/konfirmasi            — update status konfirmasi hadir (auth)
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

function nowIso() { return new Date().toISOString(); }
function nanoid() { return `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`; }

// ─── SPMB JADWAL ─────────────────────────────────────────────────────────────

export async function handleSpmbJadwal(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // GET list
  if (!id && method === 'GET') {
    const lembaga = url.searchParams.get('lembaga');
    const tanggal = url.searchParams.get('tanggal');
    let q = 'SELECT * FROM spmb_jadwal_tes WHERE 1=1';
    const params: string[] = [];
    if (lembaga && lembaga !== 'ALL') { q += ' AND lembaga = ?'; params.push(lembaga); }
    if (tanggal) { q += ' AND tanggal = ?'; params.push(tanggal); }
    q += ' ORDER BY tanggal ASC, jam_mulai ASC';

    const { results } = await env.DB.prepare(q).bind(...params).all();
    const jadwalList = (results || []) as any[];

    // Hitung jumlah santri per slot
    const ids = jadwalList.map((j: any) => j.id);
    const countMap: Record<string, number> = {};
    if (ids.length > 0) {
      const placeholders = ids.map(() => '?').join(',');
      const { results: counts } = await env.DB.prepare(
        `SELECT jadwal_id, COUNT(*) as jumlah FROM spmb_students WHERE jadwal_id IN (${placeholders}) GROUP BY jadwal_id`
      ).bind(...ids).all();
      (counts || []).forEach((c: any) => { countMap[c.jadwal_id] = c.jumlah; });
    }

    const data = jadwalList.map((j: any) => ({
      ...j,
      terisi: countMap[j.id] || 0,
    }));
    return json({ ok: true, data }, 200, corsHeaders);
  }

  // GET single
  if (id && method === 'GET') {
    const row = await env.DB.prepare('SELECT * FROM spmb_jadwal_tes WHERE id = ?').bind(id).first();
    if (!row) return error('Slot jadwal tidak ditemukan', 404, corsHeaders);
    const { results: santri } = await env.DB.prepare(
      "SELECT id, no_tes, lembaga, data_json, konfirmasi_hadir, wa_sent_at FROM spmb_students WHERE jadwal_id = ?"
    ).bind(id).all();
    return json({ ok: true, data: { ...row, peserta: santri || [] } }, 200, corsHeaders);
  }

  // POST create
  if (!id && method === 'POST') {
    const body: any = await request.json().catch(() => null);
    if (!body?.lembaga || !body?.tanggal || !body?.jam_mulai || !body?.jam_selesai || !body?.tempat) {
      return error('Field wajib: lembaga, tanggal, jam_mulai, jam_selesai, tempat', 400, corsHeaders);
    }
    const newId = `jadwal_${body.lembaga}_${body.tanggal.replace(/-/g,'')}_${nanoid()}`;
    const now = nowIso();
    await env.DB.prepare(`
      INSERT INTO spmb_jadwal_tes (id, lembaga, nama_sesi, tanggal, jam_mulai, jam_selesai, tempat, kapasitas, catatan, created_by, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      newId, body.lembaga, body.nama_sesi || `Sesi ${body.lembaga}`, body.tanggal,
      body.jam_mulai, body.jam_selesai, body.tempat,
      body.kapasitas ?? 10, body.catatan ?? null,
      _user?.email ?? null, now, now
    ).run();
    return json({ ok: true, data: { id: newId }, message: 'Slot jadwal berhasil dibuat' }, 200, corsHeaders);
  }

  // PUT update
  if (id && method === 'PUT') {
    const body: any = await request.json().catch(() => null);
    if (!body) return error('Payload tidak valid', 400, corsHeaders);
    const existing: any = await env.DB.prepare('SELECT * FROM spmb_jadwal_tes WHERE id = ?').bind(id).first();
    if (!existing) return error('Slot jadwal tidak ditemukan', 404, corsHeaders);
    await env.DB.prepare(`
      UPDATE spmb_jadwal_tes SET
        nama_sesi = ?, tanggal = ?, jam_mulai = ?, jam_selesai = ?,
        tempat = ?, kapasitas = ?, catatan = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      body.nama_sesi ?? existing.nama_sesi,
      body.tanggal ?? existing.tanggal,
      body.jam_mulai ?? existing.jam_mulai,
      body.jam_selesai ?? existing.jam_selesai,
      body.tempat ?? existing.tempat,
      body.kapasitas ?? existing.kapasitas,
      body.catatan !== undefined ? body.catatan : existing.catatan,
      nowIso(), id
    ).run();
    return json({ ok: true, message: 'Slot jadwal berhasil diperbarui' }, 200, corsHeaders);
  }

  // DELETE
  if (id && method === 'DELETE') {
    // Cek apakah ada santri yang sudah di-assign
    const { results: peserta } = await env.DB.prepare(
      'SELECT COUNT(*) as cnt FROM spmb_students WHERE jadwal_id = ?'
    ).bind(id).all();
    const cnt = (peserta?.[0] as any)?.cnt || 0;
    if (cnt > 0) return error(`Slot masih memiliki ${cnt} peserta. Pindahkan dulu sebelum hapus.`, 400, corsHeaders);
    await env.DB.prepare('DELETE FROM spmb_jadwal_tes WHERE id = ?').bind(id).run();
    return json({ ok: true, message: 'Slot jadwal berhasil dihapus' }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}

// ─── SPMB TUGAS HAFALAN ───────────────────────────────────────────────────────

export async function handleSpmbTugasHafalan(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // GET list
  if (!id && method === 'GET') {
    const lembaga = url.searchParams.get('lembaga');
    let q = 'SELECT * FROM spmb_tugas_hafalan WHERE 1=1';
    const params: string[] = [];
    if (lembaga && lembaga !== 'ALL') { q += ' AND lembaga = ?'; params.push(lembaga); }
    q += ' ORDER BY lembaga, tipe_santri, urutan ASC';
    const { results } = await env.DB.prepare(q).bind(...params).all();
    return json({ ok: true, data: results || [] }, 200, corsHeaders);
  }

  // POST create
  if (!id && method === 'POST') {
    const body: any = await request.json().catch(() => null);
    if (!body?.lembaga || !body?.label || !body?.deskripsi) {
      return error('Field wajib: lembaga, label, deskripsi', 400, corsHeaders);
    }
    const newId = `haf_${body.lembaga}_${body.tipe_santri || 'non_alumni'}_${nanoid()}`;
    const now = nowIso();
    await env.DB.prepare(`
      INSERT INTO spmb_tugas_hafalan (id, lembaga, tipe_santri, label, deskripsi, surah_from, ayat_from, surah_to, ayat_to, aktif, urutan, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      newId, body.lembaga, body.tipe_santri || 'non_alumni',
      body.label, body.deskripsi,
      body.surah_from ?? null, body.ayat_from ?? null,
      body.surah_to ?? null, body.ayat_to ?? null,
      body.aktif ?? 1, body.urutan ?? 0, now, now
    ).run();
    return json({ ok: true, data: { id: newId }, message: 'Tugas hafalan berhasil ditambahkan' }, 200, corsHeaders);
  }

  // PUT update
  if (id && method === 'PUT') {
    const body: any = await request.json().catch(() => null);
    if (!body) return error('Payload tidak valid', 400, corsHeaders);
    const existing: any = await env.DB.prepare('SELECT * FROM spmb_tugas_hafalan WHERE id = ?').bind(id).first();
    if (!existing) return error('Tugas hafalan tidak ditemukan', 404, corsHeaders);
    await env.DB.prepare(`
      UPDATE spmb_tugas_hafalan SET
        tipe_santri = ?, label = ?, deskripsi = ?,
        surah_from = ?, ayat_from = ?, surah_to = ?, ayat_to = ?,
        aktif = ?, urutan = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      body.tipe_santri ?? existing.tipe_santri,
      body.label ?? existing.label,
      body.deskripsi ?? existing.deskripsi,
      body.surah_from !== undefined ? body.surah_from : existing.surah_from,
      body.ayat_from !== undefined ? body.ayat_from : existing.ayat_from,
      body.surah_to !== undefined ? body.surah_to : existing.surah_to,
      body.ayat_to !== undefined ? body.ayat_to : existing.ayat_to,
      body.aktif !== undefined ? body.aktif : existing.aktif,
      body.urutan !== undefined ? body.urutan : existing.urutan,
      nowIso(), id
    ).run();
    return json({ ok: true, message: 'Tugas hafalan berhasil diperbarui' }, 200, corsHeaders);
  }

  // DELETE
  if (id && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM spmb_tugas_hafalan WHERE id = ?').bind(id).run();
    return json({ ok: true, message: 'Tugas hafalan berhasil dihapus' }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}

// ─── SPMB DOKUMEN PERSYARATAN ─────────────────────────────────────────────────

export async function handleSpmbDokumen(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string | null,
): Promise<Response> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // GET list
  if (!id && method === 'GET') {
    const lembaga = url.searchParams.get('lembaga');
    let q = 'SELECT * FROM spmb_dokumen_persyaratan WHERE 1=1';
    const params: string[] = [];
    if (lembaga && lembaga !== 'ALL') { q += ' AND lembaga = ?'; params.push(lembaga); }
    q += ' ORDER BY lembaga, urutan ASC';
    const { results } = await env.DB.prepare(q).bind(...params).all();
    return json({ ok: true, data: results || [] }, 200, corsHeaders);
  }

  // POST create
  if (!id && method === 'POST') {
    const body: any = await request.json().catch(() => null);
    if (!body?.lembaga || !body?.nama_dokumen) {
      return error('Field wajib: lembaga, nama_dokumen', 400, corsHeaders);
    }
    const newId = `dok_${body.lembaga}_${nanoid()}`;
    const now = nowIso();
    await env.DB.prepare(`
      INSERT INTO spmb_dokumen_persyaratan (id, lembaga, nama_dokumen, keterangan, wajib, urutan, aktif, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).bind(
      newId, body.lembaga, body.nama_dokumen,
      body.keterangan ?? null, body.wajib ?? 1, body.urutan ?? 0, body.aktif ?? 1,
      now, now
    ).run();
    return json({ ok: true, data: { id: newId }, message: 'Dokumen persyaratan berhasil ditambahkan' }, 200, corsHeaders);
  }

  // PUT update
  if (id && method === 'PUT') {
    const body: any = await request.json().catch(() => null);
    if (!body) return error('Payload tidak valid', 400, corsHeaders);
    const existing: any = await env.DB.prepare('SELECT * FROM spmb_dokumen_persyaratan WHERE id = ?').bind(id).first();
    if (!existing) return error('Dokumen persyaratan tidak ditemukan', 404, corsHeaders);
    await env.DB.prepare(`
      UPDATE spmb_dokumen_persyaratan SET
        nama_dokumen = ?, keterangan = ?, wajib = ?, urutan = ?, aktif = ?, updated_at = ?
      WHERE id = ?
    `).bind(
      body.nama_dokumen ?? existing.nama_dokumen,
      body.keterangan !== undefined ? body.keterangan : existing.keterangan,
      body.wajib !== undefined ? body.wajib : existing.wajib,
      body.urutan !== undefined ? body.urutan : existing.urutan,
      body.aktif !== undefined ? body.aktif : existing.aktif,
      nowIso(), id
    ).run();
    return json({ ok: true, message: 'Dokumen persyaratan berhasil diperbarui' }, 200, corsHeaders);
  }

  // DELETE
  if (id && method === 'DELETE') {
    await env.DB.prepare('DELETE FROM spmb_dokumen_persyaratan WHERE id = ?').bind(id).run();
    return json({ ok: true, message: 'Dokumen persyaratan berhasil dihapus' }, 200, corsHeaders);
  }

  return error('Method tidak didukung', 405, corsHeaders);
}

// ─── ASSIGN JADWAL KE SANTRI ──────────────────────────────────────────────────

export async function assignJadwalToSantri(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  santriId: string,
): Promise<Response> {
  const body: any = await request.json().catch(() => null);
  if (!body) return error('Payload tidak valid', 400, corsHeaders);

  // Validasi slot ada jika di-assign (bukan null/unassign)
  if (body.jadwal_id) {
    const slot: any = await env.DB.prepare('SELECT * FROM spmb_jadwal_tes WHERE id = ?').bind(body.jadwal_id).first();
    if (!slot) return error('Slot jadwal tidak ditemukan', 404, corsHeaders);

    // Cek kapasitas
    const { results: cnt } = await env.DB.prepare(
      'SELECT COUNT(*) as jumlah FROM spmb_students WHERE jadwal_id = ? AND id != ?'
    ).bind(body.jadwal_id, santriId).all();
    const terisi = (cnt?.[0] as any)?.jumlah || 0;
    if (terisi >= slot.kapasitas) {
      return error(`Slot sudah penuh (${terisi}/${slot.kapasitas} peserta)`, 400, corsHeaders);
    }
  }

  await env.DB.prepare(
    'UPDATE spmb_students SET jadwal_id = ?, updated_at = ? WHERE id = ?'
  ).bind(body.jadwal_id ?? null, nowIso(), santriId).run();

  return json({ ok: true, message: body.jadwal_id ? 'Santri berhasil di-assign ke jadwal' : 'Santri berhasil di-unassign dari jadwal' }, 200, corsHeaders);
}

// ─── ASSIGN JADWAL BULK ───────────────────────────────────────────────────────

export async function assignJadwalBulk(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
): Promise<Response> {
  const body: any = await request.json().catch(() => null);
  if (!body?.jadwal_id || !Array.isArray(body?.santri_ids) || body.santri_ids.length === 0) {
    return error('Field wajib: jadwal_id, santri_ids (array)', 400, corsHeaders);
  }

  const slot: any = await env.DB.prepare('SELECT * FROM spmb_jadwal_tes WHERE id = ?').bind(body.jadwal_id).first();
  if (!slot) return error('Slot jadwal tidak ditemukan', 404, corsHeaders);

  const { results: cnt } = await env.DB.prepare(
    'SELECT COUNT(*) as jumlah FROM spmb_students WHERE jadwal_id = ?'
  ).bind(body.jadwal_id).all();
  const terisi = (cnt?.[0] as any)?.jumlah || 0;
  const sisa = slot.kapasitas - terisi;

  if (body.santri_ids.length > sisa) {
    return error(`Slot hanya tersisa ${sisa} tempat, tapi ${body.santri_ids.length} santri dipilih`, 400, corsHeaders);
  }

  const now = nowIso();
  const statements = body.santri_ids.map((sid: string) =>
    env.DB.prepare('UPDATE spmb_students SET jadwal_id = ?, updated_at = ? WHERE id = ?').bind(body.jadwal_id, now, sid)
  );
  await env.DB.batch(statements);

  return json({ ok: true, count: body.santri_ids.length, message: `${body.santri_ids.length} santri berhasil di-assign ke jadwal` }, 200, corsHeaders);
}

// ─── UPDATE KONFIRMASI HADIR ──────────────────────────────────────────────────

export async function updateKonfirmasiHadir(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  santriId: string,
): Promise<Response> {
  const body: any = await request.json().catch(() => null);
  if (!body?.konfirmasi_hadir || !['YA', 'TIDAK', 'BELUM'].includes(body.konfirmasi_hadir)) {
    return error('Field konfirmasi_hadir wajib diisi: YA | TIDAK | BELUM', 400, corsHeaders);
  }

  // Peserta yang sudah diuji pasti hadir — bukti itu lebih kuat daripada centang
  // panitia, jadi jangan biarkan 'TIDAK'/'BELUM' menimpa kehadiran mereka.
  // (Aturan tampilan yang sama: src/lib/spmbAttendance.ts di frontend.)
  if (body.konfirmasi_hadir !== 'YA') {
    const row = await env.DB.prepare('SELECT status FROM spmb_students WHERE id = ?')
      .bind(santriId).first<{ status: string | null }>();
    if (String(row?.status || '').toUpperCase() === 'SUDAH DIUJI') {
      return error(
        'Peserta ini sudah diuji, jadi kehadiran tercatat otomatis sebagai HADIR. ' +
        'Ubah statusnya lewat hasil tes, bukan tombol konfirmasi.',
        400, corsHeaders
      );
    }
  }

  const now = nowIso();
  await env.DB.prepare(
    'UPDATE spmb_students SET konfirmasi_hadir = ?, konfirmasi_at = ?, updated_at = ? WHERE id = ?'
  ).bind(
    body.konfirmasi_hadir === 'BELUM' ? null : body.konfirmasi_hadir,
    body.konfirmasi_hadir === 'BELUM' ? null : now,
    now, santriId
  ).run();

  return json({ ok: true, message: 'Status konfirmasi kehadiran berhasil diperbarui' }, 200, corsHeaders);
}

// ─── TANDAI WA TERKIRIM ───────────────────────────────────────────────────────

/**
 * Penanda "sudah diserahkan ke orang tua" per jenis berkas. Tiga jenis ini
 * memakai jalur kirim yang berbeda dan bisa terjadi pada nomor yang sama,
 * jadi masing-masing punya kolom sendiri:
 * - `jadwal`      → `wa_sent_at` (WA undangan tes, tab Jadwal Tes)
 * - `kelulusan`   → `wa_sent_kelulusan_at` (WA pengumuman hasil, migrasi 055)
 * - `surat`       → `surat_sent_at` (PDF Surat Keterangan diserahkan, migrasi 065)
 * Nilai tak dikenal ditolak lewat tabel ini — nama kolom tidak pernah dibangun
 * dari input klien.
 */
const KOLOM_WA: Record<string, string> = {
  jadwal: 'wa_sent_at',
  kelulusan: 'wa_sent_kelulusan_at',
  surat: 'surat_sent_at',
};

/** Kolom target + pesan error bila `jenis` bukan kunci yang sah. */
function kolomWa(jenis: unknown): { kolom: string; jenis: string } | { error: string } {
  const key = String(jenis ?? 'jadwal').trim().toLowerCase();
  const kolom = KOLOM_WA[key];
  return kolom
    ? { kolom, jenis: key }
    : { error: `Jenis penanda tidak dikenal: ${key}. Gunakan 'jadwal', 'kelulusan' atau 'surat'.` };
}

export async function markWaSent(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  santriId: string,
): Promise<Response> {
  const body: any = await request.json().catch(() => ({}));
  const ditentukan = kolomWa(body?.jenis);
  if ('error' in ditentukan) return error(ditentukan.error, 400, corsHeaders);

  // "Belum jadi / salah centang" harus bisa dibatalkan, terutama untuk penanda
  // surat yang dipasang manual tanpa bukti pengiriman.
  const hapus = body?.hapus === true || body?.hapus === '1' || body?.hapus === 1;
  const now = hapus ? null : nowIso();
  await env.DB.prepare(
    `UPDATE spmb_students SET ${ditentukan.kolom} = ?, updated_at = ? WHERE id = ?`
  ).bind(now, nowIso(), santriId).run();
  return json({ ok: true, message: hapus ? 'Status terkirim berhasil dibatalkan' : 'Status terkirim berhasil ditandai', jenis: ditentukan.jenis, hapus, [ditentukan.kolom]: now }, 200, corsHeaders);
}

// ─── BULK MARK WA SENT ────────────────────────────────────────────────────────

export async function markWaSentBulk(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
): Promise<Response> {
  const body: any = await request.json().catch(() => null);
  if (!Array.isArray(body?.santri_ids) || body.santri_ids.length === 0) {
    return error('Field wajib: santri_ids (array)', 400, corsHeaders);
  }
  const ditentukan = kolomWa(body?.jenis);
  if ('error' in ditentukan) return error(ditentukan.error, 400, corsHeaders);

  const hapus = body?.hapus === true || body?.hapus === '1' || body?.hapus === 1;
  const now = nowIso();
  const nilai = hapus ? null : now;
  const statements = body.santri_ids.map((sid: string) =>
    env.DB.prepare(`UPDATE spmb_students SET ${ditentukan.kolom} = ?, updated_at = ? WHERE id = ?`).bind(nilai, now, sid)
  );
  await env.DB.batch(statements);
  return json({ ok: true, count: body.santri_ids.length, jenis: ditentukan.jenis, hapus, message: `${body.santri_ids.length} ${ditentukan.jenis === 'surat' ? 'surat' : 'WA'} berhasil ditandai ${hapus ? 'belum diserahkan' : 'terkirim'}` }, 200, corsHeaders);
}
