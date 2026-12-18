/**
 * menuVisibility.ts
 *
 * Sumber kebenaran tunggal untuk logika visibilitas item menu sidebar.
 *
 * Digunakan oleh:
 * - src/components/AppSidebar.tsx  (sidebar sungguhan)
 * - src/components/admin/MenuAccessManager.tsx (pratinjau "sebagai Role")
 *
 * Logika diekstrak dari AppSidebar.isItemVisible agar pratinjau di Admin Panel
 * 100% identik dengan apa yang benar-benar dilihat user. Urutan pengecekan
 * HARUS dipertahankan:
 *   1. Deny list guru (menu_permissions.denied_users) — kecuali Super Admin
 *   2. Admin Mootabaah (route khusus)
 *   3. Whitelist Wali Santri (ortu) — menang atas rule dinamis
 *   4. Sembunyian khusus Wali Kelas SDITA
 *   5. Supervisi
 *   6. Keuangan (kepsek & superadmin)
 *   7. Rule dinamis dari Worker D1 — hanya bisa MENGHILANGKAN, tidak memberi akses
 *   8. Permission statis (all/admin/super_admin/tu/ortu/role spesifik)
 */

import type { SidebarMenuItem, SidebarSubMenuItem } from '@/config/sidebarMenuConfig';
import { hasSupervisionAccess } from '@/components/SupervisionRoute';
import { getSpmbAccess } from '@/lib/spmbAccess';
import { getMemoInboxAccess, MEMO_INBOX_ROUTE } from '@/lib/memoAccess';
import { getSuratInboxAccess, SURAT_INBOX_ROUTE } from '@/lib/suratAccess';
import { getKeaktifanAccess, KEAKTIFAN_ROUTE } from '@/lib/keaktifanAccess';
import {
  canWriteIzinPtk,
  getIzinPtkMonitorAccess,
  IZIN_PTK_MONITOR_ROUTE,
} from '@/lib/izinPtkAccess';
import { isYayasanValue } from '@/lib/roleMatch';
import { profileHasStaffEvidence } from '@/lib/authRole';

// ─── Tipe konteks user ───────────────────────────────────────────────────────

export interface MenuUserContext {
  role?: string | null;
  position?: string | null;
  roles?: string[] | null;
  positions?: string[] | null;
  institution?: string | null;
  email?: string | null;
  displayName?: string | null;
  uid?: string | null;
}

export type MenuAccessChecker = (
  route: string,
  role: string | string[],
  institution?: string,
  user?: { email?: string | null; displayName?: string | null; uid?: string | null } | null
) => boolean;

export type MenuWhitelistChecker = (
  route: string,
  user?: { email?: string | null; displayName?: string | null; uid?: string | null } | null
) => boolean;

// ─── Akses Keuangan (dipindah dari AppSidebar agar bebas circular import) ────

export const hasFinancialAccess = (
  role?: string,
  position?: string,
  roles: string[] = [],
  positions: string[] = []
): boolean => {
  const allRoles = [role || '', ...roles].map(r => r.toLowerCase().trim());
  const allPositions = [position || '', ...positions].map(p => p.toLowerCase().trim());

  const matchesAny = (list: string[], keyword: string) => list.some(item => item.includes(keyword));

  // 1. Super Admin
  const isSuperAdmin = matchesAny(allRoles, 'super_admin') ||
                       matchesAny(allRoles, 'superadmin') ||
                       matchesAny(allPositions, 'super admin') ||
                       matchesAny(allPositions, 'super_admin');

  // 2. Kepala Sekolah / Kepsek
  const isKepalaSekolah = matchesAny(allRoles, 'kepala_sekolah') ||
                         matchesAny(allRoles, 'kepala sekolah') ||
                         matchesAny(allRoles, 'kepsek') ||
                         matchesAny(allPositions, 'kepala sekolah') ||
                         matchesAny(allPositions, 'kepala_sekolah') ||
                         matchesAny(allPositions, 'kepsek');

  return isSuperAdmin || isKepalaSekolah;
};

// ─── Logika utama visibilitas item sidebar ───────────────────────────────────

