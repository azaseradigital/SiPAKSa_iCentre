/**
 * useMenuPermissions.ts
 *
 * Hook untuk fetch dan cache aturan akses menu dinamis dari Cloudflare Worker D1.
 *
 * Data di-cache di module-level sehingga hanya 1x fetch per session browser.
 * Admin bisa force-refetch setelah melakukan perubahan di UI.
 *
 * Struktur MenuPermissionRule:
 *   - route: string (path, contoh "/hasil-ujian")
 *   - allowed_roles: string[] (["all"] = semua, ["super_admin","admin"] = spesifik)
 *   - exclude_institutions: string[] (institusi yang DIKECUALIKAN dari blokir)
 *   - allowed_users: string[] (whitelist guru/user, aditif)
 *   - denied_users: string[] (cabut akses guru/user, menang atas role & whitelist)
 *   - is_active: boolean
 */

import { useState, useEffect, useCallback } from 'react';
import { identitasAdaDiDaftar, evaluasiRuleMenu } from '@/utils/menuRuleAkses';

const BASE_URL =
  (import.meta.env.VITE_SIPAKSA_API_URL as string) ||
  'https://sipaksa.azaseradigital.workers.dev';

// ─── Tipe ─────────────────────────────────────────────────────────────────────

export interface MenuUserIdentity {
  email?: string | null;
  displayName?: string | null;
  uid?: string | null;
}

export interface MenuPermissionRule {
  id: string;
  route: string;
  label: string;
  group_label: string;
  allowed_roles: string[];
  exclude_institutions: string[];
  allowed_users?: string[];
  denied_users?: string[];
  is_active: boolean;
  updated_by: string | null;
  updated_at: string;
}

// ─── Module-level cache ───────────────────────────────────────────────────────

let _cache: MenuPermissionRule[] | null = null;
let _fetchPromise: Promise<MenuPermissionRule[]> | null = null;
const _listeners: Set<() => void> = new Set();

function notifyListeners() {
  _listeners.forEach(fn => fn());
}

async function fetchPermissions(force = false): Promise<MenuPermissionRule[]> {
  if (!force && _fetchPromise) return _fetchPromise;

  const url = force
    ? `${BASE_URL}/api/menu-permissions?_t=${Date.now()}`
    : `${BASE_URL}/api/menu-permissions`;

  const promise = fetch(url, { cache: 'no-store' })
    .then(res => res.json())
    .then((json: { ok: boolean; data: MenuPermissionRule[] }) => {
      if (!json.ok) throw new Error('Gagal fetch menu permissions');
      _cache = json.data;
      _fetchPromise = null;
      notifyListeners();
      return _cache;
    })
    .catch(err => {
      _fetchPromise = null;
      console.warn('[useMenuPermissions] fetch gagal, gunakan permission statis:', err);
      if (_cache === null) {
        _cache = [];
      }
      return _cache;
    });

  _fetchPromise = promise;
  return promise;
}

/** Update satu rule langsung di cache agar UI tidak kembali ke state lama sebelum refetch selesai. */
export function upsertMenuPermissionInCache(rule: MenuPermissionRule) {
  const current = _cache ? [..._cache] : [];
  const idx = current.findIndex(r => r.route === rule.route);
  if (idx >= 0) {
    current[idx] = rule;
  } else {
    current.push(rule);
  }
  _cache = current;
  notifyListeners();
}

/** Hapus satu rule langsung dari cache setelah reset ke default. */
export function removeMenuPermissionFromCache(route: string) {
  if (!_cache) return;
  _cache = _cache.filter(r => r.route !== route);
  notifyListeners();
}

/** Invalidate cache dan paksa refetch dari server (bypass HTTP cache). Dipanggil setelah admin simpan perubahan. */
export function invalidateMenuPermissionsCache(): Promise<MenuPermissionRule[]> {
  _fetchPromise = null;
  return fetchPermissions(true);
}

// ─── Pencocokan rule (murni, dipakai hook + guard halaman) ────────────────────

/**
 * Apakah pengguna tertentu secara eksplisit diizinkan di daftar whitelist menu (`allowed_users`)?
 */
export const isUserInMenuWhitelist = (
  rules: MenuPermissionRule[],
  route: string,
  user?: MenuUserIdentity | null
): boolean => {
  if (!rules || rules.length === 0 || !user) return false;
  const rule = rules.find(r => r.route === route && r.is_active);
  if (!rule) return false;
  return identitasAdaDiDaftar(rule.allowed_users, user);
};

/**
 * Apakah pengguna tertentu dicabut aksesnya lewat daftar deny (`denied_users`)?
 * Deny menang atas whitelist & role, tetapi tidak berlaku untuk Super Admin.
 */
export const isUserInMenuDenyList = (
  rules: MenuPermissionRule[],
  route: string,
  user?: MenuUserIdentity | null
): boolean => {
  if (!rules || rules.length === 0 || !user) return false;
  const rule = rules.find(r => r.route === route && r.is_active);
  if (!rule || !rule.denied_users || rule.denied_users.length === 0) return false;
  return identitasAdaDiDaftar(rule.denied_users, user);
};

