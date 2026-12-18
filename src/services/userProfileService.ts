/**
 * userProfileService.ts — profil akun di Cloudflare D1
 *
 * Sumber tunggal: Worker `/api/users` & `/api/pending-users` (tabel D1 `users`
 * dan `pending_users`). Firestore `users`/`pendingUsers` sudah ditinggalkan
 * (migrasi lossless 2026-10-11, 2121 profil).
 *
 * Kontrak fungsi dipertahankan sama persis seperti versi Firestore sebelumnya
 * supaya ±20 halaman pemanggil tidak perlu berubah:
 *   getUserProfile / listUserProfiles / listPendingUserProfiles /
 *   upsertUserProfile / replaceUserProfile / deleteUserProfile /
 *   upsertPendingUser / deletePendingUser / listUsersByRoles /
 *   deleteManyUserProfiles / deleteManyPendingUsers
 *
 * Catatan otorisasi: tulis profil memerlukan Firebase ID Token.
 * PUT/DELETE diizinkan untuk pemilik akun atau staf (lihat Worker
 * routes/user-profiles.ts), sama seperti akses yang dulu diberikan aturan
 * Firestore ke semua pengguna yang login.
 */

import { getAuth } from 'firebase/auth';

export interface UserProfileRecord {
  uid: string;
  email?: string | null;
  displayName?: string | null;
  nama?: string | null;
  role?: string | null;
  roles?: string[];
  position?: string | null;
  positions?: string[];
  institution?: string | null;
  dutyLocation?: string | null;
  phoneNumber?: string | null;
  santriId?: string | null;
  santriIds?: string[];
  assignedClass?: string | null;
  assignedLembaga?: string | null;
  assignedHalaqahId?: string | null;
  assignedHalaqahName?: string | null;
  assignedDormitory?: string | null;
  permissions?: string[];
  asramaAccess?: string[];
  isActive?: boolean;
  isPending?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
  lastLogin?: Date | string;
  [key: string]: unknown;
}

const BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

// ─── helper ───────────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

interface ApiResult<T> {
  ok: boolean;
  data?: T;
  error?: string;
  status: number;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  opts: { requireAuth?: boolean } = {}
): Promise<ApiResult<T>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> || {}),
  };

  if (opts.requireAuth !== false) {
    const token = await getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }

  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers });

  let parsed: any = null;
  try {
    parsed = await resp.json();
  } catch {
    return { ok: false, error: `Respons tidak valid (HTTP ${resp.status})`, status: resp.status };
  }

  if (!resp.ok || parsed?.ok === false) {
    return {
      ok: false,
      error: parsed?.error || `HTTP ${resp.status}`,
      status: resp.status,
    };
  }

  return { ok: true, data: parsed?.data as T, status: resp.status };
}

function ensureStringArray(value: unknown): string[] | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) {
    return value.map(String).filter(Boolean);
  }
  if (typeof value === 'object') {
    return Object.values(value as Record<string, unknown>).map(String).filter(Boolean);
  }
  return [String(value)].filter(Boolean);
}

function withUid<T>(id: string, data: T): T & { uid: string } {
  return {
    uid: id,
    ...data,
  };
}

function normalizeUserRecord(id: string, raw: Record<string, unknown>): UserProfileRecord {
  const santriIds = ensureStringArray(raw.santriIds) || ensureStringArray(raw.santriId) || [];
  const roles = ensureStringArray(raw.roles) || (raw.role ? [String(raw.role)] : []);
  const positions = ensureStringArray(raw.positions) || (raw.position ? [String(raw.position)] : []);

  return withUid(id, {
    ...raw,
    santriId: raw.santriId ? String(raw.santriId) : santriIds[0] || null,
    santriIds,
    roles,
    positions,
  }) as UserProfileRecord;
}

/** Payload JSON: objek Date otomatis menjadi ISO string oleh JSON.stringify. */
function serialize(data: Partial<UserProfileRecord>): string {
  return JSON.stringify(data);
}

function toRecords(rows: any[]): UserProfileRecord[] {
  return (rows || [])
    .filter((r) => r && (r.uid || r.id))
    .map((r) => normalizeUserRecord(String(r.uid || r.id), r as Record<string, unknown>));
}

// ─── users ────────────────────────────────────────────────────────────────────

export async function getUserProfile(uid: string): Promise<UserProfileRecord | null> {
  const res = await request<any>(`/api/users/${encodeURIComponent(uid)}`, { method: 'GET' });
  if (!res.ok) {
    // 404 = profil belum ada (sama seperti doc Firestore yang tidak exists)
    if (res.status === 404) return null;
    throw new Error(res.error || 'Gagal membaca profil pengguna');
  }

  const data = res.data || {};
  // Worker mengirim kolom terstruktur + `profile` (raw_json lossless).
  const merged = { ...(data.profile || {}), ...data, profile: undefined, uid: data.uid || uid };
  delete merged.profile;
  return normalizeUserRecord(String(data.uid || uid), merged as Record<string, unknown>);
}

