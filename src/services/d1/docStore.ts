/**
 * src/services/d1/docStore.ts
 * Klien untuk penyimpanan dokumen JSON generik di Cloudflare D1 (/api/docs).
 *
 * Dipakai oleh rtdbShim (pengganti firebase/database) dan oleh modul yang dulu
 * menulis koleksi Firestore tanpa tabel khusus. Bentuk backend:
 *   app_documents(collection, id, created_at, updated_at, size_bytes, chunk_count)
 *   app_document_chunks(collection, doc_id, idx, data)   -- payload dipecah 80KB
 */

const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

async function idToken(): Promise<string | null> {
  try {
    const { getAuth } = await import('firebase/auth');
    const user = getAuth().currentUser;
    return user ? await user.getIdToken() : null;
  } catch {
    return null;
  }
}

async function call<T>(path: string, init: RequestInit = {}, auth = true): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init.headers as Record<string, string> | undefined),
  };
  if (auth) {
    const token = await idToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const resp = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  const text = await resp.text();
  let json: any = null;
  try { json = text ? JSON.parse(text) : null; } catch { json = null; }
  if (!resp.ok || !json || json.ok === false) {
    throw new Error((json && json.error) || `HTTP ${resp.status} pada ${path}`);
  }
  return json.data as T;
}

const enc = (s: string) => encodeURIComponent(s);

/**
 * Bentuk kawat `value`+`__raw` (dipakai backend untuk array/primitif) dibuka
 * kembali menjadi nilai aslinya, dan kolom metadata dilucuti.
 */
function normalize<T = any>(row: any): T | null {
  if (!row || typeof row !== 'object') return (row ?? null) as T | null;
  if (row.__raw === true) return (row.value ?? null) as T | null;
  const { created_at: _c, updated_at: _u, size_bytes: _s, chunk_count: _n, ...rest } = row;
  return rest as T;
}

export interface DocMeta {
  id: string;
  created_at?: string;
  updated_at?: string;
  size_bytes?: number;
}

export interface DocsCollectionRow extends DocMeta {
  collection?: string;
  docs?: number;
  bytes?: number;
  last_updated?: string;
}

export interface ListOptions {
  /** Ambil hanya metadata (tanpa payload) — murah untuk koleksi besar. */
  meta?: boolean;
  /** Batasi pada id yang berawalan ini (pengganti subtree RTDB). */
  prefix?: string;
  /** Ambil sebagian (untuk daftar panjang). */
  limit?: number;
  offset?: number;
}

export const docsApi = {
  /** Peta semua koleksi dokumen + jumlahnya (untuk pengecekan). */
  async collections(): Promise<DocsCollectionRow[]> {
    return call<DocsCollectionRow[]>('/api/docs');
  },

  /**
   * Daftar dokumen dalam satu koleksi. Hasil selalu array; tiap item memuat
   * `id` + isi dokumen. Gunakan opsi.meta untuk daftar ringan.
   */
  async list(collection: string, opts: ListOptions = {}): Promise<DocsCollectionRow[]> {
    const qs = new URLSearchParams();
    if (opts.meta) qs.set('meta', '1');
    if (opts.prefix) qs.set('prefix', opts.prefix);
    if (opts.limit !== undefined) qs.set('limit', String(opts.limit));
    if (opts.offset !== undefined) qs.set('offset', String(opts.offset));
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    const rows = await call<DocsCollectionRow[]>(`/api/docs/${enc(collection)}${suffix}`);
    return Array.isArray(rows) ? rows : [];
  },

  /** Satu dokumen; null bila belum ada (bukan error). */
  async get<T = any>(collection: string, id: string): Promise<T | null> {
    try {
      const res = await fetch(
        `${BASE_URL}/api/docs/${enc(collection)}/${enc(id)}?allow_null=1`,
        { headers: await reqHeaders(false) },
      );
      if (res.status === 404) return null;
      const text = await res.text();
      const json = text ? JSON.parse(text) : null;
      if (!res.ok || !json || json.ok === false) {
        throw new Error((json && json.error) || `HTTP ${res.status}`);
      }
      if (json.data === null) return null;
      return normalize<T>(json.data);
    } catch (error) {
      if ((error as Error).message.includes('404')) return null;
      throw error;
    }
  },

  /** Tulis menggantikan seluruh isi dokumen (id harus diisi). */
  async set(collection: string, id: string, value: unknown): Promise<void> {
    await call(`/api/docs/${enc(collection)}/${enc(id)}`, {
      method: 'PUT', body: JSON.stringify(value ?? null),
    });
  },

  /** Gabung sebagian: objek bersarang digabung, array/primitif menggantikan. */
  async update(collection: string, id: string, patch: Record<string, unknown>): Promise<void> {
    await call(`/api/docs/${enc(collection)}/${enc(id)}`, {
      method: 'PATCH', body: JSON.stringify(patch ?? {}),
    });
  },

  /** Upsert banyak; item tanpa id akan dibuatkan id oleh server. */
  async upsertMany(collection: string, items: Array<Record<string, unknown>>): Promise<string[]> {
    if (!items.length) return [];
    const out: string[] = [];
    // 200 dokumen per permintaan agar tidak menabrak batas ukuran permintaan D1.
    for (let i = 0; i < items.length; i += 200) {
      const data = await call<{ ids: string[] }>(`/api/docs/${enc(collection)}`, {
        method: 'POST', body: JSON.stringify({ items: items.slice(i, i + 200) }),
      });
      out.push(...(data?.ids || []));
    }
    return out;
  },

  /** Hapus satu dokumen (tidak error bila sudah hilang). */
  async remove(collection: string, id: string): Promise<void> {
    try {
      await call(`/api/docs/${enc(collection)}/${enc(id)}`, { method: 'DELETE' });
    } catch (error) {
      if (String((error as Error).message).includes('404')) return;
      throw error;
    }
  },

  /** Hapus banyak dokumen sekaligus. */
  async removeMany(collection: string, ids: string[]): Promise<void> {
    if (!ids.length) return;
    for (let i = 0; i < ids.length; i += 100) {
      const qs = ids.slice(i, i + 100).map(id => `id=${enc(id)}`).join('&');
      await call(`/api/docs/${enc(collection)}?${qs}`, { method: 'DELETE' });
    }
  },
};

async function reqHeaders(auth: boolean): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (auth) {
    const token = await idToken();
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