export const isMenuItemVisible = (
  item: SidebarMenuItem | SidebarSubMenuItem,
  ctx: MenuUserContext,
  canAccess: MenuAccessChecker,
  isWhitelistAllowed?: MenuWhitelistChecker,
  isDenyListed?: MenuWhitelistChecker
): boolean => {
  const { role, position, roles, positions, institution } = ctx;
  const userIdent = { email: ctx.email, displayName: ctx.displayName, uid: ctx.uid };
  const userRole = (role || '').toLowerCase();
  const userPosition = (position || '').toLowerCase();
  const userRoles = (roles || []).map(r => (r || '').toLowerCase());
  const userPositions = (positions || []).map(p => (p || '').toLowerCase());

  const isSuperAdmin = userRole === 'super_admin' ||
                      userRole === 'superadmin' ||
                      userPosition === 'super admin' ||
                      userPosition === 'super_admin' ||
                      userRoles.includes('super_admin') ||
                      userRoles.includes('superadmin') ||
                      userPositions.includes('super admin') ||
                      userPositions.includes('super_admin');

  const isAdmin = isSuperAdmin ||
                  userRole === 'admin' ||
                  userPosition === 'admin' ||
                  userRoles.includes('admin') ||
                  userPositions.includes('admin');

  // Peran ganda: selama akun punya role/jabatan staf, menu yang dipakai adalah menu
  // staf. 'ortu' di daftar role hanya pintu masuk dashboard wali (guard route),
  // bukan penurun hak akses — kalau tidak disaring di sini, guru yang menautkan
  // anaknya sendiri kehilangan seluruh menu stafnya.
  const hasStaffRole = profileHasStaffEvidence({ role, roles, position, positions });

  const isOrtu = !hasStaffRole && (
                 userRole === 'ortu' ||
                 userPosition === 'wali santri' ||
                 userPosition === 'wali_santri' ||
                 userPosition === 'ortu' ||
                 userRoles.includes('ortu') ||
                 userRoles.includes('wali_santri') ||
                 userPositions.includes('wali santri') ||
                 userPositions.includes('wali_santri') ||
                 userPositions.includes('ortu'));

  const isTu = isAdmin ||
               userRole === 'tu' ||
               userRole === 'tata_usaha' ||
               userRole === 'tata usaha' ||
               userRole === 'kepala_sekolah' ||
               userRole === 'kepala sekolah' ||
               userPosition === 'tu' ||
               userPosition === 'tata usaha' ||
               userPosition === 'tata_usaha' ||
               userPosition === 'kepala sekolah' ||
               userPosition === 'kepala_sekolah' ||
               userRoles.includes('tu') ||
               userRoles.includes('tata_usaha') ||
               userRoles.includes('tata usaha') ||
               userRoles.includes('kepala_sekolah') ||
               userRoles.includes('kepala sekolah') ||
               userPositions.includes('tu') ||
               userPositions.includes('tata_usaha') ||
               userPositions.includes('tata usaha') ||
               userPositions.includes('kepala sekolah') ||
               userPositions.includes('kepala_sekolah');

  const isAdminMootabaah = userRole === 'admin_mootabaah' ||
                           userRole === 'admin mootabaah' ||
                           userPosition === 'admin mootabaah' ||
                           userPosition === 'admin_mootabaah' ||
                           userRoles.includes('admin_mootabaah') ||
                           userRoles.includes('admin mootabaah') ||
                           userPositions.includes('admin_mootabaah') ||
                           userPositions.includes('admin mootabaah');

  // Deny list per guru menang atas role & whitelist. Super Admin sengaja kebal
  // agar admin tidak bisa mengunci dirinya sendiri dari panel akses menu.
  if (
    !isSuperAdmin &&
    !item.isExternal &&
    !item.route.startsWith('http') &&
    isDenyListed?.(item.route, userIdent)
  ) {
    return false;
  }

  if (isAdminMootabaah && (item.route === '/students' || item.route === '/sync-tahfidz')) {
    return true;
  }

  if (isOrtu) {
    const allowedPathsForOrtu = [
      '/home',
      '/ortu-dashboard',
      '/ai-chatbot',
      '/ppak',
      '/students',
      '/pedoman',
      '/curriculum',
      '/monitor-tahfidz',
      '/staff-dialog',
      '/kalender',
      '/materi-tahsin',
      '/alquran/alquran.html',
      '/live-stream',
      '/kajian',
      '/radio-dakwah',
      'https://basri-infaq.web.app/',
      'https://masjid-icattauhid.web.app/'
    ];
    return allowedPathsForOrtu.includes(item.route) || item.permission === 'ortu';
  }

  // Sembunyikan menu tertentu khusus untuk Wali Kelas SDITA
  if ((userRole === 'wali_kelas' || userPosition === 'wali kelas' || userRoles.includes('wali_kelas') || userPositions.includes('wali kelas')) && institution === 'SDITA') {
    const routesToHide = [
      '/muroqobah-report',
      '/muroqobah',
      'https://mootabaah.pages.dev/',
      '/bank-soal',
      '/jadwal-ujian-tahfidz',
      '/arsip-ujian',
      '/certificates',
      '/curriculum',
      '/tahfidz-target-report',
      '/standar-penilaian',
      '/bank-soal-guide',
      '/bank-soal-guide/hp'
    ];
    if (routesToHide.includes(item.route)) {
      return false;
    }
  }

  if (item.permission === 'supervisi' || item.route === '/tahfidz-supervision' || item.route === '/general-supervision') {
    return hasSupervisionAccess(userRole, userPosition, userRoles, userPositions);
  }

  if (item.permission === 'kepsek_and_superadmin' || item.route === '/rab' || item.route === '/rab-realization' || item.route === '/giat-lapor' || item.route === '/memos') {
    return hasFinancialAccess(role || undefined, position || undefined, roles || [], positions || []);
  }

  // ── Cek dynamic permission dari Worker D1 (override statis jika ada rule aktif)
  // Hanya berlaku untuk route non-external. Aturan dinamis menilai seluruh role
  // milik user (Role Utama + Role Tambahan), serta guru/user tertentu (allowed_users).
  if (!item.isExternal && !item.route.startsWith('http')) {
    // Jika guru/user ini secara eksplisit masuk dalam whitelist allowed_users,
    // langsung berikan izin tampil (override statis menu).
    if (isWhitelistAllowed && isWhitelistAllowed(item.route, userIdent)) {
      return true;
    }

    const dynamicAllowed = canAccess(item.route, [userRole, ...userRoles], institution || '', userIdent);
    if (!dynamicAllowed) return false;
  }

  if (item.permission === 'all') return true;

  const isKesiswaan = userRole.toLowerCase().includes('kesiswaan') ||
                      userPosition.toLowerCase().includes('kesiswaan') ||
                      userRoles.some(r => (r || '').toLowerCase().includes('kesiswaan')) ||
                      userPositions.some(p => (p || '').toLowerCase().includes('kesiswaan'));

  // Manajemen SPMB — hak akses diatur terpusat di src/lib/spmbAccess.ts
  // (kelola = Admin/TU, nilai = Penguji, pantau = Kepsek & Pengurus Yayasan).
  if (item.route === '/spmb-management') {
    return getSpmbAccess({ role, position, roles, positions }).allowed;
  }

  // Memo untuk Yayasan — inbox baca-saja (sumber kebenaran: src/lib/memoAccess.ts).
  if (item.route === MEMO_INBOX_ROUTE) {
    return getMemoInboxAccess({ role, position, roles, positions }).allowed;
  }

  // Arsip Surat Resmi / kotak masuk Yayasan (sumber kebenaran: src/lib/suratAccess.ts).
  // Worker menegakkan aturan yang sama, jadi membuka URL langsung pun aman.
  if (item.route === SURAT_INBOX_ROUTE || item.permission === 'surat_yayasan') {
    return getSuratInboxAccess({ role, position, roles, positions }).allowed;
  }

  // Keaktifan Guru Tahfizh — peringkat untuk Kabid/Admin/Kepsek, rekap diri
  // untuk guru tahfizh (sumber kebenaran: src/lib/keaktifanAccess.ts).
  if (item.route === KEAKTIFAN_ROUTE || item.permission === 'keaktifan_tahfizh') {
    return getKeaktifanAccess({ role, position, roles, positions }).allowed;
  }

  // Rekap Izin PTK lintas lembaga — baca-saja untuk Yayasan/Kepsek/Admin/TU
  // (sumber kebenaran: src/lib/izinPtkAccess.ts).
  if (item.route === IZIN_PTK_MONITOR_ROUTE || item.permission === 'izin_ptk_monitor') {
    return getIzinPtkMonitorAccess({ role, position, roles, positions }).allowed;
  }

  // Formulir Izin PTK hanya untuk staf. Akun yayasan murni memakai rekap
  // baca-saja di atas; Worker juga menolak POST mereka.
  if (
    item.route === '/izin-ptk' &&
    isYayasanValue([userRole, ...userRoles, userPosition, ...userPositions]) &&
    !canWriteIzinPtk({ role, position, roles, positions })
  ) {
    return false;
  }

  if (
    (item.route === '/manajemen-halaqah' || item.route === '/halaqah' || item.route === '/kelola-kelas' || item.route === '/generate-qr-santri') &&
    (
      userRole === 'kepala_sekolah' || userRole === 'kepala sekolah' || userRole === 'kepsek' ||
      userPosition === 'kepala sekolah' || userPosition === 'kepala_sekolah' || userPosition === 'kepsek' ||
      userRoles.includes('kepala_sekolah') || userRoles.includes('kepala sekolah') || userRoles.includes('kepsek') ||
      userPositions.includes('kepala sekolah') || userPositions.includes('kepala_sekolah') || userPositions.includes('kepsek') ||
      isKesiswaan
    )
  ) return true;

  // Khusus Musyrif / Admin Asrama
  const isMusyrif = userRole.toLowerCase() === 'admin_asrama' ||
                    userPosition.toLowerCase() === 'musyrif' ||
                    userRoles.some(r => r.toLowerCase() === 'admin_asrama' || r.toLowerCase() === 'musyrif') ||
                    userPositions.some(p => p.toLowerCase() === 'musyrif' || p.toLowerCase() === 'admin_asrama' || p.toLowerCase() === 'admin asrama');

  if (item.route === '/generate-qr-santri' && isMusyrif) return true;

  if (item.permission === 'admin') return isAdmin;
  if (item.permission === 'super_admin') return isSuperAdmin;
  if (item.permission === 'tu') return isTu;
  if (item.permission === 'ortu') return isOrtu;
  return userRole === item.permission ||
         userPosition === item.permission ||
         userRoles.includes(item.permission) ||
         userPositions.includes(item.permission) ||
         isAdmin;
};
