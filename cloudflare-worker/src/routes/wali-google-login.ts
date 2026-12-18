/**
 * routes/wali-google-login.ts
 *
 * Post /api/wali-login-links/google — { idToken } (Google Firebase ID token)
 *
 * Wali yang sudah pernah memverifikasi ID Santri + tanggal lahir di akun Google
 * ini tidak perlu mengulang verifikasi: Worker memeriksa ID token Google,
 * mencari tautan `wali_google_links`, lalu mencetak custom token akun wali
 * keluarga `@ortu.icentre.id` yang tertaut. Tanpa tautan, klien lanjut ke alur
 * biasa (termasuk dialog verifikasi ID Santri).
 */

import type { Env } from '../types';
import { json, error } from '../cors';
import { verifyFirebaseToken } from '../auth';
import { signCustomToken } from './sso';
import { serviceAccountFirebase } from '../lib/firebase-admin';
import { terlaluSering } from '../lib/wali-rate-limit';
import {
  bolehCatatTautanGoogle,
  profilWaliStaf,
  type KandidatTautanGoogle,
} from './wali-google-aturan';

const PROJECT_IDS = ['sipaksa-icentre-874ee', 'icentre-attauhid'];
const ORTU_DOMAIN = '@ortu.icentre.id';

export interface IdentitasGoogleTerverifikasi {
  uid: string;
  email: string;
}

/** Verifikasi Firebase ID token milik sesi Google di klien (signature + aud/iss). */
export async function verifikasiIdTokenGoogle(idToken: string): Promise<IdentitasGoogleTerverifikasi | null> {
  try {
    const token = String(idToken || '').trim();
    if (!token) return null;
    const decoded = await verifyFirebaseToken(token, PROJECT_IDS);
    const uid = String(decoded.uid || '').trim();
    const email = String(decoded.email || '').trim().toLowerCase();
    if (!uid || !email) return null;
    return { uid, email };
  } catch {
    return null;
  }
}

/** Email terdaftar sebagai staf aktif di direktori D1 (authorized_staff/admin_users). */
export async function emailStafAktif(env: Env, email: string): Promise<boolean> {
  const emailLower = String(email || '').trim().toLowerCase();
  if (!emailLower) return false;
  try {
    const staf = await env.DB.prepare(
      `SELECT 1 AS ada FROM authorized_staff
       WHERE LOWER(email) = ? AND (status IS NULL OR LOWER(status) NOT IN ('nonaktif', 'keluar'))
       LIMIT 1`
    ).bind(emailLower).first<any>();
    if (staf) return true;
    const admin = await env.DB.prepare(
      'SELECT 1 AS ada FROM admin_users WHERE LOWER(email) = ? AND is_active = 1 LIMIT 1'
    ).bind(emailLower).first<any>();
    return Boolean(admin);
  } catch {
    return false;
  }
}

/** Profil D1 uid Google punya bukti role/jabatan staf? */
export async function profilStafGoogle(env: Env, uid: string): Promise<boolean> {
  const googleUid = String(uid || '').trim();
  if (!googleUid) return false;
  try {
    const row = await env.DB.prepare(
      'SELECT role, position, raw_json FROM users WHERE uid = ? LIMIT 1'
    ).bind(googleUid).first<any>();
    if (!row) return false;
    return profilWaliStaf(row.role, row.position, row.raw_json);
  } catch {
    return false;
  }
}

/** Simpan pengingat Google uid yang sudah lolos verifikasi ID Santri + TTL. */
export async function catatTautanGoogleWali(env: Env, kandidat: KandidatTautanGoogle): Promise<boolean> {
  if (!bolehCatatTautanGoogle(kandidat)) return false;
  const googleUid = String(kandidat.googleUid ?? '').trim();
  const googleEmail = String(kandidat.googleEmail ?? '').trim().toLowerCase();
  const waliUid = String(kandidat.waliUid ?? '').trim();
  const now = new Date().toISOString();
  try {
    await env.DB.prepare(
      `INSERT INTO wali_google_links (google_uid, google_email, wali_uid, verified_at, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(google_uid) DO UPDATE SET
         google_email = excluded.google_email,
         wali_uid = excluded.wali_uid,
         verified_at = excluded.verified_at`
    ).bind(googleUid, googleEmail, waliUid, now, now).run();
    return true;
  } catch (err: any) {
    // Tabel baru ada setelah migrasi 090; login tetap jalan tanpa tautan.
    console.warn('[waliLoginLinks] Tautan Google wali gagal dicatat:', err?.message);
    return false;
  }
}

export async function waliGoogleLogin(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }

  const ip = request.headers.get('cf-connecting-ip') || 'tanpa-ip';
  try {
    if (await terlaluSering(env, `google|${ip}`, 40)) {
      return error('Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.', 429, corsHeaders);
    }
  } catch (err: any) {
    console.warn('[waliGoogleLogin] limiter dilewati:', err?.message);
  }

  const google = await verifikasiIdTokenGoogle(String(body.idToken || ''));
  if (!google) {
    return error('Sesi Google tidak valid atau sudah kedaluwarsa. Silakan login ulang.', 401, corsHeaders);
  }

  const staf = (await emailStafAktif(env, google.email)) || (await profilStafGoogle(env, google.uid));
  if (staf) return json({ ok: true, data: { linked: false } }, 200, corsHeaders);

  let waliUid = '';
  try {
    const link = await env.DB.prepare(
      'SELECT wali_uid FROM wali_google_links WHERE google_uid = ? LIMIT 1'
    ).bind(google.uid).first<{ wali_uid?: string }>();
    waliUid = String(link?.wali_uid || '').trim();
  } catch (err: any) {
    console.warn('[waliGoogleLogin] tabel wali_google_links belum tersedia:', err?.message);
    return json({ ok: true, data: { linked: false } }, 200, corsHeaders);
  }
  if (!waliUid) return json({ ok: true, data: { linked: false } }, 200, corsHeaders);

  let waliEmail = '';
  try {
    const wali = await env.DB.prepare(
      'SELECT uid, email, is_active FROM users WHERE uid = ? LIMIT 1'
    ).bind(waliUid).first<any>();
    waliEmail = String(wali?.email || '').trim().toLowerCase();
    const aktif = wali && (wali.is_active === undefined || wali.is_active === 1 || wali.is_active === true);
    if (!aktif || !waliEmail.endsWith(ORTU_DOMAIN)) {
      return json({ ok: true, data: { linked: false } }, 200, corsHeaders);
    }
  } catch (err: any) {
    console.warn('[waliGoogleLogin] gagal membaca akun wali tertaut:', err?.message);
    return json({ ok: true, data: { linked: false } }, 200, corsHeaders);
  }

  const account = await serviceAccountFirebase(env);
  if (!account) return error('Kunci service account Firebase belum siap di Worker.', 500, corsHeaders);

  let loginToken: string;
  try {
    loginToken = await signCustomToken(account, waliUid, {
      email: waliEmail,
      scope: 'wali-santri',
    });
  } catch (err: any) {
    console.warn('[waliGoogleLogin] Custom token wali gagal dicetak:', err?.message);
    return error('Gagal menyiapkan sesi wali.', 500, corsHeaders);
  }

  return json({
    ok: true,
    data: {
      linked: true,
      loginToken,
      akun: { uid: waliUid, email: waliEmail },
    },
  }, 200, corsHeaders);
}
