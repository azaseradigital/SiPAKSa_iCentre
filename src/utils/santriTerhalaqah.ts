import { isStudentActive } from './studentUtils';

/**
 * Satu definisi resmi "santri terhalaqah" yang dipakai seluruh kartu ringkasan.
 * Nilai guru/nama halaqah yang dianggap kosong atau bukan kelompok nyata tidak
 * dihitung sebagai halaqah.
 */
const NILAI_HALAQAH_PLACEHOLDER = new Set([
  '-',
  'belum terplot',
  'belum ditentukan',
  'belum ada',
  'umum',
]);

export function isNilaiHalaqahValid(value?: string | null): boolean {
  if (typeof value !== 'string') return false;
  const normalized = value.trim().toLowerCase();
  return normalized !== '' && !NILAI_HALAQAH_PLACEHOLDER.has(normalized);
}

export function kunciHalaqahSantri(student: any): string {
  if (!student || typeof student !== 'object') return '';
  const guru = typeof student.guruHalaqah === 'string' ? student.guruHalaqah.trim() : '';
  if (isNilaiHalaqahValid(guru)) return guru;
  const nama = typeof student.namaHalaqah === 'string' ? student.namaHalaqah.trim() : '';
  if (isNilaiHalaqahValid(nama)) return nama;
  return '';
}

export function punyaHalaqah(student: any): boolean {
  return kunciHalaqahSantri(student) !== '';
}

const POLA_KODE_HALAQAH = /^(SD|SM|SA|MT)\s+(HQ[A-Z]?)[\s-]*(\d+)$/i;

/**
 * Format baku kode halaqah: "<PREFIX> <HQA|HQI|HQ>-<3 digit>" (mis. SD HQA-006,
 * SM HQI-003, SA HQA-001, MT HQ-001). Nilai lain dikembalikan apa adanya.
 */
export function normalisasiNamaHalaqah(value?: string | null): string {
  if (typeof value !== 'string') return '';
  const trimmed = value.trim();
  if (!trimmed) return '';
  const match = trimmed.match(POLA_KODE_HALAQAH);
  if (!match) return trimmed;
  return `${match[1].toUpperCase()} ${match[2].toUpperCase()}-${match[3].padStart(3, '0')}`;
}

export function isSantriTerhalaqah(student: any, currentAcademicYear: number = 2026): boolean {
  return isStudentActive(student, currentAcademicYear) && punyaHalaqah(student);
}

export function kunciIdentitasSantri(student: any, fallbackIndex: number = 0): string {
  const nisn = String(student?.nisn ?? student?.NISN ?? '').replace(/\D/g, '');
  if (nisn) return `nisn:${nisn}`;
  const nik = String(student?.nik ?? student?.NIK ?? '').replace(/\D/g, '');
  if (nik) return `nik:${nik}`;
  const id = String(student?.id ?? student?.id_santri ?? '').trim();
  if (id) return `id:${id}`;
  return `idx:${fallbackIndex}`;
}

export interface StatistikSantriTerhalaqah {
  aktif: number;
  terhalaqah: number;
  belumTerhalaqah: number;
}

/**
 * Menghitung santri aktif unik (satu identitas = satu santri) beserta berapa
 * yang sudah punya halaqah. Baris kembar ber-NISN/NIK sama tidak menggandakan angka.
 */
export function hitungStatistikSantri(
  students: any[],
  currentAcademicYear: number = 2026
): StatistikSantriTerhalaqah {
  const perIdentitas = new Map<string, boolean>();

  (Array.isArray(students) ? students : []).forEach((student, index) => {
    if (!isStudentActive(student, currentAcademicYear)) return;
    const kunci = kunciIdentitasSantri(student, index);
    const sudah = perIdentitas.get(kunci) ?? false;
    perIdentitas.set(kunci, sudah || punyaHalaqah(student));
  });

  let terhalaqah = 0;
  perIdentitas.forEach((punya) => {
    if (punya) terhalaqah++;
  });

  return {
    aktif: perIdentitas.size,
    terhalaqah,
    belumTerhalaqah: perIdentitas.size - terhalaqah,
  };
}
