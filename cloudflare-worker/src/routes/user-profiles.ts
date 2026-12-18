/**
 * routes/user-profiles.ts
 *
 * Penyimpan profil akun di D1 (tabel `users` dari migration 005 +
 * `pending_users` dari migration 031), pengganti Firestore `users` /
 * `pendingUsers` untuk jalur login & manajemen akun.
 *
 * GET    /api/users                 — list profil (khusus staf/admin)
 * GET    /api/users/:id             — profil tunggal (pemilik akun atau staf)
 * PUT    /api/users/:id             — upsert-merge profil (diri sendiri atau staf)
 * DELETE /api/users/:id             — hapus profil (diri sendiri atau staf)
 * POST   /api/users/bulk-delete     — hapus banyak profil (staf/admin)
 * POST   /api/wali-login-links      — email akun tertaut santri, gerbang ID+TTL
 * GET    /api/pending-users         — list pendaftaran menunggu (staf/admin)
 * PUT    /api/pending-users/:id     — upsert-merge pending (publik: pra-login)
 * DELETE /api/pending-users/:id     — hapus pending (staf/admin)
 * POST   /api/pending-users/bulk-delete — hapus banyak (staf/admin)
 *
 * Isi profil disimpan lossless di kolom raw_json; kolom terstruktur
 * (email, role, santri_id, ...) disinkronkan agar query relasional
 * (mis. json_each untuk tautan wali) tetap murah.
 */

import { Env } from '../types';
import { json, error } from '../cors';
import type { DecodedToken } from '../auth';
import { signCustomToken } from './sso';
import { pilihAkunLoginWali } from './wali-account-owner';
import {
  formatIndoDateToNumeric,
  tanggalLahirCocokUntukWali,
} from '../lib/tanggal-lahir';
import { emailOrtuTercatat } from '../lib/email-ortu';
import { serviceAccountFirebase } from '../lib/firebase-admin';
import { terlaluSering } from '../lib/wali-rate-limit';
import {
  catatTautanGoogleWali,
  emailStafAktif,
  profilStafGoogle,
  verifikasiIdTokenGoogle,
} from './wali-google-login';

export { formatIndoDateToNumeric };

// ── helper ──────────────────────────────────────────────────────────────────

function parseRaw(raw: unknown): Record<string, any> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw as string);
    return p && typeof p === 'object' ? p : {};
  } catch {
    return {};
  }
}

export function cleanKey(v: unknown): string {
  return String(v ?? '').trim().replace(/[^a-zA-Z0-9]/g, '').toLowerCase();
}

/**
 * Semua bentuk kunci taut wali yang mungkin disimpan profil akun untuk seorang
 * santri: uid santri, id_santri/NIS/NISN (apa adanya + versi bersih), NIK, dan
 * awalan `nis_`/`nik_`. Kunci lama (era pra-2026-10) memakai bentuk campuran,
 * jadi pencocokan — dua arah — harus menguji seluruh varian ini.
 */
export function studentLinkKeys(s: {
  id?: unknown; id_santri?: unknown; nis?: unknown; nisn?: unknown; nik?: unknown;
}): string[] {
  const keys = new Set<string>();
  const push = (v: unknown) => {
    const str = String(v ?? '').trim();
    if (str) keys.add(str);
  };
  push(s.id);
  push(s.id_santri); push(cleanKey(s.id_santri));
  push(s.nis); push(cleanKey(s.nis));
  push(s.nisn); push(cleanKey(s.nisn));
  push(s.nik);
  push(`nis_${String(s.nis ?? '').trim()}`);
  push(`nis_${String(s.nisn ?? '').trim()}`);
  push(`nik_${String(s.nik ?? '').trim()}`);
  return Array.from(keys).filter((k) => k && !/^nis_$|^nik_$/.test(k));
}

/**
 * Peran/jabatan yang boleh mengelola akun pengguna lain.
 * Cermin dari AdminRoute di frontend (admin, super admin, TU, kepala sekolah,
 * kesiswaan) supaya menu yang sudah berjalan tidak kehilangan hak tulis.
 */
