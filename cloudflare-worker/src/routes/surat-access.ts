/**
 * routes/surat-access.ts
 *
 * Penentuan hak akses arsip surat resmi di sisi Worker.
 *
 * Kenapa tidak cukup pakai `user.role` dari token: claim role Firebase custom
 * claim sering tertinggal (perubahan role di D1 tidak langsung masuk ke token
 * yang sudah terbit). Persis seperti `requireSupervisionWriteAccess` di
 * routes/supervision.ts, peran dibaca dari D1 dan hanya di-OR-kan dengan claim
 * token.
 *
 * Kenapa exact match: proyek ini pernah kena lubang `value.includes('tu')` —
 * role 'petugas_monitor' dianggap TU karena kata "pe-TU-gas" dan mendapat hak
 * tulis. Lihat salinan logikanya di sisi klien: src/lib/roleMatch.ts.
 */

import { Env } from '../types';
import type { DecodedToken } from '../auth';

export interface SuratRoleRow {
  role?: string | null;
  position?: string | null;
}

export interface SuratAkses {
  uid: string;
  email: string;
  /** Panitia / Admin / TU — membuat surat, mengunggah versi, mengirim ke Yayasan, menghapus. */
  canManage: boolean;
  /** Panitia + Pengurus Yayasan + Kepala Sekolah — membuka daftar dan mengunduh berkas. */
  canView: boolean;
  /** Hanya boleh melihat surat yang sudah dikirim ke Yayasan (read-only). */
  isViewerOnly: boolean;
  /** Nilai role terbaca dari D1/token, untuk pesan error yang berguna. */
  roles: string[];
}

export const norm = (value?: string | null): string => String(value ?? '').toLowerCase().trim();

export const hasExactRole = (values: string[], ...targets: string[]): boolean =>
  values.some(v => targets.includes(v));

export const hasRolePrefix = (values: string[], ...prefixes: string[]): boolean =>
  values.some(v => prefixes.some(p => v.startsWith(p)));

export const hasRoleKeyword = (values: string[], ...keywords: string[]): boolean =>
  values.some(v => keywords.some(k => v.includes(k)));

/** Admin / Super Admin / TU — panitia penuh. */
export const isStaffAdminValue = (values: string[]): boolean =>
  hasExactRole(
    values,
    'admin', 'super_admin', 'superadmin', 'tu', 'tata_usaha', 'tata usaha',
    'admin spmb', 'admin_spmb', 'panitia spmb', 'panitia_spmb', 'ketua panitia spmb'
  ) || hasRolePrefix(values, 'super_admin', 'superadmin');

/** Pengurus / Bendahara Yayasan. */
export const isYayasanValue = (values: string[]): boolean =>
  hasExactRole(values, 'pengurus_yayasan', 'pengurus yayasan', 'yayasan', 'bendahara yayasan') ||
  hasRoleKeyword(values, 'yayasan');

/** Kepala Sekolah (berbagai penulisan). */
export const isKepsekValue = (values: string[]): boolean =>
  hasExactRole(values, 'kepala_sekolah', 'kepala sekolah', 'kepsek') ||
  hasRoleKeyword(values, 'kepala_sekolah', 'kepala sekolah');

/** Super Admin saja — bukan Admin/TU. Salinan sisi Worker dari src/lib/roleMatch.ts. */
export const isSuperAdminValue = (values: string[]): boolean =>
  hasExactRole(values, 'super_admin', 'superadmin', 'super admin') ||
  hasRolePrefix(values, 'super_admin', 'superadmin');

/**
 * Pemegang keputusan resmi: Super Admin atau Kepala Sekolah.
 * Nama yang sama dipakai di klien (`src/lib/spmbAccess.ts`) supaya kedua sisi
 * mudah dibandingkan — gerbang UI dan gerbang Worker harus identik.
 */
export const isSuperAdminOrKepsekValue = (values: string[]): boolean =>
  isSuperAdminValue(values) || isKepsekValue(values);

