/**
 * d1/giatLaporApi.ts
 *
 * Lapisan fetch untuk modul "Giat Lapor" (Memo/Surat internal, Laporan Kegiatan
 * Kepala Sekolah, dan RAB) yang sejak migrasi ini hidup di Cloudflare D1, bukan
 * di Firestore lagi.
 *
 * Endpoint Worker (lihat cloudflare-worker/src/routes/giat-lapor.ts):
 *   GET/POST        /api/giat-lapor/memos      GET/PUT/DELETE /api/giat-lapor/memos/:id
 *   GET/POST        /api/giat-lapor/reports    GET/PUT/DELETE /api/giat-lapor/reports/:id
 *   GET/POST        /api/giat-lapor/rab        PUT/DELETE     /api/giat-lapor/rab/:id
 *     (rab tidak punya GET satu baris — getRabById mengambil daftar lalu mencari id)
 *
 * Semua respons Worker dibungkus `{ ok: true, data: ... }`; `apiFetch` membuka
 * bungkus itu dan melempar Error bila `ok` false. Baca boleh anonim, tulis wajib
 * login: token Firebase ID diambil otomatis dari `getAuth().currentUser`
 * (persis pola src/services/sipaksaApi.ts — tidak ada API key di klien).
 *
 * Bentuk baris D1 (snake_case) sengaja tidak diubah di sini; pemetaan ke tipe
 * halaman (MemoData / ReportData / RABData) dilakukan di giatLaporFirebaseService.ts.
 */
import { getAuth } from 'firebase/auth';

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

async function authHeaders(requireAuth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (requireAuth) {
    const token = await getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

// ─── Base fetch helper (setara apiFetch di sipaksaApi.ts, yang tidak diekspor) ─

interface ApiResponse<T> {
  ok: true;
  data: T;
}

interface ApiError {
  ok: false;
  error: string;
  code?: number;
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit & { requireAuth?: boolean } = {}
): Promise<T> {
  const { requireAuth = false, ...fetchOptions } = options;
  const headers = await authHeaders(requireAuth);

  const resp = await fetch(`${BASE_URL}${path}`, {
    ...fetchOptions,
    headers: { ...headers, ...(fetchOptions.headers as Record<string, string> | undefined) },
  });

  let json: ApiResponse<T> | ApiError;
  try {
    json = await resp.json();
  } catch {
    throw new Error(`Respons API tidak dapat dibaca (HTTP ${resp.status})`);
  }

  if (!json.ok) {
    throw new Error((json as ApiError).error || `HTTP ${resp.status}`);
  }
  return (json as ApiResponse<T>).data;
}

// ─── Bentuk baris mentah D1 ───────────────────────────────────────────────────

/**
 * Baris `internal_memos`. `from_field`/`to_field` adalah nama kolom D1 untuk
 * field `from`/`to` pada MemoData (`from`/`to` kata kunci SQL).
 * `show_mudir`/`show_from_to` tersimpan sebagai integer 0/1.
 * `tables` sudah di-JSON.parse oleh Worker menjadi array tabel yang `rows`-nya
 * masih berupa JSON string per baris (hasil serializeTables klien).
 */
export interface RawMemoRow {
  id: string;
  user_id?: string | null;
  memo_number?: string | null;
  document_title?: string | null;
  subject?: string | null;
  from_field?: string | null;
  to_field?: string | null;
  date?: string | null;
  opening?: string | null;
  description?: string | null;
  signatory_name?: string | null;
  signatory_role?: string | null;
  status?: string | null;
  tables?: unknown;
  signature_url?: string | null;
  stamp_url?: string | null;
  mudir_name?: string | null;
  mudir_signature_url?: string | null;
  mudir_stamp_url?: string | null;
  show_mudir?: number | boolean | null;
  show_from_to?: number | boolean | null;
  logo_left_url?: string | null;
  logo_right_url?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  /** Kolom hasil migration 039_memo_sent_to_foundation.sql. */
  sent_to_foundation_at?: string | null;
  /**
   * Ditambahkan migration 040. Worker yang sudah ter-deploy versi lama tidak
   * mengembalikannya, jadi keduanya opsional.
   */
  institution?: string | null;
  letterhead?: unknown;
}

/** Baris `principal_reports`. Field kaya ReportData ikut tersimpan di `items`. */
export interface RawReportRow {
  id: string;
  user_id?: string | null;
  title?: string | null;
  subject?: string | null;
  institution_name?: string | null;
  date?: string | null;
  period?: string | null;
  status?: string | null;
  items?: unknown;
  documentation_photos?: unknown;
  notes?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
}

/** Baris `rab_budgets`; field di luar kolom D1 dibungkus di `weekly_summary`. */
export interface RawRabRow {
  id: string;
  user_id?: string | null;
  institution_name?: string | null;
  period?: string | null;
  year?: string | null;
  status?: string | null;
  routine_expenses?: unknown;
  incidental_expenses?: unknown;
  weekly_summary?: unknown;
  created_at?: string | null;
  updated_at?: string | null;
}

export type WriteResult = { id: string };

const seg = (id: string) => encodeURIComponent(id);

// ─── CRUD mentah ──────────────────────────────────────────────────────────────

export const giatLaporApi = {
  // Memos
  listMemos: () => apiFetch<RawMemoRow[]>('/api/giat-lapor/memos'),
  getMemo: (id: string) => apiFetch<RawMemoRow>(`/api/giat-lapor/memos/${seg(id)}`),
  createMemo: (payload: Record<string, unknown>) =>
    apiFetch<WriteResult>('/api/giat-lapor/memos', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    }),
  updateMemo: (id: string, payload: Record<string, unknown>) =>
    apiFetch<WriteResult>(`/api/giat-lapor/memos/${seg(id)}`, {
      method: 'PUT', body: JSON.stringify(payload), requireAuth: true,
    }),
  deleteMemo: (id: string) =>
    apiFetch<unknown>(`/api/giat-lapor/memos/${seg(id)}`, {
      method: 'DELETE', requireAuth: true,
    }),

  // Principal reports
  listReports: () => apiFetch<RawReportRow[]>('/api/giat-lapor/reports'),
  getReport: (id: string) => apiFetch<RawReportRow>(`/api/giat-lapor/reports/${seg(id)}`),
  createReport: (payload: Record<string, unknown>) =>
    apiFetch<WriteResult>('/api/giat-lapor/reports', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    }),
  updateReport: (id: string, payload: Record<string, unknown>) =>
    apiFetch<WriteResult>(`/api/giat-lapor/reports/${seg(id)}`, {
      method: 'PUT', body: JSON.stringify(payload), requireAuth: true,
    }),
  deleteReport: (id: string) =>
    apiFetch<unknown>(`/api/giat-lapor/reports/${seg(id)}`, {
      method: 'DELETE', requireAuth: true,
    }),

  // RAB
  listRabs: () => apiFetch<RawRabRow[]>('/api/giat-lapor/rab'),
  createRab: (payload: Record<string, unknown>) =>
    apiFetch<WriteResult>('/api/giat-lapor/rab', {
      method: 'POST', body: JSON.stringify(payload), requireAuth: true,
    }),
  updateRab: (id: string, payload: Record<string, unknown>) =>
    apiFetch<WriteResult>(`/api/giat-lapor/rab/${seg(id)}`, {
      method: 'PUT', body: JSON.stringify(payload), requireAuth: true,
    }),
  deleteRab: (id: string) =>
    apiFetch<unknown>(`/api/giat-lapor/rab/${seg(id)}`, {
      method: 'DELETE', requireAuth: true,
    }),
};
