/**
 * routes/kegiatan-siaran.ts
 * Siaran kegiatan: tampilan proyektor bersama untuk semua ruang acara.
 *
 * Alur: panitia mengunggah materi (slide gambar), mengatur state tampilan
 * (idle/materi/pengumuman/video) lewat panel; proyektor di setiap ruang
 * membuka GET publik /api/kegiatan-panitia/:id/siaran dan polling beberapa
 * detik sekali sehingga semua layar menampilkan hal yang sama.
 *
 * Endpoint publik (tanpa sesi):
 *   GET /api/kegiatan-panitia/:id/siaran
 *
 * Endpoint panitia (butuh hak ubah acara — dijaga handleKegiatanPanitia):
 *   GET    /api/kegiatan-panitia/:id/siaran-materi
 *   POST   /api/kegiatan-panitia/:id/siaran-materi
 *   PUT    /api/kegiatan-panitia/:id/siaran-materi?itemId=...
 *   DELETE /api/kegiatan-panitia/:id/siaran-materi?itemId=...
 *   PUT    /api/kegiatan-panitia/:id/siaran
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';

const TAMPILAN = new Set(['idle', 'materi', 'pengumuman', 'video']);
const MAX_SLIDES = 200;
const MAX_SLIDE_URL = 700;

const txt = (value: unknown, max = 2000): string =>
  String(value ?? '').trim().slice(0, max);

const nowIso = () => new Date().toISOString();

const readBody = async (req: Request): Promise<Record<string, unknown>> => {
  try {
    const body = await req.json();
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  } catch {
    return {};
  }
};

interface MateriRow {
  id: string;
  kegiatan_id: string;
  judul: string;
  slides: string;
  urutan: number;
  created_at: string;
  updated_at: string;
}

interface StateRow {
  kegiatan_id: string;
  aktif: number;
  tampilan: string;
  materi_id: string;
  halaman: number;
  pengumuman: string;
  video_url: string;
  diubah_oleh: string;
  diubah_pada: string;
}

const parseSlides = (raw: unknown): string[] => {
  try {
    const arr = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (!Array.isArray(arr)) return [];
    return arr
      .map(item => txt(item, MAX_SLIDE_URL))
      .filter(url => /^https:\/\//i.test(url))
      .slice(0, MAX_SLIDES);
  } catch {
    return [];
  }
};

const FALLBACK_STATE: StateRow = {
  kegiatan_id: '',
  aktif: 0,
  tampilan: 'idle',
  materi_id: '',
  halaman: 0,
  pengumuman: '',
  video_url: '',
  diubah_oleh: '',
  diubah_pada: '',
};

async function bacaState(env: Env, eventId: string): Promise<StateRow> {
  const row = await env.DB
    .prepare(`SELECT * FROM kegiatan_panitia_siaran_state WHERE kegiatan_id = ?`)
    .bind(eventId)
    .first<StateRow>();
  return row ? { ...FALLBACK_STATE, ...row } : { ...FALLBACK_STATE, kegiatan_id: eventId };
}

async function bacaMateri(env: Env, eventId: string, materiId: string): Promise<MateriRow | null> {
  if (!materiId) return null;
  return env.DB
    .prepare(`SELECT * FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?`)
    .bind(materiId, eventId)
    .first<MateriRow>();
}

const bentukStateMateri = (materi: MateriRow) => {
  const slides = parseSlides(materi.slides);
  return {
    id: materi.id,
    judul: materi.judul,
    slides,
    urutan: Number(materi.urutan || 0),
    created_at: materi.created_at,
    updated_at: materi.updated_at,
  };
};

/** Jam WIB saat ini sebagai tanggal ISO + menit sejak tengah malam. */
const jamWibSekarang = (): { tanggal: string; menit: number } => {
  const wib = new Date(Date.now() + 7 * 60 * 60 * 1000);
  return {
    tanggal: wib.toISOString().slice(0, 10),
    menit: wib.getUTCHours() * 60 + wib.getUTCMinutes(),
  };
};

const menitDariTeks = (value?: string): number | null => {
  const match = /^\s*(\d{1,2})\s*[.:]\s*(\d{2})(?!\d)/.exec(value || '');
  if (!match) return null;
  const jam = Number(match[1]);
  const menit = Number(match[2]);
  if (jam > 23 || menit > 59) return null;
  return jam * 60 + menit;
};

/** Cari agenda yang sedang berlangsung pada menit tertentu; jam non-numerik dilewati. */
export const pilihSesiBerjalan = <T extends { waktu_mulai: string; waktu_selesai: string }>(
  rows: T[],
  menit: number,
): T | null => {
  for (const row of rows) {
    const mulai = menitDariTeks(row.waktu_mulai);
    const selesai = menitDariTeks(row.waktu_selesai);
    if (mulai !== null && selesai !== null && menit >= mulai && menit < selesai) {
      return row;
    }
  }
  return null;
};

