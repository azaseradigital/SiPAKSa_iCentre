/**
 * sipaksaApi.ts
 * Client service untuk SiPAKSa Cloudflare Worker API
 *
 * Base URL: https://sipaksa.azaseradigital.workers.dev
 *
 * Semua request yang butuh auth otomatis ambil Firebase ID Token
 * dari currentUser, sehingga tidak perlu kirim token manual.
 */

import { getAuth } from 'firebase/auth';
import type { SesiUjian, BankSoalItem } from '@/pages/BankSoalPage';
import type { GeneralSupervision } from '@/types/generalSupervision';
import type { SupervisionCategory, TahfidzSupervision, TahfidzSupervisionSchedule } from '@/types/tahfidzSupervision';
import { PIKET_AREAS_MASTER, type PiketAreaMaster } from '@/utils/piketAreasMaster';
import { timeoutSignal } from '@/utils/fetchTimeout';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';

// Import Student type dari route
export interface Student {
  id: string;
  hijrah_id?: string | null;
  nama: string;
  nis?: string | null;
  nisn?: string | null;
  nik?: string | null;
  nik_hijrah?: string | null;
  nik_dapodik?: string | null;
  jenisKelamin?: string | null;
  kelas: string;
  tingkat: string;
  angkatan?: string | null;
  namaHalaqah?: string | null;
  guruHalaqah?: string | null;
  totalHafalan?: number | null;
  targetJuz?: number | null;
  dormitory: string;
  points: number;
  tempatLahir?: string | null;
  tanggalLahir?: string | null;
  alamat?: string | null;
  namaAyah?: string | null;
  namaIbu?: string | null;
  hpOrtu?: string | null;
  nfcUid?: string | null;
  id_santri?: string | null;
  noTes?: string | null;
  status: string;
  createdAt?: string | null;
  updatedAt?: string | null;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

// ─── Auth helper ──────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  const auth = getAuth();
  const user = auth.currentUser;
  if (!user) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

async function authHeaders(requireAuth = true): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (requireAuth) {
    const token = await getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ─── Base fetch helper ────────────────────────────────────────────────────────

interface ApiResponse<T> {
  ok: true;
  data: T;
  meta?: { limit: number; offset: number; count: number };
}

interface ApiError {
  ok: false;
  error: string;
  code?: number;
}

async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = false, ...fetchOptions } = options;
  const headers = await authHeaders(requireAuth);

  const resp = await fetch(`${BASE_URL}${path}`, {
    ...fetchOptions,
    headers: { ...headers, ...(fetchOptions.headers as Record<string, string> || {}) },
  });

  const json: ApiResponse<T> | ApiError = await resp.json();

  if (!json.ok) {
    throw new Error((json as ApiError).error || `HTTP ${resp.status}`);
  }

  return (json as ApiResponse<T>).data;
}

// ─── Sesi Ujian ───────────────────────────────────────────────────────────────

export interface ListSesiParams {
  santri_id?: string;
  status?: 'aktif' | 'selesai' | 'dibatalkan';
  deleted?: boolean;
  include_deleted?: boolean;
  juz?: number;
  limit?: number;
  offset?: number;
  /** Kirim false agar payload soal tidak ikut ditarik (list besar). */
  include_soal?: boolean;
}