/** Klasifikasi murni dari sekumpulan nilai peran — mudah diuji tanpa DB. */
export const klasifikasiAkses = (values: string[]): { canManage: boolean; canView: boolean } => {
  const canManage = isStaffAdminValue(values);
  return { canManage, canView: canManage || isYayasanValue(values) || isKepsekValue(values) };
};

/**
 * Baca peran user dari D1 (users + admin_users + authorized_staff), di-OR-kan
 * dengan claim `role` pada token.
 */
export async function ambilPeranSurat(
  env: Env,
  user: DecodedToken
): Promise<{ roles: string[]; canManage: boolean; canView: boolean }> {
  const email = (user.email || '').toLowerCase();
  const values = new Set<string>([norm(user.role)].filter(Boolean));

  const { results } = await env.DB.prepare(`
    SELECT role, position FROM users
    WHERE (uid = ? OR LOWER(email) = ?) AND is_active = 1
    UNION ALL
    SELECT role, position FROM admin_users WHERE LOWER(email) = ? AND is_active = 1
    UNION ALL
    SELECT role, position FROM authorized_staff WHERE LOWER(email) = ?
  `).bind(user.uid, email, email, email).all<SuratRoleRow>();

  for (const row of results || []) {
    const r = norm(row?.role);
    const p = norm(row?.position);
    if (r) values.add(r);
    if (p) values.add(p);
  }

  const list = Array.from(values);
  return { roles: list, ...klasifikasiAkses(list) };
}

/**
 * Gerbang utama. `null` = boleh lanjut; selain itu langsung return Response
 * error dari helper ini.
 */
export async function butuhAksesSurat(
  env: Env,
  user: DecodedToken | null | undefined,
  kebutuhan: 'view' | 'manage'
): Promise<{ ok: true; akses: SuratAkses } | { ok: false; message: string; status: number }> {
  if (!user?.uid) {
    return { ok: false, message: 'Unauthorized: Login diperlukan', status: 401 };
  }
  const { roles, canManage, canView } = await ambilPeranSurat(env, user);
  const akses: SuratAkses = {
    uid: user.uid,
    email: (user.email || '').toLowerCase(),
    canManage,
    canView,
    isViewerOnly: canView && !canManage,
    roles,
  };
  if (kebutuhan === 'manage' && !canManage) {
    return {
      ok: false,
      status: 403,
      message: canView
        ? 'Forbidden: peran ini hanya berhak membuka surat, tidak membuatnya'
        : 'Forbidden: hanya Admin / TU / Panitia SPMB yang dapat mengelola arsip surat',
    };
  }
  if (!canView) {
    return {
      ok: false,
      status: 403,
      message: 'Forbidden: arsip surat hanya untuk Panitia SPMB, Pengurus Yayasan, dan Kepala Sekolah',
    };
  }
  return { ok: true, akses };
}

/**
 * Gerbang unggah/ganti gambar tanda tangan + stempel: hanya Super Admin dan
 * Kepala Sekolah.
 *
 * Membaca gambar (GET) sengaja tetap pakai 'view': semua pihak yang boleh
 * mencetak Surat Keterangan butuh byte-nya, kalau tidak PDF mereka keluar
 * tanpa tanda tangan. Yang ditutup di sini adalah jalur penulisan.
 */
export async function butuhAksesTtdSurat(
  env: Env,
  user: DecodedToken | null | undefined
): Promise<{ ok: true; akses: SuratAkses } | { ok: false; message: string; status: number }> {
  const izin = await butuhAksesSurat(env, user, 'view');
  if (!izin.ok) return izin;
  if (!isSuperAdminOrKepsekValue(izin.akses.roles)) {
    return {
      ok: false,
      status: 403,
      message: 'Forbidden: gambar tanda tangan & stempel hanya dapat diubah oleh Super Admin atau Kepala Sekolah',
    };
  }
  return izin;
}
