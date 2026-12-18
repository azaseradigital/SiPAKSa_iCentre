/**
 * d1/ppakApi.ts
 *
 * Lapisan HTTP untuk domain PPAK (Pendidikan Profesi Agama / halaqah keluarga).
 * Data store resminya adalah Cloudflare D1 lewat Worker route `/api/ppak/*`
 * (lihat cloudflare-worker/src/routes/ppak.ts) — Firestore tidak dipakai lagi.
 *
 * KENAPA BERDIRI SENDIRI (tidak mengimpor apiFetch dari sipaksaApi.ts):
 * helper itu tidak diekspor dari sana, dan sipaksaApi.ts tidak boleh disentuh.
 * Perilakunya disamakan: respons `{ ok:true, data:... }`, `data` dikembalikan,
 * `ok:false` / non-2xx dilempar sebagai Error.
 *
 * Kontrak casing:
 *  - Worker membaca payload yang sudah camelCase (tglLahir, audioUrl, pesertaIds,
 *    startDate, waGroupUrl, suratTest) maupun snake_case, jadi klien mengirim
 *    camelCase apa adanya.
 *  - Worker membalas kolom snake_case (tgl_lahir, peserta_ids, start_date, ...)
 *    dan boolean sebagai INTEGER 0/1, sehingga setiap baris dinormalisasi ke
 *    bentuk camelCase + boolean yang dipakai PpakPage sejak era Firestore.
 *
 * Mutasi (POST/PUT/DELETE) memerlukan token login Firebase (requireAuth) —
 * Worker menolaknya tanpa Authorization. Key/API secret tidak pernah dikirim
 * dari klien.
 */

import { getAuth } from 'firebase/auth';

// ─── Tipe data domain PPAK (camelCase, sama seperti kontrak lama) ─────────────

