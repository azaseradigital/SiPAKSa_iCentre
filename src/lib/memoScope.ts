/**
 * memoScope.ts — pembatasan "tiap lembaga hanya bisa melihat memo-nya sendiri".
 *
 * Aturan (deterministik, dibaca bersama kode di bawah):
 *  - Admin / Super Admin / TU  → melihat semua memo lintas lembaga (they manage
 *    seluruh surat-menyurat internal).
 *  - Yayasan (penerima memo)   → melihat semua memo, karena tiap lembaga mengirim
 *    memo kepadanya lewat inbox /memo-yayasan.
 *  - Kepala Sekolah / staf lain yang punya lembaga → HANYA memo lembaganya.
 *  - Akun tanpa informasi lembaga (kolom institution kosong dan bukan admin) →
 *    tidak dibatasi, supaya akses orang yang sudah jalan tidak tiba-tiba tertutup.
 *
 * Memo lama yang belum punya field `institution` dianggap milik MTA
 * (LEGACY_MEMO_INSTITUTION), sesuai kop yang selama ini dipakai.
 */

import {
  userRoleValues,
  isStaffAdminValue,
  isYayasanValue,
  type RoleContext,
} from '@/lib/roleMatch';
import {
  normalizeInstitutionCodes,
  getMemoInstitutionCode,
  type MemoInstitutionCode,
} from '@/config/memoLetterhead';

export interface MemoScopeContext extends RoleContext {
  institution?: string | string[] | null;
  assignedLembaga?: string | string[] | null;
}

export interface MemoScope {
  /** Lembaga milik akun ini (hasil penguraian, unik) */
  codes: MemoInstitutionCode[];
  /** Admin/TU/Yayasan — tidak disaring per lembaga */
  unrestricted: boolean;
  /** Ada tidaknya informasi lembaga pada akun */
  resolved: boolean;
  /** Teks penjelas untuk dipasang di halaman */
  label: string;
}

export const getMemoScope = (ctx: MemoScopeContext): MemoScope => {
  const values = userRoleValues(ctx);
  const unrestricted = isStaffAdminValue(values) || isYayasanValue(values);
  const codes = [
    ...new Set([
      ...normalizeInstitutionCodes(ctx.institution),
      ...normalizeInstitutionCodes(ctx.assignedLembaga),
    ]),
  ];

  let label: string;
  if (unrestricted) {
    label = isYayasanValue(values)
      ? 'Yayasan melihat seluruh memo yang dikirim lembaga.'
      : 'Admin/TU melihat memo seluruh lembaga.';
  } else if (codes.length === 0) {
    label = 'Lembaga akun belum terisi — semua memo ditampilkan.';
  } else {
    label = `Hanya memo lembaga ${codes.join(' · ')} yang tampil.`;
  }

  return { codes, unrestricted, resolved: codes.length > 0, label };
};

/** Bolehkah memo ini dilihat/dibuka oleh scope tersebut? */
export const canViewMemo = (
  memo: { institution?: string | null } | null | undefined,
  scope: MemoScope
): boolean => {
  if (!memo) return false;
  if (scope.unrestricted || !scope.resolved) return true;
  return scope.codes.includes(getMemoInstitutionCode(memo));
};

/** Filter daftar memo sesuai scope akun yang sedang masuk. */
export const filterMemosByScope = <T extends { institution?: string | null }>(
  memos: T[],
  scope: MemoScope
): T[] => memos.filter(m => canViewMemo(m, scope));
