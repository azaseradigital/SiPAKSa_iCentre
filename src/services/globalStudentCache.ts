/**
 * globalStudentCache.ts
 *
 * Singleton in-memory cache untuk data santri.
 *
 * Sumber data:
 *   - Santri aktif  : Cloudflare D1 via Worker API (satu-satunya datastore; jika gagal pakai cache basi)
 *   - Arsif per tahun ajaran: masih Firestore (belum ada padanannya di D1)
 *
 * Semua 48+ komponen yang pakai useStudentData tidak perlu diubah sama sekali.
 *
 * Cache TTL:
 *   - Active students : 10 menit
 *   - Archive         : 60 menit
 */

import { getAuth } from 'firebase/auth';
import { formatInstitution } from '@/lib/utils';
import { isStudentActive } from '@/utils/studentUtils';
import { normalizeIdSantriFormat } from '@/utils/idSantriGenerator';
import { sessionFetch } from './sipaksaApi';
import { timeoutSignal } from '@/utils/fetchTimeout';
import { resolveStudentDormitory } from './asramaRosterData';
import {
  bacaDataCacheSantri,
  kepemilikanCacheBerubah,
  serialisasiCacheSantri,
} from '@/utils/santriCacheScope';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface CachedStudent {
  id: string;
  nama: string;
  id_santri?: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  jenisKelamin?: string;
  kelas: string;
  lembaga: string;
  institution?: string;
  noTes?: string;
  tingkat: string;
  namaHalaqah?: string;
  guruHalaqah?: string;
  guruHalaqahSore?: string;
  dormitory: string;
  asrama?: string;
  points: number;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  namaOrtu?: string;
  hpOrtu?: string;
  emailOrtu?: string;
  angkatan?: string;
  tahun_masuk?: string | null;
  totalHafalan?: number;
  targetJuz?: number;
  status?: string;
  nfcUid?: string | null;
  key?: string;
  NIK?: string;
  NISN?: string;
  tahfidz?: any;
  JK?: string;
  jk?: string;
}

// ─── Config ───────────────────────────────────────────────────────────────────

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

const CACHE_TTL_ACTIVE  = 10 * 60 * 1000;  // 10 menit
const CACHE_TTL_ARCHIVE = 60 * 60 * 1000;  // 60 menit
// Satu request /api/students dari Indonesia butuh ±0,3-0,4 s HANYA untuk bolak-balik
// jaringan (barisnya sendiri dibaca D1 dalam <10 ms). Dengan 250 baris/halaman,
// 1.312 santri berarti 6 halaman berurutan = ±2 s menunggu. 2.000 baris/halaman
// membuat daftar hari ini termuat dalam satu request; request besar seperti ini
// sudah lama dipakai halaman lain lewat `limit=5000` dan tidak pernah gagal.
const D1_PAGE_SIZE      = 2000;             // records per request ke D1

// ─── Internal state ───────────────────────────────────────────────────────────

interface CacheEntry {
  data: CachedStudent[];
  timestamp: number;
  source: 'd1' | 'firebase';
}

const cache    = new Map<string, CacheEntry>();
const inflight = new Map<string, Promise<CachedStudent[]>>();

// Cache hanya sah untuk akun yang sedang login. Saat uid berganti (logout lalu
// login akun lain), daftar akun sebelumnya harus dibuang — kalau tidak, wali
// bisa melihat anak keluarga lain dari cache basi.
let pemilikCache: string | null = null;

function uidPemilikSaatIni(): string {
  try {
    return getAuth().currentUser?.uid || '';
  } catch {
    return '';
  }
}

function selaraskanPemilikCache(): string {
  const uid = uidPemilikSaatIni();
  if (kepemilikanCacheBerubah(pemilikCache, uid)) {
    cache.clear();
    inflight.clear();
    try { localStorage.removeItem(LOCAL_STORAGE_STUDENT_KEY); } catch {}
  }
  pemilikCache = uid;
  return uid;
}

type Subscriber = (students: CachedStudent[]) => void;
const subscribers = new Map<string, Set<Subscriber>>();

