/**
 * globalStaffCache.ts
 *
 * Singleton in-memory cache untuk data authorized staff.
 *
 * Sumber data: Cloudflare D1 melalui Worker `/api/staff` — Firebase hanya untuk login.
 * Jika D1 sedang tidak tersedia, cache basi dipakai supaya dropdown staf tidak kosong.
 *
 * TTL: 5 menit.
 */

// ─── Types ────────────────────────────────────────────────────────────────────

import { getAuth } from 'firebase/auth';
import { sessionFetch } from './sipaksaApi';

export interface CachedStaffMember {
  id: string;
  email: string;
  name: string;
  role?: string;
  position?: string;
  institution?: string;
  dutyLocation?: string;
  authUid?: string;
  gender?: string;
  phoneNumber?: string;
  niy?: string;
  status?: string;
  source?: 'firestore' | 'rtdb' | 'd1';
  assignedClass?: string;
  assignedLembaga?: string;
  assignedHalaqahId?: string;
  assignedHalaqahName?: string;
  assignedHalaqahIds?: string[];
  assignedDormitory?: string;
}

// ─── Internal state ───────────────────────────────────────────────────────────

let cachedStaff: CachedStaffMember[] | null = null;
let cacheTimestamp = 0;
let inflightPromise: Promise<CachedStaffMember[]> | null = null;

// Snapshot dari /api/staff berbeda isinya tergantung pemanggilnya: hanya yang
// login yang mendapat niy / phoneNumber / authUid. Tanpa penanda ini, cache yang
// dipanaskan sebelum sesi Firebase pulih (halaman publik, atau saat restore
// login) akan menyajikan daftar tanpa NIY ke halaman pasca-login sampai TTL habis.
let cacheCarriesPrivate = false;
let inflightCarriesPrivate = false;

function pembacaSudahLogin(): boolean {
  try {
    return Boolean(getAuth().currentUser);
  } catch {
    return false;
  }
}

const CACHE_TTL = 5 * 60 * 1000; // 5 menit

type Subscriber = (staff: CachedStaffMember[]) => void;
const subscribers = new Set<Subscriber>();

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

export function cleanTeacherPrefix(name: string | null | undefined): string {
  if (!name) return '';
  return String(name)
    .replace(/[,.]?\s*\b(s|a|m|dr|drs|prof|lc)\s*\.\s*[a-z0-9.]+/gi, '')
    .replace(/[,.]?\s*\b(s\.pd|s\.kom|a\.md|s\.pdi|s\.ag|s\.si|s\.h|s\.sos|s\.t|m\.pd|s\.e|s\.m|lc)\b/gi, '')
    .replace(/^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|guru|pembimbing|kh|kyai|nyai|dr|drs|prof|syaikh|syekh|akh|ukht|akhwat|ikhwan)\.?[\s\u00A0.]+/i, '')
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isDummyEmail(email?: string | null): boolean {
  if (!email) return true;
  const e = email.toLowerCase().trim();
  return e.endsWith('@icentre.id') || e.endsWith('@ict.com') || e.endsWith('@ict.id') || e.endsWith('@ortu.icentre.id');
}