const ACCOUNT_MANAGER_ROLES = new Set([
  'admin', 'super_admin', 'superadmin', 'kepala_sekolah', 'kepsek', 'tu', 'tata_usaha',
]);
const ACCOUNT_MANAGER_POSITIONS = ['tu', 'tata usaha', 'kepala sekolah', 'admin', 'super admin'];

function isManagerToken(value: unknown): boolean {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return false;
  if (ACCOUNT_MANAGER_ROLES.has(v)) return true;
  if (ACCOUNT_MANAGER_POSITIONS.includes(v)) return true;
  return v.includes('kesiswaan');
}

/** Peran yang bukan staf (wali santri / akun publik). */
const NON_STAFF_ROLES = new Set(['ortu', 'user', 'viewer', 'pending', '']);

/**
 * Tentukan kapasitas aktor menurut D1: admin-manajerial dan/atau staf.
 * Sumber: users (profil + raw_json multi-peran), admin_users, authorized_staff.
 */
async function resolveActor(env: Env, user: DecodedToken): Promise<{ isAdmin: boolean; isStaff: boolean }> {
  const email = (user.email || '').toLowerCase();
  const { results } = await env.DB.prepare(
    `SELECT role, position, raw_json, 'users' AS src FROM users
       WHERE (uid = ? OR LOWER(email) = ?) AND is_active = 1
     UNION ALL SELECT role, position, NULL AS raw_json, 'admin_users' AS src FROM admin_users
       WHERE LOWER(email) = ? AND is_active = 1
     UNION ALL SELECT role, position, NULL AS raw_json, 'authorized_staff' AS src FROM authorized_staff
       WHERE LOWER(email) = ? AND (status IS NULL OR LOWER(status) NOT IN ('nonaktif', 'keluar'))`
  ).bind(user.uid, email, email, email).all<any>();

  let isAdmin = false;
  let isStaff = false;
  for (const row of results || []) {
    if (row?.src === 'admin_users' || row?.src === 'authorized_staff') isStaff = true;

    const tokens: unknown[] = [row?.role, row?.position];
    const raw = parseRaw(row?.raw_json);
    if (Array.isArray(raw?.roles)) tokens.push(...raw.roles);
    if (Array.isArray(raw?.positions)) tokens.push(...raw.positions);

    const role = String(row?.role || '').trim().toLowerCase();
    if (!NON_STAFF_ROLES.has(role)) isStaff = true;
    if (tokens.some(isManagerToken)) { isAdmin = true; isStaff = true; }
  }
  return { isAdmin, isStaff };
}

/**
 * Boleh mengelola profil: pemilik akun sendiri, atau staf (guru/musyrif/TU/admin).
 * Wali santri & akun publik hanya bisa mengubah profilnya sendiri.
 * Catatan: aturan Firestore lama mengizinkan tulis bagi siapa pun yang login,
 * jadi gerbang ini lebih ketat, bukan lebih longgar.
 */
async function canManageProfile(env: Env, user: DecodedToken | null, id: string): Promise<boolean> {
  if (!user?.uid) return false;
  if (user.uid === id) return true;
  const { isStaff } = await resolveActor(env, user);
  return isStaff;
}

/**
 * Baca profil tunggal: pemilik akun sendiri atau staf.
 * Cermin aturan Firestore lama (`users/{uid}: read if uid==userId || isAdmin`),
 * dengan 'staf' sebagai perluasan wajar karena staf memang mengelola akun.
 * Dulu handler ini tidak memeriksa token sama sekali, sehingga siapa pun
 * (termasuk anonim) bisa menukar email → profil lengkap. Itu ditutup di sini.
 */
export async function canReadProfile(
  env: Env,
  user: DecodedToken | null,
  id: string
): Promise<boolean> {
  if (!user?.uid) return false;
  const probe = String(id || '').trim().toLowerCase();
  if (String(user.uid).toLowerCase() === probe) return true;
  if (user.email && String(user.email).toLowerCase() === probe) return true;
  const { isStaff } = await resolveActor(env, user);
  return isStaff;
}