/**
 * Apakah `route` boleh diakses oleh role/user ini menurut rule aktif?
 *
 * Didelegasikan ke src/utils/menuRuleAkses.ts:
 * 1. Deny list (`denied_users`) mencabut akses, menang atas whitelist & role.
 * 2. Whitelist (`allowed_users`) memberi akses.
 * 3. Institusi yang dikecualikan lolos dari pembatasan.
 * 4. Role user cocok dengan `allowed_roles` (atau `all`).
 */
export const matchesMenuRule = (
  rules: MenuPermissionRule[],
  route: string,
  role: string | string[],
  institution?: string,
  user?: MenuUserIdentity | null
): boolean => {
  if (!rules || rules.length === 0) return true; // fallback: izinkan jika belum ada rule
  const rule = rules.find(r => r.route === route && r.is_active);
  if (!rule) return true; // tidak ada rule → gunakan permission statis
  return evaluasiRuleMenu(rule, role, institution, user);
};

/**
 * Route internal yang selalu boleh dibuka akun wali murni.
 *
 * Rule menu D1 sengaja tidak menyertakan role `ortu` — panel Akses Menu
 * mengunci toggle Wali Santri ("memakai whitelist statis") — sehingga tanpa
 * daftar ini setiap rule aktif otomatis menolak wali dan melemparnya ke
 * `/home` yang hanya bisa dirender layout staf. Isinya = menu ParentLayout +
 * tautan dashboard wali + whitelist statis wali di menuVisibility.ts (tanpa
 * /home karena HomePage tidak bisa dirender di ParentLayout) + alias rutenya.
 */
export const ORTU_STATIC_ROUTES: readonly string[] = [
  '/ortu-dashboard',
  '/ortu-profile',
  '/pedoman-ortu',
  '/staff-dialog',
  '/ppak',
  '/tata-tertib-halaqah',
  '/pedoman',
  '/materi-tahsin',
  '/tahsin',
  '/modul-tahsin',
  '/kurikulum-tahsin',
  '/curriculum',
  '/kalender',
  '/kalender-pendidikan',
  '/kalender-akademik',
  '/live-stream',
  '/kajian',
  '/radio-dakwah',
  '/tugas-liburan',
  '/leaderboard-tv',
  '/monitor-tahfidz',
  '/rekap-absen',
  '/student-attendance-report',
];

export const isOrtuStaticRoute = (pathname: string): boolean =>
  ORTU_STATIC_ROUTES.includes(pathname);

// ─── Hook utama ────────────────────────────────────────────────────────────────

interface UseMenuPermissionsReturn {
  rules: MenuPermissionRule[];
  loading: boolean;
  /**
   * Cek apakah sebuah route boleh diakses. `role` boleh satu role utama atau
   * seluruh role milik user (utama + tambahan) — user cukup cocok satu saja.
   * Parameter `user` opsional untuk mengecek akses khusus nama guru tertentu.
   */
  canAccess: (
    route: string,
    role: string | string[],
    institution?: string,
    user?: MenuUserIdentity | null
  ) => boolean;
  /**
   * Cek apakah user secara spesifik terdaftar di whitelist menu ini
   */
  isExplicitlyAllowed: (route: string, user?: MenuUserIdentity | null) => boolean;
  /**
   * Cek apakah user secara spesifik dicabut aksesnya dari menu ini
   */
  isExplicitlyDenied: (route: string, user?: MenuUserIdentity | null) => boolean;
  refetch: () => void;
}

export function useMenuPermissions(): UseMenuPermissionsReturn {
  const [rules, setRules] = useState<MenuPermissionRule[]>(_cache || []);
  const [loading, setLoading] = useState(_cache === null);

  const syncFromCache = useCallback(() => {
    if (_cache !== null) {
      setRules(_cache);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    _listeners.add(syncFromCache);

    if (_cache === null) {
      setLoading(true);
      fetchPermissions().then(() => {
        setRules(_cache || []);
        setLoading(false);
      });
    }

    return () => {
      _listeners.delete(syncFromCache);
    };
  }, [syncFromCache]);

  const canAccess = useCallback(
    (
      route: string,
      role: string | string[],
      institution?: string,
      user?: MenuUserIdentity | null
    ): boolean =>
      matchesMenuRule(_cache || [], route, role, institution, user),
    [rules] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const isExplicitlyAllowed = useCallback(
    (route: string, user?: MenuUserIdentity | null): boolean =>
      isUserInMenuWhitelist(_cache || [], route, user),
    [rules] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const isExplicitlyDenied = useCallback(
    (route: string, user?: MenuUserIdentity | null): boolean =>
      isUserInMenuDenyList(_cache || [], route, user),
    [rules] // eslint-disable-line react-hooks/exhaustive-deps
  );

  const refetch = useCallback(() => {
    _fetchPromise = null;
    setLoading(true);
    fetchPermissions(true).then(() => {
      setRules(_cache || []);
      setLoading(false);
    });
  }, []);

  return { rules, loading, canAccess, isExplicitlyAllowed, isExplicitlyDenied, refetch };
}
