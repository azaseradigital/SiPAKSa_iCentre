/**
 * routes/jadwal-akademik.ts
 * Jadwal akademik: mapel, guru, kelas, alokasi, pengaturan, subjects, schedule_configs
 *
 * GET/POST        /api/jadwal-akademik/mapel
 * GET/PUT/DELETE  /api/jadwal-akademik/mapel/:id
 * GET/POST        /api/jadwal-akademik/guru
 * GET/PUT/DELETE  /api/jadwal-akademik/guru/:id
 * GET/POST        /api/jadwal-akademik/kelas
 * GET/PUT/DELETE  /api/jadwal-akademik/kelas/:id
 * GET/POST        /api/jadwal-akademik/alokasi
 * GET/PUT/DELETE  /api/jadwal-akademik/alokasi/:id
 * GET/POST        /api/jadwal-akademik/pengaturan
 * GET             /api/jadwal-akademik/pengaturan?id={id}
 * GET/POST        /api/jadwal-akademik/subjects
 * GET/PUT/DELETE  /api/jadwal-akademik/subjects/:id
 * GET/POST        /api/jadwal-akademik/schedule-configs
 * GET             /api/jadwal-akademik/schedule-configs?id={lembaga}
 *
 * Catatan: jadwal_guru/jadwal_mapel menyimpan institusi sebagai array JSON,
 * dan jadwal_pengaturan menyimpan jp_prioritas_pagi dalam bentuk yang sama —
 * rute ini yang mengubahnya antara teks JSON <-> array agar klien cukup
 * memakai bentuk objek aplikasinya.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

type CorsHeaders = Headers;
const genId = () => crypto.randomUUID();
const now = () => new Date().toISOString();

/**
 * Nilai TEXT di tabel jadwal_* menyimpan JSON (mis. institusi '["SMPITA"]').
 * Pembacaan harus mengembalikan array, bukan string mentah.
 */
function parseJsonArray(val: unknown): any[] {
  if (Array.isArray(val)) return val;
  if (typeof val !== 'string' || !val) return [];
  try {
    const parsed = JSON.parse(val);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    return val ? [val] : [];
  }
}

/** Institusi pada jadwal_guru/jadwal_mapel disimpan sebagai array JSON. */
function toJsonArrayText(val: unknown): string {
  if (Array.isArray(val)) return JSON.stringify(val);
  if (typeof val === 'string' && val.trim().startsWith('[')) return val;
  return JSON.stringify(val ? [val] : []);
}

// ── MAPEL ────────────────────────────────────────────────────────────────────

export async function listMapel(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const institusi = url.searchParams.get('institusi');
  let q = 'SELECT * FROM jadwal_mapel WHERE 1=1';
  const p: string[] = [];
  if (institusi) { q += ' AND institusi LIKE ?'; p.push(`%"${institusi}"%`); }
  q += ' ORDER BY nama_mapel ASC';
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({ ...r, institusi: parseJsonArray(r.institusi) }));
  return json({ ok: true, data: results }, 200, cors);
}

async function upsertMapel(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  await env.DB.prepare(`
    INSERT INTO jadwal_mapel (id,nama_mapel,kode,kategori,durasi_per_jp,warna,prioritas_pagi,institusi)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama_mapel=excluded.nama_mapel, kode=excluded.kode, kategori=excluded.kategori,
      durasi_per_jp=excluded.durasi_per_jp, warna=excluded.warna, prioritas_pagi=excluded.prioritas_pagi, institusi=excluded.institusi
  `).bind(pid, b.namaMapel||b.nama_mapel||'', b.kode||'', b.kategori||'', b.durasiPerJP||b.durasi_per_jp||45,
    b.warna||'', b.prioritasPagi||b.prioritas_pagi ? 1 : 0,
    toJsonArrayText(b.institusi)).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteMapel(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM jadwal_mapel WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── GURU ─────────────────────────────────────────────────────────────────────

export async function listGuru(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const institusi = url.searchParams.get('institusi');
  let q = 'SELECT * FROM jadwal_guru WHERE 1=1';
  const p: string[] = [];
  if (institusi) { q += ' AND (institusi LIKE ? OR institusi IS NULL OR institusi = \'\')'; p.push(`%"${institusi}"%`); }
  q += ' ORDER BY nama ASC';
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    institusi: parseJsonArray(r.institusi),
    mapel_diampu: parseJsonArray(r.mapel_diampu),
    hari_libur: parseJsonArray(r.hari_libur),
    jam_tidak_bersedia: parseJsonArray(r.jam_tidak_bersedia),
  }));
  return json({ ok: true, data: results }, 200, cors);
}

