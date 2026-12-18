/**
 * useDuplicateCheck - Hook deteksi duplikat santri secara real-time
 *
 * LOGIKA UTAMA:
 * ─────────────────────────────────────────────────────────────────
 * 1. NIK / NISN / NIS sama → PASTI duplikat (critical), tanpa perlu cek nama
 * 2. Nama sama → BELUM TENTU duplikat. Baru dikonfirmasi jika JUGA ada:
 *      a. NIK sama          → confirmed_duplicate (critical)
 *      b. NISN sama         → confirmed_duplicate (critical)
 *      c. NIS sama          → confirmed_duplicate (critical)
 *      d. Nama ayah sama    → confirmed_duplicate (critical)
 *      e. Nomor HP ortu sama → confirmed_duplicate (critical)
 *      f. Tanggal lahir sama → confirmed_duplicate (warning tinggi)
 *      g. Tidak ada data identitas sama pun → 'possible_same_name' (info saja)
 * ─────────────────────────────────────────────────────────────────
 *
 * Severity:
 *   'critical' → bentrok dengan santri Aktif lain, blok/peringatkan keras
 *   'warning'  → perlu dikonfirmasi user (termasuk bentrok dengan baris
 *                Calon/arsip: misalnya santri SD yang mendaftar SMP tahun
 *                depan memang punya baris "Calon" dengan NIK yang sama)
 *   'info'     → nama sama tapi identitas beda, aman dilanjutkan
 */

import { useMemo } from 'react';

export interface StudentRecord {
  id: string;
  nama?: string | number;
  nis?: string | number;
  nisn?: string | number;
  nik?: string | number;
  kelas?: string | number;
  tingkat?: string | number;
  status?: string | number;
  namaAyah?: string | number;
  namaIbu?: string | number;
  hpOrtu?: string | number;
  tanggalLahir?: string | number;
  angkatan?: string | number;
}

export type DuplicateMatchType =
  | 'nik_only'          // NIK sama (tanpa nama sama) → critical
  | 'nisn_only'         // NISN sama (tanpa nama sama) → critical
  | 'nis_only'          // NIS sama (tanpa nama sama) → critical
  | 'name_nik'          // Nama + NIK sama → confirmed duplicate
  | 'name_nisn'         // Nama + NISN sama → confirmed duplicate
  | 'name_nis'          // Nama + NIS sama → confirmed duplicate
  | 'name_parent'       // Nama + nama ayah/ibu sama → confirmed duplicate
  | 'name_phone'        // Nama + HP ortu sama → confirmed duplicate
  | 'name_birthdate'    // Nama + tanggal lahir sama → likely duplicate
  | 'name_only';        // Nama sama tapi identitas beda → mungkin orang berbeda

export interface DuplicateMatch {
  type: DuplicateMatchType;
  reason: string;           // Penjelasan singkat kenapa ini duplikat
  matchedStudent: StudentRecord;
  severity: 'critical' | 'warning' | 'info';
}

export interface DuplicateCheckResult {
  hasDuplicate: boolean;        // true jika ada match apapun
  isConfirmedDuplicate: boolean; // true jika critical/warning match
  hasActiveDuplicate: boolean;  // true jika matched student masih aktif
  matches: DuplicateMatch[];
  summary: string;
}

// ─── Helpers ───────────────────────────────────────────────────────────────

function norm(str?: string | null | number): string {
  return String(str ?? '').toLowerCase().trim().replace(/\s+/g, ' ');
}

function normId(str?: string | null | number): string {
  // Untuk NIS/NISN/NIK: hilangkan semua non-angka, lowercase
  // Pakai String() karena Firebase RTDB kadang menyimpan angka, bukan string
  return String(str ?? '').replace(/\D/g, '').toLowerCase().trim();
}

function normPhone(str?: string | null | number): string {
  // Normalkan nomor HP: hilangkan +62, 0, spasi, strip, kurung
  // Pakai String() karena Firebase RTDB kadang menyimpan angka, bukan string
  return String(str ?? '').replace(/[\s\-().+]/g, '').replace(/^62/, '0').replace(/^0+/, '0');
}