// ─── D1 fetch — paginate sampai semua data termuat ───────────────────────────

/**
 * Daftar santri dipecah beberapa halaman dan SATU halaman yang macet cukup untuk
 * membuat seluruh halaman kosong. Request yang gagal karena macet/5xx diulang
 * sekali; 4xx tidak, karena itu masalah izin atau query.
 */
async function fetchHalamanD1(url: string): Promise<Response> {
  const jeda = (ms: number) => new Promise((r) => setTimeout(r, ms));
  let terakhir: Response | Error | null = null;

  for (let percobaan = 1; percobaan <= 2; percobaan++) {
    try {
      const res = await sessionFetch(url, { signal: timeoutSignal(15000) });
      if (res.ok || res.status < 500) return res;
      terakhir = new Error(`D1 HTTP ${res.status}`);
    } catch (err) {
      terakhir = err instanceof Error ? err : new Error(String(err));
    }
    if (percobaan === 1) await jeda(500);
  }

  throw terakhir instanceof Error ? terakhir : new Error(String(terakhir));
}

async function fetchFromD1(includeInactive: boolean): Promise<CachedStudent[]> {
  const statusParam = includeInactive ? 'all' : 'Aktif';
  const allStudents: CachedStudent[] = [];
  let offset = 0;

  while (true) {
    const url = `${D1_BASE_URL}/api/students?status=${statusParam}&limit=${D1_PAGE_SIZE}&offset=${offset}`;
    const res  = await fetchHalamanD1(url);
    if (!res.ok) throw new Error(`D1 HTTP ${res.status}`);

    const json = await res.json() as {
      ok: boolean;
      data: any[];
      meta?: { count: number; limit: number; offset: number };
      d1_limited?: boolean;
      error?: string;
    };

    if (!json.ok || !Array.isArray(json.data) || json.d1_limited) {
      throw new Error(`D1 unavailable: ${json.error || 'rate limit'}`);
    }

    // Map D1 response → CachedStudent
    for (const s of json.data) {
      allStudents.push(d1RowToStudent(s));
    }

    // Lanjut ke halaman berikutnya?
    if (json.data.length < D1_PAGE_SIZE) break;
    offset += D1_PAGE_SIZE;
  }

  return allStudents;
}

const TEACHER_PREFIX_REGEX = /^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i;

function cleanTeacherPrefix(name?: string | null): string | undefined {
  if (!name || typeof name !== 'string') return undefined;
  const stripped = name.replace(TEACHER_PREFIX_REGEX, '').trim();
  return stripped || undefined;
}

function d1RowToStudent(s: any): CachedStudent {
  // D1 menyimpan tingkat sudah dalam format canonical (SMPITA, dll)
  const tingkat = formatInstitution(s.tingkat || s.lembaga || '');
  return {
    id:           s.id,
    nama:         (s.nama || '').trim(),
    id_santri:    normalizeIdSantriFormat(s.id_santri),
    nis:          s.nis  || undefined,
    nisn:         s.nisn || undefined,
    nik:          s.nik  || undefined,
    jenisKelamin: s.jenisKelamin || undefined,
    kelas:        (s.kelas || '').toUpperCase().replace(/^KELAS\s+/i, '').trim(),
    lembaga:      tingkat,
    tingkat:      tingkat,
    // ATURAN AGENTS.md: JANGAN hapus/ubah nama guru — simpan persis aslinya
    namaHalaqah:  s.namaHalaqah || undefined,
    guruHalaqah:  s.guruHalaqah || undefined,
    dormitory:    resolveStudentDormitory(s, tingkat),
    points:       s.points != null ? Number(s.points) : 0,
    tempatLahir:  s.tempatLahir  || undefined,
    tanggalLahir: s.tanggalLahir || undefined,
    alamat:       s.alamat       || undefined,
    namaAyah:     s.namaAyah     || undefined,
    namaIbu:      s.namaIbu      || undefined,
    hpOrtu:       s.hpOrtu       || undefined,
    emailOrtu:    s.emailOrtu    || undefined,
    angkatan:     s.angkatan     || undefined,
    totalHafalan: s.totalHafalan != null ? Number(s.totalHafalan) : undefined,
    targetJuz:    s.targetJuz    != null ? Number(s.targetJuz)    : undefined,
    status:       s.status       || 'Aktif',
    nfcUid:       s.nfcUid       || null,
  };
}

