/**
 * routes/sso.ts
 * Pertukaran sesi login SiPAKSa menjadi sesi Mootaba'ah.
 *
 * KENAPA TIDAK BISA LANGSUNG KIRIM TOKEN SiPAKSA:
 * ID token Firebase membawa claim `aud` = project pembuatnya. SiPAKSa bermain di
 * `sipaksa-icentre-874ee`, Mootaba'ah di project `mootabaah`, jadi token SiPAKSa
 * selalu ditolak Auth Mootaba'ah (gejalanya: tetap diminta login walau SSO aktif).
 * E-Koreksi tidak mengalami ini karena app-nya memang satu project dengan SiPAKSa.
 *
 * Yang sah dipakai lintas project adalah Firebase custom token, dan hanya service
 * account project TUJUAN yang boleh mencetaknya. Karena itu pencetakan dilakukan di
 * Worker memakai secret `MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY`, bukan di browser.
 *
 * Kontrak:
 *   POST /api/sso/mootabaah   (Authorization: Bearer <id token SiPAKSa>)
 *   -> { ok: true, data: { customToken, projectId, uid, email, name, accountMapped } }
 * Sisi Mootaba'ah hanya perlu: firebase.auth().signInWithCustomToken(customToken).
 *
 * Custom token dicetak dengan format yang sama seperti firebase-admin (RS256,
 * aud = IdentityToolkit, iss/sub = email service account, exp 1 jam).
 */

import { Env } from '../types';
import type { DecodedToken } from '../auth';
import { json, error } from '../cors';
import { resolveUserRole, isStaffRole } from '../rbac';

const MOOTABAAH_PROJECT_ID = 'mootabaah';
const FIREBASE_AUDIENCE =
  'https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit';
const OAUTH_TOKEN_URL = 'https://oauth2.googleapis.com/token';
// Hak baca/tulis akun Auth sebuah project Firebase memakai scope ini, bukan
// scope `firebase` (yang hanya untuk Realtime Database / Remote Config).
const SA_SCOPE = 'https://www.googleapis.com/auth/identitytoolkit';
const TOKEN_LIFETIME = 3600;

class SsoConfigError extends Error {}

const encoder = new TextEncoder();

function base64Url(input: string | ArrayBuffer): string {
  const bytes = typeof input === 'string' ? encoder.encode(input) : new Uint8Array(input);
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function pemToDer(pem: string): ArrayBuffer {
  const body = pem.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const binary = atob(body);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}

export interface ServiceAccount {
  email: string;
  cryptoKey: CryptoKey;
}

let cachedServiceAccount: ServiceAccount | null = null;
let cachedAccessToken: { forEmail: string; value: string; expiresAt: number } | null = null;

interface ServiceAccountShape {
  client_email?: string;
  private_key?: string;
}

async function loadServiceAccount(env: Env): Promise<ServiceAccount> {
  const raw = env.MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY;
  if (!raw) {
    throw new SsoConfigError(
      "Secret MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY belum dipasang. " +
      "Isi: npx wrangler secret put MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY --name sipaksa"
    );
  }

  let sa: ServiceAccountShape;
  try {
    sa = JSON.parse(raw);
  } catch {
    throw new SsoConfigError('MOOTABAAH_FIREBASE_SERVICE_ACCOUNT_KEY bukan JSON service account yang sah.');
  }

  const email = (sa.client_email || '').trim();
  const privateKey = (sa.private_key || '').trim();
  if (!email || !privateKey) {
    throw new SsoConfigError('Service account harus memiliki field client_email dan private_key.');
  }

  if (cachedServiceAccount?.email === email) return cachedServiceAccount;

  cachedServiceAccount = await importServiceAccountKey(email, privateKey);
  return cachedServiceAccount;
}

/** Impor kunci privat PKCS#8 (PEM) milik service account ke WebCrypto. */
export async function importServiceAccountKey(clientEmail: string, privateKeyPem: string): Promise<ServiceAccount> {
  const cryptoKey = await crypto.subtle.importKey(
    'pkcs8',
    pemToDer(privateKeyPem),
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['sign']
  );
  return { email: clientEmail, cryptoKey };
}

async function signJwt(payload: Record<string, unknown>, cryptoKey: CryptoKey): Promise<string> {
  const input = `${base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${base64Url(JSON.stringify(payload))}`;
  const signature = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', cryptoKey, encoder.encode(input));
  return `${input}.${base64Url(signature)}`;
}

/**
 * Cetak Firebase custom token, persis seperti `auth.createCustomToken()` pada
 * Admin SDK: RS256, aud = IdentityToolkit, iss/sub = email service account,
 * umur satu jam, dan klaim tambahan dibungkus di `claims`.
 */
export async function signCustomToken(
  account: ServiceAccount,
  uid: string,
  claims: Record<string, unknown>
): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  return signJwt(
    {
      aud: FIREBASE_AUDIENCE,
      iss: account.email,
      sub: account.email,
      iat: now,
      exp: now + TOKEN_LIFETIME,
      uid,
      claims,
    },
    account.cryptoKey
  );
}