export const sesiUjianApi = {
  /** Ambil list sesi ujian */
  async list(params: ListSesiParams = {}): Promise<SesiUjian[]> {
    const qs = new URLSearchParams();
    if (params.santri_id) qs.set('santri_id', params.santri_id);
    if (params.status)    qs.set('status', params.status);
    if (params.deleted)   qs.set('deleted', '1');
    if (params.include_deleted) qs.set('include_deleted', '1');
    if (params.juz)       qs.set('juz', String(params.juz));
    if (params.limit)     qs.set('limit', String(params.limit));
    if (params.offset)    qs.set('offset', String(params.offset));
    if (params.include_soal === false) qs.set('include_soal', '0');

    return apiFetch<SesiUjian[]>(`/api/sesi-ujian?${qs}`);
  },

  /** Ambil satu sesi */
  async get(id: string): Promise<SesiUjian> {
    return apiFetch<SesiUjian>(`/api/sesi-ujian/${id}`);
  },

  /** Buat sesi baru (generate ujian) */
  async create(data: SesiUjian): Promise<SesiUjian> {
    return apiFetch<SesiUjian>('/api/sesi-ujian', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  /** Update partial (progress, selesai, batalkan) */
  async update(id: string, patch: Partial<SesiUjian>): Promise<SesiUjian> {
    return apiFetch<SesiUjian>(`/api/sesi-ujian/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** Soft delete */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/sesi-ujian/${id}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  /** Restore dari arsip */
  async restore(id: string): Promise<SesiUjian> {
    return apiFetch<SesiUjian>(`/api/sesi-ujian/${id}/restore`, {
      method: 'POST',
      requireAuth: true,
    });
  },

  /** Pulihkan sesi-sesi ujian tersembunyi/dibatalkan yang memiliki nilai */
  async recoverHidden(ids?: string[]): Promise<{ ok: boolean; restored: number; message: string }> {
    return apiFetch<{ ok: boolean; restored: number; message: string }>('/api/sesi-ujian/recover-hidden', {
      method: 'POST',
      body: ids && ids.length ? JSON.stringify({ ids }) : undefined,
      requireAuth: true,
    });
  },
};

// ─── Supervisi ────────────────────────────────────────────────────────────────

export const generalSupervisionsApi = {
  async list(): Promise<GeneralSupervision[]> {
    return apiFetch<GeneralSupervision[]>('/api/general-supervisions');
  },
  async get(id: string): Promise<GeneralSupervision> {
    return apiFetch<GeneralSupervision>(`/api/general-supervisions/${encodeURIComponent(id)}`);
  },
  async save(data: Partial<GeneralSupervision>, id?: string): Promise<string> {
    const result = await apiFetch<{ id: string }>(id
      ? `/api/general-supervisions/${encodeURIComponent(id)}`
      : '/api/general-supervisions', {
        method: 'POST',
        body: JSON.stringify(data),
        requireAuth: true,
      });
    return result.id;
  },
  async delete(id: string): Promise<void> {
    await apiFetch<{ id: string }>(`/api/general-supervisions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

export const tahfidzSupervisionsApi = {
  async list(institution?: string): Promise<TahfidzSupervision[]> {
    const query = institution && institution !== 'all'
      ? `?institution=${encodeURIComponent(institution)}`
      : '';
    return apiFetch<TahfidzSupervision[]>(`/api/tahfidz-supervisions${query}`);
  },
  async get(id: string): Promise<TahfidzSupervision> {
    return apiFetch<TahfidzSupervision>(`/api/tahfidz-supervisions/${encodeURIComponent(id)}`);
  },
  async save(data: Partial<TahfidzSupervision>, id?: string): Promise<string> {
    const result = await apiFetch<{ id: string }>(id
      ? `/api/tahfidz-supervisions/${encodeURIComponent(id)}`
      : '/api/tahfidz-supervisions', {
        method: 'POST',
        body: JSON.stringify(data),
        requireAuth: true,
      });
    return result.id;
  },
  async delete(id: string): Promise<void> {
    await apiFetch<{ id: string }>(`/api/tahfidz-supervisions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

export const tahfidzSupervisionSchedulesApi = {
  async list(): Promise<TahfidzSupervisionSchedule[]> {
    return apiFetch<TahfidzSupervisionSchedule[]>('/api/tahfidz-supervision-schedules');
  },
  async save(data: Partial<TahfidzSupervisionSchedule>, id?: string): Promise<string> {
    const result = await apiFetch<{ id: string }>(id
      ? `/api/tahfidz-supervision-schedules/${encodeURIComponent(id)}`
      : '/api/tahfidz-supervision-schedules', {
        method: 'POST',
        body: JSON.stringify(data),
        requireAuth: true,
      });
    return result.id;
  },
  async delete(id: string): Promise<void> {
    await apiFetch<{ id: string }>(`/api/tahfidz-supervision-schedules/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

export const tahfidzAnnualSchedulesApi = {
  async list<T>(year: number): Promise<T[]> {
    return apiFetch<T[]>(`/api/tahfidz-annual-schedules?year=${encodeURIComponent(year)}`);
  },
  async save(data: object): Promise<void> {
    await apiFetch<{ id: string }>('/api/tahfidz-annual-schedules', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },
};

export const tahfidzSupervisionTemplateApi = {
  async get(): Promise<SupervisionCategory[] | null> {
    const result = await apiFetch<{ categories: SupervisionCategory[] | null }>('/api/tahfidz-supervision-template');
    return result.categories;
  },
  async save(categories: SupervisionCategory[]): Promise<void> {
    await apiFetch<{ updated_at: string }>('/api/tahfidz-supervision-template', {
      method: 'PUT',
      body: JSON.stringify({ categories }),
      requireAuth: true,
    });
  },
};

// ─── Bank Soal ────────────────────────────────────────────────────────────────

export interface ListSoalParams {
  juz?: number;
  level?: 'mudah' | 'sedang' | 'sulit';
  surah?: number;
  limit?: number;
  offset?: number;
}

export const bankSoalApi = {
  /** Ambil bank soal (bisa filter per juz) */
  async list(params: ListSoalParams = {}): Promise<BankSoalItem[]> {
    const qs = new URLSearchParams();
    if (params.juz)    qs.set('juz', String(params.juz));
    if (params.level)  qs.set('level', params.level);
    if (params.surah)  qs.set('surah', String(params.surah));
    if (params.limit)  qs.set('limit', String(params.limit));
    if (params.offset) qs.set('offset', String(params.offset));

    return apiFetch<BankSoalItem[]>(`/api/bank-soal?${qs}`);
  },

  /** Ambil satu soal */
  async get(id: string): Promise<BankSoalItem> {
    return apiFetch<BankSoalItem>(`/api/bank-soal/${id}`);
  },

  /** Tambah soal baru */
  async create(data: BankSoalItem): Promise<BankSoalItem> {
    return apiFetch<BankSoalItem>('/api/bank-soal', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  /** Update soal */
  async update(id: string, data: Partial<BankSoalItem>): Promise<BankSoalItem> {
    return apiFetch<BankSoalItem>(`/api/bank-soal/${id}`, {
      method: 'PUT',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  /** Hapus soal */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/bank-soal/${id}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  /** Simpan banyak soal sekaligus (dipakai auto-seed); server dedupe per surah:ayat */
  async bulkUpsert(
    items: Partial<BankSoalItem>[],
    mode: 'skip' | 'overwrite' = 'skip'
  ): Promise<{ added: number; updated: number; skipped: number; invalid: number; total: number }> {
    return apiFetch<{ added: number; updated: number; skipped: number; invalid: number; total: number }>(
      '/api/bank-soal/bulk',
      { method: 'POST', body: JSON.stringify({ items, mode }), requireAuth: true }
    );
  },

  /** Hapus banyak soal berdasarkan daftar id */
  async bulkDelete(ids: string[]): Promise<{ deleted: number; requested: number }> {
    return apiFetch<{ deleted: number; requested: number }>('/api/bank-soal/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
      requireAuth: true,
    });
  },
};

// ─── Students ─────────────────────────────────────────────────────────────────

export interface ListStudentsParams {
  tingkat?: string;
  kelas?: string;
  status?: string;    // 'Aktif' | 'all' | 'Lulus' | dll
  dormitory?: string;
  guru?: string;
  search?: string;
  hp_ortu?: string;
  limit?: number;
  offset?: number;
}

export const studentsApi = {
  /** List santri dengan filter */
  async list(params: ListStudentsParams = {}): Promise<Student[]> {
    const qs = new URLSearchParams();
    if (params.tingkat)   qs.set('tingkat',   params.tingkat);
    if (params.kelas)     qs.set('kelas',     params.kelas);
    if (params.status)    qs.set('status',    params.status);
    if (params.dormitory) qs.set('dormitory', params.dormitory);
    if (params.guru)      qs.set('guru',      params.guru);
    if (params.search)    qs.set('search',    params.search);
    if (params.hp_ortu)   qs.set('hp_ortu',   params.hp_ortu);
    if (params.limit)     qs.set('limit',     String(params.limit));
    if (params.offset)    qs.set('offset',    String(params.offset));
    // Data santri tidak lagi publik: tanpa token Worker menjawab 401.
    return apiFetch<Student[]>(`/api/students?${qs}`, { requireAuth: true });
  },

  /** Detail satu santri */
  async get(id: string): Promise<Student> {
    return apiFetch<Student>(`/api/students/${encodeURIComponent(id)}`, { requireAuth: true });
  },

  /** Lookup by NFC UID */
  async getByNfc(uid: string): Promise<Student> {
    return apiFetch<Student>(`/api/students/by-nfc/${encodeURIComponent(uid)}`, { requireAuth: true });
  },

  /** Lookup by nomor HP ortu */
  async getByPhone(phone: string): Promise<Student[]> {
    return apiFetch<Student[]>(`/api/students/by-phone/${encodeURIComponent(phone)}`, { requireAuth: true });
  },

  /** Tambah santri */
  async create(data: Student): Promise<Student> {
    return apiFetch<Student>('/api/students', {
      method: 'POST', body: JSON.stringify(data), requireAuth: true,
    });
  },

  /** Update lengkap */
  async update(id: string, data: Partial<Student>): Promise<Student> {
    return apiFetch<Student>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PUT', body: JSON.stringify(data), requireAuth: true,
    });
  },

  /** Update partial — points, status, halaqah, nfcUid, dll */
  async patch(id: string, patch: Partial<Student>): Promise<Student> {
    return apiFetch<Student>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify(patch), requireAuth: true,
    });
  },

  /** Hapus santri */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/students/${encodeURIComponent(id)}`, {
      method: 'DELETE', requireAuth: true,
    });
  },

  /** Bulk import — maks 500 per request */
  async bulkCreate(students: Student[]): Promise<{
    inserted: number; skipped: number; errors: string[];
  }> {
    return apiFetch('/api/students/bulk', {
      method: 'POST',
      body: JSON.stringify({ students }),
      requireAuth: true,
    });
  },

  /** Upsert massal — update jika sudah ada, insert jika belum */
  async bulkUpsert(students: Partial<Student>[]): Promise<{
    upserted: number; errors: string[];
  }> {
    return apiFetch('/api/students/bulk-upsert', {
      method: 'POST',
      body: JSON.stringify({ students }),
      requireAuth: true,
    });
  },

  /** Update hanya field points */
  async updatePoints(id: string, points: number): Promise<Student> {
    return apiFetch<Student>(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ points }),
      requireAuth: true,
    });
  },

  /** Update NFC UID */
  async updateNfc(id: string, nfcUid: string | null): Promise<Student> {
    return apiFetch<Student>(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ nfcUid }),
      requireAuth: true,
    });
  },

  /** Update halaqah */
  async updateHalaqah(id: string, guruHalaqah: string, namaHalaqah?: string): Promise<Student> {
    return apiFetch<Student>(`/api/students/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ guruHalaqah, namaHalaqah: namaHalaqah ?? null }),
      requireAuth: true,
    });
  },

  /** Update satu set field yang sama ke banyak santri sekaligus */
  async bulkPatch(ids: string[], patch: Partial<Student>): Promise<{
    requestedCount: number; updatedCount: number; fields: string[];
  }> {
    return apiFetch('/api/students/bulk-patch', {
      method: 'POST',
      body: JSON.stringify({ ids, patch }),
      requireAuth: true,
    });
  },

  /** Hapus massal berdasarkan id */
  async bulkDelete(ids: string[]): Promise<{ action: string; deletedCount: number }> {
    return apiFetch('/api/students/bulk-delete', {
      method: 'POST',
      body: JSON.stringify({ ids }),
      requireAuth: true,
    });
  },
};

// ─── Health check ─────────────────────────────────────────────────────────────

export async function checkApiHealth(): Promise<{
  service: string;
  version: string;
  environment: string;
  timestamp: string;
}> {
  return apiFetch('/api/health');
}

/**
 * Cek apakah Cloudflare API available.
 * Berguna sebagai feature flag — jika false, fallback ke Firebase.
 */
let _apiAvailableCache: boolean | null = null;
let _apiAvailableCheckedAt = 0;

export async function isApiAvailable(): Promise<boolean> {
  const now = Date.now();
  // Re-check setiap 5 menit
  if (_apiAvailableCache !== null && now - _apiAvailableCheckedAt < 5 * 60 * 1000) {
    return _apiAvailableCache;
  }
  try {
    const res = await fetch(`${BASE_URL}/api/health`, { signal: timeoutSignal(3000) });
    _apiAvailableCache = res.ok;
  } catch {
    _apiAvailableCache = false;
  }
  _apiAvailableCheckedAt = now;
  return _apiAvailableCache;
}

export interface SyncHijrahResult {
  success: boolean;
  syncType?: string;
  spmb?: { total: number; updated: number };
  students?: { total: number; updated: number; added: number; withNis: number };
  nis?: { totalHijrahWithNis: number; matched: number; updated: number; alreadySame: number };
  staff?: {
    totalHijrah: number;
    updated: number;
    added: number;
    nonaktif: number;
    syncedList?: Array<{
      id: string;
      name: string;
      email?: string;
      position?: string;
      role?: string;
      institution?: string;
      dutyLocation?: string;
      gender?: string | null;
      niy?: string | null;
      status?: string;
    }>;
  };
  timestamp: string;
}

export const syncHijrahApi = {
  async sync(type: 'all' | 'spmb' | 'students' | 'nis_only' | 'staff' = 'all'): Promise<SyncHijrahResult> {
    return apiFetch<SyncHijrahResult>('/api/sync/hijrah', {
      method: 'POST',
      body: JSON.stringify({ type }),
      requireAuth: true,
    });
  }
};

// ─── Staff & Pegawai ─────────────────────────────────────────────────────────

export interface StaffMember {
  id: string;
  name: string;
  email?: string;
  role?: string;
  position?: string;
  institution?: string;
  dutyLocation?: string;
  gender?: string;
  niy?: string;
  status?: string;
  authUid?: string;
  phoneNumber?: string;
  assignedClass?: string;
  assignedLembaga?: string;
  assignedHalaqahId?: string;
  assignedHalaqahName?: string;
  assignedHalaqahIds?: string[];
  assignedDormitory?: string;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * fetch dengan ID token sesi — mengembalikan `Response`, bukan data, karena
 * sebagian pemanggilnya fire-and-forget dan hanya mengecek `res.ok`.
 *
 * Dipakai untuk tulis `authorized_staff` dan untuk baca data santri: Worker tidak
 * lagi mengecualikan `/api/staff` dan `/api/students` dari gerbang login, jadi
 * tanpa header Authorization keduanya dijawab 401.
 */
export async function sessionFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const headers = await authHeaders(true);
  return fetch(url.startsWith('http') ? url : `${BASE_URL}${url}`, {
    ...init,
    headers: { ...headers, ...(init.headers as Record<string, string> || {}) },
  });
}

/**
 * Verifikasi identitas pendaftar mandiri (`/register`) SEBELUM akun terbentuk.
 * Server yang mencocokkan NIY / nomor HP dengan baris kepegawaian, jadi kode
 * tidak bisa ditebak dari sisi browser dan daftar staf tidak diunduh ke publik.
 * Mengembalikan identitas staf (name/role/position/institution/penugasan) atau
 * melempar Error berisi pesan Worker bila tidak cocok.
 */
export async function verifyStaffClaim(email: string, kode: string): Promise<StaffMember> {
  return apiFetch<StaffMember>('/api/staff/verify-claim', {
    method: 'POST',
    body: JSON.stringify({ email, kode }),
  });
}

export const staffApi = {
  /** Ambil seluruh daftar pegawai dari database SiPAKSa API (173 pegawai) */
  async list(params?: { includeInactive?: boolean }): Promise<StaffMember[]> {
    const qs = params?.includeInactive ? '?status=all' : '';
    return apiFetch<StaffMember[]>(`/api/staff${qs}`);
  },
  /** Detail satu pegawai (id atau email) */
  async get(idOrEmail: string): Promise<StaffMember> {
    return apiFetch<StaffMember>(`/api/staff/${encodeURIComponent(idOrEmail)}`, { requireAuth: true });
  },

  async create(payload: Partial<StaffMember> & { name: string; email: string }): Promise<{ id: string }> {
    return apiFetch<{ id: string }>('/api/staff', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      requireAuth: true,
    });
  },

  async update(id: string, patch: Record<string, any>): Promise<{ message?: string }> {
    return apiFetch<{ message?: string }>(`/api/staff/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  async remove(id: string): Promise<{ message?: string }> {
    return apiFetch<{ message?: string }>(`/api/staff/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// ─── Master Asrama (D1 `dormitories`) ────────────────────────────────────────

export interface Dormitory {
  id: string;
  code?: string;
  name: string;
  musyrif?: string;
  capacity?: number;
  currentOccupancy?: number;
  isActive?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export const dormitoriesApi = {
  async list(params?: { includeInactive?: boolean }): Promise<Dormitory[]> {
    const qs = params?.includeInactive ? '?includeInactive=true' : '';
    return apiFetch<Dormitory[]>(`/api/dormitories${qs}`);
  },

  /** Buat asrama baru, atau perbarui yang sudah cocok id/nama */
  async upsert(payload: Partial<Dormitory> & { name: string }): Promise<{ id: string; created: boolean }> {
    return apiFetch<{ id: string; created: boolean }>('/api/dormitories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      requireAuth: true,
    });
  },

  async update(id: string, patch: Partial<Dormitory>): Promise<{ message?: string }> {
    return apiFetch<{ message?: string }>(`/api/dormitories/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  async remove(id: string): Promise<{ deleted: boolean }> {
    return apiFetch<{ deleted: boolean }>(`/api/dormitories/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// ─── Khusus Guru Tahfizh / Halaqoh (Terpisah) ────────────────────────────────

export interface GuruTahfizhMember {
  id: string;
  name: string;
  cleanName: string;
  email?: string;
  institution: string;
  dutyLocation?: string;
  gender?: string;
  niy?: string;
  assignedHalaqahId?: string;
  assignedHalaqahName?: string;
  assignedHalaqahIds?: string[];
  status: string;
}

export const guruTahfizhApi = {
  /**
   * Mengambil data KHUSUS Guru Tahfizh / Guru Halaqoh dari API SiPAKSa.
   * Terfilter dan terpisah dari data pegawai/guru umum lainnya (TU, Wali Kelas, CS, dll.)
   * PERINGATAN: Nama dan gelar guru WAJIB dipertahankan utuh sesuai input/editan masing-masing guru!
   */
  async list(params?: { lembaga?: string; includeAll?: boolean }): Promise<GuruTahfizhMember[]> {
    const allStaff = await staffApi.list();

    // Filter hanya staf yang berposisi / ber-role Guru Tahfizh / Halaqah
    const tahfizhList = allStaff.filter(s => {
      if (!params?.includeAll && (s.status === 'nonaktif' || s.status === 'keluar')) return false;
      if (/^tes\b|^test\b/i.test(s.name.trim())) return false;

      const pos = (s.position || '').toLowerCase();
      const role = (s.role || '').toLowerCase();
      return (
        pos.includes('tahfizh') ||
        pos.includes('tahfidz') ||
        pos.includes('halaq') ||
        role.includes('tahfizh') ||
        role.includes('tahfidz') ||
        role.includes('halaq') ||
        punyaPenugasanHalaqah(s)
      );
    });

    // Filter berdasarkan lembaga jika spesifik
    const filtered = params?.lembaga && params.lembaga !== 'all'
      ? tahfizhList.filter(s => (s.institution || '').toUpperCase().includes(params.lembaga!.toUpperCase()))
      : tahfizhList;

    return filtered.map(s => {
      const fullName = (s.name || '').trim();
      return {
        id: s.id,
        name: fullName,
        cleanName: fullName, // Gelar tetap utuh, tidak dihilangkan!
        email: s.email,
        institution: s.institution || 'UMUM',
        dutyLocation: s.dutyLocation,
        gender: s.gender,
        niy: s.niy,
        assignedHalaqahId: s.assignedHalaqahId,
        assignedHalaqahName: s.assignedHalaqahName,
        assignedHalaqahIds: s.assignedHalaqahIds,
        status: s.status || 'aktif',
      };
    });
  },

  /**
   * Menyiapkan payload daftar nama Guru Tahfizh siap kirim ke Mootabaah
   * Gelar akademik dan kehormatan tetap dipertahankan utuh.
   */
  async getPayloadForMootabaah(lembaga?: string): Promise<Array<{ guruHalaqoh: string; lembaga?: string; gender?: string; email?: string; niy?: string }>> {
    const list = await this.list({ lembaga });
    const seen = new Set<string>();
    const payload: Array<{ guruHalaqoh: string; lembaga?: string; gender?: string; email?: string; niy?: string }> = [];

    list.forEach(g => {
      const teacherName = g.name.trim();
      const normKey = teacherName.toLowerCase().replace(/[^a-z0-9]/g, '');
      if (normKey && !seen.has(normKey)) {
        seen.add(normKey);
        payload.push({
          guruHalaqoh: teacherName, // Nama utuh bergelar
          lembaga: g.institution,
          gender: g.gender,
          email: g.email,
          niy: g.niy
        });
      }
    });

    return payload.sort((a, b) => a.guruHalaqoh.localeCompare(b.guruHalaqoh));
  }
};



// ─── Attendance (Absensi Santri) ───────────────────────────────────────────────

export interface AbsensiRecord {
  id: string;
  studentId?: string | null;
  namaSantri: string;
  kelas?: string | null;
  lembaga?: string | null;
  dormitory?: string | null;
  aktivitas: string;
  subAktivitas?: string | null;
  guruHalaqah?: string | null;
  status: string;
  jamMasuk?: string | null;
  tanggal: string;
}

export interface ListAbsensiParams {
  student_id?: string;
  nama?: string;
  lembaga?: string;
  kelas?: string;
  aktivitas?: string;
  date?: string;        // yyyy-MM-dd
  start_date?: string;
  end_date?: string;
  limit?: number;
  offset?: number;
}

export const attendanceApi = {
  /** List absensi santri dengan filter */
  async list(params: ListAbsensiParams = {}): Promise<AbsensiRecord[]> {
    const qs = new URLSearchParams();
    if (params.student_id) qs.set('student_id', params.student_id);
    if (params.nama)       qs.set('nama',        params.nama);
    if (params.lembaga)    qs.set('lembaga',      params.lembaga);
    if (params.kelas)      qs.set('kelas',        params.kelas);
    if (params.aktivitas)  qs.set('aktivitas',    params.aktivitas);
    if (params.date)       qs.set('date',         params.date);
    if (params.start_date) qs.set('start_date',   params.start_date);
    if (params.end_date)   qs.set('end_date',     params.end_date);
    if (params.limit)      qs.set('limit',        String(params.limit));
    if (params.offset)     qs.set('offset',       String(params.offset));
    const res = await apiFetch<{ ok: boolean; data: AbsensiRecord[] }>(`/api/attendance/santri?${qs}`);
    return (res as any).data ?? res as any;
  },

  /** Catat absensi santri baru (atau update jika ID sama) */
  async upsert(record: Partial<AbsensiRecord> & { namaSantri: string; aktivitas: string; status: string; student_id?: string }): Promise<{ id: string }> {
    return apiFetch('/api/attendance/santri', {
      method: 'POST',
      body: JSON.stringify(record),
      requireAuth: true,
    });
  },

  /** Update record absensi */
  async update(id: string, patch: Partial<AbsensiRecord>): Promise<{ id: string }> {
    return apiFetch(`/api/attendance/santri/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** Hapus record absensi */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch(`/api/attendance/santri/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },

  /** Upsert banyak record sekaligus (maks 1000) */
  async bulkUpsert(records: Array<Partial<AbsensiRecord> & { namaSantri: string; aktivitas: string; status: string }>): Promise<{ upserted: number; errors: string[] }> {
    return apiFetch('/api/attendance/santri/bulk', {
      method: 'POST',
      body: JSON.stringify({ records }),
      requireAuth: true,
    });
  },
};

// ─── Pelanggaran & Sanksi ─────────────────────────────────────────────────────

export interface PelanggaranRecord {
  id: string;
  studentId?: string | null;
  namaSantri: string;
  kelas?: string | null;
  lembaga?: string | null;
  tingkat?: string | null;
  sumber?: string | null;
  jenisPelanggaran: string;
  pointsAdded: number;
  keterangan?: string | null;
  pencatatId?: string | null;
  pencatatNama?: string | null;
  status?: string;
  kategori?: string | null;
  statusPembinaan?: string | null;
  isDraft?: boolean;
  isDeleted?: boolean;
  deletedAt?: string | null;
  deletedBy?: string | null;
  tanggal: string;
}

export interface ListPelanggaranParams {
  student_id?: string;
  lembaga?: string;
  kelas?: string;
  search?: string;
  start_date?: string;
  end_date?: string;
  include_deleted?: boolean;
  limit?: number;
  offset?: number;
}

export const pelanggaranApi = {
  /** List pelanggaran dengan filter */
  async list(params: ListPelanggaranParams = {}): Promise<PelanggaranRecord[]> {
    const qs = new URLSearchParams();
    if (params.student_id) qs.set('student_id', params.student_id);
    if (params.lembaga)    qs.set('lembaga',    params.lembaga);
    if (params.kelas)      qs.set('kelas',      params.kelas);
    if (params.search)     qs.set('search',     params.search);
    if (params.start_date) qs.set('start_date', params.start_date);
    if (params.end_date)   qs.set('end_date',   params.end_date);
    if (params.include_deleted) qs.set('include_deleted', '1');
    if (params.limit)      qs.set('limit',      String(params.limit));
    if (params.offset)     qs.set('offset',     String(params.offset));
    const res = await apiFetch<{ ok: boolean; data: PelanggaranRecord[] }>(`/api/pelanggaran?${qs}`);
    return (res as any).data ?? res as any;
  },

  /** Catat pelanggaran baru — id boleh dikirim agar tulisannya idempoten */
  async create(data: Omit<PelanggaranRecord, 'id'> & { id?: string }): Promise<{ id: string; deduplicated?: boolean }> {
    const res = await apiFetch<{ id?: string; deduplicated?: boolean } | undefined>('/api/pelanggaran', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
    // Worker membungkus hasilnya di `data`, jadi res = { id, deduplicated }.
    // Kalau suatu saat tubuh respons datar (id di level atas) atau kosong,
    // pemanggil seperti syncViolationToCentralDB tetap mendapat id yang aman.
    const anyRes = res as any;
    const id = typeof anyRes?.id === 'string' ? anyRes.id : (typeof data.id === 'string' ? data.id : '');
    return { id, deduplicated: !!anyRes?.deduplicated };
  },

  /**
   * Ambil seluruh halaman riwayat. Satu panggilan list() hanya membawa maksimal
   * 500 baris (batas Worker), sementara tabel pelanggaran sudah berisi ratusan
   * baris — tab laporan memakai fungsi ini agar baris lama tidak hilang dari
   * tampilan hanya karena potongannya habis.
   */
  async listAll(params: Omit<ListPelanggaranParams, 'limit' | 'offset'> = {}, pageSize = 500): Promise<PelanggaranRecord[]> {
    const all: PelanggaranRecord[] = [];
    for (let page = 0; page < 20; page++) {
      const chunk = await pelanggaranApi.list({ ...params, limit: pageSize, offset: page * pageSize });
      all.push(...chunk);
      if (chunk.length < pageSize) break;
    }
    return all;
  },

  /** Update pelanggaran */
  async update(id: string, patch: Partial<PelanggaranRecord>): Promise<{ id: string }> {
    return apiFetch(`/api/pelanggaran/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** Hapus pelanggaran (soft delete) */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch(`/api/pelanggaran/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

export const sanksiApi = {
  /** List sanksi records */
  async list(params: { student_id?: string; status?: string } = {}): Promise<any[]> {
    const qs = new URLSearchParams();
    if (params.student_id) qs.set('student_id', params.student_id);
    if (params.status)     qs.set('status',     params.status);
    const res = await apiFetch<{ ok: boolean; data: any[] }>(`/api/sanksi?${qs}`);
    return (res as any).data ?? res as any;
  },

  /** Buat sanksi baru */
  async create(data: any): Promise<{ id: string }> {
    return apiFetch('/api/sanksi', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  /** Update status/catatan sanksi */
  async update(id: string, patch: { status?: string; kepalaNote?: string; resolvedAt?: string }): Promise<{ id: string }> {
    return apiFetch(`/api/sanksi/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** List arsip surat sanksi */
  async listArsip(): Promise<any[]> {
    const res = await apiFetch<{ ok: boolean; data: any[] }>('/api/sanksi/arsip');
    return (res as any).data ?? res as any;
  },

  /** Simpan arsip surat sanksi baru */
  async createArsip(data: any): Promise<{ id: string }> {
    return apiFetch('/api/sanksi/arsip', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  /** Perbarui arsip surat sanksi */
  async ubahArsip(id: string, patch: any): Promise<{ id: string }> {
    return apiFetch(`/api/sanksi/arsip/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** Hapus arsip surat sanksi */
  async hapusArsip(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch(`/api/sanksi/arsip/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// ─── Master Jenis Pelanggaran ────────────────────────────────────────────────

export interface ViolationTypeMaster {
  id: string;
  name: string;
  points: number;
  icon?: string | null;
  isPredefined?: boolean;
  createdAt?: string | null;
  updatedAt?: string | null;
}

/**
 * Master jenis pelanggaran tersimpan di D1 tabel `violation_types`.
 * POST mencocokkan baris lewat id lalu nama (case-insensitive) supaya
 * impor massal tidak menghasilkan duplikat.
 */
export const violationTypesApi = {
  async list(params: { search?: string } = {}): Promise<ViolationTypeMaster[]> {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    const res = await apiFetch<{ ok: boolean; data: ViolationTypeMaster[] }>(`/api/violation-types?${qs}`);
    return (res as any).data ?? [];
  },

  async simpan(data: { id?: string; name: string; points: number; icon?: string | null; isPredefined?: boolean }): Promise<{ id: string; created: boolean }> {
    return apiFetch('/api/violation-types', {
      method: 'POST',
      body: JSON.stringify(data),
      requireAuth: true,
    });
  },

  async ubah(id: string, patch: { name?: string; points?: number; icon?: string | null; isPredefined?: boolean }): Promise<{ id: string }> {
    return apiFetch(`/api/violation-types/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  async hapus(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch(`/api/violation-types/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// ─── Piket Umum ──────────────────────────────────────────────────────────────

/**
 * PIKET UMUM — Struktur Area & Checklist
 *
 * Data disimpan di tabel `piket_umum_jadwal` (D1).
 * Format: { tanggal, hari, area_id, area_nama, checklist_id, nama_tugas, santri_id, nama_santri, kelas, status }
 *
 * Worker endpoint:
 *   GET  /api/piket-umum?tanggal=YYYY-MM-DD
 *   POST /api/piket-umum          → simpan/upsert jadwal harian
 *   PATCH /api/piket-umum/:id     → update status / penugasan satu row
 *   DELETE /api/piket-umum/:id    → hapus satu penugasan
 *   GET  /api/piket-umum/template → ambil template area & checklist statis
 */

export interface PiketUmumTugas {
  id: string;
  area_id: string;
  area_nama: string;
  area_group: string;
  no_urut: number;
  nama_tugas: string;
  santri_id: string | null;
  nama_santri: string | null;
  kelas: string | null;
  status: 'Belum' | 'Selesai' | 'Tidak Hadir';
  tanggal: string; // YYYY-MM-DD
  hari?: string;
  catatan?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PiketUmumJadwal {
  tanggal: string;
  hari: string;
  tugas: PiketUmumTugas[];
}

export interface SavePiketUmumPayload {
  tanggal: string;
  hari: string;
  tugas: Array<Omit<PiketUmumTugas, 'id' | 'created_at' | 'updated_at'>>;
}

export const piketUmumApi = {
  /** Ambil jadwal piket umum untuk tanggal tertentu */
  async getByDate(tanggal: string): Promise<PiketUmumTugas[]> {
    return apiFetch<PiketUmumTugas[]>(`/api/piket-umum?tanggal=${encodeURIComponent(tanggal)}`);
  },

  /** Ambil jadwal piket umum dalam rentang tanggal */
  async getByRange(dari: string, sampai: string): Promise<PiketUmumTugas[]> {
    return apiFetch<PiketUmumTugas[]>(
      `/api/piket-umum?dari=${encodeURIComponent(dari)}&sampai=${encodeURIComponent(sampai)}`
    );
  },

  /**
   * Simpan/upsert jadwal penugasan piket umum satu hari.
   *
   * `confirm` diperlukan bila payload sengaja mengosongkan penugasan yang sudah
   * ada di server — Worker menolak simpanan tanpa penugasan untuk tanggal yang
   * sudah terisi (409), supaya jadwal tidak hilang karena halaman terbuka saat
   * muat data gagal lalu tombol Simpan ditekan.
   */
  async save(
    payload: SavePiketUmumPayload,
    opts: { confirm?: boolean } = {}
  ): Promise<{ saved: number; tanggal: string }> {
    return apiFetch<{ saved: number; tanggal: string }>('/api/piket-umum', {
      method: 'POST',
      body: JSON.stringify({ ...payload, confirm: opts.confirm === true }),
      requireAuth: true,
    });
  },

  /** Update status atau penugasan santri pada satu row tugas */
  async update(
    id: string,
    patch: Partial<Pick<PiketUmumTugas, 'santri_id' | 'nama_santri' | 'kelas' | 'status' | 'catatan'>>
  ): Promise<PiketUmumTugas> {
    return apiFetch<PiketUmumTugas>(`/api/piket-umum/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
      requireAuth: true,
    });
  },

  /** Hapus penugasan satu row */
  async delete(id: string): Promise<{ id: string; deleted: boolean }> {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/piket-umum/${id}`, {
      method: 'DELETE',
      requireAuth: true,
    });
  },
};

// ─── Definisi statis area & checklist Piket Umum ─────────────────────────────
// Sesuai spreadsheet: PIKET UMUM Santri iCentre At-Tauhid
// (area1 = 6 area wilayah 1, area2 = 5 area wilayah 2, masjid_siang = piket dzuhur)

export const PIKET_UMUM_AREAS = [
  // ── AREA 1 ──
  {
    id: 'wc_kelas_smp',
    nama: 'WC Area Kelas SMP',
    group: 'area1' as const,
    keterangan: '',
    tugas: [
      'Memungut sampah di dalam WC',
      'Memungut sampah di area tempat wudhu',
      'Memastikan area tetap bersih',
    ],
  },
  {
    id: 'kantor_guru_mudir',
    nama: 'Kantor Guru & Mudir',
    group: 'area1' as const,
    keterangan: '',
    tugas: [
      'Memungut sampah di depan & belakang kantor guru',
      'Memungut sampah di sekitar kantor Mudir',
      'Membersihkan lingkungan sekitar kantor',
    ],
  },
  {
    id: 'wc_masjid',
    nama: 'WC Masjid',
    group: 'area1' as const,
    keterangan: '',
    tugas: [
      'Memungut sampah di area WC masjid',
      'Memungut sampah di tempat wudhu',
      'Memastikan area nyaman digunakan',
    ],
  },
  {
    id: 'area_luar_masjid',
    nama: 'Area Luar Masjid',
    group: 'area1' as const,
    keterangan: '',
    tugas: [
      'Memungut sampah di selokan depan & belakang masjid',
      'Membersihkan sampah di samping masjid',
      'Memastikan lingkungan bebas dari sampah',
    ],
  },
  {
    id: 'area_dalam_masjid',
    nama: 'Area Dalam Masjid',
    group: 'area1' as const,
    keterangan: '',
    tugas: [
      "Merapikan Al-Qur'an dan buku",
      'Menata kembali perlengkapan masjid',
      'Menyapu serta memastikan area bersih dan rapi',
    ],
  },
  // ── AREA 2 ──
  {
    id: 'parkiran',
    nama: 'Parkiran Guru dan Siswa',
    group: 'area2' as const,
    keterangan: 'Pagi, setiap hari',
    tugas: [
      'Memungut sampah di area parkiran',
      'Memungut sampah di selokan sekitar parkiran',
      'Memastikan area parkir tetap bersih & tertata',
    ],
  },
  {
    id: 'area_asrama',
    nama: 'Area Asrama',
    group: 'area2' as const,
    keterangan: 'Pagi, setiap hari',
    tugas: [
      'Memungut sampah di lingkungan asrama',
      'Memastikan area sekitar asrama bersih dan bebas sampah',
      'Merapikan jemuran dan barang santri di sekitar asrama',
    ],
  },
  {
    id: 'area_kantin',
    nama: 'Area Kantin',
    group: 'area2' as const,
    keterangan: 'Pagi, setiap hari',
    tugas: [
      'Memungut sampah di sekitar kantin',
      'Menyapu dan membersihkan area kantin',
      'Memastikan area kantin bersih dan nyaman',
    ],
  },
  {
    id: 'jemuran_kasir',
    nama: 'Jemuran & Kasir',
    group: 'area2' as const,
    keterangan: 'Pagi, setiap hari',
    tugas: [
      'Memungut sampah di sekitar kasir',
      'Memungut sampah di area jemuran',
      'Memastikan lingkungan tetap bersih dan rapi',
    ],
  },
  {
    id: 'lapangan_ping_pong',
    nama: 'Area Lapangan Ping Pong',
    group: 'area2' as const,
    keterangan: 'Pagi, setiap hari',
    tugas: [
      'Memungut sampah di sekitar lapangan',
      'Menata peralatan ping pong',
      'Menyapu serta memastikan area bersih dan rapi',
    ],
  },
  // ── PIKET MASJID SIANG ──
  {
    id: 'wc_masjid_siang',
    nama: 'Bersihkan WC Masjid (Dzuhur)',
    group: 'masjid_siang' as const,
    keterangan: 'Menjelang Dzuhur — datang 11.50 WIB, selesai 12.00 WIB',
    tugas: [
      'Memungut dan membersihkan sampah di seluruh area WC masjid',
      'Menyiram & memastikan lantai WC bersih',
      'Memastikan perlengkapan WC tersedia (sabun, dll)',
    ],
  },
  {
    id: 'shaf_masjid_siang',
    nama: 'Shaf & Area Sholat (Dzuhur)',
    group: 'masjid_siang' as const,
    keterangan: 'Menjelang Dzuhur — datang 11.50 WIB, selesai 12.00 WIB',
    tugas: [
      "Merapikan shaf dan sajadah",
      "Merapikan Al-Qur'an dan buku-buku di rak",
      'Memastikan area sholat bersih dan siap digunakan',
    ],
  },
] as const;

export type PiketUmumAreaId = typeof PIKET_UMUM_AREAS[number]['id'];
export type PiketUmumGroup = 'area1' | 'area2' | 'area3' | 'masjid_siang' | string;

// ─── Piket Umum — Jadwal Rotasi Kelas ────────────────────────────────────────
//
// Menyimpan mapping: hari → { area1: string[], area2: string[], masjid_siang: string[] }
// Penyusun jadwal (pengurus / asatidzah) bisa ubah kelas mana yang bertugas per area.
//
// Worker endpoint:
//   GET  /api/piket-umum/rotasi          → ambil seluruh rotasi
//   PUT  /api/piket-umum/rotasi          → simpan/overwrite seluruh rotasi
//
// localStorage HANYA cadangan saat server tak terjangkau. `get()` melaporkan
// asalnya dan `save()` melaporkan apakah tulisannya sampai ke server, supaya
// perubahan tidak lagi tersimpan diam-diam di satu perangkat saja.

export type HariKerja = 'Senin' | 'Selasa' | 'Rabu' | 'Kamis' | 'Jumat';
export const HARI_KERJA: HariKerja[] = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat'];

export interface RotasiHari {
  hari: HariKerja;
  area1: string[];        // nama-nama kelas yang bertugas di Area 1
  area2: string[];        // nama-nama kelas yang bertugas di Area 2
  area3?: string[];       // nama-nama kelas yang bertugas di Area 3
  masjid_siang: string[]; // nama-nama kelas piket masjid menjelang Dzuhur
  [group: string]: string[] | HariKerja | undefined;
}

export type JadwalRotasi = RotasiHari[];

/** Default rotasi sesuai spreadsheet yang diberikan */
export const DEFAULT_ROTASI: JadwalRotasi = [
  { hari: 'Senin',   area1: ['7A'],   area2: ['8B'],  area3: [], masjid_siang: ['7A', '8B'] },
  { hari: 'Selasa',  area1: ['9B'],   area2: ['7B'],  area3: [], masjid_siang: ['9B', '7B'] },
  { hari: 'Rabu',    area1: ['11'],   area2: ['8A'],  area3: [], masjid_siang: ['11', '8A'] },
  { hari: 'Kamis',   area1: ['9A'],   area2: ['10'],  area3: [], masjid_siang: ['9A', '10'] },
  { hari: 'Jumat',   area1: ['12'],   area2: ['MTA'], area3: [], masjid_siang: ['12', 'MTA'] },
];

const ROTASI_LS_KEY = 'piket_umum_rotasi_v1';

function rotasiFromLocalStorage(): JadwalRotasi | null {
  try {
    const raw = localStorage.getItem(ROTASI_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as JadwalRotasi;
  } catch {
    return null;
  }
}

function rotasiToLocalStorage(rotasi: JadwalRotasi) {
  try {
    localStorage.setItem(ROTASI_LS_KEY, JSON.stringify(rotasi));
  } catch {
    // ignore
  }
}

export type RotasiSumber = 'server' | 'local' | 'default';

export interface RotasiHasil {
  rotasi: JadwalRotasi;
  /** 'local' / 'default' berarti rotasi yang tampil belum tentu sama dengan yang dipakai orang lain. */
  sumber: RotasiSumber;
}

export const piketUmumRotasiApi = {
  /** Ambil jadwal rotasi — dari Worker bila bisa, lalu localStorage, lalu bawaan. */
  async get(): Promise<RotasiHasil> {
    try {
      const data = await apiFetch<JadwalRotasi>('/api/piket-umum/rotasi');
      if (Array.isArray(data) && data.length > 0) {
        rotasiToLocalStorage(data); // cache lokal
        return { rotasi: data, sumber: 'server' };
      }
    } catch {
      // Worker tak terjangkau — pakai cadangan lokal
    }
    const lokal = rotasiFromLocalStorage();
    if (lokal) return { rotasi: lokal, sumber: 'local' };
    return { rotasi: DEFAULT_ROTASI.map(r => ({ ...r })), sumber: 'default' };
  },

  /**
   * Simpan rotasi. `persisted: false` berarti tulisan hanya masuk ke perangkat
   * ini — pemanggil wajib memberi tahu pengguna, jangan lagi diam-diam.
   */
  async save(rotasi: JadwalRotasi): Promise<{ persisted: boolean }> {
    rotasiToLocalStorage(rotasi);
    try {
      await apiFetch<{ saved: boolean }>('/api/piket-umum/rotasi', {
        method: 'PUT',
        body: JSON.stringify({ rotasi }),
        requireAuth: true,
      });
      return { persisted: true };
    } catch {
      return { persisted: false };
    }
  },
};

// ─── Piket Umum - Master Area Dinamis ─────────────────────────────────────────

const AREAS_LS_KEY = 'piket_umum_master_areas_v1';

function areasFromLocalStorage(): PiketAreaMaster[] | null {
  try {
    const raw = localStorage.getItem(AREAS_LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? (parsed as PiketAreaMaster[]) : null;
  } catch {
    return null;
  }
}

function areasToLocalStorage(areas: PiketAreaMaster[]) {
  try {
    localStorage.setItem(AREAS_LS_KEY, JSON.stringify(areas));
  } catch {
    /* kuota/private mode */
  }
}

export type AreasSumber = 'server' | 'local' | 'default';

export interface AreasHasil {
  areas: PiketAreaMaster[];
  sumber: AreasSumber;
}

export const piketUmumAreasApi = {
  async get(): Promise<AreasHasil> {
    try {
      const data = await apiFetch<PiketAreaMaster[]>('/api/piket-umum/areas');
      if (Array.isArray(data) && data.length > 0) {
        areasToLocalStorage(data);
        return { areas: data, sumber: 'server' };
      }
    } catch {
      /* fallback */
    }
    const lokal = areasFromLocalStorage();
    if (lokal) return { areas: lokal, sumber: 'local' };
    return { areas: PIKET_AREAS_MASTER, sumber: 'default' };
  },

  async save(areas: PiketAreaMaster[]): Promise<{ persisted: boolean }> {
    areasToLocalStorage(areas);
    try {
      await apiFetch<{ saved: boolean }>('/api/piket-umum/areas', {
        method: 'PUT',
        body: JSON.stringify({ areas }),
        requireAuth: true,
      });
      return { persisted: true };
    } catch {
      return { persisted: false };
    }
  },
};

// ─── Master Tabs Piket Umum ───────────────────────────────────────────────────

export interface PiketTabConfig {
  id: string;        // e.g. 'area1', 'area2', 'area3', 'masjid_siang', or 'area_lapangan'
  label: string;     // e.g. 'Area 1', 'Area 2', 'Area 3', 'Masjid', 'Area Lapangan'
  color?: string;    // 'emerald' | 'blue' | 'purple' | 'amber' | 'rose' | 'indigo' | 'teal' | 'orange'
  order?: number;
}

export const DEFAULT_PIKET_TABS: PiketTabConfig[] = [
  { id: 'area1', label: 'Area 1', color: 'emerald', order: 1 },
  { id: 'area2', label: 'Area 2', color: 'blue', order: 2 },
  { id: 'area3', label: 'Area 3', color: 'purple', order: 3 },
  { id: 'masjid_siang', label: 'Masjid', color: 'amber', order: 4 },
];

export interface TabsHasil {
  tabs: PiketTabConfig[];
  sumber: 'server' | 'local' | 'default';
}

const TABS_LS_KEY = 'piket_umum_tabs_v1';

function tabsFromLocalStorage(): PiketTabConfig[] | null {
  try {
    const raw = localStorage.getItem(TABS_LS_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as PiketTabConfig[];
  } catch {
    return null;
  }
}

function tabsToLocalStorage(tabs: PiketTabConfig[]): void {
  try {
    localStorage.setItem(TABS_LS_KEY, JSON.stringify(tabs));
  } catch {
    /* ignore */
  }
}

export const piketUmumTabsApi = {
  async get(): Promise<TabsHasil> {
    try {
      const data = await apiFetch<PiketTabConfig[]>('/api/piket-umum/tabs');
      if (Array.isArray(data) && data.length > 0) {
        tabsToLocalStorage(data);
        return { tabs: data, sumber: 'server' };
      }
    } catch {
      /* fallback */
    }
    const lokal = tabsFromLocalStorage();
    if (lokal && lokal.length > 0) return { tabs: lokal, sumber: 'local' };
    return { tabs: DEFAULT_PIKET_TABS, sumber: 'default' };
  },

  async save(tabs: PiketTabConfig[]): Promise<{ persisted: boolean }> {
    tabsToLocalStorage(tabs);
    try {
      await apiFetch<{ saved: boolean }>('/api/piket-umum/tabs', {
        method: 'PUT',
        body: JSON.stringify({ tabs }),
        requireAuth: true,
      });
      return { persisted: true };
    } catch {
      return { persisted: false };
    }
  },
};

// ─── Jadwal Piket Petugas (Cloudflare D1) ─────────────────────────────────────
// Menggantikan koleksi Firestore: piket_jadwal / piket_lokasi / piket_shift / piket_guru

export interface PiketLokasiDto {
  id: string;
  nama: string;
  jenis: string;
  warna: string;
}

export interface PiketShiftDto {
  id: string;
  nama: string;
  jam_mulai: string;
  jam_selesai: string;
  lokasi_ids?: string[];
}

export interface PiketGuruOverrideDto {
  id: string;
  aktif: boolean;
  mapel?: string;
  kelas?: string;
}

export interface PiketJadwalDto {
  id: string;
  semester: string;
  tahun_ajaran: string;
  hari: string;
  shift_id: string;
  lokasi_id: string;
  guru_id: string;
  partner_id?: string;
  status: 'aktif' | 'libur' | string;
  keterangan?: string;
}

export interface PiketJadwalBundle {
  lokasis: PiketLokasiDto[];
  shifts: PiketShiftDto[];
  guruOverrides: Record<string, PiketGuruOverrideDto>;
  jadwals: PiketJadwalDto[];
}

export interface PiketHariIniRow extends PiketJadwalDto {
  lokasi: PiketLokasiDto | null;
  shift: PiketShiftDto | null;
}

export const piketJadwalApi = {
  getBundle() {
    return apiFetch<PiketJadwalBundle>('/api/piket-jadwal', { requireAuth: true });
  },

  getHariIni(hari?: string) {
    const qs = hari ? `?hari=${encodeURIComponent(hari)}` : '';
    return apiFetch<{ hari: string; jadwals: PiketHariIniRow[] }>(
      `/api/piket-jadwal/hari-ini${qs}`,
      { requireAuth: true }
    );
  },

  listAudit() {
    return apiFetch<any[]>('/api/piket-jadwal/audit', { requireAuth: true });
  },

  addLokasi(payload: Omit<PiketLokasiDto, 'id'> & { id?: string }) {
    return apiFetch<{ id: string }>('/api/piket-jadwal/lokasi', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },
  updateLokasi(id: string, updates: Partial<PiketLokasiDto>) {
    return apiFetch<{ id: string }>(`/api/piket-jadwal/lokasi/${id}`, {
      method: 'PUT', body: JSON.stringify(updates), requireAuth: true,
    });
  },
  deleteLokasi(id: string) {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/piket-jadwal/lokasi/${id}`, {
      method: 'DELETE', requireAuth: true,
    });
  },

  addShift(payload: Omit<PiketShiftDto, 'id'> & { id?: string }) {
    return apiFetch<{ id: string }>('/api/piket-jadwal/shift', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },
  updateShift(id: string, updates: Partial<PiketShiftDto>) {
    return apiFetch<{ id: string }>(`/api/piket-jadwal/shift/${id}`, {
      method: 'PUT', body: JSON.stringify(updates), requireAuth: true,
    });
  },
  deleteShift(id: string) {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/piket-jadwal/shift/${id}`, {
      method: 'DELETE', requireAuth: true,
    });
  },

  updateGuru(id: string, updates: Partial<PiketGuruOverrideDto>) {
    return apiFetch<{ id: string }>(`/api/piket-jadwal/guru/${id}`, {
      method: 'PUT', body: JSON.stringify(updates), requireAuth: true,
    });
  },
  deleteGuru(id: string) {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/piket-jadwal/guru/${id}`, {
      method: 'DELETE', requireAuth: true,
    });
  },

  addJadwal(payload: Omit<PiketJadwalDto, 'id'> & { id?: string }) {
    return apiFetch<{ id: string }>('/api/piket-jadwal/jadwal', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },
  updateJadwal(id: string, updates: Partial<PiketJadwalDto>) {
    return apiFetch<{ id: string }>(`/api/piket-jadwal/jadwal/${id}`, {
      method: 'PUT', body: JSON.stringify(updates), requireAuth: true,
    });
  },
  deleteJadwal(id: string) {
    return apiFetch<{ id: string; deleted: boolean }>(`/api/piket-jadwal/jadwal/${id}`, {
      method: 'DELETE', requireAuth: true,
    });
  },
  replaceJadwals(jadwals: (Omit<PiketJadwalDto, 'id'> & { id?: string })[]) {
    return apiFetch<{ saved: number }>('/api/piket-jadwal/jadwal/replace', {
      method: 'POST', body: JSON.stringify({ jadwals }), requireAuth: true,
    });
  },

  writeAudit(action: string, details?: unknown, description?: string) {
    return apiFetch<{ saved: boolean }>('/api/piket-jadwal/audit', {
      method: 'POST',
      body: JSON.stringify({ action, details, description }),
      requireAuth: true,
    });
  },
};

// ─── Arabiyyah (Pembiasaan Bahasa Arab) ───────────────────────────────────────
// Modul hasil penggabungan SiPAKSA Arabiyyah ke iCentre. Konten, mutaba'ah
// harian asrama, setoran hiwar, dan konfigurasi hidupnya di D1 lewat
// /api/arabiyyah. Data master santri & pelanggaran TIDAK disalin ke sini —
// tetap lewat studentsApi dan pelanggaranApi yang sudah ada.

export type ArabiyyahContentKind =
  | 'maklumat'
  | 'khutbah'
  | 'nasehat'
  | 'hiwar'
  | 'mufradat'
  | 'kalimat_harian';

export interface ArabiyyahDialogueLine {
  speaker: string;
  arabic: string;
  indonesian: string;
}

export interface ArabiyyahMufradatWord {
  arabic: string;
  phonetic?: string;
  indonesian: string;
  /** Bentuk jamak / tsalatsi, khusus kosakata tematik. */
  plural?: string;
  /** Contoh kalimat fushah memakai kata ini. */
  example?: string;
  exampleId?: string;
}

export interface ArabiyyahSorotan {
  heading: string;
  arabicQuote?: string;
  description: string;
}

export interface ArabiyyahContentMeta {
  dialogue?: ArabiyyahDialogueLine[];
  mufradat?: ArabiyyahMufradatWord[];
  grammarNotes?: string[];
  practiceFillInBlanks?: { question: string; blankWord: string; hint: string }[];
  practiceTranslation?: { indonesian: string; correctArabic: string }[];
  answerKey?: string[];
  /** URL audio di Cloudinary hasil generate TTS yang sudah disimpan. */
  audioUrl?: string;
  kategori?: string;
  /** Bacaan latin / transliterasi. */
  transliteration?: string;
  /** Saran penempatan poster pengumuman. */
  penempatan?: string;
  lencana?: string;
  /** Poin tata tertib yang berkaitan. */
  aturan?: string[];
  /** Khutbah / kultum: kerangka isi. */
  sorotan?: ArabiyyahSorotan[];
  muqaddimahAr?: string;
  muqaddimahId?: string;
  duaAr?: string;
  duaId?: string;
  durasiMenit?: number;
  sasaran?: string;
  penutup?: string;
  /** Nasehat: rujukan (hadits, atsar, kitab). */
  sumber?: string;
  /** Kalimat harian: konteks pemakaian. */
  konteks?: string;
  nahwuSingkat?: string;
}

export interface ArabiyyahContentItem {
  id: string;
  kind: ArabiyyahContentKind;
  title: string;
  titleAr?: string | null;
  body?: string | null;
  bodyAr?: string | null;
  level?: string | null;
  pointsDeduction: number;
  sortOrder: number;
  isActive: boolean;
  meta?: ArabiyyahContentMeta | null;
  createdBy?: string | null;
  createdByName?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type ArabiyyahContentInput = Partial<ArabiyyahContentItem> & {
  id?: string;
  kind: ArabiyyahContentKind;
  title: string;
};

export interface MutabaahLughahFlags {
  subuhBerjamaah: boolean;
  dzuhurBerjamaah: boolean;
  asharBerjamaah: boolean;
  maghribBerjamaah: boolean;
  isyaBerjamaah: boolean;
  memakaiPeci: boolean;
  susunSandalRapi: boolean;
  bicaraBahasaResmi: boolean;
  tilawahQuran: boolean;
  muwajjahBelajar: boolean;
}

export const MUTABAAH_LUGHAH_FLAGS: Array<{ key: keyof MutabaahLughahFlags; label: string; labelAr: string }> = [
  { key: 'subuhBerjamaah',    label: 'Shalat Subuh Berjamaah',  labelAr: 'أَن يُصَلِّيَ الفَجْرَ جَمَاعَةً' },
  { key: 'dzuhurBerjamaah',   label: 'Shalat Dzuhur Berjamaah', labelAr: 'أَن يُصَلِّيَ الظُّهْرَ جَمَاعَةً' },
  { key: 'asharBerjamaah',    label: 'Shalat Ashar Berjamaah',  labelAr: 'أَن يُصَلِّيَ العَصْرَ جَمَاعَةً' },
  { key: 'maghribBerjamaah',  label: 'Shalat Maghrib Berjamaah',labelAr: 'أَن يُصَلِّيَ المَغْرِبَ جَمَاعَةً' },
  { key: 'isyaBerjamaah',     label: 'Shalat Isya Berjamaah',   labelAr: 'أَن يُصَلِّيَ العِشَاءَ جَمَاعَةً' },
  { key: 'memakaiPeci',       label: 'Memakai Peci/Songkok',    labelAr: 'أَنْ يَلْبَسَ الطَّاقِيَّةَ' },
  { key: 'susunSandalRapi',   label: 'Menyusun Sandal Rapi',    labelAr: 'أَنْ يُرَتِّبَ النِّعَالَ' },
  { key: 'bicaraBahasaResmi', label: 'Bicara Bahasa Arab',      labelAr: 'أَنْ يَتَكَلَّمَ بِالعَرَبِيَّةِ الفُصْحَى' },
  { key: 'tilawahQuran',      label: 'Tilawah Al-Qur\'an',      labelAr: 'أَنْ يَتْلُوَ القُرْآنَ الكَرِيمَ' },
  { key: 'muwajjahBelajar',   label: 'Hadir Muwajjah Belajar',  labelAr: 'أَنْ يَحْضُرَ المُوَاجَهَةَ' },
];

export const EMPTY_MUTABAAH_LUGHAH: MutabaahLughahFlags = {
  subuhBerjamaah: false, dzuhurBerjamaah: false, asharBerjamaah: false,
  maghribBerjamaah: false, isyaBerjamaah: false, memakaiPeci: false,
  susunSandalRapi: false, bicaraBahasaResmi: false, tilawahQuran: false,
  muwajjahBelajar: false,
};

export interface MutabaahLughahEntry {
  id: string;
  santriId: string;
  santriNis?: string | null;
  santriName?: string | null;
  tanggal: string;
  hijriyah?: string | null;
  asrama?: string | null;
  kelas?: string | null;
  data: MutabaahLughahFlags;
  catatan?: string | null;
  pencatatId?: string | null;
  pencatatNama?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface ArabiyyahSetoran {
  id: string;
  santriId: string;
  santriNis?: string | null;
  santriName?: string | null;
  contentId?: string | null;
  jenis: 'hiwar' | 'mufradat' | 'tilawah' | 'lainnya';
  points: number;
  keterangan?: string | null;
  status: string;
  pencatatId?: string | null;
  pencatatNama?: string | null;
  tanggal: string;
}

export interface ListMutabaahParams {
  tanggal?: string;
  start?: string;
  end?: string;
  santri_id?: string;
  limit?: number;
}

export const arabiyyahContentApi = {
  async list(kind?: ArabiyyahContentKind, opts: { active?: 'all' } = {}): Promise<ArabiyyahContentItem[]> {
    const qs = new URLSearchParams();
    if (kind) qs.set('kind', kind);
    if (opts.active === 'all') qs.set('active', 'all');
    return apiFetch<ArabiyyahContentItem[]>(`/api/arabiyyah/content?${qs}`);
  },

  async upsert(payload: ArabiyyahContentInput): Promise<{ id: string }> {
    return apiFetch<{ id: string }>('/api/arabiyyah/content', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },

  async remove(id: string): Promise<{ id: string }> {
    return apiFetch<{ id: string }>(`/api/arabiyyah/content/${encodeURIComponent(id)}`, {
      method: 'DELETE', requireAuth: true,
    });
  },
};

export const arabiyyahMutabaahApi = {
  async list(params: ListMutabaahParams = {}): Promise<MutabaahLughahEntry[]> {
    const qs = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => { if (v) qs.set(k, String(v)); });
    const rows = await apiFetch<any[]>(`/api/arabiyyah/mutabaah?${qs}`);
    return (rows || []).map(r => ({
      ...r,
      data: { ...EMPTY_MUTABAAH_LUGHAH, ...(r.data || {}) } as MutabaahLughahFlags,
    }));
  },

  async save(payload: {
    santriId: string;
    tanggal: string;
    santriNis?: string;
    santriName?: string;
    hijriyah?: string;
    asrama?: string;
    kelas?: string;
    data: MutabaahLughahFlags;
    catatan?: string;
    pencatatNama?: string;
  }): Promise<{ id: string }> {
    return apiFetch<{ id: string }>('/api/arabiyyah/mutabaah', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },

  async remove(id: string): Promise<{ id: string }> {
    return apiFetch<{ id: string }>(`/api/arabiyyah/mutabaah/${encodeURIComponent(id)}`, {
      method: 'DELETE', requireAuth: true,
    });
  },
};

export const arabiyyahSetoranApi = {
  async list(params: { santri_id?: string; limit?: number } = {}): Promise<ArabiyyahSetoran[]> {
    const qs = new URLSearchParams();
    if (params.santri_id) qs.set('santri_id', params.santri_id);
    if (params.limit)     qs.set('limit', String(params.limit));
    return apiFetch<ArabiyyahSetoran[]>(`/api/arabiyyah/setoran?${qs}`);
  },

  /** Terima setoran hiwar/mufradat; server mengurangi poin santri secara atomik. */
  async record(payload: {
    santriId: string;
    santriNis?: string;
    santriName?: string;
    contentId?: string;
    jenis?: ArabiyyahSetoran['jenis'];
    points: number;
    keterangan?: string;
    pencatatNama?: string;
    tanggal?: string;
  }): Promise<{ id: string; pointsAfter: number | null }> {
    return apiFetch<{ id: string; pointsAfter: number | null }>('/api/arabiyyah/setoran', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    });
  },
};

export const arabiyyahConfigApi = {
  /** Nilai config; `null` bila key belum pernah disimpan. */
  async get<T = any>(key: string): Promise<T | null> {
    return apiFetch<T | null>(`/api/arabiyyah/config?key=${encodeURIComponent(key)}`);
  },

  async getAll(): Promise<Record<string, unknown>> {
    return apiFetch<Record<string, unknown>>('/api/arabiyyah/config');
  },

  async set(key: string, value: unknown): Promise<{ key: string }> {
    return apiFetch<{ key: string }>('/api/arabiyyah/config', {
      method: 'POST', body: JSON.stringify({ key, value }), requireAuth: true,
    });
  },
};

// ─── Akademik: tahun ajaran, rombel, keanggotaan kelas (Cloudflare D1) ────────

export interface AkademikTahunAjaran {
  id: string;
  name: string;
  isActive: boolean;
}

export interface AkademikKelas {
  id: string;
  name: string;
  level: string;
  institutionId: string;
  academicYearId: string;
  capacity: number;
  teacherId: string;
  teacherName: string;
  createdAt?: string;
}

export interface AkademikAnggotaKelas {
  id: string;
  classroomId: string;
  studentId: string;
  studentName: string;
  academicYearId: string;
  mutationStatus: string;
  joinedAt: string;
  exitedAt?: string | null;
}

/** Satu perubahan dalam transaksi `/api/classrooms/ops`. */
export type AkademikOp =
  | { type: 'classroom'; classroom: Partial<AkademikKelas> & { name: string } }
  | { type: 'classroomPatch'; id: string; patch: Record<string, unknown> }
  | { type: 'classroomDelete'; id: string }
  | { type: 'member'; member: Partial<AkademikAnggotaKelas> & { classroomId: string; studentId: string } }
  | { type: 'memberPatch'; id: string; patch: Record<string, unknown> }
  | { type: 'year'; year: AkademikTahunAjaran }
  | { type: 'yearPatch'; id: string; patch: Record<string, unknown> }
  | { type: 'yearDelete'; id: string };

export const akademikApi = {
  async listTahunAjaran(): Promise<AkademikTahunAjaran[]> {
    return apiFetch<AkademikTahunAjaran[]>('/api/academic-years');
  },

  async simpanTahunAjaran(ta: AkademikTahunAjaran): Promise<unknown> {
    return apiFetch('/api/academic-years', {
      method: 'POST', body: JSON.stringify(ta), requireAuth: true,
    });
  },

  async listKelas(params: { institution?: string; level?: string; year?: string } = {}): Promise<AkademikKelas[]> {
    const qs = new URLSearchParams();
    if (params.institution) qs.set('institution', params.institution);
    if (params.level) qs.set('level', params.level);
    if (params.year) qs.set('year', params.year);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AkademikKelas[]>(`/api/classrooms${suffix}`);
  },

  async listAnggota(params: { year?: string; classroomId?: string; status?: string } = {}): Promise<AkademikAnggotaKelas[]> {
    const qs = new URLSearchParams();
    if (params.year) qs.set('year', params.year);
    if (params.classroomId) qs.set('classroom_id', params.classroomId);
    if (params.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<AkademikAnggotaKelas[]>(`/api/classroom-members${suffix}`);
  },

  /** Beberapa perubahan kelas/anggota/tahun ajaran dalam satu transaksi D1. */
  async ops(ops: AkademikOp[]): Promise<{ count: number; ids: string[] }> {
    return apiFetch<{ count: number; ids: string[] }>('/api/classrooms/ops', {
      method: 'POST', body: JSON.stringify({ ops }), requireAuth: true,
    });
  },
};

// ── Halaqah (Cloudflare D1: halaqah_groups) ────────────────────────────────
export interface HalaqahKelompok {
  id: string;
  name: string;
  code?: string | null;
  lembaga?: string | null;
  guruHalaqah?: string | null;
  teacher?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

/** Hasil penautan `guru_halaqah` yang dilakukan Worker saat registry disimpan.
 *  Laporan keaktifan guru tahfizh membaca tabel tautan ini, bukan teks guru. */
export interface TautanGuruHalaqah {
  status: 'taut' | 'lepas' | 'tak_dikenal' | 'ambigu' | 'tanpa_teks';
  staff_id: string | null;
  nama: string | null;
  catatan: string;
}

export const halaqahApi = {
  async list(params: { lembaga?: string; guru?: string } = {}): Promise<HalaqahKelompok[]> {
    const qs = new URLSearchParams();
    if (params.lembaga) qs.set('lembaga', params.lembaga);
    if (params.guru) qs.set('guru', params.guru);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<HalaqahKelompok[]>(`/api/halaqah${suffix}`);
  },

  /** Insert atau update registry kelompok (id dibuat server bila kosong). */
  async simpan(kelompok: Partial<HalaqahKelompok> & { name: string }): Promise<HalaqahKelompok & { tautan?: TautanGuruHalaqah | null }> {
    return apiFetch<HalaqahKelompok & { tautan?: TautanGuruHalaqah | null }>('/api/halaqah', {
      method: 'POST', body: JSON.stringify(kelompok), requireAuth: true,
    });
  },

  async ubah(id: string, patch: Partial<HalaqahKelompok>): Promise<{ id?: string; message?: string; tautan?: TautanGuruHalaqah | null }> {
    return apiFetch(`/api/halaqah/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify(patch), requireAuth: true,
    });
  },

  async hapus(id: string): Promise<{ id?: string; tautan?: TautanGuruHalaqah | null }> {
    return apiFetch(`/api/halaqah/${encodeURIComponent(id)}`, {
      method: 'DELETE', requireAuth: true,
    });
  },
};

// ── Notifikasi (Cloudflare D1: notifications) ───────────────────────────────
// Bekas Firestore `notifications` memakai field camelCase (`userId`, `read`,
// `timestamp`), sedangkan baris D1 memakai snake_case (`user_id`, `is_read`,
// `created_at`). Semua pemetaan dilakukan di sini supaya pemanggil (bell UI,
// NotificationContext, notificationService) tidak perlu tahu bentuk baris D1.
export interface NotifikasiRow {
  id: string;
  userId: string;
  message: string;
  type: string;
  link: string | null;
  read: boolean;
  timestamp: Date;
}

interface RawNotifikasiRow {
  id: string;
  user_id?: string;
  userId?: string;
  message?: string;
  type?: string;
  link?: string | null;
  is_read?: number | boolean;
  read?: boolean;
  created_at?: string;
  timestamp?: string;
}

const toNotifikasi = (r: RawNotifikasiRow): NotifikasiRow => ({
  id: String(r.id),
  userId: String(r.user_id ?? r.userId ?? ''),
  message: String(r.message ?? ''),
  type: String(r.type ?? 'info'),
  link: r.link ?? null,
  read: r.read === true || Number(r.is_read) === 1,
  timestamp: new Date(r.created_at ?? r.timestamp ?? Date.now()),
});

export const notificationsApi = {
  /** Butuh login: rute /api/notifications ter-gate untuk semua method. */
  async listByUser(userId: string, opts: { unread?: boolean; limit?: number } = {}): Promise<NotifikasiRow[]> {
    const qs = new URLSearchParams({ userId, limit: String(opts.limit ?? 100) });
    if (opts.unread) qs.set('unread', '1');
    const rows = await apiFetch<RawNotifikasiRow[]>(`/api/notifications?${qs.toString()}`, { requireAuth: true });
    return (rows || []).map(toNotifikasi)
      .sort((a, b) => b.timestamp.getTime() - a.timestamp.getTime());
  },

  /** Satu notifikasi; id dibuat server bila tidak dikirim. */
  async kirim(payload: {
    userId: string; message: string; type?: string; link?: string | null; read?: boolean; timestamp?: string;
  }): Promise<{ id: string }> {
    return apiFetch<{ id: string }>('/api/notifications', {
      method: 'POST',
      // `is_read` dikirim supaya Worker punya kesempatan menghormati status;
      // body juga tetap membawa `read` untuk kompatibilitas bila rute berubah.
      body: JSON.stringify({ ...payload, is_read: payload.read ? 1 : 0 }),
      requireAuth: true,
    });
  },

  /** Kirim massal sekali jalan (Worker menerima array di body). */
  async kirimBulk(items: Array<{
    userId: string; message: string; type?: string; link?: string | null; read?: boolean; timestamp?: string;
  }>): Promise<unknown> {
    if (!items.length) return { ok: true };
    return apiFetch('/api/notifications', {
      method: 'POST',
      body: JSON.stringify(items.map((i) => ({ ...i, is_read: i.read ? 1 : 0 }))),
      requireAuth: true,
    });
  },

  async tandaiDibaca(id: string): Promise<unknown> {
    return apiFetch(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'PATCH', body: JSON.stringify({ read: true }), requireAuth: true,
    });
  },

  async tandaiSemuaDibaca(userId: string): Promise<unknown> {
    return apiFetch('/api/notifications/mark-all-read', {
      method: 'POST', body: JSON.stringify({ userId }), requireAuth: true,
    });
  },

  async hapus(id: string): Promise<unknown> {
    return apiFetch(`/api/notifications/${encodeURIComponent(id)}`, {
      method: 'DELETE', requireAuth: true,
    });
  },
};
