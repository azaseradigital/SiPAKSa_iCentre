/**
 * routes/wali-reset.ts
 *
 * Reset sandi akun wali era lama (email `{NIK}@ortu.icentre.id` /
 * `{no.HP}@ortu.icentre.id`).
 *
 * KENAPA BUKAN "Kirim Link Reset": alamat `@ortu.icentre.id` adalah email
 * virtual — tidak ada kotak masuk di belakangnya, jadi `sendPasswordResetEmail`
 * dari halaman Kelola Akun selalu berakhir di ruang hampa dan walinya tetap
 * terkunci. Satu-satunya jalan adalah menulis sandi lewat Firebase Auth Admin,
 * dan itu hanya boleh terjadi di Worker (browser tidak memegang service account).
 *
 * Sandi baru selalu tanggal lahir santri tertaut dalam bentuk DDMMYYYY — sama
 * seperti sandi bawaan akun wali, dan sama seperti yang dipakai kembali oleh
 * gerbang ID Santri + Tanggal Lahir di `loginWaliBySantriId()`.
 *
 * POST /api/wali-reset-password   { uid }   (khusus staf/admin)
 *   -> { ok: true, data: { email, santri, diganti } }
 * Sandi TIDAK dikembalikan ke pemanggil.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { staffGate, formatIndoDateToNumeric, studentLinkKeys, cleanKey } from './user-profiles';
import { importServiceAccountKey, getAdminAccessToken, ServiceAccount } from './sso';
import { tanggalLahirDariIsianManual } from '../lib/tanggal-lahir';

const SA_SECRET_NAME = 'FIREBASE_SERVICE_ACCOUNT_KEY';
const IDENTITY_TOOLKIT_UPDATE = 'https://identitytoolkit.googleapis.com/v1/accounts:update';
const IDENTITY_TOOLKIT_LOOKUP = 'https://identitytoolkit.googleapis.com/v1/accounts:lookup';
const ORTU_DOMAIN = '@ortu.icentre.id';

let cachedAccount: ServiceAccount | null = null;

async function loadServiceAccount(env: Env): Promise<ServiceAccount> {
  const raw = env.FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    throw new Error(
      `Secret ${SA_SECRET_NAME} belum dipasang di Worker. ` +
      `Isi: npx wrangler secret put ${SA_SECRET_NAME} --name sipaksa`
    );
  }

  let sa: { client_email?: string; private_key?: string };
  try {
    sa = JSON.parse(raw);
  } catch {
    throw new Error(`${SA_SECRET_NAME} bukan JSON service account yang sah.`);
  }

  const email = (sa.client_email || '').trim();
  const privateKey = (sa.private_key || '').trim();
  if (!email || !privateKey) {
    throw new Error('Service account harus memiliki field client_email dan private_key.');
  }

  if (cachedAccount?.email === email) return cachedAccount;
  cachedAccount = await importServiceAccountKey(email, privateKey);
  return cachedAccount;
}

/** Kumpulkan kunci santri dari kolom terstruktur maupun raw_json profil. */
function santriKeysOf(row: any): string[] {
  const keys = new Set<string>();
  const add = (v: unknown) => {
    const s = String(v ?? '').trim();
    if (s) keys.add(s);
  };
  const addList = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(add);
    if (!value) return;
    try {
      const parsed = JSON.parse(String(value));
      if (Array.isArray(parsed)) parsed.forEach(add);
    } catch {
      /* kolom boleh berisi teks bebas; kunci sudah diambil dari sumber lain */
    }
  };

  add(row.santri_id);
  addList(row.santri_ids_json);

  // Baris lama ada yang hanya menyimpan daftar santri di dalam raw_json.
  try {
    addList(JSON.parse(String(row.raw_json || '{}'))?.santriIds);
  } catch {
    /* raw_json rusak — tetap pakai kunci terstruktur */
  }

  return Array.from(keys);
}

async function tulisSandi(accessToken: string, uid: string, password: string): Promise<Response> {
  return fetch(IDENTITY_TOOLKIT_UPDATE, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
    body: JSON.stringify({ localId: uid, password, returnSecureToken: false }),
  });
}

/**
 * Alamat email akun era 2026-09 ada yang tidak ikut tersalin ke kolom `email`
 * D1 (barisnya kosong). Firebase Auth tetap punya alamat aslinya, jadi tanya
 * ke sana daripada menebak — menebak (NIK vs no.HP) akan menghasilkan alamat
 * yang tidak cocok dengan akunnya dan justru mengunci wali.
 */
async function cariEmailAsli(accessToken: string, uid: string): Promise<string> {
  try {
    const resp = await fetch(IDENTITY_TOOLKIT_LOOKUP, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
      body: JSON.stringify({ localId: uid }),
    });
    if (!resp.ok) return '';
    const data = await resp.json() as { users?: { email?: string }[] };
    return String(data?.users?.[0]?.email || '').trim();
  } catch {
    return '';
  }
}