async function upsertGuru(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  const ts = now();
  await env.DB.prepare(`
    INSERT INTO jadwal_guru (id,nama,kode_guru,email,jabatan,institusi,warna,status,mapel_diampu,hari_libur,jam_tidak_bersedia,maksimal_jam_hari,maksimal_jam_minggu,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, kode_guru=excluded.kode_guru, email=excluded.email,
      jabatan=excluded.jabatan, institusi=excluded.institusi, warna=excluded.warna, status=excluded.status,
      mapel_diampu=excluded.mapel_diampu, hari_libur=excluded.hari_libur, jam_tidak_bersedia=excluded.jam_tidak_bersedia,
      maksimal_jam_hari=excluded.maksimal_jam_hari, maksimal_jam_minggu=excluded.maksimal_jam_minggu, updated_at=excluded.updated_at
  `).bind(pid, b.nama||'', b.kodeGuru||b.kode_guru||'', b.email||'', b.jabatan||'', toJsonArrayText(b.institusi),
    b.warna||'', b.status||'aktif',
    JSON.stringify(b.mapelDiampu||b.mapel_diampu||[]),
    JSON.stringify(b.hariLibur||b.hari_libur||[]),
    JSON.stringify(b.jamTidakBersedia||b.jam_tidak_bersedia||[]),
    b.maksimalJamHari||b.maksimal_jam_hari||8, b.maksimalJamMinggu||b.maksimal_jam_minggu||40,
    b.createdAt||b.created_at||ts, ts).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteGuru(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM jadwal_guru WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── KELAS ────────────────────────────────────────────────────────────────────

export async function listKelas(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const institusi = url.searchParams.get('institusi');
  let q = 'SELECT * FROM jadwal_kelas WHERE 1=1';
  const p: string[] = [];
  if (institusi) { q += ' AND institusi = ?'; p.push(institusi); }
  q += ' ORDER BY nama_kelas ASC';
  const rows = await env.DB.prepare(q).bind(...p).all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

async function upsertKelas(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  await env.DB.prepare(`
    INSERT INTO jadwal_kelas (id,nama_kelas,kode_kelas,tingkat,rombel,institusi,tahun_ajaran,wali_kelas_id,wali_kelas_nama)
    VALUES (?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama_kelas=excluded.nama_kelas, kode_kelas=excluded.kode_kelas, tingkat=excluded.tingkat,
      rombel=excluded.rombel, institusi=excluded.institusi, tahun_ajaran=excluded.tahun_ajaran,
      wali_kelas_id=excluded.wali_kelas_id, wali_kelas_nama=excluded.wali_kelas_nama
  `).bind(pid, b.namaKelas||b.nama_kelas||'', b.kodeKelas||b.kode_kelas||'', b.tingkat||'',
    b.rombel||'', b.institusi||'', b.tahunAjaran||b.tahun_ajaran||'',
    b.waliKelasId||b.wali_kelas_id||'', b.waliKelasNama||b.wali_kelas_nama||'').run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteKelas(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM jadwal_kelas WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── ALOKASI JAM ──────────────────────────────────────────────────────────────

export async function listAlokasi(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const institusi = url.searchParams.get('institusi');
  const tahun = url.searchParams.get('tahun_ajaran');
  const semester = url.searchParams.get('semester');
  let q = 'SELECT * FROM jadwal_alokasi WHERE 1=1';
  const p: string[] = [];
  if (institusi) { q += ' AND institusi = ?'; p.push(institusi); }
  if (tahun)     { q += ' AND tahun_ajaran = ?'; p.push(tahun); }
  if (semester)  { q += ' AND semester = ?'; p.push(semester); }
  const rows = await env.DB.prepare(q).bind(...p).all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

async function upsertAlokasi(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  await env.DB.prepare(`
    INSERT INTO jadwal_alokasi (id,mapel_id,kelas_id,guru_id,jp_per_minggu,semester,tahun_ajaran,institusi)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET mapel_id=excluded.mapel_id, kelas_id=excluded.kelas_id, guru_id=excluded.guru_id,
      jp_per_minggu=excluded.jp_per_minggu, semester=excluded.semester, tahun_ajaran=excluded.tahun_ajaran, institusi=excluded.institusi
  `).bind(pid, b.mapelId||b.mapel_id||'', b.kelasId||b.kelas_id||'', b.guruId||b.guru_id||'',
    b.jpPerMinggu||b.jp_per_minggu||0, b.semester||'', b.tahunAjaran||b.tahun_ajaran||'', b.institusi||'').run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteAlokasi(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM jadwal_alokasi WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── PENGATURAN ───────────────────────────────────────────────────────────────

export async function listPengaturan(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  let q = 'SELECT * FROM jadwal_pengaturan WHERE 1=1';
  const p: string[] = [];
  if (id) { q += ' AND id = ?'; p.push(id); }
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    jp_prioritas_pagi: parseJsonArray(r.jp_prioritas_pagi),
    slot_waktu: parseJsonArray(r.slot_waktu),
    hari_aktif: parseJsonArray(r.hari_aktif),
    slot_waktu_per_hari: r.slot_waktu_per_hari ? JSON.parse(r.slot_waktu_per_hari) : {},
  }));
  return json({ ok: true, data: results }, 200, cors);
}

async function upsertPengaturan(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  await env.DB.prepare(`
    INSERT INTO jadwal_pengaturan (id,institusi,semester,tahun_ajaran,jp_prioritas_pagi,hari_aktif,slot_waktu,slot_waktu_per_hari)
    VALUES (?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET institusi=excluded.institusi, semester=excluded.semester, tahun_ajaran=excluded.tahun_ajaran,
      jp_prioritas_pagi=excluded.jp_prioritas_pagi, hari_aktif=excluded.hari_aktif, slot_waktu=excluded.slot_waktu, slot_waktu_per_hari=excluded.slot_waktu_per_hari
  `).bind(pid, b.institusi||'', b.semester||'', b.tahunAjaran||b.tahun_ajaran||'',
    JSON.stringify(b.jpPrioritasPagi||b.jp_prioritas_pagi||[]),
    JSON.stringify(b.hariAktif||b.hari_aktif||[]),
    JSON.stringify(b.slotWaktu||b.slot_waktu||[]),
    JSON.stringify(b.slotWaktuPerHari||b.slot_waktu_per_hari||{})).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── SUBJECTS ─────────────────────────────────────────────────────────────────

export async function listSubjects(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM subjects ORDER BY name ASC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

async function upsertSubject(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || genId();
  await env.DB.prepare(`
    INSERT INTO subjects (id,name,code,color) VALUES (?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET name=excluded.name, code=excluded.code, color=excluded.color
  `).bind(pid, b.name||'', b.code||'', b.color||'').run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

async function deleteSubject(env: Env, cors: CorsHeaders, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM subjects WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── SCHEDULE CONFIGS ─────────────────────────────────────────────────────────

export async function listScheduleConfigs(req: Request, env: Env, cors: CorsHeaders): Promise<Response> {
  const url = new URL(req.url);
  const id = url.searchParams.get('id');
  let q = 'SELECT * FROM schedule_configs WHERE 1=1';
  const p: string[] = [];
  if (id) { q += ' AND id = ?'; p.push(id); }
  const rows = await env.DB.prepare(q).bind(...p).all();
  const results = (rows.results as any[]).map(r => ({ ...r, days: r.days ? JSON.parse(r.days) : {} }));
  return json({ ok: true, data: results }, 200, cors);
}

async function upsertScheduleConfig(req: Request, env: Env, cors: CorsHeaders, id?: string): Promise<Response> {
  const b = await req.json() as any;
  const pid = id || b.id || b.lembaga || genId();
  await env.DB.prepare(`
    INSERT INTO schedule_configs (id,lembaga,days) VALUES (?,?,?)
    ON CONFLICT(id) DO UPDATE SET lembaga=excluded.lembaga, days=excluded.days
  `).bind(pid, b.lembaga||'', JSON.stringify(b.days||{})).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── HANDLER UTAMA ─────────────────────────────────────────────────────────────
export async function handleJadwalAkademik(req: Request, env: Env, cors: CorsHeaders, user: DecodedToken | null, sub: string | null, id: string | null): Promise<Response> {
  const method = req.method.toUpperCase();

  switch (sub) {
    case 'mapel':
      if (!id) {
        if (method === 'GET')  return listMapel(req, env, cors);
        if (method === 'POST') return upsertMapel(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertMapel(req, env, cors, id);
        if (method === 'DELETE') return deleteMapel(env, cors, id);
      }
      break;
    case 'guru':
      if (!id) {
        if (method === 'GET')  return listGuru(req, env, cors);
        if (method === 'POST') return upsertGuru(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertGuru(req, env, cors, id);
        if (method === 'DELETE') return deleteGuru(env, cors, id);
      }
      break;
    case 'kelas':
      if (!id) {
        if (method === 'GET')  return listKelas(req, env, cors);
        if (method === 'POST') return upsertKelas(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertKelas(req, env, cors, id);
        if (method === 'DELETE') return deleteKelas(env, cors, id);
      }
      break;
    case 'alokasi':
      if (!id) {
        if (method === 'GET')  return listAlokasi(req, env, cors);
        if (method === 'POST') return upsertAlokasi(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertAlokasi(req, env, cors, id);
        if (method === 'DELETE') return deleteAlokasi(env, cors, id);
      }
      break;
    case 'pengaturan':
      if (method === 'GET') return listPengaturan(req, env, cors);
      if (method === 'POST' || method === 'PUT') return upsertPengaturan(req, env, cors, id||undefined);
      break;
    case 'subjects':
      if (!id) {
        if (method === 'GET')  return listSubjects(req, env, cors);
        if (method === 'POST') return upsertSubject(req, env, cors);
      } else {
        if (method === 'PUT')    return upsertSubject(req, env, cors, id);
        if (method === 'DELETE') return deleteSubject(env, cors, id);
      }
      break;
    case 'schedule-configs':
      if (method === 'GET') return listScheduleConfigs(req, env, cors);
      if (method === 'POST' || method === 'PUT') return upsertScheduleConfig(req, env, cors, id||undefined);
      break;
  }

  return error('Jadwal akademik endpoint tidak ditemukan', 404, cors);
}
