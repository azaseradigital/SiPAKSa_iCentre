/**
 * memoAccess.ts
 *
 * Hak akses "Memo untuk Yayasan" (/memo-yayasan) — inbox baca-saja berisi memo
 * internal yang sudah ditandai "Kirim Yayasan" oleh Kepala Sekolah / Super Admin.
 *
 * Halaman pembuat memo (/memos) tetap dikunci KeuanganRoute untuk Kepsek & Super
 * Admin saja. Inbox ini sengaja hanya MEMBACA dan menyaring status
 * 'sent_to_foundation', sehingga yayasan tidak pernah menyentuh form memo.
 */

import {
  userRoleValues,
  isStaffAdminValue,
  isKepsekValue,
  isYayasanValue,
} from '@/lib/roleMatch';
import type { RoleContext } from '@/lib/roleMatch';

export const MEMO_INBOX_ROUTE = '/memo-yayasan';
export const MEMO_INBOX_LABEL = 'Memo untuk Yayasan';

export interface MemoInboxAccess {
  /** Boleh membuka /memo-yayasan dan melihat menunya */
  allowed: boolean;
  /** Murni penerima (Yayasan) — bukan panitia/pembuat memo */
  isRecipientOnly: boolean;
  label: string;
  roleHint: string;
}

const ROLE_HINT =
  'Inbox ini menampilkan memo yang sudah dikirim ke Yayasan. ' +
  'Pembuatan dan pengiriman memo dilakukan Kepala Sekolah / Super Admin di menu Surat Memo Internal.';

export const getMemoInboxAccess = (ctx: RoleContext): MemoInboxAccess => {
  const values = userRoleValues(ctx);
  const isPanitia = isStaffAdminValue(values) || isKepsekValue(values);
  const isYayasan = isYayasanValue(values);
  const allowed = isPanitia || isYayasan;

  return {
    allowed,
    isRecipientOnly: allowed && !isPanitia,
    label: MEMO_INBOX_LABEL,
    roleHint: ROLE_HINT,
  };
};
