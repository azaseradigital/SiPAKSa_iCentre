/**
 * lib/id-santri.ts
 * Generator & validator ID Santri sisi server.
 *
 * Format: [TAHUN_MASUK].[KODE_LEMBAGA].[NOMOR_URUT] — contoh: 26.02.072
 *
 * Kode lembaga: 01 SDITA · 02 SMPITA · 03 SMAITA · 04 MTA · 05 TKTA
 *
 * Logika di sini harus tetap identik dengan src/utils/idSantriGenerator.ts
 * di frontend agar ID yang dibuat server dan client tidak pernah bentrok.
 */

export const LEMBAGA_CODE_MAP: Record<string, string> = {
  SDITA: '01',
  SD: '01',
  SMPITA: '02',
  SMP: '02',
  SMAITA: '03',
  SMA: '03',
  MTA: '04',
  MANZHUMAH: '04',
  TKTA: '05',
  TK: '05',
};

/**
 * Tahun ajaran berjalan (tahun awal). Disamakan dengan default frontend
 * `generateNextIdSantri(student, list, currentAcademicYear = 2026)`.
 */
export const CURRENT_ACADEMIC_YEAR = 2026;

export interface IdSantriSource {
  tingkat?: string | null;
  kelas?: string | null;
  angkatan?: string | null;
  lembaga?: string | null;
  institution?: string | null;
}

/** Kode 2 digit lembaga resmi. */
export function getLembagaCode(tingkatOrInst: string | null | undefined = ''): string {
  const t = String(tingkatOrInst || '').toUpperCase().trim();
  if (t.includes('MTA') || t.includes('MANZHUMAH')) return '04';
  if (t.includes('SMA')) return '03';
  if (t.includes('SMP')) return '02';
  if (t.includes('TK')) return '05';
  if (t.includes('SD')) return '01';
  return '01';
}

/** Perkiraan 2 digit tahun masuk berdasarkan angkatan/tingkat + kelas. */
export function calculateTahunMasuk(
  student: IdSantriSource,
  currentAcademicYear: number = CURRENT_ACADEMIC_YEAR
): string {
  const angkatan = String(student.angkatan || '').trim();
  if (/^\d{4}$/.test(angkatan)) return angkatan.slice(-2);

  const instCode = getLembagaCode(
    student.tingkat || student.institution || student.lembaga || ''
  );

  const match = String(student.kelas || '').trim().match(/(\d+)/);
  const kelasNum = match ? parseInt(match[1], 10) : NaN;

  let tingkatKelas: number;
  let offset: number;
  if (instCode === '04') {
    tingkatKelas = Number.isNaN(kelasNum) ? 1 : kelasNum;   // MTA 1..6
    offset = 1;
  } else if (instCode === '03') {
    tingkatKelas = Number.isNaN(kelasNum) ? 10 : kelasNum;  // SMA kelas 10..12
    offset = 10;
  } else if (instCode === '02') {
    tingkatKelas = Number.isNaN(kelasNum) ? 7 : kelasNum;   // SMP kelas 7..9
    offset = 7;
  } else {
    tingkatKelas = !Number.isNaN(kelasNum) && kelasNum >= 1 && kelasNum <= 6 ? kelasNum : 1;
    offset = 1;                                             // SD kelas 1..6
  }

  return String(currentAcademicYear - (tingkatKelas - offset)).slice(-2);
}

/** Prefix ID Santri (tanpa nomor urut), termasuk titik pemisah: "26.02." */
export function buildIdSantriPrefix(
  student: IdSantriSource,
  currentAcademicYear: number = CURRENT_ACADEMIC_YEAR
): string {
  const instCode = getLembagaCode(
    student.tingkat || student.institution || student.lembaga || ''
  );
  return `${calculateTahunMasuk(student, currentAcademicYear)}.${instCode}.`;
}

/** Terima ID lama 4-digit dan ID baru 3-digit. */
export function isValidIdSantri(idSantri: string | null | undefined): boolean {
  if (!idSantri) return false;
  return /^\d{2}\.\d{2}\.\d{3,4}$/.test(String(idSantri).trim());
}

export function normalizeIdSantriFormat(idSantri?: string | null): string | undefined {
  const value = String(idSantri || '').trim();
  if (!value) return undefined;

  const match = value.match(/^(\d{2}\.\d{2}\.)(\d{4})$/);
  if (!match) return value;

  const sequence = Number(match[2]);
  return sequence >= 1 && sequence <= 999
    ? `${match[1]}${String(sequence).padStart(3, '0')}`
    : value;
}

/**
 * ID Santri kiriman Hijrah: hanya format YY.KK.NNN valid yang dipakai;
 * nilai lain (null/kosong/bukan format) dianggap belum terbit.
 */
export function idSantriDariHijrah(raw: unknown): string | null {
  const normalized = normalizeIdSantriFormat(raw == null ? '' : String(raw));
  return normalized && isValidIdSantri(normalized) ? normalized : null;
}

/**
 * Nomor urut tertinggi per prefix dari daftar ID yang sudah dipakai.
 * ID non-standar (mis. "2223.03.025") otomatis diabaikan.
 */
export function maxSequencesByPrefix(
  existingIds: Iterable<string | null | undefined>
): Map<string, number> {
  const maxMap = new Map<string, number>();
  for (const raw of existingIds) {
    const match = String(raw || '').trim().match(/^(\d{2}\.\d{2}\.)(\d{3,4})$/);
    if (!match) continue;
    const seq = parseInt(match[2], 10);
    if (Number.isNaN(seq)) continue;
    const current = maxMap.get(match[1]) ?? 0;
    if (seq > current) maxMap.set(match[1], seq);
  }
  return maxMap;
}

/**
 * ID Santri berikutnya untuk satu santri.
 * `maxMap` dimutasi agar santri berikutnya dalam batch yang sama tidak bentrok.
 */
export function nextIdSantriFromMaxMap(
  student: IdSantriSource,
  maxMap: Map<string, number>,
  currentAcademicYear: number = CURRENT_ACADEMIC_YEAR
): string {
  const prefix = buildIdSantriPrefix(student, currentAcademicYear);
  const nextSeq = (maxMap.get(prefix) ?? 0) + 1;
  maxMap.set(prefix, nextSeq);
  return `${prefix}${String(nextSeq).padStart(3, '0')}`;
}

/** ID Santri berikutnya untuk satu santri dari daftar ID yang sudah dipakai. */
export function generateNextIdSantri(
  student: IdSantriSource,
  existingIds: Iterable<string | null | undefined>,
  currentAcademicYear: number = CURRENT_ACADEMIC_YEAR
): string {
  return nextIdSantriFromMaxMap(student, maxSequencesByPrefix(existingIds), currentAcademicYear);
}
