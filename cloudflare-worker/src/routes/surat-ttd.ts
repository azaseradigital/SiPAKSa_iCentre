/**
 * routes/surat-ttd.ts
 *
 * Gambar tanda tangan + stempel Kepala Sekolah per lembaga, dipakai generator
 * Surat Keterangan SPMB supaya arsip yang dikirim ke Yayasan tidak berkop kosong.
 *
 * Kenapa di D1 dan bukan Cloudinary: gambarnya kecil (baris internal_memos
 * menyimpan TTD 69 KB + stempel 125 KB sejak lama tanpa masalah), dan URL publik
 * tanda tangan sangat mudah disalahgunakan. Browser mendapat byte gambar hanya
 * lewat endpoint berguard ini — sama seperti berkas PDF surat.
 *
 * GET /api/surat/ttd  → view                        → { [lembaga]: { tandaTangan, stempel, updatedAt } }
 * PUT /api/surat/ttd  → Super Admin / Kepala Sekolah → body { lembaga, tanda_tangan|null, stempel|null }
 *
 * GET tetap longgar karena generator Surat Keterangan butuh byte gambar untuk
 * siapa pun yang mencetak surat; PUT dikunci supaya TU/panitia tidak bisa
 * menukar tanda tangan pejabat.
 *
 * Nilai null pada PUT menghapus gambar lembaga itu (UI menyimpan sepasang
 * gambar sekaligus, jadi tidak perlu endpoint hapus tersendiri).
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { butuhAksesSurat, butuhAksesTtdSurat } from './surat-access';

/** Kunci yang sama dengan kepalaMap di sisi aplikasi (TK bukan singkatan SD). */
const LEMBAGA_TTD = ['TK', 'SDITA', 'SMPITA', 'SMAITA', 'MTA'] as const;
type LembagaTtd = typeof LEMBAGA_TTD[number];

/** Batas panjang data URL per gambar (±300 KB byte) — penanda unggahan mentah. */
const MAKS_GAMBAR = 400_000;

const DATA_URL_PATTERN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

interface TtdRow {
  lembaga: string;
  tanda_tangan: string | null;
  stempel: string | null;
  updated_at: string;
}

/** Validasi ketat: hanya data URL PNG/JPEG yang boleh masuk D1. */
const gambarValid = (teks: string): boolean => DATA_URL_PATTERN.test(teks);

export async function listTtdSurat(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const izin = await butuhAksesSurat(env, user, 'view');
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const { results } = await env.DB
    .prepare('SELECT lembaga, tanda_tangan, stempel, updated_at FROM surat_ttd')
    .all<TtdRow>();

  const data: Record<string, { tandaTangan: string | null; stempel: string | null; updatedAt: string }> = {};
  for (const row of results || []) {
    data[row.lembaga] = {
      tandaTangan: row.tanda_tangan ?? null,
      stempel: row.stempel ?? null,
      updatedAt: row.updated_at,
    };
  }
  return json({ ok: true, data }, 200, corsHeaders);
}

export async function simpanTtdSurat(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const izin = await butuhAksesTtdSurat(env, user);
  if (!izin.ok) return error(izin.message, izin.status, corsHeaders);

  const body = await request.json().catch(() => null) as
    | { lembaga?: unknown; tanda_tangan?: unknown; stempel?: unknown }
    | null;
  if (!body) return error('Body JSON tidak valid', 400, corsHeaders);

  const lembaga = String(body.lembaga ?? '').trim().toUpperCase();
  if (!(LEMBAGA_TTD as readonly string[]).includes(lembaga)) {
    return error(`Lembaga tidak dikenal. Pilihan: ${LEMBAGA_TTD.join(', ')}`, 400, corsHeaders);
  }

  const tandaTangan = String(body.tanda_tangan ?? '').trim();
  const stempel = String(body.stempel ?? '').trim();
  if (!tandaTangan && !stempel) {
    await env.DB.prepare('DELETE FROM surat_ttd WHERE lembaga = ?').bind(lembaga).run();
    return json({ ok: true, data: { lembaga, dihapus: true } }, 200, corsHeaders);
  }

  if (tandaTangan.length > MAKS_GAMBAR || stempel.length > MAKS_GAMBAR) {
    return error('Gambar terlalu besar. Gunakan hasil pindai yang sudah diperkecil.', 413, corsHeaders);
  }
  if (tandaTangan && !gambarValid(tandaTangan)) return error('Tanda tangan harus berkas PNG/JPEG', 400, corsHeaders);
  if (stempel && !gambarValid(stempel)) return error('Stempel harus berkas PNG/JPEG', 400, corsHeaders);

  const berkasTtd = tandaTangan || null;
  const berkasStempel = stempel || null;

  await env.DB.prepare(`
    INSERT INTO surat_ttd (lembaga, tanda_tangan, stempel, diunggah_oleh, diunggah_oleh_nama, updated_at)
    VALUES (?, ?, ?, ?, ?, datetime('now'))
    ON CONFLICT(lembaga) DO UPDATE SET
      tanda_tangan = excluded.tanda_tangan,
      stempel = excluded.stempel,
      diunggah_oleh = excluded.diunggah_oleh,
      diunggah_oleh_nama = excluded.diunggah_oleh_nama,
      updated_at = excluded.updated_at
  `).bind(
    lembaga as LembagaTtd,
    berkasTtd,
    berkasStempel,
    izin.akses.uid,
    izin.akses.email
  ).run();

  return json({
    ok: true,
    data: { lembaga, tandaTangan: berkasTtd, stempel: berkasStempel },
  }, 200, corsHeaders);
}