export async function listUserProfiles(): Promise<UserProfileRecord[]> {
  const res = await request<any[]>('/api/users', { method: 'GET' });
  if (!res.ok) throw new Error(res.error || 'Gagal membaca daftar profil pengguna');
  return toRecords(res.data || []);
}

export async function upsertUserProfile(uid: string, data: Partial<UserProfileRecord>): Promise<void> {
  const res = await request(`/api/users/${encodeURIComponent(uid)}`, {
    method: 'PUT',
    body: serialize(data),
  });
  if (!res.ok) throw new Error(res.error || 'Gagal menyimpan profil pengguna');
}

/**
 * Ganti profil. Versi D1 melakukan merge pada server (kolom `raw_json`
 * digabungkan), jadi pemanggil tidak boleh mengandalkan penghapusan key.
 * Saat ini tidak ada konsumen yang memakai semantik replace penuh.
 */
export async function replaceUserProfile(uid: string, data: Partial<UserProfileRecord>): Promise<void> {
  await upsertUserProfile(uid, data);
}

export async function deleteUserProfile(uid: string): Promise<void> {
  const res = await request(`/api/users/${encodeURIComponent(uid)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(res.error || 'Gagal menghapus profil pengguna');
}

export async function listUsersByRoles(roles: string[]): Promise<UserProfileRecord[]> {
  if (roles.length === 0) return [];
  const chunks = await Promise.all(
    roles.map(async (role) => {
      const res = await request<any[]>(`/api/users?role=${encodeURIComponent(role)}`, { method: 'GET' });
      return res.ok ? toRecords(res.data || []) : [];
    })
  );
  const byUid = new Map<string, UserProfileRecord>();
  chunks.flat().forEach((u) => {
    if (!byUid.has(u.uid)) byUid.set(u.uid, u);
  });
  return Array.from(byUid.values());
}

export async function deleteManyUserProfiles(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const res = await request('/api/users/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error(res.error || 'Gagal menghapus profil pengguna');
}

export interface WaliPasswordReset {
  email: string;
  santri: string;
  diganti: string;
  petunjuk: string;
}

/**
 * Menulis ulang sandi akun wali. Email `@ortu.icentre.id` adalah alamat virtual
 * — tidak ada kotak masuk, jadi link reset Firebase selalu berakhir sia-sia.
 * Worker yang memegang service account menulis sandi baru = tanggal lahir
 * santri tertaut (DDMMYYYY). Sandi tidak pernah lewat jalur ini.
 */
export async function resetWaliPassword(uid: string): Promise<WaliPasswordReset> {
  const res = await request<WaliPasswordReset>('/api/wali-reset-password', {
    method: 'POST',
    body: JSON.stringify({ uid }),
  });
  if (!res.ok || !res.data) throw new Error(res.error || 'Gagal mereset sandi akun wali');
  return res.data;
}

// ─── pending users ────────────────────────────────────────────────────────────

export async function listPendingUserProfiles(): Promise<UserProfileRecord[]> {
  const res = await request<any[]>('/api/pending-users', { method: 'GET' });
  if (!res.ok) throw new Error(res.error || 'Gagal membaca daftar pendaftaran menunggu');
  return toRecords(res.data || []).map((u) => ({ ...u, isPending: true }));
}

/**
 * Tulis pendaftaran yang menunggu aktivasi. Dipakai ALUR PRA-LOGIN
 * (pra-registrasi wali/staf), therefore tanpa token — gerbang Worker
 * sudah mengecualikan `/api/pending-users` dari wajib login.
 */
export async function upsertPendingUser(id: string, data: Partial<UserProfileRecord>): Promise<void> {
  const res = await request(`/api/pending-users/${encodeURIComponent(id)}`, {
    method: 'PUT',
    body: serialize(data),
  }, { requireAuth: false });
  if (!res.ok) throw new Error(res.error || 'Gagal menyimpan pendaftaran pengguna');
}

export async function deletePendingUser(id: string): Promise<void> {
  const res = await request(`/api/pending-users/${encodeURIComponent(id)}`, { method: 'DELETE' });
  if (!res.ok) throw new Error(res.error || 'Gagal menghapus pendaftaran pengguna');
}

export async function deleteManyPendingUsers(ids: string[]): Promise<void> {
  if (ids.length === 0) return;
  const res = await request('/api/pending-users/bulk-delete', {
    method: 'POST',
    body: JSON.stringify({ ids }),
  });
  if (!res.ok) throw new Error(res.error || 'Gagal menghapus pendaftaran pengguna');
}
