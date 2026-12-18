import { useState, useEffect, useMemo, useCallback } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { useAuthorizedStaff } from './useAuthorizedStaff';
import { isStudentActive } from '@/utils/studentUtils';
import { getNfcUidVariants, matchNfcUids } from '@/services/nfcService';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import {
  getStudents,
  invalidateStudentCache,
  subscribeStudentCache,
  type CachedStudent,
} from '@/services/globalStudentCache';

// Re-export untuk kemudahan — file lain bisa import langsung dari sini
export { invalidateStudentCache, matchNfcUids, getNfcUidVariants };
export type { CachedStudent };
type Student = CachedStudent;
type StudentDetails = CachedStudent;

export const TEACHER_PREFIX_REGEX = /^(ustadzah|ustadzh|ustazah|ustadz|ustaz|ustad|ustz\.|ustz|ust\.|ust|ustah|ustd|kh|kyai|nyai|dr|drs|prof|syaikh|syekh)[\s\u00A0.]+/i;

// Gelar harus berupa token utuh (diawali batas kata) dan boleh berantai
// seperti "S.Pd.I". Tanpa batas kata, potongan "ma" di akhir "Nurrahma"
// ikut terhapus dan "S.Pd.I" menyisakan huruf "i" yang menempel ke nama,
// sehingga wali kelas akhwat tidak dikenali dan gelarnya jatuh ke "Ustadz".
export const DEGREE_REGEX = /\b(?:s\.[a-z]{1,4}(?:\.[a-z0-9]{1,4})*\.?|m\.[a-z]{1,4}(?:\.[a-z0-9]{1,4})*\.?|a\.md(?:\.[a-z]{1,4})*\.?|drs\.?|dra\.?|lc\.?|ph\.?d\.?|[a-z]{1,5}\.(?:pd|kom|md|pdi|ag|si|s|h|sos|t|hum|e|m|sn|ip|psi))\b/gi;
export const CLASS_SUFFIX_REGEX = /\b(?:x|xi|xii|vii|viii|ix|[1-9]|1[0-2])\s*[-/]?\s*(?:ips|mipa|ipa|[a-f])(?:\s*\d+)?\b/gi;

export const cleanTeacherName = (name?: string | null): string => {
  if (!name || typeof name !== 'string') return '';
  return name
    .toLowerCase()
    .replace(TEACHER_PREFIX_REGEX, '')
    .trim();
};

const isWordMatch = (w1: string, w2: string): boolean => {
  if (w1 === w2) return true;
  // Kesetaraan fonetik f/p dalam ejaan nama Indonesia (Apriza <-> Afriza, Sapitri <-> Safitri)
  if (w1.replace(/f/g, 'p') === w2.replace(/f/g, 'p')) return true;
  // Toleransi 1 karakter typo untuk kata panjang (>= 5 huruf) dengan panjang sama
  if (w1.length >= 5 && w1.length === w2.length) {
    let diff = 0;
    for (let i = 0; i < w1.length; i++) {
      if (w1[i] !== w2[i]) diff++;
      if (diff > 1) break;
    }
    if (diff <= 1) return true;
  }
  return false;
};

export const isSameTeacher = (name1?: string | null, name2?: string | null): boolean => {
  if (!name1 || !name2) return false;
  const n1 = cleanTeacherName(name1);
  const n2 = cleanTeacherName(name2);
  if (!n1 || !n2) return false;
  if (n1 === n2) return true;

  // Bersihkan gelar (S.Pd, S.M., S.Kom, Lc, dll), format kelas (XII IPS 2), dan tanda baca
  const clean1 = n1.replace(DEGREE_REGEX, '').replace(CLASS_SUFFIX_REGEX, '').replace(/[.,;:]/g, ' ').trim();
  const clean2 = n2.replace(DEGREE_REGEX, '').replace(CLASS_SUFFIX_REGEX, '').replace(/[.,;:]/g, ' ').trim();

  if (clean1 === clean2 && clean1.length > 0) return true;

  const words1 = clean1.split(/\s+/).filter(w => w.length > 1);
  const words2 = clean2.split(/\s+/).filter(w => w.length > 1);

  // Single word each: exact or 1-char typo match
  if (words1.length === 1 && words2.length === 1) {
    return isWordMatch(words1[0], words2[0]);
  }

  // One side is single word (nickname) vs multi-word: require exact word match
  // (length >= 4) so 1-char fuzzy match does not collide unrelated names
  // like "M Rivai" vs "Senandung Rinai" or "Miranda" vs "Hadi Wiranda".
  if (words1.length === 1) {
    return words1[0].length >= 4 && words2.some(w => words1[0] === w);
  }
  if (words2.length === 1) {
    return words2[0].length >= 4 && words1.some(w => words2[0] === w);
  }

  // Both multi-word: require at least 2 significant words to match
  // (prevents "Desi Sandra" matching "Desi Maulina" via shared first name)
  const significantWords1 = words1.filter(w => w.length > 3);
  const significantWords2 = words2.filter(w => w.length > 3);
  const sharedCount = significantWords1.filter(w1 => significantWords2.some(w2 => isWordMatch(w1, w2))).length;
  return sharedCount >= 2;
};