// ─── LocalStorage Persistence ────────────────────────────────────────────────
const LOCAL_STORAGE_STUDENT_KEY = 'sipaksa_offline_students_cache';

function saveStudentsToLocalStorage(data: CachedStudent[], uid: string) {
  try {
    const serialized = serialisasiCacheSantri(uid, data);
    if (serialized) localStorage.setItem(LOCAL_STORAGE_STUDENT_KEY, serialized);
  } catch {
    // Abaikan jika localStorage penuh / kuota browser
  }
}

function loadStudentsFromLocalStorage(uid: string): CachedStudent[] | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_STUDENT_KEY);
    if (!raw) return null;
    const data = bacaDataCacheSantri<CachedStudent>(raw, uid);
    if (!data) {
      // Entri milik akun lain atau tanpa pemilik tidak boleh dipakai sebagai cadangan.
      localStorage.removeItem(LOCAL_STORAGE_STUDENT_KEY);
    }
    return data;
  } catch {
    return null;
  }
}

// ─── Core fetch — Cloudflare D1 sebagai satu-satunya sumber santri ────────────

async function fetchStudents(
  dbPath: string,
  includeInactive: boolean,
  uidPemilik: string
): Promise<{ data: CachedStudent[]; source: 'd1' }> {
  // Arsip = santri yang sudah tidak aktif (Lulus / Non-Aktif / Keluar / Alumni)
  const isArchive = dbPath !== 'students';

  try {
    const data = await fetchFromD1(true);
    const result = isArchive
      ? data.filter((s: any) => !isStudentActive(s))
      : (includeInactive ? data : data.filter((s: any) => isStudentActive(s)));

    if (!isArchive && result.length === 0) {
      throw new Error('D1 mengembalikan 0 santri');
    }
    console.log(`[globalStudentCache] ✅ Loaded ${result.length} students from D1 (${dbPath})`);
    if (!isArchive && uidPemilikSaatIni() === uidPemilik) {
      saveStudentsToLocalStorage(result, uidPemilik);
    }
    return { data: result, source: 'd1' };
  } catch (err) {
    const stale = cache.get(dbPath);
    if (stale && stale.data.length > 0) {
      console.warn('[globalStudentCache] D1 fetch failed, serving stale cache:', err);
      return { data: stale.data, source: 'd1' };
    }
    // Fallback ke localStorage jika D1 limit/down
    if (!isArchive) {
      const offline = loadStudentsFromLocalStorage(uidPemilik);
      if (offline && offline.length > 0) {
        console.warn('[globalStudentCache] D1 fetch failed (limit/error), serving offline localStorage backup:', err);
        const filtered = includeInactive ? offline : offline.filter((s: any) => isStudentActive(s));
        return { data: filtered, source: 'd1' };
      }
    }
    throw err;
  }
}

// ─── Public API ───────────────────────────────────────────────────────────────

export interface GetStudentsOptions {
  includeInactive?: boolean;
  academicYear?: string;
}

/**
 * Ambil data santri dari cache → Cloudflare D1 (Firebase hanya untuk login).
 * Concurrent calls → 1 network request (deduplication).
 *
 * Mendukung 2 format pemanggilan (backward-compatible):
 *   getStudents()                         → hanya aktif
 *   getStudents(true)                     → termasuk inaktif (legacy)
 *   getStudents({ includeInactive: true }) → termasuk inaktif (baru)
 */