/** Access token Google untuk Firebase Auth Admin API (JWT-bearer grant). */
export async function getAdminAccessToken(account: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (cachedAccessToken && cachedAccessToken.forEmail === account.email && cachedAccessToken.expiresAt > now + 60) {
    return cachedAccessToken.value;
  }

  const assertion = await signJwt(
    {
      iss: account.email,
      sub: account.email,
      scope: SA_SCOPE,
      aud: OAUTH_TOKEN_URL,
      iat: now,
      exp: now + TOKEN_LIFETIME,
    },
    account.cryptoKey
  );

  const resp = await fetch(OAUTH_TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion,
    }).toString(),
  });

  if (!resp.ok) {
    throw new SsoConfigError(`Service account ${account.email} ditolak Google (HTTP ${resp.status}).`);
  }

  const data = await resp.json() as { access_token?: string; expires_in?: number };
  if (!data.access_token) throw new SsoConfigError(`Google tidak mengembalikan access token untuk ${account.email}.`);

  cachedAccessToken = {
    forEmail: account.email,
    value: data.access_token,
    expiresAt: now + (data.expires_in || TOKEN_LIFETIME),
  };
  return data.access_token;
}

/**
 * Alasan asli dari Google JARANG cocok dengan dugaan kita: 400 bisa berarti
 * izin kurang, API belum diaktifkan, atau argumen salah. Hanya respons error
 * yang boleh dibaca di sini — pemanggil sudah memisahkannya lewat `!resp.ok`.
 */
async function alasanGoogle(resp: Response): Promise<string> {
  try {
    const b = await resp.json() as { error?: { message?: string; status?: string } };
    const gabungan = [(b?.error?.status || '').trim(), (b?.error?.message || '').trim()].filter(Boolean).join(' — ');
    return gabungan ? `: ${gabungan.slice(0, 200)}` : '';
  } catch {
    return '';
  }
}

/**
 * Cari uid akun Mootaba'ah yang sudah ada untuk email ini.
 * Tanpa langkah ini, SSO akan mencetak akun BARU di project `mootabaah` setiap
 * kali, sehingga riwayat setoran guru yang lama tidak ikut terbawa.
 *
 * Butuh role `roles/firebaseauth.admin` pada service account-nya; tanpa itu
 * Google membalas 403 atau 400 INSUFFICIENT_PERMISSION.
 */
async function lookupMootabaahUid(accessToken: string, email: string, saEmail: string): Promise<string | null> {
  const resp = await fetch(
    `https://identitytoolkit.googleapis.com/v1/projects/${MOOTABAAH_PROJECT_ID}/accounts:lookup`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ email: [email] }),
    }
  );

  if (!resp.ok) {
    const detail = await alasanGoogle(resp);
    if (resp.status === 403) {
      throw new SsoConfigError(
        `Service account \`mootabaah\` (${saEmail}) belum punya hak baca Firebase Authentication Admin ` +
        `(HTTP 403${detail}). Beri role \`roles/firebaseauth.admin\` di project \`mootabaah\`.`
      );
    }
    throw new SsoConfigError(
      `Firebase Auth menolak accounts:lookup untuk email ini (HTTP ${resp.status}${detail}). ` +
      'PERMISSION_DENIED = role `roles/firebaseauth.admin` belum diberikan; ' +
      'API_DISABLED_PROJECT_ID / SERVICE_DISABLED = "Firebase Authentication API" belum diaktifkan di project `mootabaah`.'
    );
  }

  const data = await resp.json() as {
    users?: Array<{ localId?: string; email?: string | Array<{ email?: string; value?: string }> }>;
  };
  const hit = (data.users || []).find(u => primaryEmailOf(u.email) === email);
  return hit?.localId || null;
}

/** v1 mengembalikan email sebagai string; admin/v2 sebagai daftar. Dua-duanya mungkin. */
function primaryEmailOf(email: string | Array<{ email?: string; value?: string }> | undefined): string {
  if (!email) return '';
  if (typeof email === 'string') return email.toLowerCase();
  const first = email[0];
  return (first?.value || first?.email || '').toLowerCase();
}

/**
 * Terjemahkan uid akun Mootaba'ah menjadi email. Dipakai job snapshot keaktifan
 * untuk membuktikan baris setoran diketik oleh guru yang bersangkutan
 * (routes/tahfizh-keaktifan.ts). Same Admin API hak-baca yang dipakai SSO,
 * jadi tidak perlu kredensial tambahan.
 */
