/**
 * routes/ppak.ts
 * PPAK (Program Pendidikan Al-Quran Keluarga) — CRUD lengkap
 * 
 * GET/POST   /api/ppak/peserta
 * GET/PUT/DELETE /api/ppak/peserta/:id
 * GET/POST   /api/ppak/placement
 * GET/POST   /api/ppak/kehadiran
 * GET/POST   /api/ppak/absensi-logs
 * GET/POST   /api/ppak/halaqah-groups
 * GET/POST   /api/ppak/nilai
 * GET/POST   /api/ppak/kelulusan
 * GET/PUT    /api/ppak/settings
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

type CorsHeaders = Headers;

function genId(): string {
  return crypto.randomUUID();
}

function now(): string {
  return new Date().toISOString();
}

// ── PESERTA ─────────────────────────────────────────────────────────────────

export async function listPpakPeserta(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const url = new URL(req.url);
  const status = url.searchParams.get('status');
  const kelas  = url.searchParams.get('kelas');

  let q = 'SELECT * FROM ppak_peserta WHERE 1=1';
  const params: string[] = [];
  if (status) { q += ' AND status = ?'; params.push(status); }
  if (kelas)  { q += ' AND kelas = ?';  params.push(kelas); }
  q += ' ORDER BY nama ASC';

  const rows = await env.DB.prepare(q).bind(...params).all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function getPpakPeserta(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id: string): Promise<Response> {
  const row = await env.DB.prepare('SELECT * FROM ppak_peserta WHERE id = ?').bind(id).first();
  if (!row) return error('Peserta tidak ditemukan', 404, cors);
  return json({ ok: true, data: row }, 200, cors);
}

export async function upsertPpakPeserta(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  const ts = now();

  await env.DB.prepare(`
    INSERT INTO ppak_peserta (id,nama,wa,anak,jenjang,status,gender,tgl_lahir,alamat,pekerjaan,kemampuan,komitmen,kelas,halaqah,guru,audio_url,created_at,updated_at)
    VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET
      nama=excluded.nama, wa=excluded.wa, anak=excluded.anak, jenjang=excluded.jenjang,
      status=excluded.status, gender=excluded.gender, tgl_lahir=excluded.tgl_lahir,
      alamat=excluded.alamat, pekerjaan=excluded.pekerjaan, kemampuan=excluded.kemampuan,
      komitmen=excluded.komitmen, kelas=excluded.kelas, halaqah=excluded.halaqah,
      guru=excluded.guru, audio_url=excluded.audio_url, updated_at=excluded.updated_at
  `).bind(
    pid, body.nama||'', body.wa||'', body.anak||'', body.jenjang||'',
    body.status||'aktif', body.gender||'', body.tglLahir||body.tgl_lahir||'',
    body.alamat||'', body.pekerjaan||'', body.kemampuan||'',
    body.komitmen ? 1 : 0,
    body.kelas||'', body.halaqah||'', body.guru||'', body.audioUrl||body.audio_url||'',
    body.createdAt||body.created_at||ts, ts
  ).run();

  return json({ ok: true, data: { id: pid } }, 200, cors);
}

export async function deletePpakPeserta(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM ppak_peserta WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── PLACEMENT ────────────────────────────────────────────────────────────────

export async function listPpakPlacement(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_placement ORDER BY tanggal DESC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function upsertPpakPlacement(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_placement (id,nama,nilai,marhalah,penguji,tanggal,audio_url)
    VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET
      nama=excluded.nama, nilai=excluded.nilai, marhalah=excluded.marhalah,
      penguji=excluded.penguji, tanggal=excluded.tanggal, audio_url=excluded.audio_url
  `).bind(pid, body.nama||'', body.nilai||0, body.marhalah||'', body.penguji||'', body.tanggal||'', body.audioUrl||body.audio_url||'').run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── KEHADIRAN ────────────────────────────────────────────────────────────────

export async function listPpakKehadiran(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_kehadiran ORDER BY nama ASC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function upsertPpakKehadiran(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_kehadiran (id,nama,hadir,izin,alfa)
    VALUES (?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, hadir=excluded.hadir, izin=excluded.izin, alfa=excluded.alfa
  `).bind(pid, body.nama||'', body.hadir||0, body.izin||0, body.alfa||0).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── ABSENSI LOGS ─────────────────────────────────────────────────────────────

export async function listPpakAbsensiLogs(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_absensi_logs ORDER BY tanggal DESC').all();
  const results = (rows.results as any[]).map(r => ({ ...r, detail: r.detail ? JSON.parse(r.detail) : {} }));
  return json({ ok: true, data: results }, 200, cors);
}

export async function upsertPpakAbsensiLog(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_absensi_logs (id,tanggal,sesi,guru,halaqah,waktu,detail)
    VALUES (?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET tanggal=excluded.tanggal, sesi=excluded.sesi, guru=excluded.guru, halaqah=excluded.halaqah, waktu=excluded.waktu, detail=excluded.detail
  `).bind(pid, body.tanggal||'', body.sesi||'', body.guru||'', body.halaqah||'', body.waktu||'', JSON.stringify(body.detail||{})).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

export async function deletePpakAbsensiLog(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id: string): Promise<Response> {
  await env.DB.prepare('DELETE FROM ppak_absensi_logs WHERE id = ?').bind(id).run();
  return json({ ok: true }, 200, cors);
}

// ── HALAQAH GROUPS ───────────────────────────────────────────────────────────

export async function listPpakHalaqahGroups(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_halaqah_groups ORDER BY nama ASC').all();
  const results = (rows.results as any[]).map(r => ({
    ...r,
    gurus: r.gurus ? JSON.parse(r.gurus) : [],
    peserta_ids: r.peserta_ids ? JSON.parse(r.peserta_ids) : [],
  }));
  return json({ ok: true, data: results }, 200, cors);
}

export async function upsertPpakHalaqahGroup(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_halaqah_groups (id,nama,marhalah,gurus,peserta_ids)
    VALUES (?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, marhalah=excluded.marhalah, gurus=excluded.gurus, peserta_ids=excluded.peserta_ids
  `).bind(pid, body.nama||'', body.marhalah||'', JSON.stringify(body.gurus||[]), JSON.stringify(body.pesertaIds||body.peserta_ids||[])).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── NILAI ────────────────────────────────────────────────────────────────────

export async function listPpakNilai(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_nilai ORDER BY nama ASC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function upsertPpakNilai(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_nilai (id,nama,marhalah,uts,uas)
    VALUES (?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, marhalah=excluded.marhalah, uts=excluded.uts, uas=excluded.uas
  `).bind(pid, body.nama||'', body.marhalah||'', body.uts||0, body.uas||0).run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── KELULUSAN ────────────────────────────────────────────────────────────────

export async function listPpakKelulusan(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const rows = await env.DB.prepare('SELECT * FROM ppak_kelulusan ORDER BY nama ASC').all();
  return json({ ok: true, data: rows.results }, 200, cors);
}

export async function upsertPpakKelulusan(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null, id?: string): Promise<Response> {
  const body = await req.json() as any;
  const pid = id || body.id || genId();
  await env.DB.prepare(`
    INSERT INTO ppak_kelulusan (id,nama,marhalah,lulus,syahadah)
    VALUES (?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET nama=excluded.nama, marhalah=excluded.marhalah, lulus=excluded.lulus, syahadah=excluded.syahadah
  `).bind(pid, body.nama||'', body.marhalah||'', body.lulus ? 1 : 0, body.syahadah||'').run();
  return json({ ok: true, data: { id: pid } }, 200, cors);
}

// ── SETTINGS ─────────────────────────────────────────────────────────────────

export async function getPpakSettings(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const row = await env.DB.prepare("SELECT * FROM ppak_settings WHERE id = 'main'").first();
  return json({ ok: true, data: row || null }, 200, cors);
}

export async function savePpakSettings(req: Request, env: Env, cors: CorsHeaders, _user: DecodedToken | null): Promise<Response> {
  const body = await req.json() as any;
  await env.DB.prepare(`
    INSERT INTO ppak_settings (id,status,start_date,end_date,wa_group_url,kuota,surat_test,angkatan,updated_at)
    VALUES ('main',?,?,?,?,?,?,?,?)
    ON CONFLICT(id) DO UPDATE SET status=excluded.status, start_date=excluded.start_date, end_date=excluded.end_date,
      wa_group_url=excluded.wa_group_url, kuota=excluded.kuota, surat_test=excluded.surat_test,
      angkatan=excluded.angkatan, updated_at=excluded.updated_at
  `).bind(body.status||'', body.startDate||body.start_date||'', body.endDate||body.end_date||'',
    body.waGroupUrl||body.wa_group_url||'', body.kuota||0, body.suratTest||body.surat_test||'',
    body.angkatan||'', now()).run();
  return json({ ok: true }, 200, cors);
}

// ── HANDLER UTAMA ─────────────────────────────────────────────────────────────
export async function handlePpak(req: Request, env: Env, cors: CorsHeaders, user: DecodedToken | null, sub: string | null, id: string | null): Promise<Response> {
  const method = req.method.toUpperCase();

  switch (sub) {
    case 'peserta':
      if (!id) {
        if (method === 'GET')  return listPpakPeserta(req, env, cors, user);
        if (method === 'POST') return upsertPpakPeserta(req, env, cors, user);
      } else {
        if (method === 'GET')    return getPpakPeserta(req, env, cors, user, id);
        if (method === 'PUT')    return upsertPpakPeserta(req, env, cors, user, id);
        if (method === 'DELETE') return deletePpakPeserta(req, env, cors, user, id);
      }
      break;
    case 'placement':
      if (method === 'GET')  return listPpakPlacement(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakPlacement(req, env, cors, user, id||undefined);
      break;
    case 'kehadiran':
      if (method === 'GET')  return listPpakKehadiran(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakKehadiran(req, env, cors, user, id||undefined);
      break;
    case 'absensi-logs':
      if (method === 'GET')    return listPpakAbsensiLogs(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakAbsensiLog(req, env, cors, user, id||undefined);
      if (method === 'DELETE' && id) return deletePpakAbsensiLog(req, env, cors, user, id);
      break;
    case 'halaqah-groups':
      if (method === 'GET')  return listPpakHalaqahGroups(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakHalaqahGroup(req, env, cors, user, id||undefined);
      break;
    case 'nilai':
      if (method === 'GET')  return listPpakNilai(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakNilai(req, env, cors, user, id||undefined);
      break;
    case 'kelulusan':
      if (method === 'GET')  return listPpakKelulusan(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return upsertPpakKelulusan(req, env, cors, user, id||undefined);
      break;
    case 'settings':
      if (method === 'GET') return getPpakSettings(req, env, cors, user);
      if (method === 'POST' || method === 'PUT') return savePpakSettings(req, env, cors, user);
      break;
  }

  return error('PPAK endpoint tidak ditemukan', 404, cors);
}
