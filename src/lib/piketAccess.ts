/**
 * piketAccess.ts
 *
 * Gerbang tulis Piket Umum (jadwal harian santri + jadwal rotasi kelas).
 *
 * Kenapa perlu: tab Rotasi dulu dikunci untuk role `admin` saja, padahal penyusun
 * jadwal di lapangan adalah wali kelas / asatidzah. Editan mereka tidak pernah
 * sampai ke D1 dan hilang saat dibuka dari perangkat lain. Aturan sekarang sama
 * dengan checklist harian: siapa pun yang boleh mencentang piket, boleh menyusun
 * rotasinya.
 *
 * Pengecualian: `canReset` (kembalikan rotasi ke bawaan) tetap untuk
 * admin / Kepala Sekolah saja.
 */

import {
  hasExactRole,
  hasRoleKeyword,
  isKepsekValue,
  isStaffAdminValue,
  userRoleValues,
  type RoleContext,
} from './roleMatch';

/** Identitas yang hanya boleh melihat, tidak menyusun. */
const AKUN_PUBLIK = ['ortu', 'wali_santri', 'orang tua', 'parent', 'user'];

export interface PiketAkses {
  /** Boleh menulis jadwal harian & rotasi. */
  canSusun: boolean;
  /** Boleh mengembalikan rotasi ke nilai bawaan. */
  canReset: boolean;
}

export function piketAkses(ctx: RoleContext): PiketAkses {
  const values = userRoleValues(ctx);

  // Tanpa identitas = belum login; endpoint tulis tetap menolak (401), jadi
  // antarmuka tidak boleh memberi tombol Simpan.
  if (values.length === 0) return { canSusun: false, canReset: false };

  const akunPublik =
    hasExactRole(values, ...AKUN_PUBLIK) || hasRoleKeyword(values, 'wali santri');
  if (akunPublik) return { canSusun: false, canReset: false };

  return {
    canSusun: true,
    canReset: isStaffAdminValue(values) || isKepsekValue(values),
  };
}

export const PIKET_AKSES_PUBLIK_PESAN =
  'Jadwal piket hanya dapat disusun oleh pengurus / asatidzah.';