export const stripTeacherPrefix = (name: string): string => {
  if (!name) return '';
  return name
    .replace(TEACHER_PREFIX_REGEX, '')
    .trim();
};

export const resolveOfficialTeacherName = (
  rawName: string | null | undefined,
  authorizedStaffList: Array<{ name?: string; position?: string }> = []
): string => {
  if (!rawName || typeof rawName !== 'string') return '';
  const stripped = stripTeacherPrefix(rawName).trim();
  if (!stripped || stripped === '-' || stripped === 'Belum Ditentukan') return rawName.trim();
  const strippedLower = stripped.toLowerCase();

  // 1. Exact case-insensitive match
  const exactStaff = authorizedStaffList.find(
    s => s.name && stripTeacherPrefix(s.name).trim().toLowerCase() === strippedLower
  );
  if (exactStaff?.name) return stripTeacherPrefix(exactStaff.name).trim();

  // 2. Prioritize Guru Tahfizh / Musyrif via isSameTeacher
  const tahfizhStaff = authorizedStaffList.find(s => {
    if (!s.name) return false;
    const pos = (s.position || '').toLowerCase().trim();
    const isTahfizh = pos.includes('tahfizh') || pos.includes('tahfidz') || pos.includes('tahfiz') || pos.includes('musyrif');
    return isTahfizh && isSameTeacher(s.name, stripped);
  });
  if (tahfizhStaff?.name) return stripTeacherPrefix(tahfizhStaff.name).trim();

  // 3. Fallback to any matching staff
  const anyStaff = authorizedStaffList.find(s => s.name && isSameTeacher(s.name, stripped));
  if (anyStaff?.name) return stripTeacherPrefix(anyStaff.name).trim();

  return stripped;
};

export const formatTeacherNameForParent = (name: string, gender?: string): string => {
  if (!name) return '';
  const trimmed = name.trim();
  const cleanName = stripTeacherPrefix(trimmed);
  const g = String(gender || '').toLowerCase().trim();

  if (g === 'akhwat' || g === 'perempuan' || g === 'wanita' || g === 'p') {
    return `Ustadzah ${cleanName}`;
  }
  if (g === 'ikhwan' || g === 'laki-laki' || g === 'pria' || g === 'l') {
    return `Ustadz ${cleanName}`;
  }

  // Fallback: If gender is undefined, keep the original name prefix if present
  if (TEACHER_PREFIX_REGEX.test(trimmed)) {
    return trimmed;
  }
  return `Ustadz ${trimmed}`;
};

