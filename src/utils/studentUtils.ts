import { resolveStudentDormitory } from '@/services/asramaRosterData';

export function getStudentAngkatan(student: any): string {
  if (student.angkatan) {
    const raw = String(student.angkatan).trim();
    if (raw) {
      // Normalisasi format tahun ajaran "2027/2028" menjadi 4 digit tahun masuk "2027" (Opsi A)
      const slashMatch = raw.match(/^(\d{4})\/\d{4}$/);
      if (slashMatch) return slashMatch[1];
      return raw;
    }
  }

  const kelasStr = (student.kelas || '').trim().toUpperCase();
  if (!kelasStr) return 'Tidak Diketahui';

  let num: number | null = null;
  const romanMap: { [key: string]: number } = {
    'I': 1, 'II': 2, 'III': 3, 'IV': 4, 'V': 5, 'VI': 6,
    'VII': 7, 'VIII': 8, 'IX': 9, 'X': 10, 'XI': 11, 'XII': 12
  };

  const romanMatch = kelasStr.match(/^(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)\b/);
  if (romanMatch) {
    num = romanMap[romanMatch[1]];
  } else {
    const digitMatch = kelasStr.match(/(\d+)/);
    if (digitMatch) num = parseInt(digitMatch[1], 10);
  }

  if (num === null) return 'Tidak Diketahui';

  const currentYear = 2026;
  const tingkat = (student.tingkat || '').toUpperCase();

  if (tingkat.includes('MTA')) {
    // Di MTA kelas 1 s.d 6: angkatan = 9 - kelasNum (misal MTA 6 = angkatan 3, MTA 2 = angkatan 7, MTA 1 = angkatan 8)
    return String(Math.max(1, 9 - num));
  } else if (tingkat === 'SMPITA' || tingkat === 'SMP') {
    return String(currentYear - num + 7);
  } else if (tingkat === 'SMAITA' || tingkat === 'SMA') {
    return String(currentYear - num + 10);
  } else {
    if (num >= 7 && num <= 9) return String(currentYear - num + 7);
    if (num >= 10 && num <= 12) return String(currentYear - num + 10);
    return String(currentYear - num + 1);
  }
}

/**
 * Mengurutkan daftar angkatan secara numerik menurun (terbaru ke terlama).
 * Tahun kalender 4-digit (2027, 2026, 2025...) diletakkan di atas,
 * kemudian nomor angkatan MTA (7, 6, 5, 4, 3...).
 */
export function sortAngkatanList(list: string[]): string[] {
  return [...list].sort((a, b) => {
    const numA = parseInt(a, 10);
    const numB = parseInt(b, 10);
    const isYearA = !isNaN(numA) && numA >= 1000;
    const isYearB = !isNaN(numB) && numB >= 1000;

    if (isYearA && isYearB) return numB - numA;
    if (!isYearA && !isYearB && !isNaN(numA) && !isNaN(numB)) return numB - numA;
    if (isYearA && !isYearB) return -1;
    if (!isYearA && isYearB) return 1;
    return b.localeCompare(a);
  });
}

/**
 * Normalisasi nama asrama santri untuk pencocokan yang tahan terhadap variasi penulisan.
 * Contoh: "Asrama Sa'ad" -> "sa'ad", "Umar" -> "umar", "Asrama Umar" -> "umar".
 */
export function normalizeAsramaKey(val?: string | null): string {
  return (val || '').toLowerCase().trim().replace(/^asrama[\s-]+/, '');
}

/**
 * Mendapatkan teks display status asrama santri yang 100% cocok dengan data resmi di https://icentresmart.my.id/students
 */
export function getStudentDormitoryDisplay(student: any): string {
  if (!student) return 'Non Asrama';
  return resolveStudentDormitory(student, student.tingkat || student.lembaga);
}

/**
 * Memeriksa apakah santri terdaftar sebagai santri yang tinggal di asrama (mukim).
 */
export function isStudentBoarding(student: any): boolean {
  if (!student) return false;
  const dorm = getStudentDormitoryDisplay(student).toLowerCase();
  if (!dorm || dorm.includes('non') || dorm === '-') {
    return false;
  }
  return true;
}

/**
 * Memeriksa apakah santri berstatus aktif untuk tahun ajaran berjalan (TA 2026/2027).
 * Santri dianggap aktif jika:
 * - Tidak memiliki field status / isDeleted / isInactive (default: Aktif)
 * - Field status bernilai 'aktif' / 'Aktif' / 'AKTIF'
 * Santri TIDAK AKTIF jika:
 * - isDeleted === true atau isInactive === true
 * - status bernilai: 'lulus', 'alumni', 'non-aktif', 'non aktif', 'nonaktif', 'tidak aktif', 'keluar', 'pindah', 'drop out', 'do', 'mutasi'
 * - status bernilai: 'calon', 'calon santri', 'calon siswa', 'spmb', 'pendaftar', 'pending', 'menunggu'
 * - mutationStatus bernilai salah satu dari status tidak aktif / calon di atas
 * - kelas berisi kata 'calon' (misal: 'Calon', 'Calon SMP', 'Calon SD', 'Calon SMA', 'Calon MTA')
 * - angkatan / tahun ajaran santri melebihi tahun ajaran berjalan (misal: angkatan '2027/2028' atau > 2026, yang merupakan calon santri baru TA mendatang)
 */
export function isStudentActive(student: any, currentAcademicYear: number = 2026): boolean {
  if (!student || typeof student !== 'object') return false;
  if (student.isDeleted || student.isInactive) return false;
  
  // 1. Santri dengan kelas Calon bukan santri aktif
  if (student.kelas) {
    const k = String(student.kelas).toLowerCase().trim();
    if (k.includes('calon')) {
      return false;
    }
  }

  // 2. Cek status & mutationStatus
  const inactiveStatuses = [
    'non-aktif', 'non aktif', 'nonaktif', 
    'alumni', 'lulus', 
    'keluar', 'pindah', 'drop out', 'do', 'tidak aktif', 'mutasi',
    'calon', 'calon santri', 'calon siswa', 'spmb', 'pendaftar', 'pending', 'menunggu'
  ];

  if (student.status) {
    const st = String(student.status).toLowerCase().trim();
    if (inactiveStatuses.includes(st)) {
      return false;
    }
  }

  if (student.mutationStatus) {
    const mut = String(student.mutationStatus).toLowerCase().trim();
    if (inactiveStatuses.includes(mut)) {
      return false;
    }
  }

  // 3. Cek angkatan / tahun ajaran calon santri masa depan (misal: 2027/2028)
  // Santri yang masuk di tahun ajaran mendatang belum aktif di tahun ajaran berjalan (2026/2027)
  const angkatanStr = String(student.angkatan || '').trim();
  if (angkatanStr) {
    const match = angkatanStr.match(/^(\d{4})/);
    if (match) {
      const masukYear = parseInt(match[1], 10);
      if (masukYear > currentAcademicYear) {
        return false;
      }
    }
  }

  return true;
}