function hasValue(v?: string | number | null): boolean {
  if (v === null || v === undefined) return false;
  return String(v).trim().length > 0;
}

function isActiveStatus(status?: string | number): boolean {
  const s = String(status || '').toLowerCase();
  return s === 'aktif' || s === 'active' || s === '';
}

// ─── Core Logic ────────────────────────────────────────────────────────────

export function checkDuplicate(
  candidate: {
    nama?: string;
    nis?: string;
    nisn?: string;
    nik?: string;
    namaAyah?: string;
    namaIbu?: string;
    hpOrtu?: string;
    tanggalLahir?: string;
  },
  allStudents: StudentRecord[],
  excludeId?: string
): DuplicateCheckResult {
  const matches: DuplicateMatch[] = [];

  const cNama        = norm(candidate.nama);
  const cNis         = normId(candidate.nis);
  const cNisn        = normId(candidate.nisn);
  const cNik         = normId(candidate.nik);
  const cNamaAyah    = norm(candidate.namaAyah);
  const cNamaIbu     = norm(candidate.namaIbu);
  const cHp          = normPhone(candidate.hpOrtu);
  const cTglLahir    = norm(candidate.tanggalLahir);

  const hasAnyIdentifier = hasValue(candidate.nis) || hasValue(candidate.nisn) || hasValue(candidate.nik);
  const hasAnyInput = hasValue(candidate.nama) || hasAnyIdentifier;

  if (!hasAnyInput) {
    return { hasDuplicate: false, isConfirmedDuplicate: false, hasActiveDuplicate: false, matches: [], summary: '' };
  }

  // Minimum: nama minimal 3 karakter atau ada identifier
  if (cNama.length < 3 && !hasAnyIdentifier) {
    return { hasDuplicate: false, isConfirmedDuplicate: false, hasActiveDuplicate: false, matches: [], summary: '' };
  }

  for (const s of allStudents) {
    if (excludeId && s.id === excludeId) continue;

    const sNama     = norm(s.nama);
    const sNis      = normId(s.nis);
    const sNisn     = normId(s.nisn);
    const sNik      = normId(s.nik);
    const sNamaAyah = norm(s.namaAyah);
    const sNamaIbu  = norm(s.namaIbu);
    const sHp       = normPhone(s.hpOrtu);
    const sTgl      = norm(s.tanggalLahir);

    const namaMatch = cNama.length >= 3 && sNama.length >= 3 && cNama === sNama;

    // ── KASUS 1: Identifier sama (tanpa perlu nama sama) ─────────────────
    if (cNik && sNik && cNik === sNik) {
      matches.push({
        type: namaMatch ? 'name_nik' : 'nik_only',
        reason: namaMatch
          ? `Nama "${s.nama}" + NIK sama → Pasti orang yang sama`
          : `NIK sama: ${s.nik} (nama berbeda: "${s.nama}") → Kemungkinan salah input NIK`,
        matchedStudent: s,
        severity: isActiveStatus(s.status) ? 'critical' : 'warning',
      });
      continue;
    }

    if (cNisn && sNisn && cNisn === sNisn) {
      matches.push({
        type: namaMatch ? 'name_nisn' : 'nisn_only',
        reason: namaMatch
          ? `Nama "${s.nama}" + NISN sama → Pasti orang yang sama`
          : `NISN sama: ${s.nisn} (nama berbeda: "${s.nama}") → Kemungkinan salah input NISN`,
        matchedStudent: s,
        severity: isActiveStatus(s.status) ? 'critical' : 'warning',
      });
      continue;
    }

    if (cNis && sNis && cNis === sNis) {
      matches.push({
        type: namaMatch ? 'name_nis' : 'nis_only',
        reason: namaMatch
          ? `Nama "${s.nama}" + NIS sama → Pasti orang yang sama`
          : `NIS sama: ${s.nis} (nama berbeda: "${s.nama}") → Kemungkinan salah input NIS`,
        matchedStudent: s,
        severity: isActiveStatus(s.status) ? 'critical' : 'warning',
      });
      continue;
    }

    // ── KASUS 2: Nama sama → cek identitas tambahan ────────────────────
    if (!namaMatch) continue; // nama beda, tidak perlu lanjut

    // Nama sama, cek konfirmasi dari identitas lain
    let confirmedBy: DuplicateMatchType | null = null;
    let confirmReason = '';

    if (cNamaAyah && sNamaAyah && cNamaAyah === sNamaAyah && cNamaAyah.length > 3) {
      confirmedBy = 'name_parent';
      confirmReason = `nama ayah sama: "${s.namaAyah}"`;
    } else if (cNamaIbu && sNamaIbu && cNamaIbu === sNamaIbu && cNamaIbu.length > 3) {
      confirmedBy = 'name_parent';
      confirmReason = `nama ibu sama: "${s.namaIbu}"`;
    } else if (cHp && sHp && cHp === sHp && cHp.length > 6) {
      confirmedBy = 'name_phone';
      confirmReason = `HP ortu sama: ${s.hpOrtu}`;
    } else if (cTglLahir && sTgl && cTglLahir === sTgl) {
      confirmedBy = 'name_birthdate';
      confirmReason = `tanggal lahir sama: ${s.tanggalLahir}`;
    }

    if (confirmedBy) {
      // Ada bukti tambahan → confirmed duplicate
      matches.push({
        type: confirmedBy,
        reason: `Nama "${s.nama}" sama + ${confirmReason} → Sangat mungkin orang yang sama`,
        matchedStudent: s,
        severity: (confirmedBy === 'name_birthdate' || !isActiveStatus(s.status)) ? 'warning' : 'critical',
      });
    } else {
      // Nama sama tapi tidak ada identitas yang cocok → mungkin orang berbeda
      const identityNote = (hasValue(s.nis) || hasValue(s.nisn) || hasValue(s.nik))
        ? `NIK/NIS/NISN-nya berbeda`
        : `tidak ada data identitas untuk dibandingkan`;

      matches.push({
        type: 'name_only',
        reason: `Nama "${s.nama}" sama, tapi ${identityNote} → Mungkin orang berbeda (cek manual)`,
        matchedStudent: s,
        severity: 'info',
      });
    }
  }

  const criticalOrWarning = matches.filter(m => m.severity === 'critical' || m.severity === 'warning');
  const isConfirmedDuplicate = criticalOrWarning.length > 0;
  const hasDuplicate = matches.length > 0;
  const hasActiveDuplicate = matches.some(m => isActiveStatus(m.matchedStudent.status));

  // ── Ringkasan teks ──────────────────────────────────────────────────────
  let summary = '';
  if (matches.length > 0) {
    const critical = matches.filter(m => m.severity === 'critical');
    const warning  = matches.filter(m => m.severity === 'warning');
    const info     = matches.filter(m => m.severity === 'info');

    if (critical.length > 0) {
      summary = `🚫 Duplikat terkonfirmasi (${critical.length} data): ${critical[0].reason}`;
    } else if (warning.length > 0) {
      summary = `⚠️ Kemungkinan duplikat (${warning.length} data): ${warning[0].reason}`;
    } else if (info.length > 0) {
      summary = `ℹ️ Nama sama, tapi identitas berbeda — kemungkinan orang yang berbeda`;
    }
  }

  return { hasDuplicate, isConfirmedDuplicate, hasActiveDuplicate, matches, summary };
}

// ─── React Hook ────────────────────────────────────────────────────────────

export function useDuplicateCheck(
  candidate: {
    nama?: string;
    nis?: string;
    nisn?: string;
    nik?: string;
    namaAyah?: string;
    namaIbu?: string;
    hpOrtu?: string;
    tanggalLahir?: string;
  } | null,
  allStudents: StudentRecord[],
  excludeId?: string
): DuplicateCheckResult {
  return useMemo(() => {
    if (!candidate) {
      return { hasDuplicate: false, isConfirmedDuplicate: false, hasActiveDuplicate: false, matches: [], summary: '' };
    }
    return checkDuplicate(candidate, allStudents, excludeId);
  }, [
    candidate?.nama,
    candidate?.nis,
    candidate?.nisn,
    candidate?.nik,
    candidate?.namaAyah,
    candidate?.namaIbu,
    candidate?.hpOrtu,
    candidate?.tanggalLahir,
    allStudents,
    excludeId,
  ]);
}
