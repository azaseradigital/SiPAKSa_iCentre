/**
 * routes/surat.ts
 *
 * Arsip surat resmi + kotak masuk Yayasan.
 *
 *   GET    /api/surat                     — daftar (filter: status, jenis, lembaga, ref_id, q)
 *   POST   /api/surat                     — buat surat + versi berkas pertama (panitia)
 *   GET    /api/surat/:id                 — detail + riwayat versi
 *   POST   /api/surat/:id/versi           — tambah versi (mis. PDF yang sudah TTD/stempel)
 *   GET    /api/surat/:id/download?v=N    — ambil byte PDF (berguard; ?inline=1 untuk pratinjau)
 *   PATCH  /api/surat/:id                 — ubah metadata / status / versi aktif
 *   PATCH  /api/surat/:id/kirim           — kirim ke Yayasan (status sent_to_foundation)
 *   GET    /api/surat/meta/backend        — backend penyimpanan yang sedang aktif
 *   GET    /api/surat/ttd                 — gambar TTD + stempel per lembaga (lihat routes/surat-ttd.ts)
 *   PUT    /api/surat/ttd                 — simpan gambar TTD satu lembaga (panitia)
 *   DELETE /api/surat/:id                 — hapus surat beserta seluruh versinya
 *
 * Kontrak hak akses (lihat routes/surat-access.ts):
 *   - panitia (Admin / Super Admin / TU / Panitia SPMB) → kelola penuh + baca semua;
 *   - Pengurus Yayasan & Kepala Sekolah → baca, dan hanya surat bersetatus
 *     `sent_to_foundation` (kotak masuk read-only, sama seperti /memo-yayasan);
 *   - role lain → 403.
 *
 * Byte PDF tidak pernah disimpan di D1 — hanya di backend berkas, dan key-nya
 * tidak pernah dibocorkan ke klien (lihat routes/surat-storage.ts).
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { butuhAksesSurat, type SuratAkses } from './surat-access';
import {
  bacaBerkas, hapusBerkas, pilihBackend, simpanBerkas,
  type SuratBackend,
} from './surat-storage';
import { listTtdSurat, simpanTtdSurat } from './surat-ttd';

const nowIso = () => new Date().toISOString();
const uuid = () => crypto.randomUUID();

/** Batas ukuran berkas: surat PDF nyata jauh di bawah ini. */
const MAKS_UKURAN = 8 * 1024 * 1024;

const STATUS = ['draft', 'sent_to_foundation'] as const;
type Status = typeof STATUS[number];

const SUMBER = ['generate_app', 'unggah_ttd'] as const;
type Sumber = typeof SUMBER[number];

// ─── Baris ↔ JSON ─────────────────────────────────────────────────────────────

interface SuratRow {
  id: string;
  jenis: string;
  ref_table: string | null;
  ref_id: string | null;
  nomor_surat: string | null;
  judul: string;
  kepada: string | null;
  lembaga: string | null;
  status: Status;
  versi_aktif: number;
  punya_versi_ttd: number;
  dibuat_oleh: string | null;
  dibuat_oleh_nama: string | null;
  dikirim_ke_yayasan_at: string | null;
  catatan: string | null;
  created_at: string;
  updated_at: string;
  // kolom tambahan hasil join/aggregate pada daftar
  jumlah_versi?: number | null;
  versi_terbaru?: number | null;
}

interface VersiRow {
  id: string;
  surat_id: string;
  versi: number;
  storage_backend: SuratBackend;
  storage_key: string;
  filename: string | null;
  mime: string;
  size_bytes: number | null;
  sumber: Sumber;
  catatan: string | null;
  diunggah_oleh: string | null;
  diunggah_oleh_nama: string | null;
  created_at: string;
}

/** Pemetaan camelCase — sama seperti rowToSpmbStudent di routes/spmb.ts. */
function rowToSurat(r: SuratRow) {
  return {
    id: r.id,
    jenis: r.jenis,
    refTable: r.ref_table ?? undefined,
    refId: r.ref_id ?? undefined,
    nomorSurat: r.nomor_surat ?? undefined,
    judul: r.judul,
    kepada: r.kepada ?? undefined,
    lembaga: r.lembaga ?? undefined,
    status: r.status,
    versiAktif: r.versi_aktif,
    punyaVersiTtd: Number(r.punya_versi_ttd) === 1,
    dibuatOleh: r.dibuat_oleh ?? undefined,
    dibuatOlehNama: r.dibuat_oleh_nama ?? undefined,
    dikirimKeYayasanAt: r.dikirim_ke_yayasan_at ?? undefined,
    catatan: r.catatan ?? undefined,
    createdAt: r.created_at,
    updatedAt: r.updated_at,
    jumlahVersi: Number(r.jumlah_versi ?? 0),
    versiTerbaru: Number(r.versi_terbaru ?? 0),
  };
}

