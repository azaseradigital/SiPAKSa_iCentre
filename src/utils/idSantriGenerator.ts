/**
 * ID Santri Generator & Validator
 * Format: [TAHUN_MASUK].[KODE_LEMBAGA].[NOMOR_URUT]
 * Contoh: 24.01.001 (SDITA Masuk 2024 Nomor Urut 001)
 * 
 * Kode Lembaga Resmi:
 * 01: SDITA (SD Islam Tahfizh Al-Qur'an At-Tauhid)
 * 02: SMPITA (SMP Islam Tahfizh Al-Qur'an At-Tauhid)
 * 03: SMAITA (SMA Islam Tahfizh Al-Qur'an At-Tauhid)
 * 04: MTA (Manzhumah Takhoshush Al-Qur'an At-Tauhid)
 * 05: TKTA (TK Islam Tahfizh Al-Qur'an At-Tauhid)
 */

export const LEMBAGA_CODE_MAP: { [key: string]: string } = {
  'SDITA': '01',
  'SD': '01',
  'SMPITA': '02',
  'SMP': '02',
  'SMAITA': '03',
  'SMA': '03',
  'MTA': '04',
  'MANZHUMAH': '04',
  'TKTA': '05',
  'TK': '05'
};

export const CODE_TO_LEMBAGA_MAP: { [key: string]: string } = {
  '01': 'SDITA',
  '02': 'SMPITA',
  '03': 'SMAITA',
  '04': 'MTA',
  '05': 'TKTA'
};

/**
 * Mendapatkan kode 2-digit lembaga resmi
 */
export function getLembagaCode(tingkatOrInst: string = ''): string {
  const t = String(tingkatOrInst || '').toUpperCase().trim();
  if (t.includes('MTA') || t.includes('MANZHUMAH')) return '04';
  if (t.includes('SMA')) return '03';
  if (t.includes('SMP')) return '02';
  if (t.includes('TK')) return '05';
  if (t.includes('SD')) return '01';
  return '01'; // default
}

/**
 * Menghitung perkiraan 2 digit tahun masuk berdasarkan tingkat dan kelas
 */
export function calculateTahunMasuk(student: any, currentAcademicYear: number = 2026): string {
  if (student.angkatan && /^\d{4}$/.test(String(student.angkatan).trim())) {
    return String(student.angkatan).trim().slice(-2);
  }

  const k = String(student.kelas || '').trim().toUpperCase();
  const inst = getLembagaCode(student.tingkat || student.institution || student.lembaga || '');

  // MTA: MTA 1 s.d. MTA 6
  if (inst === '04') {
    const match = k.match(/(\d+)/);
    const mtaLevel = match ? parseInt(match[1], 10) : 1;
    return String(currentAcademicYear - mtaLevel + 1).slice(-2);
  }

  // SMAITA: Kelas 10, 11, 12
  if (inst === '03') {
    const match = k.match(/(\d+)/);
    const classNum = match ? parseInt(match[1], 10) : 10;
    return String(currentAcademicYear - (classNum - 10)).slice(-2);
  }

  // SMPITA: Kelas 7, 8, 9
  if (inst === '02') {
    const match = k.match(/(\d+)/);
    const classNum = match ? parseInt(match[1], 10) : 7;
    return String(currentAcademicYear - (classNum - 7)).slice(-2);
  }

  // SDITA: Kelas 1 s.d. 6
  const match = k.match(/(\d+)/);
  const classNum = match ? parseInt(match[1], 10) : 1;
  const validClassNum = (classNum >= 1 && classNum <= 6) ? classNum : 1;
  return String(currentAcademicYear - (validClassNum - 1)).slice(-2);
}

/**
 * Menghasilkan ID Santri berikutnya untuk santri baru / belum ber-ID
 */
export function generateNextIdSantri(
  student: any,
  existingStudentsList: any[],
  currentAcademicYear: number = 2026
): string {
  const instCode = getLembagaCode(student.tingkat || student.institution || student.lembaga || '');
  const tahunMasuk = calculateTahunMasuk(student, currentAcademicYear);
  const prefix = `${tahunMasuk}.${instCode}`;

  let maxSequence = 0;

  existingStudentsList.forEach(s => {
    if (!s) return;
    const existingId = String(s.id_santri || s.nis || '').trim();
    if (existingId.startsWith(prefix + '.')) {
      const parts = existingId.split('.');
      if (parts.length === 3 && /^\d{3,4}$/.test(parts[2])) {
        const seq = parseInt(parts[2], 10);
        if (!isNaN(seq) && seq > maxSequence) {
          maxSequence = seq;
        }
      }
    }
  });

  const nextSeq = String(maxSequence + 1).padStart(3, '0');
  return `${prefix}.${nextSeq}`;
}

/**
 * Terima ID lama 4-digit dan ID baru 3-digit.
 */
export function isValidIdSantri(idSantri: string): boolean {
  if (!idSantri) return false;
  return /^\d{2}\.\d{2}\.\d{3,4}$/.test(idSantri.trim());
}

export function normalizeIdSantriFormat(idSantri?: string | null): string | undefined {
  const value = String(idSantri || '').trim();
  const match = value.match(/^(\d{2}\.\d{2}\.)(\d{4})$/);
  if (!match) return value || undefined;

  const sequence = Number(match[2]);
  return sequence >= 1 && sequence <= 999
    ? `${match[1]}${String(sequence).padStart(3, '0')}`
    : value;
}

/**
 * Mengurai ID Santri menjadi informasi terstruktur
 */
export function parseIdSantri(idSantri: string) {
  if (!isValidIdSantri(idSantri)) return null;
  const [tahun, lembagaCode, seq] = idSantri.trim().split('.');
  return {
    tahunMasuk: `20${tahun}`,
    kodeLembaga: lembagaCode,
    namaLembaga: CODE_TO_LEMBAGA_MAP[lembagaCode] || 'Tidak Diketahui',
    nomorUrut: parseInt(seq, 10),
    formattedSequence: seq
  };
}