export interface PpakPeserta {
  id: string;
  nama: string;
  wa: string;
  anak: string;
  jenjang: string;
  status: string;
  gender: string;
  tglLahir: string;
  alamat: string;
  pekerjaan: string;
  kemampuan: string;
  komitmen: boolean;
  kelas?: string;
  halaqah?: string;
  guru?: string;
  audioUrl?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface PpakPlacement {
  id: string;
  nama?: string;
  nilai: number;
  marhalah: string;
  penguji: string;
  tanggal: string;
  audioUrl?: string;
}

export interface PpakKehadiran {
  id: string;
  nama: string;
  hadir: number;
  izin: number;
  alfa: number;
}

export interface PpakAbsensiLog {
  id: string;
  tanggal: string;
  sesi: string;
  guru: string;
  halaqah: string;
  waktu: string;
  detail: Record<string, 'hadir' | 'izin' | 'alfa'>;
}

export interface PpakNilai {
  id: string;
  nama: string;
  marhalah: string;
  uts: number;
  uas: number;
}

export interface PpakKelulusan {
  id: string;
  nama: string;
  marhalah: string;
  lulus: boolean | string;
  syahadah: string;
}

export interface PpakHalaqahGroup {
  id: string;
  nama: string;
  marhalah: string;
  gurus: string[];
  pesertaIds: string[];
}

export interface PpakSettings {
  status: string;
  startDate: string;
  endDate: string;
  waGroupUrl: string;
  kuota: number;
  suratTest: string;
  angkatan: string;
  [key: string]: any;
}

export interface FullPpakData {
  peserta: PpakPeserta[];
  placement: PpakPlacement[];
  kehadiran: PpakKehadiran[];
  absensiLogs: PpakAbsensiLog[];
  halaqahGroups: PpakHalaqahGroup[];
  nilai: PpakNilai[];
  kelulusan: PpakKelulusan[];
  settings: PpakSettings | null;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

const PATH = {
  peserta: '/api/ppak/peserta',
  placement: '/api/ppak/placement',
  kehadiran: '/api/ppak/kehadiran',
  absensiLogs: '/api/ppak/absensi-logs',
  halaqahGroups: '/api/ppak/halaqah-groups',
  nilai: '/api/ppak/nilai',
  kelulusan: '/api/ppak/kelulusan',
  settings: '/api/ppak/settings',
} as const;

/** Kolom D1 bertipe INTEGER yang di sisi klien berupa boolean. */
const BOOLEAN_COLUMNS = new Set(['komitmen', 'lulus']);

// ─── Helpers ──────────────────────────────────────────────────────────────────

async function getIdToken(): Promise<string | null> {
  try {
    const user = getAuth().currentUser;
    if (!user) return null;
    return await user.getIdToken();
  } catch {
    return null;
  }
}

async function buildHeaders(requireAuth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (requireAuth) {
    const token = await getIdToken();
    if (token) headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

/**
 * fetch tipis di atas /api/ppak. Mengembalikan `body.data` seperti kontrak
 * `{ ok:true, data:... }` Worker.
 */
export async function ppakFetch<T>(
  path: string,
  options: { method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; body?: any; requireAuth?: boolean } = {}
): Promise<T> {
  const { method = 'GET', body, requireAuth = false } = options;
  const headers = await buildHeaders(requireAuth);

  const resp = await fetch(`${BASE_URL}${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  let parsed: any = null;
  try {
    parsed = await resp.json();
  } catch {
    throw new Error(`Respons ${method} ${path} tidak valid (HTTP ${resp.status})`);
  }

  if (!resp.ok || !parsed || parsed.ok === false) {
    throw new Error((parsed && parsed.error) || `HTTP ${resp.status}`);
  }

  return parsed.data as T;
}

function snakeToCamel(key: string): string {
  return key.replace(/_+([a-zA-Z0-9])/g, (_m, ch: string) => ch.toUpperCase());
}

/** Baris D1 (snake_case + 0/1) → objek camelCase yang dipakai PpakPage. */
function fromRow<T = any>(row: any): T | null {
  if (!row || typeof row !== 'object') return null;
  const out: Record<string, any> = {};
  Object.keys(row).forEach(key => {
    const value = row[key];
    out[snakeToCamel(key)] = BOOLEAN_COLUMNS.has(key) ? Boolean(value) : value;
  });
  return out as T;
}

function fromRows<T = any>(rows: any[] | null | undefined): T[] {
  if (!Array.isArray(rows)) return [];
  return rows.map(r => fromRow<T>(r)).filter(Boolean) as T[];
}

/**
 * Buang key bernilai `undefined` — D1 menerima null/string, tetapi menyaring
 * undefined menjaga payload sama seperti yang dulu boleh ditulis ke Firestore.
 * Nama lama `sanitizeForFirestore` dipertahankan lewat alias di façade.
 */
export const stripUndefined = <T extends Record<string, any>>(obj: T): T => {
  if (!obj || typeof obj !== 'object') return obj;
  const clean: any = Array.isArray(obj) ? [] : {};
  for (const key of Object.keys(obj)) {
    const val = obj[key];
    if (val !== undefined) {
      if (val !== null && typeof val === 'object' && !Array.isArray(val) && !(val instanceof Date)) {
        clean[key] = stripUndefined(val);
      } else if (Array.isArray(val)) {
        clean[key] = val.map(item => (typeof item === 'object' && item !== null ? stripUndefined(item as any) : item));
      } else {
        clean[key] = val;
      }
    }
  }
  return clean as T;
};

/** Jalankan mutasi paralel dengan antrian terbatas (hindari rate-limit Worker). */
async function pool<T>(items: T[], run: (item: T) => Promise<void>, size = 6): Promise<void> {
  if (!items.length) return;
  let cursor = 0;
  const failures: unknown[] = [];
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      try {
        await run(items[index]);
      } catch (err) {
        failures.push(err);
      }
    }
  });
  await Promise.all(workers);
  if (failures.length) throw failures[0];
}

const encodeId = (id: string) => encodeURIComponent(String(id));

/**
 * Upsert satu record lewat `PUT /api/ppak/<resource>/<id>`.
 * Payload digabung di atas baris yang sudah ada (semantik `setDoc(..., {merge:true})`
 * yang diandalkan PpakPage) supaya field yang tidak ikut terkirim tidak tertimpa
 * default kosong dari Worker.
 */
async function upsertOne<T extends { id?: string }>(
  resourcePath: string,
  item: T,
  existing: Record<string, any> | null
): Promise<string> {
  const id = String(item.id || existing?.id || '');
  if (!id) throw new Error('ID wajib diisi untuk menyimpan data PPAK');
  const payload = stripUndefined({ ...(existing || {}), ...item } as Record<string, any>);
  const data = await ppakFetch<{ id: string }>(`${resourcePath}/${encodeId(id)}`, {
    method: 'PUT',
    body: payload,
    requireAuth: true,
  });
  return data?.id || id;
}

/** Simpan many record: 1x baca daftar untuk merge, lalu N kali PUT. */
async function bulkUpsert<T extends { id?: string }>(
  resourcePath: string,
  list: T[],
  listFetcher: () => Promise<any[]>
): Promise<void> {
  const items = (list || []).filter(item => Boolean(item && item.id));
  if (!items.length) return;
  const rows = await listFetcher().catch(() => [] as any[]);
  const byId: Record<string, any> = {};
  (rows || []).forEach(r => { if (r && r.id) byId[String(r.id)] = r; });
  await pool(items, async item => {
    await upsertOne(resourcePath, item, byId[String(item.id)] || null);
  });
}

async function listAll<T>(resourcePath: string): Promise<T[]> {
  const rows = await ppakFetch<any[]>(resourcePath);
  return fromRows<T>(rows);
}

// ─── API per resource ─────────────────────────────────────────────────────────

export const ppakApi = {
  peserta: {
    async list(): Promise<PpakPeserta[]> {
      return listAll<PpakPeserta>(PATH.peserta);
    },
    async get(id: string): Promise<PpakPeserta | null> {
      const row = await ppakFetch<any>(`${PATH.peserta}/${encodeId(id)}`);
      return fromRow<PpakPeserta>(row);
    },
    async save(peserta: PpakPeserta): Promise<void> {
      const existing = await ppakApi.peserta.get(peserta.id).catch(() => null);
      await upsertOne(PATH.peserta, { ...peserta, updatedAt: new Date().toISOString() }, existing);
    },
    async saveBatch(list: PpakPeserta[]): Promise<void> {
      const withTs = (list || []).map(p => ({ ...p, updatedAt: new Date().toISOString() }));
      await bulkUpsert(PATH.peserta, withTs, ppakApi.peserta.list);
    },
    async remove(id: string): Promise<void> {
      await ppakFetch(`${PATH.peserta}/${encodeId(id)}`, { method: 'DELETE', requireAuth: true });
    },
  },

  placement: {
    async list(): Promise<PpakPlacement[]> {
      return listAll<PpakPlacement>(PATH.placement);
    },
    async save(placement: PpakPlacement): Promise<void> {
      const existing = await listOne(PATH.placement, placement.id, ppakApi.placement.list);
      await upsertOne(PATH.placement, placement, existing);
    },
    async saveBatch(list: PpakPlacement[]): Promise<void> {
      await bulkUpsert(PATH.placement, list, ppakApi.placement.list);
    },
  },

  kehadiran: {
    async list(): Promise<PpakKehadiran[]> {
      return listAll<PpakKehadiran>(PATH.kehadiran);
    },
    async save(kehadiran: PpakKehadiran): Promise<void> {
      const existing = await listOne(PATH.kehadiran, kehadiran.id, ppakApi.kehadiran.list);
      await upsertOne(PATH.kehadiran, kehadiran, existing);
    },
    async saveBatch(list: PpakKehadiran[]): Promise<void> {
      await bulkUpsert(PATH.kehadiran, list, ppakApi.kehadiran.list);
    },
  },

  absensiLogs: {
    async list(): Promise<PpakAbsensiLog[]> {
      return listAll<PpakAbsensiLog>(PATH.absensiLogs);
    },
    async save(log: PpakAbsensiLog): Promise<void> {
      const existing = await listOne(PATH.absensiLogs, log.id, ppakApi.absensiLogs.list);
      await upsertOne(PATH.absensiLogs, log, existing);
    },
    async remove(id: string): Promise<void> {
      await ppakFetch(`${PATH.absensiLogs}/${encodeId(id)}`, { method: 'DELETE', requireAuth: true });
    },
    async clear(ids: string[]): Promise<void> {
      const list = (ids || []).filter(Boolean);
      if (!list.length) return;
      await pool(list, id => ppakApi.absensiLogs.remove(id), 8);
    },
  },

  halaqahGroups: {
    async list(): Promise<PpakHalaqahGroup[]> {
      return listAll<PpakHalaqahGroup>(PATH.halaqahGroups);
    },
    async save(group: PpakHalaqahGroup): Promise<void> {
      const existing = await listOne(PATH.halaqahGroups, group.id, ppakApi.halaqahGroups.list);
      await upsertOne(PATH.halaqahGroups, group, existing);
    },
    async saveBatch(list: PpakHalaqahGroup[]): Promise<void> {
      await bulkUpsert(PATH.halaqahGroups, list, ppakApi.halaqahGroups.list);
    },
  },

  nilai: {
    async list(): Promise<PpakNilai[]> {
      return listAll<PpakNilai>(PATH.nilai);
    },
    async save(nilai: PpakNilai): Promise<void> {
      const existing = await listOne(PATH.nilai, nilai.id, ppakApi.nilai.list);
      await upsertOne(PATH.nilai, nilai, existing);
    },
    async saveBatch(list: PpakNilai[]): Promise<void> {
      await bulkUpsert(PATH.nilai, list, ppakApi.nilai.list);
    },
  },

  kelulusan: {
    async list(): Promise<PpakKelulusan[]> {
      return listAll<PpakKelulusan>(PATH.kelulusan);
    },
    async save(kelulusan: PpakKelulusan): Promise<void> {
      const existing = await listOne(PATH.kelulusan, kelulusan.id, ppakApi.kelulusan.list);
      await upsertOne(PATH.kelulusan, kelulusan, existing);
    },
    async saveBatch(list: PpakKelulusan[]): Promise<void> {
      await bulkUpsert(PATH.kelulusan, list, ppakApi.kelulusan.list);
    },
  },

  settings: {
    /** Mengembalikan data konfigurasi tanpa kolom `id` ('main') agar bentuknya
     *  sama persis dengan dokumen Firestore yang dibaca PpakPage selama ini. */
    async get(): Promise<PpakSettings | null> {
      const row = await ppakFetch<any | null>(PATH.settings);
      const normalized = fromRow<Record<string, any>>(row);
      if (!normalized) return null;
      const { id, ...rest } = normalized;
      return rest as PpakSettings;
    },
    async save(settings: PpakSettings): Promise<void> {
      await ppakFetch(PATH.settings, {
        method: 'PUT',
        body: stripUndefined(settings as Record<string, any>),
        requireAuth: true,
      });
    },
  },
};

/**
 * Worker route ppak.ts memiliki GET per-record hanya untuk peserta, jadi pencarian
 * satu baris pada resource lain dilakukan dari daftar yang sudah dinormalisasi
 * (daftar PPAK kecil: < 100 baris) agar tetap bisa dipakai untuk merge-before-write.
 */
async function listOne(
  resourcePath: string,
  id: string,
  listFetcher: () => Promise<any[]>
): Promise<Record<string, any> | null> {
  if (!id) return null;
  if (`${resourcePath}` === PATH.peserta) {
    return await ppakApi.peserta.get(id).catch(() => null) as any;
  }
  const rows = await listFetcher().catch(() => [] as any[]);
  return (rows || []).find(r => String(r?.id) === String(id)) || null;
}