export async function lookupEmailByUids(env: Env, uids: string[]): Promise<Map<string, string>> {
  const hasil = new Map<string, string>();
  const unik = [...new Set(uids.filter(Boolean))];
  if (!unik.length) return hasil;

  const account = await loadServiceAccount(env);
  const accessToken = await getAdminAccessToken(account);

  // accounts:lookup menerima maksimum 100 localId per panggilan.
  for (let i = 0; i < unik.length; i += 100) {
    const chunk = unik.slice(i, i + 100);
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/projects/${MOOTABAAH_PROJECT_ID}/accounts:lookup`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ localId: chunk }),
      }
    );
    if (!resp.ok) {
      const detail = await alasanGoogle(resp);
      throw new SsoConfigError(
        `Firebase Auth menolak pencarian uid Mootaba'ah (HTTP ${resp.status}${detail}). ` +
        'Service account butuh role roles/firebaseauth.admin di project `mootabaah`.'
      );
    }
    const data = await resp.json() as {
      users?: Array<{ localId?: string; email?: string | Array<{ email?: string; value?: string }> }>;
    };
    for (const u of data.users || []) {
      const mail = primaryEmailOf(u.email);
      if (u.localId && mail) hasil.set(u.localId, mail);
    }
  }
  return hasil;
}

/**
 * Jejak sesi Mootaba'ah, dua-duanya dipakai laporan keaktifan guru tahfizh:
 *   akses_oleh_pengguna  -> "guru ini membuka aplikasi hari itu"
 *   guru_penulis_uid     -> "uid penulis baris setoran = guru ini"
 * Kegagalan catatan tidak boleh memblokir login, jadi semuanya dibungkus try/catch.
 */
async function catatSesiMootabaah(
  env: Env,
  args: { uid: string; email: string; nama: string; userUid: string }
): Promise<void> {
  try {
    const { results } = await env.DB
      .prepare('SELECT id FROM authorized_staff WHERE auth_uid = ?1 OR LOWER(email) = ?2 LIMIT 1')
      .bind(args.userUid, args.email)
      .all<Record<string, string>>();
    const staffId = (results || [])[0]?.id || null;

    await env.DB.batch([
      env.DB
        .prepare('INSERT INTO akses_oleh_pengguna (id, staff_id, uid, email, tujuan) VALUES (?1,?2,?3,?4,?5)')
        .bind(`ak_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`, staffId, args.userUid, args.email, 'mootabaah'),
      env.DB
        .prepare(
          `INSERT INTO guru_penulis_uid (uid, email, staff_id, nama, sumber) VALUES (?1,?2,?3,?4,'sso')
           ON CONFLICT(uid) DO UPDATE SET
             email = excluded.email,
             staff_id = COALESCE(excluded.staff_id, guru_penulis_uid.staff_id),
             nama = COALESCE(NULLIF(excluded.nama, ''), guru_penulis_uid.nama),
             sumber = 'sso',
             updated_at = datetime('now')`
        )
        .bind(args.uid, args.email, staffId, args.nama),
    ]);
  } catch (err) {
    console.warn('[SSO Mootabaah] Gagal mencatat jejak sesi:', (err as Error).message);
  }
}

export async function handleSsoMootabaah(
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  if (!user) {
    return error("Unauthorized: login SiPAKSa diperlukan untuk membuka sesi Mootaba'ah.", 401, corsHeaders);
  }

  const email = (user.email || '').toLowerCase().trim();
  if (!email) {
    return error('Akun yang login tidak memiliki email, jadi tidak bisa dipetakan ke Mootaba\u2019ah.', 403, corsHeaders);
  }

  const displayName = (user.name || '').trim();

  // Mootaba'ah adalah aplikasi pencatat setoran: wali santri tidak boleh mendapat
  // sesi di sana meskipun mereka punya akun login di SiPAKSa.
  const { role, position } = await resolveUserRole(env, user);
  if (!isStaffRole(role, position)) {
    return error('Hanya staf/guru yang bisa membuka sesi Mootaba\u2019ah.', 403, corsHeaders);
  }

  try {
    const account = await loadServiceAccount(env);
    const accessToken = await getAdminAccessToken(account);
    const existingUid = await lookupMootabaahUid(accessToken, email, account.email);

    // Email tidak terdaftar di project `mootabaah`: pakai uid SiPAKSa supaya
    // signInWithCustomToken otomatis provisioning akun, dan riwayat berikutnya
    // tetap terhubung ke identitas yang sama.
    const uid = existingUid || user.uid;

    const customToken = await signCustomToken(account, uid, {
      name: displayName || email.split('@')[0],
      email,
      sipaksa_uid: user.uid,
      sipaksa_role: role || position || 'staff',
    });

    await catatSesiMootabaah(env, { uid, email, nama: displayName, userUid: user.uid });

    return json({
      ok: true,
      data: {
        customToken,
        sso_token: customToken,
        projectId: MOOTABAAH_PROJECT_ID,
        sso_project: MOOTABAAH_PROJECT_ID,
        uid,
        email,
        name: displayName || '',
        src: 'sipaksa_icentre',
        t: Date.now(),
        accountMapped: Boolean(existingUid),
        expiresIn: TOKEN_LIFETIME,
      },
    }, 200, corsHeaders);
  } catch (err) {
    if (err instanceof SsoConfigError) {
      console.error('[SSO Mootabaah] konfigurasi belum lengkap:', err.message);
      return error(err.message, 503, corsHeaders);
    }
    throw err;
  }
}
