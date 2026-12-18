/**
 * suratAccess.ts
 *
 * Hak akses arsip surat resmi (/surat-yayasan) — satu sumber kebenaran untuk
 * sidebar, guard route, dan isi halaman.
 *
 * Pola mengikuti memoAccess.ts (/memo-yayasan): penerima (Pengurus Yayasan) dan
 * pengawas (Kepala Sekolah) hanya membaca surat yang sudah dikirim; panitia
 * (Admin / Super Admin / TU) mengelola — membuat, mengunggah versi bertanda
 * tangan, mengirim, menarik kembali, menghapus.
 *
 * Catatan: aturan ini ALSO ditegakkan di Worker (cloudflare-worker/src/routes/
 * surat-access.ts). Hak akses tidak boleh bergantung pada UI saja.
 */

import {
  userRoleValues,
  isStaffAdminValue,
  isKepsekValue,
  isYayasanValue,
} from '@/lib/roleMatch';
import type { RoleContext } from '@/lib/roleMatch';

export const SURAT_INBOX_ROUTE = '/surat-yayasan';
/** Label untuk penerima — surat masuk yang harus mereka baca. */
export const SURAT_INBOX_LABEL = 'Surat untuk Yayasan';
/** Label untuk panitia — mereka yang membuat & mengirim surat. */
export const SURAT_ARSIP_LABEL = 'Arsip Surat Resmi';

export interface SuratInboxAccess {
  /** Boleh membuka halaman & menampilannya di sidebar. */
  allowed: boolean;
  /** Boleh membuat / mengirim / mengunggah versi / menghapus. */
  canManage: boolean;
  /** Murni penerima — tidak ada tombol tulis sama sekali. */
  isRecipientOnly: boolean;
  label: string;
  roleHint: string;
}

const HINT_PANITIA =
  'Buat surat, arsipkan PDF-nya, lalu kirim ke Yayasan. Setelah surat ditandatangani ' +
  'dan distempel, unggah versi bertanda tangannya agar Yayasan selalu membuka berkas terbaru.';

const HINT_PENERIMA =
  'Inbox ini berisi surat resmi yang dikirim panitia. Berkas hanya bisa dibuka dan diunduh, ' +
  'tidak dapat diubah. Pembuatan surat dilakukan Panitia SPMB / TU di halaman Arsip Surat Resmi.';

export const getSuratInboxAccess = (ctx: RoleContext): SuratInboxAccess => {
  const values = userRoleValues(ctx);
  const canManage = isStaffAdminValue(values);
  const isYayasan = isYayasanValue(values);
  const isKepsek = isKepsekValue(values);
  const allowed = canManage || isYayasan || isKepsek;

  return {
    allowed,
    canManage,
    isRecipientOnly: allowed && !canManage,
    label: canManage ? SURAT_ARSIP_LABEL : SURAT_INBOX_LABEL,
    roleHint: canManage ? HINT_PANITIA : HINT_PENERIMA,
  };
};
