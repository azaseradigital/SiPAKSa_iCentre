/**
 * Aturan kapan penyimpanan santri diblokir atau cukup dikonfirmasi.
 *
 * Dua baris dengan NIK sama belum tentu salah: santri SD yang mendaftar SMP
 * tahun depan memang punya baris "Calon" tersendiri. Karena itu:
 *   - blokir hanya jika NIK/NIS/NISN yang DIUBAH di form bentrok dengan santri Aktif lain
 *   - bentrok dengan baris Calon/arsip cukup dikonfirmasi
 */
import type { DuplicateCheckResult, DuplicateMatch } from '../hooks/useDuplicateCheck.ts';

export interface DuplicateIdentifierChanges {
  nik: boolean;
  nis: boolean;
  nisn: boolean;
}

const IDENTIFIER_FIELD: Partial<Record<DuplicateMatch['type'], keyof DuplicateIdentifierChanges>> = {
  nik_only: 'nik',
  name_nik: 'nik',
  nisn_only: 'nisn',
  name_nisn: 'nisn',
  nis_only: 'nis',
  name_nis: 'nis',
};

export function isActiveStudentRecord(status?: string | number): boolean {
  const s = String(status || '').toLowerCase().trim();
  return s === 'aktif' || s === 'active' || s === '';
}

export interface DuplicateSaveDecision {
  blockingMatch: DuplicateMatch | null;
  confirmMatch: DuplicateMatch | null;
}

export function decideDuplicateSave(
  result: DuplicateCheckResult,
  changes: { identifiersChanged: DuplicateIdentifierChanges; identityChanged: boolean }
): DuplicateSaveDecision {
  const blockingMatch = result.matches.find((m) => {
    if (m.severity !== 'critical') return false;
    const field = IDENTIFIER_FIELD[m.type];
    return Boolean(
      field &&
      changes.identifiersChanged[field] &&
      isActiveStudentRecord(m.matchedStudent.status)
    );
  }) ?? null;

  if (blockingMatch) return { blockingMatch, confirmMatch: null };

  const confirmMatch = changes.identityChanged
    ? result.matches.find((m) => m.severity === 'warning')
      ?? result.matches.find((m) => m.severity === 'critical')
      ?? null
    : null;

  return { blockingMatch: null, confirmMatch };
}