/** Gerbang daftar/hapus lintas-pengguna: anonim 401, selain staf 403. */
export async function staffGate(
  env: Env,
  user: DecodedToken | null,
  corsHeaders: Headers
): Promise<Response | null> {
  if (!user?.uid) return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  const { isStaff } = await resolveActor(env, user);
  if (!isStaff) return error('Unauthorized: hanya staf/admin', 403, corsHeaders);
  return null;
}

// ── /api/users ──────────────────────────────────────────────────────────────

export async function listUsers(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  const url = new URL(request.url);
  const email = url.searchParams.get('email')?.trim().toLowerCase();
  const role = url.searchParams.get('role')?.trim().toLowerCase();

  let query = 'SELECT uid, email, role, raw_json FROM users WHERE 1=1';
  const params: any[] = [];
  if (email) { query += ' AND LOWER(email) = ?'; params.push(email); }
  if (role) { query += ' AND LOWER(role) = ?'; params.push(role); }
  query += ' ORDER BY email ASC';

  try {
    const { results } = await env.DB.prepare(query).bind(...params).all<any>();
    const data = (results || []).map((r) => {
      const p = parseRaw(r.raw_json);
      return { ...p, uid: r.uid, email: r.email ?? p.email ?? null };
    });
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listUsers] error:', err);
    return error(`Gagal membaca profil: ${err.message}`, 500, corsHeaders);
  }
}