export async function resetWaliPassword(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;

  let body: Record<string, any>;
  try {
    body = await request.json();
  } catch {
    return error('Body JSON tidak valid', 400, corsHeaders);
  }

  const uid = String(body?.uid || '').trim();
  if (!uid) return error('uid akun wali wajib diisi', 400, corsHeaders);

  const profil = await env.DB.prepare(
    'SELECT uid, email, role, display_name, santri_id, santri_ids_json, raw_json FROM users WHERE uid = ?'
  ).bind(uid).first<any>();

  if (!profil) return error('Akun tidak ditemukan di D1.', 404, corsHeaders);

  const emailD1 = String(profil.email || '').trim();

  let accessToken: string;
  try {
    const account = await loadServiceAccount(env);
    accessToken = await getAdminAccessToken(account);
  } catch (err: any) {
    return error(`Gagal menyiapkan hak admin Firebase: ${err.message}`, 500, corsHeaders);
  }

  const email = emailD1 || (await cariEmailAsli(accessToken, uid));
  const bolehDireset = email.toLowerCase().endsWith(ORTU_DOMAIN) || profil.role === 'ortu';
  if (!bolehDireset) {
    return error('Hanya akun wali (@ortu.icentre.id) yang bisa direset dari sini.', 400, corsHeaders);
  }

  const keys = santriKeysOf(profil);
  // Email era lama memakai NIK atau no.HP santri sebagai bagian lokal — itu kunci santri juga.
  const bagianEmail = email.split('@')[0]?.trim();
  if (bagianEmail) keys.push(bagianEmail);
  if (keys.length === 0) {
    return error('Akun ini belum tertaut dengan santri manapun di D1, jadi tidak ada dasar untuk sandi baru.', 400, corsHeaders);
  }

  // Tautan wali di profil bersifat campuran (era pra-2026-10 menyimpan uid
  // santri, 'nis_<nis>', NIK polos, id_santri bertitik). Pencocokan memakai
  // varian kunci yang sama dengan /api/wali-login-links, hanya arahnya dibalik.
  const akunKeys = new Set<string>();
  keys.forEach((k) => {
    akunKeys.add(k);
    akunKeys.add(cleanKey(k));
  });

  const calon = await env.DB.prepare(
    `SELECT id, nama, id_santri, nis, nisn, nik, tanggalLahir FROM students
     WHERE id IS NOT NULL OR id_santri IS NOT NULL OR nis IS NOT NULL OR nisn IS NOT NULL`
  ).all<any>();

  const cocok = (calon.results || []).find((s: any) => {
    if (!tanggalLahirDariIsianManual(s.tanggalLahir, s.nik)) return false;
    return studentLinkKeys(s).some((k) => akunKeys.has(k) || akunKeys.has(cleanKey(k)));
  });

  if (!cocok) {
    return error('Santri tertaut akun ini tidak ditemukan di D1, jadi sandi baru tidak bisa dibentuk.', 400, corsHeaders);
  }

  // Sandi bawaan akun wali dibentuk dari tanggal lahir TERSIMPAN (lihat
  // AccountService.syncGuardianAccount), jadi reset harus memakai dasar yang
  // sama — kalau tidak, wali yang selama ini login dengan tanggal di kartu
  // justru terkunci setelah direset. NIK hanya mengisi bila tanggal tersimpan
  // kosong atau tidak terbaca.
  const tanggalLahirEfektif = tanggalLahirDariIsianManual(cocok.tanggalLahir, cocok.nik) || '';
  const passwordBaru = formatIndoDateToNumeric(tanggalLahirEfektif);
  if (passwordBaru.length < 6 || passwordBaru === '123456') {
    return error(`Tanggal lahir santri (${tanggalLahirEfektif}) tidak sah, perbaiki dulu datanya.`, 400, corsHeaders);
  }

  let resp: Response;
  try {
    resp = await tulisSandi(accessToken, uid, passwordBaru);
  } catch (err: any) {
    return error(`Gagal menghubungi Firebase: ${err.message}`, 500, corsHeaders);
  }

  if (!resp.ok) {
    let alasan = '';
    try {
      const gagal = await resp.json() as { error?: { message?: string } };
      alasan = String(gagal?.error?.message || '');
    } catch {
      alasan = await resp.text().catch(() => '');
    }
    return error(`Firebase menolak perubahan sandi (HTTP ${resp.status}${alasan ? `: ${alasan}` : ''}).`, 502, corsHeaders);
  }

  // Baris hasil impor yang kehilangan identitasnya dipulihkan sekalian:
  // kolom email dikosongkan oleh impor, dan display_name masih teks "Wali Santri"
  // tanpa nama santri, sehingga daftar pengguna tidak menunjukkan siapa pun.
  const namaLama = String(profil.display_name || '').trim();
  const isian: string[] = [];
  const nilai: string[] = [];
  if (!emailD1 && email) {
    isian.push('email = ?');
    nilai.push(email);
  }
  if (!namaLama || namaLama.toLowerCase() === 'wali santri') {
    isian.push('display_name = ?', 'name = ?');
    nilai.push(`Wali Santri ${cocok.nama}`, cocok.nama);
  }
  if (isian.length) {
    try {
      await env.DB.prepare(
        `UPDATE users SET ${isian.join(', ')}, updated_at = ? WHERE uid = ?`
      ).bind(...nilai, new Date().toISOString(), uid).run();
    } catch {
      /* sandi sudah berubah; kolom yang belum tersimpan bisa diisi lewat sinkronisasi */
    }
  }

  return json(
    {
      ok: true,
      data: {
        email,
        santri: cocok.nama,
        diganti: new Date().toISOString(),
        petunjuk: `Sandi baru = tanggal lahir ${cocok.nama} dalam DDMMYYYY.`,
      },
    },
    200,
    corsHeaders
  );
}