/** Riwayat versi untuk klien — sengaja TANPA storage_key. */
function rowToVersi(v: VersiRow) {
  return {
    id: v.id,
    suratId: v.surat_id,
    versi: v.versi,
    sumber: v.sumber,
    filename: v.filename ?? `surat-v${v.versi}.pdf`,
    mime: v.mime,
    sizeBytes: v.size_bytes ?? 0,
    catatan: v.catatan ?? undefined,
    diunggahOleh: v.diunggah_oleh ?? undefined,
    diunggahOlehNama: v.diunggah_oleh_nama ?? undefined,
    createdAt: v.created_at,
    aktif: false, // diisi pemanggil
  };
}

const trunc = (value: unknown, max: number): string | null => {
  const s = String(value ?? '').trim();
  return s ? s.slice(0, max) : null;
};

// ─── Pembacaan request ────────────────────────────────────────────────────────

interface BerkasMasuk {
  data: ArrayBuffer;
  filename: string;
  mime: string;
}

interface BodySurat {
  jenis?: string;
  judul?: string;
  nomor_surat?: string;
  ref_table?: string;
  ref_id?: string;
  kepada?: string;
  lembaga?: string;
  catatan?: string;
  sumber?: string;
  kirim_ke_yayasan?: boolean;
}

function base64KeArrayBuffer(b64: string): ArrayBuffer {
  const bersih = b64.replace(/^data:[^,]+;base64,/, '').replace(/\s/g, '');
  const bin = atob(bersih);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes.buffer;
}

/**
 * Terima create/versi dalam DUA bentuk:
 *   - multipart/form-data : `payload` (JSON string) + `file`
 *   - application/json    : metadata + `berkas_base64` (+ `filename`, `mime`)
 * Yang kedua dipakai halaman SPMB (jsPDF `doc.output('base64')`) dan untuk
 * mengubah File hasil <input type="file"> menjadi base64 di browser.
 */
async function bacaBodySurat(
  request: Request
): Promise<{ body: BodySurat; berkas: BerkasMasuk | null } | { errorText: string }> {
  const ctype = request.headers.get('content-type') || '';

  if (ctype.includes('multipart/form-data')) {
    const form = await request.formData();
    const payload = form.get('payload');
    let body: BodySurat = {};
    if (typeof payload === 'string' && payload.trim()) {
      try { body = JSON.parse(payload) as BodySurat; }
      catch { return { errorText: 'Field payload bukan JSON yang valid' }; }
    }
    // FormDataEntryValue = string | File; instanceof butuh sisi object type.
    const file = form.get('file') as unknown;
    if (file instanceof File) {
      const data = await file.arrayBuffer();
      return { body, berkas: { data, filename: file.name || 'surat.pdf', mime: file.type || 'application/pdf' } };
    }
    return { body, berkas: null };
  }

  let raw = '';
  try { raw = await request.text(); } catch { raw = ''; }
  let body: BodySurat = {};
  if (raw.trim()) {
    try { body = JSON.parse(raw) as BodySurat & { berkas_base64?: string; filename?: string; mime?: string }; }
    catch { return { errorText: 'Body JSON tidak valid' }; }
  }
  const b64 = (body as { berkas_base64?: string }).berkas_base64;
  if (typeof b64 === 'string' && b64.trim()) {
    let data: ArrayBuffer;
    try { data = base64KeArrayBuffer(b64); }
    catch { return { errorText: 'Berkas base64 tidak dapat dibaca' }; }
    const meta = body as { filename?: string; mime?: string };
    return {
      body,
      berkas: {
        data,
        filename: (meta.filename || 'surat.pdf').slice(0, 180),
        mime: (meta.mime || 'application/pdf').slice(0, 80),
      },
    };
  }
  return { body, berkas: null };
}

// ─── Util versi ───────────────────────────────────────────────────────────────

async function versiTerakhir(env: Env, suratId: string): Promise<number> {
  const row = await env.DB
    .prepare('SELECT MAX(versi) AS v FROM surat_versi WHERE surat_id = ?')
    .bind(suratId)
    .first<{ v: number | null }>();
  return Number(row?.v ?? 0);
}