async function sesiBerjalan(
  env: Env,
  eventId: string,
): Promise<{ agenda: string; pic: string; waktu_mulai: string; waktu_selesai: string } | null> {
  const { tanggal, menit } = jamWibSekarang();
  const rows = await env.DB
    .prepare(`
      SELECT waktu_mulai, waktu_selesai, agenda, pic
      FROM kegiatan_panitia_rundown
      WHERE kegiatan_id = ? AND tanggal = ?
      ORDER BY urutan
    `)
    .bind(eventId, tanggal)
    .all<{ waktu_mulai: string; waktu_selesai: string; agenda: string; pic: string }>();

  const aktif = pilihSesiBerjalan(rows.results || [], menit);
  if (!aktif) return null;
  return {
    agenda: aktif.agenda,
    pic: aktif.pic || '',
    waktu_mulai: aktif.waktu_mulai,
    waktu_selesai: aktif.waktu_selesai,
  };
}

/** GET publik: hanya data yang memang ditampilkan di proyektor. */
export async function publicSiaranKegiatan(
  env: Env,
  eventId: string,
  cors: Headers,
): Promise<Response> {
  const event = await env.DB
    .prepare(`SELECT id, nama, lokasi, tanggal_mulai, tanggal_selesai FROM kegiatan_panitia WHERE id = ?`)
    .bind(eventId)
    .first<{
      id: string; nama: string; lokasi: string; tanggal_mulai: string; tanggal_selesai: string;
    }>();
  if (!event) return error('Acara tidak ditemukan', 404, cors);

  const [state, sesi] = await Promise.all([
    bacaState(env, eventId),
    sesiBerjalan(env, eventId),
  ]);
  const materiRow = state.materi_id ? await bacaMateri(env, eventId, state.materi_id) : null;
  const materi = materiRow ? bentukStateMateri(materiRow) : null;
  const jumlahSlide = materi?.slides.length ?? 0;
  const halaman = jumlahSlide > 0
    ? Math.min(Math.max(0, Math.trunc(Number(state.halaman) || 0)), jumlahSlide - 1)
    : 0;

  return json({
    ok: true,
    data: {
      event,
      sesi_berjalan: sesi,
      siaran: {
        aktif: Boolean(state.aktif),
        tampilan: TAMPILAN.has(state.tampilan) ? state.tampilan : 'idle',
        pengumuman: state.pengumuman,
        video_url: state.video_url,
        halaman,
        materi: materi ? { id: materi.id, judul: materi.judul, slides: materi.slides } : null,
        diubah_pada: state.diubah_pada,
      },
    },
  }, 200, cors);
}

const bentukStatePanel = (state: StateRow) => ({
  aktif: Boolean(state.aktif),
  tampilan: TAMPILAN.has(state.tampilan) ? state.tampilan : 'idle',
  materi_id: state.materi_id,
  halaman: Number(state.halaman) || 0,
  pengumuman: state.pengumuman,
  video_url: state.video_url,
  diubah_oleh: state.diubah_oleh,
  diubah_pada: state.diubah_pada,
});

export async function daftarMateriSiaran(
  env: Env,
  eventId: string,
  cors: Headers,
): Promise<Response> {
  const [rows, state] = await Promise.all([
    env.DB
      .prepare(`
        SELECT * FROM kegiatan_panitia_siaran_materi
        WHERE kegiatan_id = ?
        ORDER BY urutan, created_at
      `)
      .bind(eventId)
      .all<MateriRow>(),
    bacaState(env, eventId),
  ]);

  return json({
    ok: true,
    data: {
      materi: (rows.results || []).map(bentukStateMateri),
      state: bentukStatePanel(state),
    },
  }, 200, cors);
}

