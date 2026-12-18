/**
 * keaktifanAccess.ts
 *
 * Hak akses halaman "Keaktifan Guru Tahfizh" (/keaktifan-guru-tahfizh) — laporan
 * peringkat keaktifan guru tahfizh mengisi App, dibaca dari snapshot harian D1
 * (`guru_tahfizh_harian`) yang dibekukan cron 03:00 WIB.
 *
 * Kenapa perlu file ini: aturan pondok (Kabid Tahfizh, 2026-10-15) menyebut angka
 * ini dipakai untuk pembinaan, jadi bentuk tampilan harus dibedakan tegas:
 *   - pengelola (Kabid/Admin/Super Admin)  → peringkat SEMUA guru,
 *   - Kepala Sekolah                       → peringkat + wewenang hari libur,
 *   - guru tahfizh                         → HANYA rekap dirinya (jalur /saya,
 *     difilter server dari auth_uid/email, jadi tidak bisa intip guru lain).
 *
 * Worker (`cloudflare-worker/src/routes/tahfizh-keaktifan.ts`) tetap penegak
 * utama: `snapshot` & tulis `libur`/`pengecualian` ditolak 403 di server, jadi
 * gates di sini hanya menentukan apa yang tampil di menu.
 */

import {
  userRoleValues,
  isKepsekValue,
  hasRoleKeyword,
  hasExactRole,
  hasRolePrefix,
} from '@/lib/roleMatch';
import type { RoleContext } from '@/lib/roleMatch';

export const KEAKTIFAN_ROUTE = '/keaktifan-guru-tahfizh';
export const KEAKTIFAN_LABEL = 'Keaktifan Guru Tahfizh';

export interface KeaktifanAccess {
  /** Boleh membuka halaman dan melihat menunya */
  allowed: boolean;
  /** Melihat peringkat seluruh guru (Kabid / Admin / Super Admin / Kepsek) */
  pengelola: boolean;
  /** Admin / Super Admin saja — sama persis dengan gerbang `snapshot` di Worker */
  pengelolaSistem: boolean;
  /** Boleh menetapkan hari libur & menyetujui pengecualian (khusus Kepsek) */
  kepsek: boolean;
  /** Guru tahfizh: hanya rekap milik sendiri */
  guru: boolean;
  label: string;
  roleHint: string;
}

/** Kata kunci yang menandai "orang tahfizh" di kolom role/position D1.
 *  Sengaja pakai frasa lengkap — suku kata pendek rawan salah tangkap
 *  (lihat catatan presisi di src/lib/roleMatch.ts). */
const isGuruTahfizhValue = (values: string[]): boolean =>
  hasExactRole(values, 'guru_tahfidz', 'guru_tahfizh') ||
  hasRoleKeyword(values, 'guru tahfizh', 'guru tahfidz', 'guru_tahfidz', 'guru_tahfizh');

/**
 * Admin / Super Admin saja. Sengaja TIDAK memakai `isStaffAdminValue()` dari
 * roleMatch — helper itu ikut menghitung TU dan panitia SPMB, sementara Worker
 * (`rbac.ts: ADMIN_ROLES`) hanya mengakui 'admin'/'super_admin' untuk tulis
 * `libur` dan `snapshot`. Memberikan tombolnya ke TU hanya menghasilkan 403.
 */
const isAdminSistemValue = (values: string[]): boolean =>
  hasExactRole(values, 'admin', 'super_admin', 'superadmin', 'super admin') ||
  hasRolePrefix(values, 'super_admin', 'superadmin');

/** Kabid/koordinator tahfizh — pengelola laporan, tapi bukan admin sistem. */
const isKabidTahfizhValue = (values: string[]): boolean =>
  hasExactRole(values, 'kabid_tahfizh', 'kabid_tahfidz') ||
  hasRoleKeyword(values, 'kabid tahfizh', 'kabid tahfidz', 'koordinator tahfizh', 'kepala tahfizh');

export const getKeaktifanAccess = (ctx: RoleContext): KeaktifanAccess => {
  const values = userRoleValues(ctx);
  const isPengelolaSistem = isAdminSistemValue(values);
  const kepsek = isKepsekValue(values);
  const kabid = isKabidTahfizhValue(values);
  const guru = !isPengelolaSistem && !kepsek && !kabid && isGuruTahfizhValue(values);

  const pengelola = isPengelolaSistem || kepsek || kabid;
  const allowed = pengelola || guru;

  return {
    allowed,
    pengelola,
    pengelolaSistem: isPengelolaSistem,
    kepsek,
    guru,
    label: KEAKTIFAN_LABEL,
    roleHint: allowed
      ? ''
      : 'Laporan ini ditujukan untuk guru tahfizh yang bersangkutan, Kabid Tahfizh, dan Pimpinan.',
  };
};