export async function upsertUser(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  if (!await canManageProfile(env, user, id)) {
    return error('Unauthorized: hanya pemilik akun atau staf', 403, corsHeaders);
  }
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }

  const now = new Date().toISOString();
  try {
    const prevRow = await env.DB.prepare('SELECT * FROM users WHERE uid = ?').bind(id).first<any>();
    const prev = parseRaw(prevRow?.raw_json);
    const merged: Record<string, any> = { ...prev };
    for (const [k, v] of Object.entries(body)) {
      if (v === undefined) continue;
      merged[k] = v;
    }
    merged.uid = id;
    merged.updatedAt = now;

    // Sebagian pemanggil mengirim UPDATE SEBAGIAN (mis. only lastLogin saat login).
    // Kolom terstruktur tidak boleh dikosongkan kalau body/raw_json tidak
    // memuat field-nya, jadi pakai fallback ke nilai kolom yang sudah ada.
    const hasKey = (obj: Record<string, any>, key: string) =>
      Object.prototype.hasOwnProperty.call(obj, key);
    const col = (key: string, existing: any): any =>
      hasKey(merged, key) ? (merged[key] ?? null) : (existing ?? null);

    const email = String(col('email', prevRow?.email) ?? '');

    let prevSantriIds: any[] = [];
    try {
      const parsed = prevRow?.santri_ids_json ? JSON.parse(prevRow.santri_ids_json) : [];
      if (Array.isArray(parsed)) prevSantriIds = parsed;
    } catch { /* abaikan JSON rusak */ }

    const santriIds = Array.isArray(merged.santriIds)
      ? merged.santriIds
      : (Array.isArray(prev.santriIds) ? prev.santriIds : prevSantriIds);

    const santriId = hasKey(merged, 'santriId') && merged.santriId !== undefined
      ? merged.santriId
      : (prevRow?.santri_id ?? santriIds[0] ?? null);

    // isActive: hormati false eksplisit dari body/raw_json, selain itu
    // pertahankan status baris lama (default aktif untuk baris baru).
    let isActive = 1;
    if (hasKey(merged, 'isActive') && (merged.isActive === false || merged.isActive === 0)) isActive = 0;
    else if (prevRow && (prevRow.is_active === 0 || prevRow.is_active === false)) isActive = 0;

    const nameValue = col('name', prevRow?.name) ?? col('nama', prevRow?.name);

    await env.DB.prepare(
      `INSERT INTO users (uid, email, name, display_name, role, institution, position,
                          phone_number, gender, santri_id, santri_ids_json, is_active,
                          raw_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET
         email = excluded.email,
         name = excluded.name,
         display_name = excluded.display_name,
         role = excluded.role,
         institution = excluded.institution,
         position = excluded.position,
         phone_number = excluded.phone_number,
         gender = excluded.gender,
         santri_id = excluded.santri_id,
         santri_ids_json = excluded.santri_ids_json,
         is_active = excluded.is_active,
         raw_json = excluded.raw_json,
         updated_at = excluded.updated_at`
    ).bind(
      id,
      email,
      nameValue,
      col('displayName', prevRow?.display_name),
      col('role', prevRow?.role),
      col('institution', prevRow?.institution),
      col('position', prevRow?.position),
      col('phoneNumber', prevRow?.phone_number),
      col('gender', prevRow?.gender),
      santriId,
      JSON.stringify(santriIds),
      isActive,
      JSON.stringify(merged),
      prevRow?.created_at ?? merged.createdAt ?? now,
      now
    ).run();

    return json({ ok: true, data: { uid: id } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[upsertUser] error:', err);
    return error(`Gagal menyimpan profil: ${err.message}`, 500, corsHeaders);
  }
}

export async function deleteUser(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  if (!await canManageProfile(env, user, id)) {
    return error('Unauthorized: hanya pemilik akun atau staf', 403, corsHeaders);
  }
  try {
    await env.DB.prepare('DELETE FROM users WHERE uid = ?').bind(id).run();
    return json({ ok: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deleteUser] error:', err);
    return error(`Gagal menghapus profil: ${err.message}`, 500, corsHeaders);
  }
}

/**
 * Hapus banyak profil sekaligus (dipakai halaman Manajemen Pengguna).
 * Hak sama dengan hapus tunggal: pemilik akun tidak relevan di sini, jadi
 * hanya staf/admin yang boleh memanggilnya.
 */
export async function bulkDeleteUsers(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  if (!user?.uid) return error('Unauthorized: Login diperlukan', 401, corsHeaders);
  const { isStaff } = await resolveActor(env, user);
  if (!isStaff) return error('Unauthorized: hanya staf/admin', 403, corsHeaders);

  let body: { ids?: string[] };
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }
  const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
  if (!ids.length) return json({ ok: true, deleted: 0 }, 200, corsHeaders);

  try {
    const placeholders = ids.map(() => '?').join(', ');
    const res = await env.DB.prepare(`DELETE FROM users WHERE uid IN (${placeholders})`).bind(...ids).run();
    return json({ ok: true, deleted: res.meta.changes }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[bulkDeleteUsers] error:', err);
    return error(`Gagal menghapus profil: ${err.message}`, 500, corsHeaders);
  }
}

// ── /api/wali-login-links ───────────────────────────────────────────────────

/** 08xx… / 628xx… / +62 8xx-… → satu bentuk kanonik 08… untuk pencocokan. */
export function normalisirHp(v: unknown): string {
  const digit = String(v ?? '').replace(/[^\d]/g, '');
  if (!digit) return '';
  if (digit.startsWith('62')) return `0${digit.slice(2)}`;
  if (digit.startsWith('0')) return digit;
  if (digit.startsWith('8')) return `0${digit}`;
  return digit;
}

/**
 * Satu keluarga = santri yang mencatatkan nomor HP ortu yang sama. Kolom hpOrtu
 * bisa berisi beberapa nomor dipisah `/`, `,`, `;` atau strip yang berspasi
 * ('0821… - 0813…'), dan bentuknya campur (62…, 08…, berspasi), jadi dinormalisasi
 * dulu dan hanya nomor seluler sungguhan yang dianggap. Santri tanpa nomor tidak
 * akan pernah berpeluang tertaut ke keluarga yang salah.
 *
 * Strip hanya memecah kalau diapit spasi, supaya penulisan satu nomor seperti
 * '+62 812-8012-0210' tetap utuh.
 */
const SAUDARA_MAKS = 8;

export function nomorOrtuTercatat(raw: unknown): string[] {
  return String(raw ?? '')
    .split(/[/,;]|\s+[-–]\s+/)
    .map(normalisirHp)
    .filter((n) => /^08\d{6,}$/.test(n));
}

/** Identitas anak yang boleh turun ke perangkat wali — tanpa NIK, TTL, atau no. HP. */
function identitasAnak(s: Record<string, any>) {
  return {
    id: String(s.id ?? ''),
    nama: String(s.nama ?? ''),
    id_santri: s.id_santri ?? null,
    nis: s.nis ?? null,
    nisn: s.nisn ?? null,
    kelas: s.kelas ?? null,
    tingkat: s.tingkat ?? null,
    status: s.status ?? null,
  };
}

/** Pembatas percobaan login wali (lihat lib/wali-rate-limit.ts). */

/** Service account project SiPAKSa untuk mencetak custom token login wali. */

/**
 * Gerbang login wali: given ID Santri (atau nomor HP terdaftar) + TTL yang
 * VALID, kembalikan email akun yang tertaut dengan santri itu (kanonik maupun
 * warisan) plus identitas anak yang dibutuhkan klien. Tanpa pasangan yang cocok
 * permintaan ditolak.
 *
 * Bila keluarga sudah punya akun tertaut (walau dibuat dari anak lain, atau
 * akun Google yang pernah ditautkan), worker juga mencetak `loginToken`
 * (Firebase custom token) untuk akun tersebut sehingga wali cukup memverifikasi
 * data anak MANA PUN dalam keluarganya lewat ID Santri/nomor HP + TTL.
 *
 * Endpoint ini sengaja ANONIM (wali belum punya sesi), dan karena GET
 * /api/students kini butuh login, disinilah klien mencari santri saat login.
 * Jawaban error dibuat seragam dan percobaan dibatasi per IP + per kunci.
 */
export async function waliLoginLinks(
  request: Request,
  env: Env,
  corsHeaders: Headers
): Promise<Response> {
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }

  const target = cleanKey(body.id_santri ?? body.idSantri ?? body.nis);
  // Klien boleh mengirim nomor HP di kolom mana pun: bentuk 08…/628… dikenali
  // sebagai nomor, bukan ID Santri, supaya keduanya tidak saling menabrak.
  const hpMentah = body.hp ?? body.hp_ortu ?? body.no_hp ?? target;
  const nomorHp = normalisirHp(hpMentah);
  const pakaiHp = /^08\d{6,}$/.test(nomorHp);
  const ttlNumeric = formatIndoDateToNumeric(String(body.ttl ?? body.tanggalLahir ?? ''));

  if (!pakaiHp && (!target || target.length < 4)) return error('ID Santri / NIS tidak valid', 400, corsHeaders);
  if (ttlNumeric.length < 6) return error('Tanggal lahir belum diisi dengan benar', 400, corsHeaders);

  const ip = request.headers.get('cf-connecting-ip') || 'tanpa-ip';
  const kunciLimiter = pakaiHp ? `hp:${nomorHp}` : `id:${target}`;
  try {
    const diblokir = (await terlaluSering(env, `kunci|${ip}|${kunciLimiter}`, 10))
      || (await terlaluSering(env, `ip|${ip}`, 40));
    if (diblokir) return error('Terlalu banyak percobaan. Tunggu satu menit lalu coba lagi.', 429, corsHeaders);
  } catch (err: any) {
    // Tabel belum ada (mis. migrasi 068 belum dijalankan) → jangan kunci login orang.
    console.warn('[waliLoginLinks] limiter dilewati:', err.message);
  }

  try {
    // Pencocokan identitas dibuat kebal format: id_santri bisa berbentuk
    // '24.01.136' (bertitik), NIS/NISN numerik, atau uid santri. Kedua sisi
    // dibersihkan dengan cleanKey yang sama, persis seperti cleanId() frontend.
    // Kolom emailOrtu baru ada setelah migrasi 090; bila belum, login tetap
    // berjalan tanpa pengelompokan saudara berbasis email.
    let candidates: any[] = [];
    try {
      const hasil = await env.DB.prepare(
        `SELECT id, id_santri, nis, nisn, nik, tanggalLahir, hpOrtu, emailOrtu, nama, kelas, tingkat, status
         FROM students
         WHERE id IS NOT NULL OR id_santri IS NOT NULL OR nis IS NOT NULL OR nisn IS NOT NULL`
      ).all<any>();
      candidates = (hasil.results || []) as any[];
    } catch (emailErr: any) {
      console.warn('[waliLoginLinks] kolom emailOrtu belum tersedia:', emailErr?.message);
      const hasil = await env.DB.prepare(
        `SELECT id, id_santri, nis, nisn, nik, tanggalLahir, hpOrtu, nama, kelas, tingkat, status
         FROM students
         WHERE id IS NOT NULL OR id_santri IS NOT NULL OR nis IS NOT NULL OR nisn IS NOT NULL`
      ).all<any>();
      candidates = (hasil.results || []) as any[];
    }

    const matched = candidates.find((s) => {
      if (pakaiHp) {
        if (!nomorOrtuTercatat(s.hpOrtu).includes(nomorHp)) return false;
      } else {
        const keys = [s.id, s.id_santri, s.nis, s.nisn].map(cleanKey).filter(Boolean);
        if (!keys.includes(target)) return false;
      }
      // Tanggal lahir boleh dicocokkan dari kolom tersimpan ATAU turunan NIK.
      // Data lama ada yang tanggal tersimpannya salah hari/bulan, sedangkan
      // orang tua memakai tanggal di KTP/NIK — keduanya harus diterima.
      return tanggalLahirCocokUntukWali(s, ttlNumeric);
    });

    if (!matched) {
      return error(
        pakaiHp
          ? 'Nomor HP dan Tanggal Lahir tidak cocok dengan data santri resmi.'
          : 'ID Santri dan Tanggal Lahir tidak cocok dengan data santri resmi.',
        403, corsHeaders
      );
    }

    const studentId = String(matched.id);

    // Satu wali bisa punya lebih dari satu santri. Saudara dikenali dari nomor HP
    // ortu atau email ortu (dari pendaftaran Hijrah) yang tercatat sama — bukan
    // dari nama ayah/ibu yang banyak kosong dan bisa mirip antar keluarga.
    // Daftar ini yang membuat orang tua cukup menghafal SATU anak untuk melihat
    // semua saudaranya.
    const nomorKeluarga = nomorOrtuTercatat(matched.hpOrtu);
    const emailKeluarga = emailOrtuTercatat(matched.emailOrtu);
    const adaKunciKeluarga = nomorKeluarga.length > 0 || emailKeluarga.length > 0;
    const saudara = !adaKunciKeluarga ? [] : candidates
      .filter((s) => s !== matched && String(s.id) !== studentId)
      .filter((s) => {
        if (nomorKeluarga.length > 0
          && nomorOrtuTercatat(s.hpOrtu).some((n) => nomorKeluarga.includes(n))) return true;
        if (emailKeluarga.length === 0) return false;
        return emailOrtuTercatat(s.emailOrtu).some((e) => emailKeluarga.includes(e));
      })
      .slice(0, SAUDARA_MAKS);

    // Kunci taut wali di profil users bersifat campuran (warisan pra-2026-10):
    // uid santri (20 karakter), 'nis_<nis>', 'nik_<nik>', NIK polos, nomor HP ortu
    // polos, dan id_santri/NIS apa adanya. Semua bentuk ikut dicocokkan — milik
    // anak yang diketik lebih dulu, lalu milik saudaranya.
    //
    // Pencarian akun harus SELUAS gerbang baca santri (`idSantriMilikAkun`): kalau
    // akun keluarga ini tidak ditemukan di sini, klien mengira belum ada akun dan
    // membuat akun KEDUA untuk anak yang sama. Dua sumber kunci yang dulu terlewat:
    // nomor HP ortu (akun era 2026-09 beralamat {no.HP}@ortu) dan bagian lokal
    // email virtual, yang pada banyak baris lama merupakan satu-satunya taut.
    const keys: string[] = [];
    const tambahKunci = (v: unknown) => {
      const k = String(v ?? '').trim();
      // Kolom nisn/nik hasil impor ada yang berisi teks 'null'. Kalau ikut jadi
      // kunci, profil sampah kebetulan tercatat sebagai akun wali keluarga ini
      // dan klien membuang satu slot percobaan login ke alamat yang tidak ada.
      if (!k || /^(null|undefined|nan)$/.test(k.toLowerCase())) return;
      if (!keys.includes(k)) keys.push(k);
    };
    for (const baris of [matched, ...saudara]) {
      for (const kunci of studentLinkKeys(baris)) tambahKunci(kunci);
      for (const nomor of nomorOrtuTercatat(baris.hpOrtu)) {
        // Nomor di profil lama ditulis tanpa nol depan ('85273841848@ortu…') atau
        // dengan kode negara, jadi ketiga bentuknya ikut dicari.
        tambahKunci(nomor);
        tambahKunci(nomor.replace(/^0/, ''));
        tambahKunci(`62${nomor.replace(/^0/, '')}`);
      }
    }
    const kunciTaut = keys.slice(0, 45);
    const placeholders = kunciTaut.map(() => '?').join(', ');

    // D1 menolak lebih dari 100 parameter per statement, jadi pencocokan email
    // dijalankan sebagai statement kedua (bukan OR ketiga) — 45 + 45 + 45 = aman.
    const taut = await env.DB.batch<any>([
      env.DB.prepare(
        `SELECT uid, email FROM users
         WHERE santri_id IN (${placeholders})
            OR EXISTS (SELECT 1 FROM json_each(COALESCE(santri_ids_json,'[]')) je WHERE je.value IN (${placeholders}))`
      ).bind(...kunciTaut, ...kunciTaut),
      env.DB.prepare(
        `SELECT uid, email FROM users
         WHERE email IS NOT NULL AND LOWER(email) LIKE '%@ortu.icentre.id'
           AND LOWER(substr(email, 1, instr(email, '@') - 1)) IN (${placeholders})`
      ).bind(...kunciTaut),
    ]);

    const emails: string[] = [];
    const uids: string[] = [];
    const akunTertaut: { email: string; uid: string }[] = [];
    for (const hasil of taut) {
      for (const row of hasil.results || []) {
        const e = String(row.email || '').toLowerCase().trim();
        const uid = String(row.uid || '').trim();
        if (e && !emails.includes(e)) emails.push(e);
        if (uid && !uids.includes(uid)) uids.push(uid);
        if (e && uid && !akunTertaut.some((a) => a.email === e)) akunTertaut.push({ email: e, uid });
      }
    }

    // Akun wali keluarga ini mungkin dibuat dari anak lain atau tertaut Google.
    // Identitas sudah diverifikasi lewat ID/NISN + TTL, jadi login manual tetap
    // boleh masuk: Worker mencetak custom token untuk akun keluarga tersebut.
    const pemilik = pilihAkunLoginWali([matched, ...saudara], akunTertaut);
    const akunLogin = pemilik?.akun || null;
    let loginToken: string | null = null;
    if (akunLogin) {
      const account = await serviceAccountFirebase(env);
      if (account) {
        try {
          loginToken = await signCustomToken(account, akunLogin.uid, {
            email: akunLogin.email,
            scope: 'wali-santri',
          });
        } catch (err: any) {
          console.warn('[waliLoginLinks] Custom token wali gagal dicetak:', err?.message);
        }
      }

      // Verifikasi ID Santri + TTL baru saja lolos dari sesi Google yang
      // membawa idToken: ingat Google uid ini agar login Google berikutnya
      // langsung masuk ke akun wali keluarga tanpa mengulang verifikasi.
      const idTokenGoogle = String(body.idToken || '').trim();
      if (loginToken && idTokenGoogle) {
        try {
          const google = await verifikasiIdTokenGoogle(idTokenGoogle);
          if (google) {
            const [stafDirektori, stafProfil] = await Promise.all([
              emailStafAktif(env, google.email),
              profilStafGoogle(env, google.uid),
            ]);
            await catatTautanGoogleWali(env, {
              googleUid: google.uid,
              googleEmail: google.email,
              waliUid: akunLogin.uid,
              waliEmail: akunLogin.email,
              googleStaf: stafDirektori || stafProfil,
            });
          }
        } catch (err: any) {
          console.warn('[waliLoginLinks] Gagal mencatat tautan Google wali:', err?.message);
        }
      }
    }

    // Identitas anak seperluan untuk klien (tanpa NIK, TTL, atau no. HP):
    // cukup untuk membentuk email kanonik dan menampilkan nama di dashboard.
    const student = identitasAnak(matched);
    const siblings = saudara.map(identitasAnak);

    return json({
      ok: true,
      data: {
        studentId,
        student,
        siblings,
        emails,
        uids,
        akunTertaut: akunLogin
          ? {
              email: akunLogin.email,
              uid: akunLogin.uid,
              anak: pemilik?.anak ? identitasAnak(pemilik.anak as Record<string, any>) : null,
            }
          : null,
        loginToken,
      },
    }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[waliLoginLinks] error:', err);
    return error(`Gagal memeriksa tautan wali: ${err.message}`, 500, corsHeaders);
  }
}

// ── /api/pending-users ──────────────────────────────────────────────────────

export async function listPendingUsers(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  try {
    const { results } = await env.DB.prepare(
      'SELECT uid, email, role, raw_json FROM pending_users ORDER BY updated_at DESC'
    ).all<any>();
    const data = (results || []).map((r) => {
      const p = parseRaw(r.raw_json);
      return { ...p, uid: r.uid, email: r.email ?? p.email ?? null, isPending: true };
    });
    return json({ ok: true, total: data.length, data }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[listPendingUsers] error:', err);
    return error(`Gagal membaca pending users: ${err.message}`, 500, corsHeaders);
  }
}

export async function upsertPendingUser(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  _user: DecodedToken | null,
  id: string
): Promise<Response> {
  let body: Record<string, any>;
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }
  const now = new Date().toISOString();
  try {
    const prevRow = await env.DB.prepare('SELECT * FROM pending_users WHERE uid = ?').bind(id).first<any>();
    const prev = parseRaw(prevRow?.raw_json);
    const merged: Record<string, any> = { ...prev, ...body, uid: id, isPending: true, updatedAt: now };

    // Update sebagian tidak boleh mengosongkan kolom yang sudah terisi.
    const hasKey = (obj: Record<string, any>, key: string) =>
      Object.prototype.hasOwnProperty.call(obj, key);
    const col = (key: string, existing: any): any =>
      hasKey(merged, key) ? (merged[key] ?? null) : (existing ?? null);

    await env.DB.prepare(
      `INSERT INTO pending_users (uid, email, name, role, raw_json, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(uid) DO UPDATE SET
         email = excluded.email, name = excluded.name, role = excluded.role,
         raw_json = excluded.raw_json, updated_at = excluded.updated_at`
    ).bind(
      id,
      String(col('email', prevRow?.email) ?? ''),
      col('name', prevRow?.name) ?? col('nama', prevRow?.name) ?? col('displayName', prevRow?.name),
      col('role', prevRow?.role),
      JSON.stringify(merged),
      prevRow?.created_at ?? merged.createdAt ?? now,
      now
    ).run();
    return json({ ok: true, data: { uid: id } }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[upsertPendingUser] error:', err);
    return error(`Gagal menyimpan pending user: ${err.message}`, 500, corsHeaders);
  }
}

export async function deletePendingUser(
  _request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null,
  id: string
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  try {
    await env.DB.prepare('DELETE FROM pending_users WHERE uid = ?').bind(id).run();
    return json({ ok: true }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[deletePendingUser] error:', err);
    return error(`Gagal menghapus pending user: ${err.message}`, 500, corsHeaders);
  }
}

export async function bulkDeletePendingUsers(
  request: Request,
  env: Env,
  corsHeaders: Headers,
  user: DecodedToken | null
): Promise<Response> {
  const denied = await staffGate(env, user, corsHeaders);
  if (denied) return denied;
  let body: { ids?: string[] };
  try { body = await request.json(); } catch { return error('Body JSON tidak valid', 400, corsHeaders); }
  const ids = Array.isArray(body.ids) ? body.ids.filter(Boolean) : [];
  if (!ids.length) return json({ ok: true, deleted: 0 }, 200, corsHeaders);
  try {
    const placeholders = ids.map(() => '?').join(', ');
    const res = await env.DB.prepare(`DELETE FROM pending_users WHERE uid IN (${placeholders})`).bind(...ids).run();
    return json({ ok: true, deleted: res.meta.changes }, 200, corsHeaders);
  } catch (err: any) {
    console.error('[bulkDeletePendingUsers] error:', err);
    return error(`Gagal menghapus pending users: ${err.message}`, 500, corsHeaders);
  }
}