export async function getStudents(
  options: GetStudentsOptions | boolean = {}
): Promise<CachedStudent[]> {
  // Backward-compat: getStudents(true) → getStudents({ includeInactive: true })
  const opts: GetStudentsOptions = typeof options === 'boolean'
    ? { includeInactive: options }
    : options;
  const { includeInactive = false, academicYear = 'active' } = opts;
  const dbPath = academicYear === 'active' ? 'students' : `archives/${academicYear}/students`;
  const ttl    = academicYear === 'active' ? CACHE_TTL_ACTIVE : CACHE_TTL_ARCHIVE;

  // Buang cache milik akun sebelumnya sebelum cache hit / dedup / fetch.
  const uidPemilik = selaraskanPemilikCache();

  // 1. Cache hit
  const cached = cache.get(dbPath);
  if (cached && Date.now() - cached.timestamp < ttl) {
    if (includeInactive) return cached.data;
    if (academicYear !== 'active') return cached.data;
    return cached.data.filter((s) => isStudentActive(s as any));
  }

  // 2. In-flight deduplication
  const existing = inflight.get(dbPath);
  if (existing) return existing;

  // 3. Fetch dari D1 atau Firebase
  const promise = fetchStudents(dbPath, true, uidPemilik) // cache semua termasuk inactive
    .then(({ data, source }) => {
      if (inflight.get(dbPath) === promise) inflight.delete(dbPath);
      // Login berganti saat request berjalan: jangan simpan data akun lama ke cache.
      if (uidPemilikSaatIni() !== uidPemilik) return data;
      cache.set(dbPath, { data, timestamp: Date.now(), source });

      // Notify subscribers
      const subs = subscribers.get(dbPath);
      if (subs) subs.forEach((fn) => fn(data));

      return data;
    })
    .catch((err) => {
      if (inflight.get(dbPath) === promise) inflight.delete(dbPath);
      throw err;
    });

  inflight.set(dbPath, promise);
  return promise;
}

/**
 * Paksa invalidate cache dan re-fetch dari D1/Firebase.
 * Dipanggil setelah add/edit/delete santri.
 */
export function invalidateStudentCache(academicYear = 'active'): void {
  const dbPath = academicYear === 'active' ? 'students' : `archives/${academicYear}/students`;
  cache.delete(dbPath);
  console.log(`[globalStudentCache] Cache invalidated: ${dbPath}`);
}

/**
 * Update partial santri di in-memory cache secara instan (optimistic update).
 * Mencegah race condition saat read-after-write dan membuat perubahan UID langsung terlihat.
 */
export function updateStudentCacheLocally(
  studentId: string,
  patch: Partial<CachedStudent>,
  academicYear = 'active'
): void {
  const dbPath = academicYear === 'active' ? 'students' : `archives/${academicYear}/students`;
  const entry = cache.get(dbPath);
  if (entry && Array.isArray(entry.data)) {
    entry.data = entry.data.map(s => s.id === studentId ? { ...s, ...patch } : s);
    entry.timestamp = Date.now();
    const subs = subscribers.get(dbPath);
    if (subs) {
      subs.forEach(fn => {
        try {
          fn(entry.data);
        } catch (e) {
          console.warn('[globalStudentCache] subscriber error:', e);
        }
      });
    }
  }
}

/**
 * Subscribe ke update cache.
 */
export function subscribeStudentCache(
  dbPath: string,
  callback: Subscriber
): () => void {
  if (!subscribers.has(dbPath)) {
    subscribers.set(dbPath, new Set());
  }
  subscribers.get(dbPath)!.add(callback);
  return () => { subscribers.get(dbPath)?.delete(callback); };
}

/**
 * Info cache untuk debug/monitoring.
 */
export function getStudentCacheInfo(): {
  paths: string[];
  ages: Record<string, number>;
  sources: Record<string, string>;
} {
  const paths = Array.from(cache.keys());
  const ages: Record<string, number> = {};
  const sources: Record<string, string> = {};
  paths.forEach((p) => {
    const entry = cache.get(p)!;
    ages[p]    = Math.round((Date.now() - entry.timestamp) / 1000);
    sources[p] = entry.source;
  });
  return { paths, ages, sources };
}