export const useStudentData = (options?: {
  includeInactive?: boolean;
  academicYear?: string;
  ignoreIsolation?: boolean;
}) => {
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const { toast } = useToast();
  const { authorizedStaffList } = useAuthorizedStaff();
  const canSeeTkta = useCanSeeTkta();

  const academicYearOption = options?.academicYear;
  const includeInactive = options?.includeInactive ?? false;

  // dbPath konsisten sebagai cache key
  const dbPath =
    !academicYearOption || academicYearOption === 'active'
      ? 'students'
      : `archives/${academicYearOption}/students`;

  const applyFilter = useCallback(
    (raw: CachedStudent[]): Student[] => {
      if (includeInactive) return raw;
      if (dbPath !== 'students') return raw; // arsip: tampilkan semua
      return raw.filter((s) => isStudentActive(s as any));
    },
    [includeInactive, dbPath]
  );

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getStudents({
        includeInactive,
        academicYear: academicYearOption || 'active',
      });
      setStudents(applyFilter(data));
      setError(null);
    } catch (error) {
      console.error('[useStudentData] Error fetching student data:', error);
      setError(error instanceof Error ? error.message : String(error));
      toast({
        title: 'Gagal memuat data santri',
        description:
          'Terjadi kesalahan saat mengambil data santri dari database.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  }, [toast, academicYearOption, includeInactive, applyFilter]);

  useEffect(() => {
    fetchStudents();

    // Subscribe ke update cache (misalnya setelah add/edit/delete santri dari halaman lain)
    const unsub = subscribeStudentCache(dbPath, (raw) => {
      setStudents(applyFilter(raw));
    });
    return unsub;
  }, [fetchStudents, dbPath, applyFilter]);

  const refetchStudents = useCallback(() => {
    // Paksa invalidate cache lalu fetch ulang
    invalidateStudentCache(academicYearOption || 'active');
    return fetchStudents();
  }, [fetchStudents, academicYearOption]);

  const studentDetailsMap = useMemo(() => {
    const map = new Map<string, StudentDetails>();
    students.forEach(s => {
      const details: StudentDetails = { ...s, lembaga: s.lembaga || s.tingkat };
      map.set(s.id, details);
      if (s.tingkat) {
        map.set(`${s.nama}___${s.tingkat}`, details);
      }
      if (!map.has(s.nama)) {
        map.set(s.nama, details);
      }
    });
    return map;
  }, [students]);

  // Map NFC UID → student untuk lookup cepat di seluruh halaman absen/halaqah/registrasi
  // Mendukung seluruh varian format (Hex BE/LE, Desimal USB reader, bertitik dua / tanpa titik dua)
  const nfcUidMap = useMemo(() => {
    const map = new Map<string, StudentDetails>();
    students.forEach(s => {
      if (!s.nfcUid || typeof s.nfcUid !== 'string' || !s.nfcUid.trim()) return;

      const details: StudentDetails = { ...s, lembaga: s.lembaga || s.tingkat };
      const variants = getNfcUidVariants(s.nfcUid);
      for (const v of variants) {
        map.set(v, details);
      }
    });
    return map;
  }, [students]);

  const allStudentsList = useMemo(() => {
    return students.map(s => ({
      id: s.id,
      nama: s.nama,
      id_santri: s.id_santri,
      nis: s.nis,
      nisn: s.nisn,
      nik: s.nik,
      kelas: s.kelas,
      tingkat: s.tingkat,
      namaHalaqah: s.namaHalaqah,
      guruHalaqah: s.guruHalaqah,
      dormitory: s.dormitory,
      points: s.points
    })).sort((a, b) => (a.nama || '').localeCompare(b.nama || ''));
  }, [students]);

  const institutions = useMemo(() => {
    const instSet = new Set<string>();
    students.forEach(s => {
      if (s.tingkat) {
        const t = String(s.tingkat).trim();
        if (t) {
          if (t === 'SMP') instSet.add('SMPITA');
          else if (t === 'SMA') instSet.add('SMAITA');
          else instSet.add(t);
        }
      }
    });
    const customSortOrder = ['TKTA', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'];
    const visibleSet = canSeeTkta ? instSet : new Set(Array.from(instSet).filter(t => t !== 'TKTA'));
    return Array.from(visibleSet).sort((a, b) => {
      const indexA = customSortOrder.indexOf(a);
      const indexB = customSortOrder.indexOf(b);
      if (indexA === -1 && indexB === -1) return a.localeCompare(b);
      if (indexA === -1) return 1;
      if (indexB === -1) return -1;
      return indexA - indexB;
    });
  }, [students, canSeeTkta]);

  const guruHalaqahOptions = useMemo(() => {
    if (!authorizedStaffList || authorizedStaffList.length === 0) return [];
    
    // Ambil HANYA dari authorizedStaffList dengan jabatan Guru Tahfizh / Musyrif
    const set = new Set<string>();
    authorizedStaffList.forEach(staff => {
      if (staff.name && staff.name.trim()) {
        const pos = (staff.position || '').toLowerCase().trim();
        // Filter khusus posisi Guru Tahfizh / Tahfidz / Musyrif
        if (pos.includes('tahfizh') || pos.includes('tahfidz') || pos.includes('tahfiz') || pos.includes('musyrif')) {
          set.add(stripTeacherPrefix(staff.name.trim()));
        }
      }
    });

    return Array.from(set).filter(Boolean).sort();
  }, [authorizedStaffList]);

  const dormitoryOptions = useMemo(() => {
    const knownDorms = ['Asrama Abu Bakar', 'Asrama Ali', 'Asrama Sa\'ad', 'Asrama Sa\'id', 'Asrama Umar', 'Asrama Ustman', 'Asrama Zaid'];
    const dormSet = new Set<string>();

    students.forEach(s => {
      const raw = String(s.dormitory || '').trim();
      if (!raw || raw.toLowerCase() === 'non asrama' || raw === '-') return;
      if (raw.toLowerCase() === 'asrama') return; // Abaikan generic 'Asrama'

      const key = raw.toLowerCase().replace(/^asrama[\s-]+/, '');
      const matchKnown = knownDorms.find(k => k.toLowerCase().replace(/^asrama[\s-]+/, '') === key);
      if (matchKnown) {
        dormSet.add(matchKnown);
      } else {
        const formatted = raw.toLowerCase().startsWith('asrama') 
          ? raw 
          : `Asrama ${raw.charAt(0).toUpperCase() + raw.slice(1)}`;
        dormSet.add(formatted);
      }
    });

    // Pastikan master 7 asrama selalu ada
    knownDorms.forEach(kd => dormSet.add(kd));

    // Urutkan alfabet
    const sorted = Array.from(dormSet).sort((a, b) => a.localeCompare(b));
    return sorted;
  }, [students]);

  const resolveTeacherName = useCallback(
    (rawName?: string | null) => resolveOfficialTeacherName(rawName, authorizedStaffList),
    [authorizedStaffList]
  );

  return { students, loading, error, studentDetailsMap, allStudentsList, nfcUidMap, institutions, guruHalaqahOptions, dormitoryOptions, refetchStudents, resolveTeacherName };
};