function deduplicateStaffList(staffList: CachedStaffMember[]): CachedStaffMember[] {
  const map = new Map<string, CachedStaffMember>();

  for (const s of staffList) {
    if (s.status === 'nonaktif' || s.status === 'keluar') continue;
    // Nama yang seluruhnya gelar/inisial ("M. Yasser A.P., S.Pd.") bersihnya kosong.
    // Pakai nama lengkap sebagai kunci, jangan buang orangnya dari daftar staf.
    const clean = cleanTeacherPrefix(s.name)
      || String(s.name || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (!clean) continue;

    const taken = map.get(clean);
    // Dua pegawai berbeda bisa bernama sama persis. NIY yang berbeda membuktikan
    // itu bukan orang yang sama, jadi jangan dilebur jadi satu entri.
    const key = taken?.niy && s.niy && taken.niy !== s.niy ? `${clean}#${s.niy}` : clean;

    const existing = map.get(key);
    if (!existing) {
      map.set(key, { ...s });
    } else {
      // Prioritaskan record yang punya email asli (misal @gmail.com)
      const preferNew = isDummyEmail(existing.email) && !isDummyEmail(s.email);
      const primary = preferNew ? s : existing;
      const secondary = preferNew ? existing : s;

      const mergedName = (primary.name.includes(',') ? primary.name : (secondary.name.includes(',') ? secondary.name : primary.name)) || primary.name;

      map.set(key, {
        ...primary,
        name: mergedName,
        niy: primary.niy || secondary.niy,
        position: primary.position || secondary.position,
        institution: primary.institution || secondary.institution,
        dutyLocation: primary.dutyLocation || secondary.dutyLocation,
        authUid: primary.authUid || secondary.authUid,
        assignedClass: primary.assignedClass || secondary.assignedClass,
        assignedLembaga: primary.assignedLembaga || secondary.assignedLembaga,
        assignedHalaqahId: primary.assignedHalaqahId || secondary.assignedHalaqahId,
        assignedHalaqahName: primary.assignedHalaqahName || secondary.assignedHalaqahName,
        assignedHalaqahIds: primary.assignedHalaqahIds || secondary.assignedHalaqahIds,
        assignedDormitory: primary.assignedDormitory || secondary.assignedDormitory,
      });
    }
  }

  const result = Array.from(map.values());
  result.sort((a, b) => a.name.localeCompare(b.name));
  return result;
}

// ─── Core fetch ───────────────────────────────────────────────────────────────

async function fetchFromSources(): Promise<CachedStaffMember[]> {
  const combined: CachedStaffMember[] = [];
  const seenEmails = new Set<string>();

  // 1. D1 Worker API '/api/staff' (satu-satunya sumber staf; Firebase hanya login)
  // sessionFetch = kirim token login bila ada; tanpa token Worker menyembunyikan
  // NIY/no. HP/authUid, dan kolom itu memang hanya dipakai halaman pasca-login.
  try {
    const res = await sessionFetch(`${D1_BASE_URL}/api/staff`);
    if (res.ok) {
      const json = await res.json();
      if (json && Array.isArray(json.data) && json.data.length > 0) {
        json.data.forEach((s: any) => {
          if (s.status === 'nonaktif' || s.status === 'keluar') return;
          const email = (s.email || '').toLowerCase().trim();
          if (email && !seenEmails.has(email)) {
            seenEmails.add(email);
            combined.push({
              id: s.id,
              email,
              name: s.name || email,
              role: s.role,
              position: s.position,
              institution: s.institution,
              dutyLocation: s.dutyLocation,
              authUid: s.authUid,
              gender: s.gender,
              phoneNumber: s.phoneNumber,
              niy: s.niy,
              status: s.status || 'aktif',
              source: 'd1',
              assignedClass: s.assignedClass,
              assignedLembaga: s.assignedLembaga,
              assignedHalaqahId: s.assignedHalaqahId,
              assignedHalaqahName: s.assignedHalaqahName,
              assignedHalaqahIds: s.assignedHalaqahIds,
              assignedDormitory: s.assignedDormitory,
            });
          }
        });
      }
    }
  } catch (apiErr) {
    console.error('[globalStaffCache] Gagal memuat staf dari Cloudflare D1:', apiErr);
  }

  // Jika D1 gagal dan tidak ada data, pakai cache basi daripada data kosong.
  if (combined.length === 0 && cachedStaff && cachedStaff.length > 0) {
    console.warn('[globalStaffCache] D1 tidak tersedia, memakai cache staf sebelumnya');
    return cachedStaff;
  }

  return deduplicateStaffList(combined);
}

// ─── Public API ───────────────────────────────────────────────────────────────

/**
 * Ambil daftar staf dari cache atau fetch baru.
 * Concurrent calls menghasilkan satu network request.
 */
export async function getStaff(): Promise<CachedStaffMember[]> {
  const login = pembacaSudahLogin();

  // Cache hit — tapi hanya kalau snapshot itu dibuat untuk kelas pembaca yang
  // sama (anonim tanpa NIY vs login dengan NIY).
  if (cachedStaff && Date.now() - cacheTimestamp < CACHE_TTL && cacheCarriesPrivate === login) {
    return cachedStaff;
  }

  // In-flight deduplication
  if (inflightPromise) return inflightPromise;

  // Fetch baru
  inflightCarriesPrivate = login;
  inflightPromise = fetchFromSources()
    .then((staff) => {
      cachedStaff = staff;
      cacheTimestamp = Date.now();
      cacheCarriesPrivate = inflightCarriesPrivate;
      inflightPromise = null;

      // Notify subscribers
      subscribers.forEach((fn) => fn(staff));

      return staff;
    })
    .catch((err) => {
      inflightPromise = null;
      throw err;
    });

  return inflightPromise;
}

/**
 * Paksa invalidate cache (setelah edit staf).
 */
export function invalidateStaffCache(): void {
  cachedStaff = null;
  cacheTimestamp = 0;
  cacheCarriesPrivate = false;
  console.log('[globalStaffCache] Cache invalidated');
}

/**
 * Subscribe ke update cache.
 */
export function subscribeStaffCache(callback: Subscriber): () => void {
  subscribers.add(callback);
  return () => subscribers.delete(callback);
}