async function tambahVersiKeDb(
  env: Env,
  suratId: string,
  berkas: BerkasMasuk,
  sumber: Sumber,
  akses: SuratAkses,
  catatan: string | null
): Promise<VersiRow> {
  if (berkas.data.byteLength > MAKS_UKURAN) {
    throw new Error(`Berkas terlalu besar (${Math.round(berkas.data.byteLength / 1024 / 1024)} MB); maksimal 8 MB`);
  }
  const backend = pilihBackend(env);
  if (!backend) throw new Error('Penyimpanan berkas belum siap di server');

  const versi = (await versiTerakhir(env, suratId)) + 1;
  const keyBase = `surat/${suratId}/v${versi}`;
  const tersimpan = await simpanBerkas(env, keyBase, berkas.data, berkas.mime, berkas.filename);

  const row: VersiRow = {
    id: uuid(),
    surat_id: suratId,
    versi,
    storage_backend: tersimpan.backend,
    storage_key: tersimpan.key,
    filename: berkas.filename,
    mime: berkas.mime || 'application/pdf',
    size_bytes: tersimpan.sizeBytes,
    sumber,
    catatan,
    diunggah_oleh: akses.email || akses.uid,
    diunggah_oleh_nama: akses.email,
    created_at: nowIso(),
  };

  await env.DB.prepare(`
    INSERT INTO surat_versi
      (id, surat_id, versi, storage_backend, storage_key, filename, mime, size_bytes,
       sumber, catatan, diunggah_oleh, diunggah_oleh_nama, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).bind(
    row.id, row.surat_id, row.versi, row.storage_backend, row.storage_key, row.filename,
    row.mime, row.size_bytes, row.sumber, row.catatan, row.diunggah_oleh, row.diunggah_oleh_nama, row.created_at
  ).run();

  return row;
}

// ─── Handler ──────────────────────────────────────────────────────────────────

export async function listSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'view');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);
  const { akses } = izin;

  const url = new URL(request.url);
  const clauses: string[] = ['1=1'];
  const params: string[] = [];

  const status = url.searchParams.get('status');
  const jenis = url.searchParams.get('jenis');
  const lembaga = url.searchParams.get('lembaga');
  const refId = url.searchParams.get('ref_id');
  const q = (url.searchParams.get('q') || '').trim();

  // Pengawas (Yayasan / Kepsek) hanya melihat kotak masuknya sendiri.
  if (akses.isViewerOnly) {
    clauses.push("s.status = 'sent_to_foundation'");
  } else if (status && STATUS.includes(status as Status)) {
    clauses.push('s.status = ?');
    params.push(status);
  }
  if (jenis) { clauses.push('s.jenis = ?'); params.push(jenis); }
  if (lembaga && lembaga !== 'ALL') { clauses.push('s.lembaga = ?'); params.push(lembaga); }
  if (refId) { clauses.push('s.ref_id = ?'); params.push(refId); }
  if (q) {
    clauses.push('(s.judul LIKE ? OR s.nomor_surat LIKE ? OR s.kepada LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }

  const { results } = await env.DB.prepare(`
    SELECT s.*,
           (SELECT COUNT(*)  FROM surat_versi v WHERE v.surat_id = s.id) AS jumlah_versi,
           (SELECT MAX(v.versi) FROM surat_versi v WHERE v.surat_id = s.id) AS versi_terbaru
    FROM surat_resmi s
    WHERE ${clauses.join(' AND ')}
    ORDER BY s.updated_at DESC
    -- "Unduh semua" di /surat-yayasan mengemas daftar yang dikembalikan di sini,
    -- jadi plafon yang terlalu rendah membuat arsip diam-diam kurang lengkap.
    LIMIT 1000
  `).bind(...params).all<SuratRow>();

  const data = (results || []).map(rowToSurat);
  return json({
    ok: true,
    data,
    total: data.length,
    meta: { akses: akses.isViewerOnly ? 'baca_saja' : 'kelola', backend: pilihBackend(env) },
  }, 200, corsHeaders);
}

export async function detailSurat(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'view');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const surat = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  if (!surat) return error('Surat tidak ditemukan', 404, corsHeaders);
  if (izin.akses.isViewerOnly && surat.status !== 'sent_to_foundation') {
    return error('Surat ini belum dikirim ke Yayasan', 403, corsHeaders);
  }

  const { results } = await env.DB
    .prepare('SELECT * FROM surat_versi WHERE surat_id = ? ORDER BY versi DESC')
    .bind(id).all<VersiRow>();
  const versi = (results || []).map(v => ({ ...rowToVersi(v), aktif: v.versi === surat.versi_aktif }));

  return json({ ok: true, data: { ...rowToSurat(surat), versi } }, 200, corsHeaders);
}

export async function buatSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'manage');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);
  const { akses } = izin;

  const baca = await bacaBodySurat(request);
  if ('errorText' in baca) return error(baca.errorText, 400, corsHeaders);
  const { body, berkas } = baca;

  const judul = trunc(body.judul, 200);
  const jenis = trunc(body.jenis, 60);
  if (!jenis) return error('Field `jenis` wajib diisi', 400, corsHeaders);
  if (!judul) return error('Field `judul` wajib diisi', 400, corsHeaders);

  const sumberRaw = String(body.sumber ?? 'generate_app');
  const sumber: Sumber = (SUMBER as readonly string[]).includes(sumberRaw) ? (sumberRaw as Sumber) : 'generate_app';
  const mauKirim = body.kirim_ke_yayasan === true;

  const id = uuid();
  const stamp = nowIso();
  const status: Status = mauKirim ? 'sent_to_foundation' : 'draft';

  const inserted = await env.DB.prepare(`
    INSERT INTO surat_resmi
      (id, jenis, ref_table, ref_id, nomor_surat, judul, kepada, lembaga, status,
       versi_aktif, punya_versi_ttd, dibuat_oleh, dibuat_oleh_nama,
       dikirim_ke_yayasan_at, catatan, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?)
  `).bind(
    id, jenis, trunc(body.ref_table, 60), trunc(body.ref_id, 80), trunc(body.nomor_surat, 120),
    judul, trunc(body.kepada, 200), trunc(body.lembaga, 40), status,
    akses.email || akses.uid, akses.email,
    mauKirim ? stamp : null, trunc(body.catatan, 500), stamp, stamp
  ).run();

  if (berkas) {
    try {
      const v = await tambahVersiKeDb(env, id, berkas, sumber, akses, trunc(body.catatan, 500));
      await env.DB.prepare(`
        UPDATE surat_resmi
        SET versi_aktif = ?, punya_versi_ttd = ?, updated_at = ?
        WHERE id = ?
      `).bind(v.versi, v.sumber === 'unggah_ttd' ? 1 : 0, nowIso(), id).run();
    } catch (err) {
      // Berkas gagal tersimpan → jangan tinggalkan surat tanpa isi.
      await env.DB.prepare('DELETE FROM surat_resmi WHERE id = ?').bind(id).run();
      console.error('[surat] gagal menyimpan berkas baru', err);
      return error((err as Error).message || 'Gagal menyimpan berkas surat', 500, corsHeaders);
    }
  } else if (pilihBackend(env) === null) {
    return error('Penyimpanan berkas belum siap di server', 503, corsHeaders);
  }

  const meta = inserted.meta as Record<string, unknown> | undefined;
  const surat = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  return json({
    ok: true,
    data: surat ? { ...rowToSurat(surat), jumlahVersi: berkas ? 1 : 0, versiTerbaru: berkas ? 1 : 0 } : { id },
    meta: { changed: meta?.changed, backend: pilihBackend(env) },
  }, 201, corsHeaders);
}

export async function tambahVersi(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'manage');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const surat = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  if (!surat) return error('Surat tidak ditemukan', 404, corsHeaders);

  const baca = await bacaBodySurat(request);
  if ('errorText' in baca) return error(baca.errorText, 400, corsHeaders);
  if (!baca.berkas) return error('Berkas PDF belum disertakan', 400, corsHeaders);

  const sumberRaw = String(baca.body.sumber ?? 'unggah_ttd');
  const sumber: Sumber = (SUMBER as readonly string[]).includes(sumberRaw) ? (sumberRaw as Sumber) : 'unggah_ttd';

  let v: VersiRow;
  try {
    v = await tambahVersiKeDb(env, id, baca.berkas, sumber, izin.akses, trunc(baca.body.catatan, 500));
  } catch (err) {
    console.error('[surat] gagal menambah versi', err);
    return error((err as Error).message || 'Gagal menyimpan versi berkas', 500, corsHeaders);
  }

  // Flag punya_versi_ttd monotonic: sekali ada versi bertanda tangan, tetap tercatat.
  await env.DB.prepare(`
    UPDATE surat_resmi
    SET versi_aktif = ?,
        punya_versi_ttd = ?,
        updated_at = ?
    WHERE id = ?
  `).bind(
    v.versi,
    (Number(surat.punya_versi_ttd) === 1 || v.sumber === 'unggah_ttd') ? 1 : 0,
    nowIso(),
    id
  ).run();

  const { results } = await env.DB
    .prepare('SELECT * FROM surat_versi WHERE surat_id = ? ORDER BY versi DESC')
    .bind(id).all<VersiRow>();
  const versi = (results || []).map(r => ({ ...rowToVersi(r), aktif: r.versi === v.versi }));

  const baru = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  return json({
    ok: true,
    data: { ...rowToSurat(baru as SuratRow), versi },
    meta: { versiBaru: v.versi, backend: v.storage_backend },
  }, 201, corsHeaders);
}

export async function ubahSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string,
  action: string | null
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'manage');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const surat = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  if (!surat) return error('Surat tidak ditemukan', 404, corsHeaders);

  let body: Record<string, unknown> = {};
  try {
    const raw = await request.text();
    if (raw.trim()) body = JSON.parse(raw) as Record<string, unknown>;
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  // PATCH /:id/kirim — aksi khusus, tidak perlu body.
  if (action === 'kirim') body = { ...body, status: 'sent_to_foundation' };

  const sets: string[] = [];
  const params: Array<string | number | null> = [];
  const teks = (v: unknown, max: number) => (String(v ?? '').trim() ? String(v).trim().slice(0, max) : null);

  if ('judul' in body) { const t = teks(body.judul, 200); if (!t) return error('Judul tidak boleh kosong', 400, corsHeaders); sets.push('judul = ?'); params.push(t); }
  if ('nomor_surat' in body) { sets.push('nomor_surat = ?'); params.push(teks(body.nomor_surat, 120)); }
  if ('kepada' in body) { sets.push('kepada = ?'); params.push(teks(body.kepada, 200)); }
  if ('lembaga' in body) { sets.push('lembaga = ?'); params.push(teks(body.lembaga, 40)); }
  if ('catatan' in body) { sets.push('catatan = ?'); params.push(teks(body.catatan, 500)); }

  if ('versi_aktif' in body) {
    const target = Number(body.versi_aktif);
    const { results } = await env.DB.prepare('SELECT versi FROM surat_versi WHERE surat_id = ?').bind(id).all<{ versi: number }>();
    const tersedia = (results || []).map(r => Number(r.versi));
    if (!tersedia.includes(target)) return error(`Versi ${target} tidak tersedia`, 400, corsHeaders);
    sets.push('versi_aktif = ?');
    params.push(target);
  }

  if ('status' in body) {
    const target = String(body.status);
    if (!STATUS.includes(target as Status)) return error('Status tidak dikenal', 400, corsHeaders);
    sets.push('status = ?');
    params.push(target);
    // Waktu pengiriman dibekukan saat surat masuk kotak masuk, dan dibersihkan
    // bila ditarik kembali menjadi draf.
    sets.push('dikirim_ke_yayasan_at = ?');
    params.push(target === 'sent_to_foundation'
      ? (surat.dikirim_ke_yayasan_at || nowIso())
      : null);
  }

  if (!sets.length) return error('Tidak ada perubahan yang dikirim', 400, corsHeaders);

  sets.push('updated_at = ?');
  params.push(nowIso(), id);
  await env.DB.prepare(`UPDATE surat_resmi SET ${sets.join(', ')} WHERE id = ?`).bind(...params).run();

  const baru = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  return json({ ok: true, data: rowToSurat(baru as SuratRow) }, 200, corsHeaders);
}

export async function unduhSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'view');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const surat = await env.DB.prepare('SELECT * FROM surat_resmi WHERE id = ?').bind(id).first<SuratRow>();
  if (!surat) return error('Surat tidak ditemukan', 404, corsHeaders);
  if (izin.akses.isViewerOnly && surat.status !== 'sent_to_foundation') {
    return error('Surat ini belum dikirim ke Yayasan', 403, corsHeaders);
  }

  const url = new URL(request.url);
  const diminta = Number(url.searchParams.get('v') ?? surat.versi_aktif);
  const target = Number.isFinite(diminta) && diminta > 0 ? diminta : surat.versi_aktif;

  const v = await env.DB
    .prepare('SELECT * FROM surat_versi WHERE surat_id = ? AND versi = ?')
    .bind(id, target).first<VersiRow>();
  if (!v) return error(`Versi ${target} tidak ditemukan untuk surat ini`, 404, corsHeaders);

  let berkas = null as Awaited<ReturnType<typeof bacaBerkas>>;
  try {
    berkas = await bacaBerkas(env, v.storage_backend, v.storage_key);
  } catch (err) {
    console.error('[surat] gagal membaca berkas', err);
    return error((err as Error).message || 'Gagal membaca berkas surat', 502, corsHeaders);
  }
  if (!berkas) return error('Berkas tidak ditemukan di penyimpanan. Unggah ulang versinya.', 404, corsHeaders);

  const inline = url.searchParams.get('inline') === '1';
  const nama = (v.filename || `surat-${surat.id.slice(0, 8)}-v${v.versi}.pdf`).replace(/[^\w.\-]/g, '_');

  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', v.mime || 'application/pdf');
  headers.set('Content-Length', String(berkas.data.byteLength));
  headers.set('Content-Disposition', `${inline ? 'inline' : 'attachment'}; filename="${nama}"`);
  // Berkas berisi data pribadi: tidak boleh disimpan cache bersama/proxy.
  headers.set('Cache-Control', 'private, no-store');
  return new Response(berkas.data, { status: 200, headers });
}

export async function hapusSurat(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'manage');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const { results } = await env.DB
    .prepare('SELECT storage_backend, storage_key FROM surat_versi WHERE surat_id = ?')
    .bind(id).all<{ storage_backend: SuratBackend; storage_key: string }>();

  for (const row of results || []) {
    await hapusBerkas(env, row.storage_backend, row.storage_key);
  }

  await env.DB.prepare('DELETE FROM surat_versi WHERE surat_id = ?').bind(id).run();
  const { meta } = await env.DB.prepare('DELETE FROM surat_resmi WHERE id = ?').bind(id).run();

  return json({ ok: true, data: { id, dihapus: Number(meta?.changes ?? 0) } }, 200, corsHeaders);
}

// ─── Dispatcher ───────────────────────────────────────────────────────────────

export async function handleSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string | null,
  action: string | null
): Promise<Response> {
  const method = request.method.toUpperCase();

  if (!id) {
    if (method === 'GET') return listSurat(request, env, corsHeaders, user);
    if (method === 'POST') return buatSurat(request, env, corsHeaders, user);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  if (id === 'meta' && action === 'backend') {
    // Hanya informatif, tapi tetap berguard: jangan umumkan konfigurasi server
    // ke pengunjung anonim.
    const izin = await butuhAksesSurat(env, user, 'view');
    if (!izin.ok) return error(izin.message, izin.status, corsHeaders);
    const backend = pilihBackend(env);
    return json({
      ok: true,
      data: {
        backend,
        siap: Boolean(backend),
        pesan: backend ? null : 'Penyimpanan berkas belum siap di server',
      },
    }, 200, corsHeaders);
  }

  // Gambar TTD/stempel per lembaga. `ttd` bukan UUID sehingga tidak mungkin
  // bertabrakan dengan id surat.
  if (id === 'ttd') {
    if (method === 'GET') return listTtdSurat(env, corsHeaders, user);
    if (method === 'PUT') return simpanTtdSurat(request, env, corsHeaders, user);
    return error('Method tidak didukung', 405, corsHeaders);
  }

  if (action === 'download') {
    if (method === 'GET') return unduhSurat(request, env, corsHeaders, user, id);
    return error('Method tidak didukung', 405, corsHeaders);
  }
  if (action === 'versi') {
    if (method === 'POST') return tambahVersi(request, env, corsHeaders, user, id);
    return error('Method tidak didukung', 405, corsHeaders);
  }
  if (action === 'kirim') {
    if (method === 'PATCH' || method === 'POST') return ubahSurat(request, env, corsHeaders, user, id, 'kirim');
    return error('Method tidak didukung', 405, corsHeaders);
  }

  if (method === 'GET') return detailSurat(env, corsHeaders, user, id);
  if (method === 'PATCH' || method === 'PUT') return ubahSurat(request, env, corsHeaders, user, id, null);
  if (method === 'DELETE') return hapusSurat(env, corsHeaders, user, id);
  return error('Method tidak didukung', 405, corsHeaders);
}