export async function simpanMateriSiaran(
  request: Request,
  env: Env,
  eventId: string,
  itemId: string | null,
  cors: Headers,
): Promise<Response> {
  const body = await readBody(request);
  const judul = txt(body.judul, 200);
  if (!judul) return error('Judul materi wajib diisi', 400, cors);

  const slidesMentah = Array.isArray(body.slides) ? body.slides : [];
  const slides = slidesMentah
    .map(item => txt(item, MAX_SLIDE_URL))
    .filter(url => /^https:\/\//i.test(url));
  if (slides.length === 0) return error('Materi minimal memiliki satu slide', 400, cors);
  if (slides.length > MAX_SLIDES) {
    return error(`Materi maksimal ${MAX_SLIDES} slide`, 400, cors);
  }

  const id = itemId || `srn_${crypto.randomUUID()}`;
  if (itemId) {
    const ada = await env.DB
      .prepare(`SELECT id FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?`)
      .bind(itemId, eventId)
      .first<{ id: string }>();
    if (!ada) return error('Materi siaran tidak ditemukan pada acara ini', 404, cors);
  }

  const urutan = Number.isFinite(Number(body.urutan))
    ? Number(body.urutan)
    : (await env.DB
        .prepare(`SELECT COALESCE(MAX(urutan), 0) + 1 AS next FROM kegiatan_panitia_siaran_materi WHERE kegiatan_id = ?`)
        .bind(eventId)
        .first<{ next: number }>())?.next ?? 1;

  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_siaran_materi
      (id, kegiatan_id, judul, slides, urutan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(id) DO UPDATE SET
      judul = excluded.judul,
      slides = excluded.slides,
      urutan = excluded.urutan,
      updated_at = excluded.updated_at
  `).bind(id, eventId, judul, JSON.stringify(slides), urutan, nowIso(), nowIso()).run();

  // Halaman aktif ikut dijepit agar tidak menunjuk slide yang sudah tidak ada.
  await env.DB.prepare(`
    UPDATE kegiatan_panitia_siaran_state
    SET halaman = ?, diubah_pada = ?
    WHERE kegiatan_id = ? AND materi_id = ? AND halaman > ?
  `).bind(Math.max(0, slides.length - 1), nowIso(), eventId, id, Math.max(0, slides.length - 1)).run();

  return json({
    ok: true,
    data: { id, judul, slides, urutan },
  }, 200, cors);
}

export async function hapusMateriSiaran(
  env: Env,
  eventId: string,
  itemId: string,
  cors: Headers,
): Promise<Response> {
  const ada = await env.DB
    .prepare(`SELECT id FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .first<{ id: string }>();
  if (!ada) return error('Materi siaran tidak ditemukan pada acara ini', 404, cors);

  await env.DB
    .prepare(`DELETE FROM kegiatan_panitia_siaran_materi WHERE id = ? AND kegiatan_id = ?`)
    .bind(itemId, eventId)
    .run();
  await env.DB.prepare(`
    UPDATE kegiatan_panitia_siaran_state
    SET materi_id = '', halaman = 0,
        tampilan = CASE WHEN tampilan = 'materi' THEN 'idle' ELSE tampilan END,
        diubah_pada = ?
    WHERE kegiatan_id = ? AND materi_id = ?
  `).bind(nowIso(), eventId, itemId).run();

  return json({ ok: true, data: null }, 200, cors);
}

const YOUTUBE_PATTERN = /^(https?:\/\/)?(www\.|m\.)?(youtube\.com|youtu\.be)\//i;
const MEDIA_PATTERN = /\.(mp4|webm|ogg|ogv|m3u8)(\?.*)?$/i;

export const tautanVideoSah = (value: string): boolean => {
  if (!/^https?:\/\//i.test(value)) return false;
  return YOUTUBE_PATTERN.test(value) || MEDIA_PATTERN.test(value);
};

export async function simpanStateSiaran(
  request: Request,
  env: Env,
  eventId: string,
  user: DecodedToken,
  cors: Headers,
): Promise<Response> {
  const body = await readBody(request);
  const tampilan = TAMPILAN.has(String(body.tampilan)) ? String(body.tampilan) : 'idle';
  const aktif = body.aktif === true || body.aktif === 1 || body.aktif === 'true' ? 1 : 0;
  const pengumuman = txt(body.pengumuman, 1000);
  const videoUrl = txt(body.video_url, 500);
  const materiId = txt(body.materi_id, 100);
  let halaman = Number.isFinite(Number(body.halaman))
    ? Math.max(0, Math.trunc(Number(body.halaman)))
    : 0;

  let materi: MateriRow | null = null;
  if (materiId) {
    materi = await bacaMateri(env, eventId, materiId);
    if (!materi) return error('Materi siaran tidak ditemukan pada acara ini', 400, cors);
  }
  if (tampilan === 'materi') {
    if (!materi) return error('Pilih materi yang akan ditampilkan', 400, cors);
    const jumlahSlide = parseSlides(materi.slides).length;
    if (jumlahSlide === 0) return error('Materi siaran belum memiliki slide', 400, cors);
    halaman = Math.min(halaman, Math.max(0, jumlahSlide - 1));
  }
  if (tampilan === 'pengumuman' && !pengumuman) {
    return error('Tulis isi pengumuman yang akan ditampilkan', 400, cors);
  }
  if (tampilan === 'video') {
    if (!videoUrl) return error('Tempel tautan video yang akan ditampilkan', 400, cors);
    if (!tautanVideoSah(videoUrl)) {
      return error('Tautan video harus URL YouTube atau berkas video (mp4/webm)', 400, cors);
    }
  }

  const waktu = nowIso();
  await env.DB.prepare(`
    INSERT INTO kegiatan_panitia_siaran_state
      (kegiatan_id, aktif, tampilan, materi_id, halaman, pengumuman, video_url, diubah_oleh, diubah_pada)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(kegiatan_id) DO UPDATE SET
      aktif = excluded.aktif,
      tampilan = excluded.tampilan,
      materi_id = excluded.materi_id,
      halaman = excluded.halaman,
      pengumuman = excluded.pengumuman,
      video_url = excluded.video_url,
      diubah_oleh = excluded.diubah_oleh,
      diubah_pada = excluded.diubah_pada
  `).bind(
    eventId,
    aktif,
    tampilan,
    materiId,
    halaman,
    pengumuman,
    videoUrl,
    txt(user.email, 200),
    waktu,
  ).run();

  return json({
    ok: true,
    data: {
      state: {
        aktif: Boolean(aktif),
        tampilan,
        materi_id: materiId,
        halaman,
        pengumuman,
        video_url: videoUrl,
        diubah_oleh: txt(user.email, 200),
        diubah_pada: waktu,
      },
    },
  }, 200, cors);
}
