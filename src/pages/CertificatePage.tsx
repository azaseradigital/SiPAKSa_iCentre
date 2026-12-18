import React, { useState, useEffect, useMemo } from 'react';
import { jsPDF } from 'jspdf';
import { sesiUjianApi } from '@/services/sipaksaApi';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData, stripTeacherPrefix, isSameTeacher } from '@/hooks/useStudentData';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { getSessionRataRata, getExaminerName } from './HasilUjianPage';
import { resolveEffectiveCurriculumClass } from '@/config/curriculumData';
import { TAHFIZH_PREDIKAT_THRESHOLDS } from '@/utils/tahfizhPredikat';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { 
  Award, 
  FileText, 
  Settings, 
  ArrowLeft, 
  Download, 
  Layers, 
  User, 
  Calendar, 
  Sliders, 
  Trophy, 
  Search, 
  RefreshCw, 
  Sparkles, 
  Info,
  ChevronRight,
  BookOpen
} from 'lucide-react';

// Include jsPDF in window for the legacy script
if (typeof window !== 'undefined') {
  (window as any).jspdf = { jsPDF };
}

interface SesiUjian {
  id: string;
  juz: number;
  santri_id: string;
  santri_name: string;
  tipe_ujian: string;
  marhalah?: string;
  paket?: number;
  generated_at: string;
  locked_at: string;
  selesai_at: string;
  status: 'aktif' | 'selesai';
  soal: any[];
  total_skor?: number;
  rata_rata?: number; // Final score
  keterangan?: 'lulus' | 'tidak_lulus';
  examiner_name?: string; // or get from auth/users
  deleted?: boolean;
}

interface Student {
  id: string;
  nama: string;
  kelas: string;
  tingkat: string;
  gender: string;
  guruHalaqah?: string;
  jumlah_hafalan?: number | string;
  totalHafalan?: number;
}

// Fallback target kurikulum based on class
const getKurikulumTarget = (kelas: string): number => {
  const cleanClass = (kelas || '').trim().toLowerCase();
  const num = parseInt(cleanClass) || 0;
  
  if (cleanClass.includes('sdita') || (num >= 1 && num <= 6)) {
    if (num === 1 || num === 2) return 1;
    if (num === 3 || num === 4) return 2;
    return 3;
  }
  if (cleanClass.includes('smpita') || (num >= 7 && num <= 9)) {
    return 4;
  }
  return 5; // SMAITA / MTA / default
};

const getClassesByLembaga = (lembaga: string): string[] => {
  if (lembaga === 'SDITA') {
    return Array.from({ length: 6 }, (_, i) => i + 1).flatMap(num => 
      ['A', 'B', 'C', 'D'].map(char => `${num}${char}`)
    );
  }
  if (lembaga === 'SMPITA') {
    return Array.from({ length: 3 }, (_, i) => i + 7).flatMap(num => 
      ['A', 'B', 'C', 'D'].map(char => `${num}${char}`)
    );
  }
  if (lembaga === 'SMAITA') {
    return Array.from({ length: 3 }, (_, i) => i + 10).flatMap(num => 
      ['A', 'B', 'C', 'D'].map(char => `${num}${char}`)
    );
  }
  if (lembaga === 'MTA') {
    return ['MTA 1', 'MTA 2', 'MTA 3', 'MTA 4'];
  }
  return [];
};

const CertificatePage: React.FC = () => {
  const { currentUser, role, roles = [], position = '', positions = [] } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  
  // Akses Sertifikat Kustom diberikan kepada: Super Admin, Admin, dan TU (Tata Usaha)
  const canAccessCustomCert = useMemo(() => {
    const r = (role || '').toLowerCase();
    const p = (position || '').toLowerCase();
    const rList = (roles || []).map(x => (x || '').toLowerCase());
    const pList = (positions || []).map(x => (x || '').toLowerCase());

    const isSuperAdmin = r === 'super_admin' || p.includes('super admin') || rList.includes('super_admin');
    const isAdmin = r === 'admin' || p === 'admin' || rList.includes('admin');
    const isTU = 
      r === 'tu' || 
      p.includes('tu') || 
      p.includes('tata usaha') || 
      rList.some(x => x === 'tu' || x.includes('tata_usaha')) || 
      pList.some(x => x.includes('tu') || x.includes('tata usaha'));

    return isSuperAdmin || isAdmin || isTU;
  }, [role, position, roles, positions]);

  // Navigation View State: 'hub' | 'auto' | 'custom'
  const [view, setView] = useState<'hub' | 'auto' | 'custom'>('hub');
  
  // Auto tab view state: 'keikutsertaan' | 'juara'
  const [autoTab, setAutoTab] = useState<'keikutsertaan' | 'juara'>('keikutsertaan');

  const { students: studentList, loading: studentLoading } = useStudentData();
  const { authorizedStaffList } = useAuthorizedStaff();
  const [loading, setLoading] = useState(true);
  const [sessions, setSessions] = useState<SesiUjian[]>([]);

  const students = useMemo(() => {
    const map: Record<string, Student> = {};
    studentList.forEach(s => {
      map[s.id] = {
        ...s,
        gender: s.jenisKelamin || '',
        jumlah_hafalan: s.totalHafalan || 0
      };
    });
    return map;
  }, [studentList]);
  
  // Script loaded status
  const [scriptsLoaded, setScriptsLoaded] = useState(false);

  // ==================== AUTO TAB 1 (KEIKUTSERTAAN) FILTERS ====================
  const [certType, setCertType] = useState('ujian_akhir');
  const [lembagaFilter, setLembagaFilter] = useState('');
  const [periodeFilter, setPeriodeFilter] = useState('');
  const [guruFilter, setGuruFilter] = useState('');
  const [studentFilter, setStudentFilter] = useState('');
  const [templateSelect, setTemplateSelect] = useState('professional-blue-white');

  // ==================== AUTO TAB 2 (JUARA) FILTERS ====================
  const [juaraType, setJuaraType] = useState('juara_pts1');
  const [lembagaJuaraFilter, setLembagaJuaraFilter] = useState('SDITA');
  const [kelasJuaraFilter, setKelasJuaraFilter] = useState('');
  const [guruJuaraFilter, setGuruJuaraFilter] = useState('');
  const [periodeJuaraFilter, setPeriodeJuaraFilter] = useState('');
  const [templateJuaraSelect, setTemplateJuaraSelect] = useState('elegant-gold-frame');

  // ==================== CUSTOM MANUAL FORM FIELDS ====================
  const [customName, setCustomName] = useState('');
  const [customClass, setCustomClass] = useState('');
  const [customScore, setCustomScore] = useState<number>(90);
  const [customDate, setCustomDate] = useState(new Date().toISOString().split('T')[0]);
  const [customGuru, setCustomGuru] = useState('');
  const [customExaminer, setCustomExaminer] = useState('');
  const [customLembaga, setCustomLembaga] = useState('SDITA');
  const [customCertType, setCustomCertType] = useState('kenaikan_juz');
  const [customTotalJuz, setCustomTotalJuz] = useState<number>(5);
  const [customJuzDiuji, setCustomJuzDiuji] = useState<number>(1);
  const [customRank, setCustomRank] = useState<number>(1);
  const [customJuaraType, setCustomJuaraType] = useState('none');
  const [customTemplateSelect, setCustomTemplateSelect] = useState('professional-blue-white');

  // Load static scripts inside /public/cetak/
  useEffect(() => {
    const loadScript = (src: string, globalCheckKey?: string) => {
      if (globalCheckKey && (window as any)[globalCheckKey]) {
        return Promise.resolve();
      }
      const existing = document.querySelector(`script[src^="${src}"]`);
      if (existing && (!globalCheckKey || (window as any)[globalCheckKey])) {
        return Promise.resolve();
      }
      if (existing) {
        existing.remove();
      }

      return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `${src}?v=${Date.now()}`;
        script.onload = resolve;
        script.onerror = reject;
        document.body.appendChild(script);
      });
    };

    const initScripts = async () => {
      try {
        await loadScript('/cetak/template-manager.js', 'TemplateManager');
        await loadScript('/cetak/certificate-templates.js', 'CertificateGenerator');
        setScriptsLoaded(true);
      } catch (err) {
        console.error('Failed to load legacy certificate scripts', err);
      }
    };

    initScripts();
  }, []);

  // Fetch data (Exam Sessions) — prioritaskan Worker API Cloudflare D1
  useEffect(() => {
    const loadSessions = async () => {
      setLoading(true);
      try {
        const rows = await sesiUjianApi.list({ limit: 5000, status: 'selesai' });
        const sesData: SesiUjian[] = (rows as any[]).map((r: any) => ({
          id: r.id,
          ...r,
          locked_at: r.locked_at || r.generated_at || '',
          status: r.status || 'selesai',
          soal: typeof r.soal === 'string' ? JSON.parse(r.soal || '[]') : (r.soal || [])
        }));
        sesData.sort((a: any, b: any) =>
          new Date(b.selesai_at || b.generated_at).getTime() -
          new Date(a.selesai_at || a.generated_at).getTime()
        );
        setSessions(sesData);
      } catch (err) {
        console.error('[CertificatePage] sesi ujian fetch error:', err);
        setSessions([]);
      } finally {
        setLoading(false);
      }
    };

    loadSessions();
  }, []);

  // Get list of unique Guru Halaqah (Source EXCLUSIVELY from authorizedStaffList with Guru Tahfizh position)
  const guruList = useMemo(() => {
    if (!authorizedStaffList || authorizedStaffList.length === 0) return [];
    
    const set = new Set<string>();
    (authorizedStaffList || []).forEach(staff => {
      if (staff.name && staff.name.trim()) {
        const pos = (staff.position || '').toLowerCase().trim();
        if (pos.includes('tahfizh') || pos.includes('tahfidz') || pos.includes('tahfiz') || pos.includes('musyrif')) {
          set.add(stripTeacherPrefix(staff.name.trim()));
        }
      }
    });

    return Array.from(set).filter(Boolean).sort();
  }, [authorizedStaffList]);
  
  // Filtered students based on Cascade filters (Lembaga & Guru) for Tab 1 dropdown
  const filteredStudentsForDropdown = Object.values(students).filter(s => {
    if (lembagaFilter && s.tingkat !== lembagaFilter) return false;
    if (guruFilter && !isSameTeacher(s.guruHalaqah || '', guruFilter)) return false;
    return true;
  }).sort((a, b) => a.nama.localeCompare(b.nama));

  // Dynamic classes for Tab 2 (Juara) Cascade filters
  const availableClassesForJuara = getClassesByLembaga(lembagaJuaraFilter);

  // Dynamic cascade filtering for Guru Halaqah based on selected Lembaga and Class in Juara Tab
  const getFilteredGuruListForJuara = () => {
    return guruList;
  };

  // Get Badge metadata based on certificate type
  const getBadgeConfig = (type: string) => {
    const lower = (type || '').toLowerCase();
    if (lower.includes('akhir_program') || lower.includes('ujian_akhir') || lower === 'akhir') {
      return { label: 'UJIAN AKHIR', bg: 'bg-red-500 text-white border-red-600' };
    }
    if (lower.includes('pts') || lower.includes('tengah')) {
      return { label: 'PTS', bg: 'bg-blue-500 text-white border-blue-600' };
    }
    if (lower.includes('pas') || lower.includes('akhir_semester')) {
      return { label: 'PAS', bg: 'bg-purple-500 text-white border-purple-600' };
    }
    if (lower.includes('juara_umum')) {
      return { label: 'JUARA UMUM', bg: 'bg-amber-600 text-white border-amber-700 animate-pulse' };
    }
    if (lower.includes('juara')) {
      return { label: 'JUARA', bg: 'bg-amber-500 text-white border-amber-600' };
    }
    if (lower.includes('marhalah')) {
      let label = 'MARHALAH';
      if (lower.includes('marhalah i') && !lower.includes('marhalah ii') && !lower.includes('marhalah iii') && !lower.includes('marhalah iv') && !lower.includes('marhalah v') && !lower.includes('marhalah vi')) label = 'MARHALAH I';
      else if (lower.includes('marhalah ii') && !lower.includes('marhalah iii')) label = 'MARHALAH II';
      else if (lower.includes('marhalah iii')) label = 'MARHALAH III';
      else if (lower.includes('marhalah iv')) label = 'MARHALAH IV';
      else if (lower.includes('marhalah v') && !lower.includes('marhalah vi')) label = 'MARHALAH V';
      else if (lower.includes('marhalah vi')) label = 'MARHALAH VI';
      return { label, bg: 'bg-indigo-500 text-white border-indigo-600' };
    }
    if (lower.includes('kenaikan') || lower.includes('juz') || lower.includes('pekanan')) {
      return { label: 'KENAIKAN JUZ', bg: 'bg-emerald-500 text-white border-emerald-600' };
    }
    return { label: 'KENAIKAN JUZ', bg: 'bg-emerald-500 text-white border-emerald-600' };
  };

  // ==================== RESULTS COMPUTATION ====================

  // 1. Tab 1: Keikutsertaan Results
  const getKeikutsertaanList = () => {
    const filteredSessions = sessions.filter(ses => {
      const student = students[ses.santri_id];
      const examType = (ses.tipe_ujian || '').toLowerCase();
      const marhalahVal = (ses.marhalah || '').toLowerCase();
      const fullExamStr = `${examType} ${marhalahVal}`;
      const score = getSessionRataRata(ses);

      // Ujian Pekanan TIDAK ADA sertifikat
      if (examType.includes('pekanan')) return false;

      // Certificate is ONLY earned for PASSED exams (score >= 75 and status/keterangan !== 'tidak_lulus')
      if (score < 75 || ses.keterangan === 'tidak_lulus') return false;

      // Filter by Certificate Type
      if (certType) {
        if (certType === 'ijazah_tahfizh') {
          if (!examType.includes('akhir') && !examType.includes('kenaikan juz')) return false;
        } else if (certType === 'prestasi') {
          if (score < 86) return false; // KKM Kriteria Prestasi
        } else if (certType === 'semester') {
          if (!examType.includes('pts')) return false;
        } else if (certType === 'akhir_semester') {
          if (!examType.includes('pas')) return false;
        } else if (certType === 'ujian_akhir') {
          if (!examType.includes('akhir')) return false;
        } else if (certType === 'kenaikan_juz') {
          if ((!examType.includes('kenaikan') && !examType.includes('juz')) || fullExamStr.includes('marhalah')) return false;
        } else if (certType === 'marhalah') {
          if (!fullExamStr.includes('marhalah')) return false;
        }
      }

      // Filter by Lembaga
      if (lembagaFilter && student?.tingkat !== lembagaFilter) return false;
      
      // Filter by Guru
      if (guruFilter && !isSameTeacher(student?.guruHalaqah || '', guruFilter)) return false;
      
      // Filter by Student
      if (studentFilter && ses.santri_id !== studentFilter) return false;
      
      // Filter by Periode (Month Picker: "YYYY-MM")
      if (periodeFilter) {
        const date = new Date(ses.selesai_at || ses.generated_at);
        const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (yearMonth !== periodeFilter) return false;
      }

      return true;
    });

    if (certType === 'ijazah_tahfizh') {
      // Group sessions by studentId for Ijazah Tahfizh
      const grouped: Record<string, typeof filteredSessions> = {};
      filteredSessions.forEach(ses => {
        if (!grouped[ses.santri_id]) grouped[ses.santri_id] = [];
        grouped[ses.santri_id].push(ses);
      });

      return Object.entries(grouped).map(([studentId, sSessions]) => {
        const student = students[studentId] || {} as Student;
        
        // Sort sessions by Juz
        const sortedSessions = [...sSessions].sort((a, b) => a.juz - b.juz);
        
        // Collect unique Juz list
        const uniqueJuzs = Array.from(new Set(sortedSessions.map(s => s.juz))).sort((a, b) => a - b);
        const juzString = uniqueJuzs.join(', ');
        
        // Calculate average score of all these sessions using getSessionRataRata
        const totalScore = sSessions.reduce((sum, s) => sum + getSessionRataRata(s), 0);
        const avgScore = sSessions.length > 0 ? totalScore / sSessions.length : 0;
        
        // Use latest/most relevant date and examiner
        const latestSession = sortedSessions[sortedSessions.length - 1];

        return {
          id: latestSession.id,
          studentId: studentId,
          studentName: latestSession.santri_name || student.nama,
          studentClass: student.kelas || 'Unknown',
          studentLembaga: student.tingkat || 'SMPITA',
          guruHalaqah: student.guruHalaqah || '-',
          score: Math.round(avgScore * 10) / 10,
          juz: juzString,
          examCategory: latestSession.tipe_ujian || 'Ujian',
          date: latestSession.selesai_at || latestSession.generated_at,
          examiner: getExaminerName(latestSession, student),
          originalType: latestSession.tipe_ujian,
          totalJuz: uniqueJuzs.length
        };
      });
    }

    // For individual exam certificates (Kenaikan Juz, PTS, PAS, Ujian Akhir, Marhalah, Prestasi):
    // Display each exam session directly as its own certificate item with exact score and examiner!
    return filteredSessions.map(ses => {
      const student = students[ses.santri_id] || {} as Student;
      const score = getSessionRataRata(ses);
      const examiner = getExaminerName(ses, student);

      const examCategory = ses.marhalah
        ? `Ujian Marhalah (${ses.marhalah})`
        : ((ses.tipe_ujian === 'Pekanan' || !ses.tipe_ujian) ? 'Ujian Kenaikan Juz' : ses.tipe_ujian);

      return {
        id: ses.id,
        studentId: ses.santri_id,
        studentName: ses.santri_name || student.nama,
        studentClass: student.kelas || 'Unknown',
        studentLembaga: student.tingkat || 'SMPITA',
        guruHalaqah: student.guruHalaqah || '-',
        score: Math.round(score * 100) / 100,
        juz: ses.juz,
        examCategory: examCategory,
        marhalah: ses.marhalah || '',
        date: ses.selesai_at || ses.generated_at,
        examiner: examiner,
        originalType: ses.tipe_ujian || ses.marhalah,
        totalJuz: 1
      };
    });
  };

  // 2. Tab 2: Juara Results
  const getJuaraList = () => {
    if (!juaraType) return [];

    const isUmum = juaraType === 'juara_umum';
    const targetCategory = isUmum ? 'Akhir' : juaraType.replace('juara_', '').toUpperCase().replace('PTS', 'PTS ').replace('PAS', 'PAS ');
    
    // Group all non-deleted completed sessions in period
    let relevantSessions = sessions.filter(ses => {
      const typeLower = (ses.tipe_ujian || '').toLowerCase();
      
      // Match category
      if (isUmum) {
        if (!typeLower.includes('akhir')) return false;
      } else {
        if (!typeLower.includes(targetCategory.toLowerCase())) return false;
      }

      // Match period
      if (periodeJuaraFilter) {
        const date = new Date(ses.selesai_at || ses.generated_at);
        const yearMonth = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
        if (yearMonth !== periodeJuaraFilter) return false;
      }

      return true;
    });

    // Group sessions by student_id
    const studentGroup: Record<string, typeof relevantSessions> = {};
    relevantSessions.forEach(ses => {
      if (!ses.santri_id) return;
      if (!studentGroup[ses.santri_id]) {
        studentGroup[ses.santri_id] = [];
      }
      studentGroup[ses.santri_id].push(ses);
    });

    // For each student, compute statistics and target achievement
    const rankedStudents: any[] = [];
    Object.entries(studentGroup).forEach(([studentId, studentSessions]) => {
      const student = students[studentId];
      if (!student) return;

      // Filter by Lembaga
      if (lembagaJuaraFilter && student.tingkat !== lembagaJuaraFilter) return;
      // Filter by Class
      if (kelasJuaraFilter && student.kelas !== kelasJuaraFilter) return;
      // Filter by Guru
      if (guruJuaraFilter && !isSameTeacher(student.guruHalaqah || '', guruJuaraFilter)) return;

      // For Juara Umum: only akhir class (6, 9, 12)
      if (isUmum) {
        const clsNumber = student.kelas || '';
        const isAkhirClass = clsNumber.startsWith('6') || clsNumber.startsWith('9') || clsNumber.startsWith('12');
        if (!isAkhirClass) return;
      }

      // KKM is 86. Collect unique juz passed with score >= 86
      const passingSessions = studentSessions.filter(s => getSessionRataRata(s) >= 86);
      
      // Calculate target juz (mendukung santri pindahan)
      const { kelasEfektif } = resolveEffectiveCurriculumClass(student, undefined, student.tingkat);
      const targetJuz = getKurikulumTarget(kelasEfektif || student.kelas);
      const totalJuzPassed = Array.from(new Set(passingSessions.map(s => s.juz))).length;
      
      // Kriteria Juara 1: HARUS tercapai target kurikulum (juz lulus >= target)
      const isTargetAchieved = totalJuzPassed >= targetJuz;
      if (!isTargetAchieved) return;

      // Calculate average score of passing sessions
      const totalPassingScore = passingSessions.reduce((acc, s) => acc + getSessionRataRata(s), 0);
      const avgScore = passingSessions.length > 0 ? Math.round((totalPassingScore / passingSessions.length) * 100) / 100 : 0;

       rankedStudents.push({
        studentId,
        studentName: student.nama,
        studentClass: student.kelas,
        studentLembaga: student.tingkat,
        guruHalaqah: student.guruHalaqah || '-',
        avgScore,
        totalJuz: totalJuzPassed,
        passingSessions,
        targetJuz,
        totalHafalan: Number(student.totalHafalan || 0)
      });
    });

    // Group ranked students by grouping key (Class for per_kelas, Lembaga for juara_umum)
    const groupKey = isUmum ? 'studentLembaga' : 'studentClass';
    const groupedRank: Record<string, typeof rankedStudents> = {};

    rankedStudents.forEach(item => {
      const key = item[groupKey] || 'Unknown';
      if (!groupedRank[key]) {
        groupedRank[key] = [];
      }
      groupedRank[key].push(item);
    });

    // Rank top 3 in each group
    const finalJuaraList: any[] = [];
    Object.entries(groupedRank).forEach(([groupName, list]) => {
      // Sort: Average Score DESC, then Juz Passed count DESC, then Total Hafalan DESC
      list.sort((a, b) => {
        if (b.avgScore !== a.avgScore) {
          return b.avgScore - a.avgScore;
        }
        if (b.totalJuz !== a.totalJuz) {
          return b.totalJuz - a.totalJuz;
        }
        return (b.totalHafalan || 0) - (a.totalHafalan || 0);
      });

      // Top 3 only
      const top3 = list.slice(0, 3);
      top3.forEach((item, index) => {
        finalJuaraList.push({
          ...item,
          peringkat: index + 1,
          groupName,
          juaraType: isUmum ? 'umum_jenjang' : 'per_kelas',
          badgeText: `JUARA ${index + 1}`,
          examCategory: targetCategory,
          semester: targetCategory.includes('2') ? '2' : '1',
          date: relevantSessions[0]?.selesai_at || relevantSessions[0]?.generated_at || new Date().toISOString().split('T')[0]
        });
      });
    });

    return finalJuaraList;
  };

  const loadedCertificates = autoTab === 'keikutsertaan' ? getKeikutsertaanList() : getJuaraList();

  // ==================== SINGLE & BATCH DOWNLOAD GENERATION ====================

  const getMappedType = (originalType: string, customTypeOverride?: string) => {
    let mappedType = 'kenaikan_juz';
    const typeLower = (customTypeOverride || originalType || '').toLowerCase();
    
    if (typeLower.includes('ijazah')) mappedType = 'ijazah_tahfizh';
    else if (typeLower.includes('marhalah')) mappedType = 'marhalah';
    else if (typeLower.includes('pts') || typeLower.includes('tengah')) mappedType = 'tengah_semester';
    else if (typeLower.includes('pas') || typeLower.includes('akhir_semester')) mappedType = 'akhir_semester';
    else if (typeLower.includes('akhir')) mappedType = 'ujian_akhir';
    else if (typeLower.includes('pekanan') || typeLower.includes('kenaikan') || typeLower.includes('juz')) mappedType = 'kenaikan_juz';
    else if (typeLower.includes('prestasi')) mappedType = 'prestasi';
    
    return mappedType;
  };

  const buildCertDataObject = (item: any) => {
    const isJuaraItem = item.peringkat !== undefined;
    const student = students[item.studentId] || {} as Student;
    
    let mappedType = isJuaraItem ? 'prestasi_custom' : getMappedType(item.examCategory, item.originalType);
    
    return {
      type: mappedType,
      studentName: item.studentName,
      studentClass: item.studentClass,
      score: item.score || item.avgScore || 0,
      date: item.date,
      examiner: stripTeacherPrefix(item.examiner || 'Penguji'),
      guru_halaqah: stripTeacherPrefix(item.guruHalaqah || '-'),
      lembaga: item.studentLembaga,
      juz: item.juz || item.totalJuz || 30,
      examCategory: item.examCategory,
      semester: item.semester || (item.examCategory && item.examCategory.includes('2') ? '2' : '1'),
      template: autoTab === 'keikutsertaan' ? templateSelect : templateJuaraSelect,
      jumlahHafalan: student.jumlah_hafalan || item.totalJuz || '0',
      peringkat: item.peringkat,
      juaraType: item.juaraType,
      totalJuz: item.totalJuz || 0,
      halaqah: stripTeacherPrefix(item.guruHalaqah || '-'),
      data: {
        lembaga: item.studentLembaga,
        jumlah_hafalan: student.jumlah_hafalan || item.totalJuz || '0',
        guru_halaqah: stripTeacherPrefix(item.guruHalaqah || '-'),
        student_guru_halaqah: stripTeacherPrefix(item.guruHalaqah || '-')
      }
    };
  };

  // 1. Single Download
  const handleSingleDownload = async (item: any) => {
    if (!scriptsLoaded) {
      toast({ title: 'Template sertifikat masih dimuat', description: 'Mohon tunggu sesaat.' });
      return;
    }

    try {
      const certData = buildCertDataObject(item);
      const generator = new (window as any).CertificateGenerator();
      await generator.generateCertificate(certData);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal mencetak sertifikat PDF', variant: 'destructive' });
    }
  };

  // 2. Batch Download (Download Semua PDF)
  const handleBatchDownload = async () => {
    if (!scriptsLoaded) {
      toast({ title: 'Template sertifikat masih dimuat', description: 'Mohon tunggu sesaat.' });
      return;
    }

    if (loadedCertificates.length === 0) {
      toast({ title: 'Tidak ada sertifikat untuk diunduh', variant: 'destructive' });
      return;
    }

    const confirmed = await confirm({
      title: `Download ${loadedCertificates.length} sertifikat sekaligus?`,
      description: 'File akan disatukan menjadi 1 PDF multi-halaman.',
      confirmLabel: 'Download',
    });
    if (!confirmed) return;

    try {
      const certsData = loadedCertificates.map(item => buildCertDataObject(item));
      const generator = new (window as any).CertificateGenerator();
      
      const timestamp = new Date().getTime();
      const filename = `Sertifikat_Masal_${autoTab.toUpperCase()}_${timestamp}.pdf`;
      
      await generator.generateMultipleCertificates(certsData, filename);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal melakukan batch download PDF', variant: 'destructive' });
    }
  };

  // ==================== CUSTOM MANUAL GENERATION ====================

  const handleCustomGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scriptsLoaded) {
      toast({ title: 'Template sertifikat masih dimuat', description: 'Mohon tunggu sesaat.' });
      return;
    }

    if (!customName || !customClass) {
      toast({ title: 'Nama Santri dan Kelas wajib diisi', variant: 'destructive' });
      return;
    }

    try {
      let mappedType = customJuaraType !== 'none' ? 'prestasi_custom' : getMappedType('', customCertType);
      
      const certData = {
        type: mappedType,
        studentName: customName,
        studentClass: customClass,
        score: customScore,
        date: customDate,
        examiner: stripTeacherPrefix(customExaminer || customGuru || 'Penguji'),
        guru_halaqah: stripTeacherPrefix(customGuru || '-'),
        lembaga: customLembaga,
        juz: customCertType === 'kenaikan_juz' ? customJuzDiuji : customTotalJuz,
        examCategory: customCertType === 'kenaikan_juz' ? 'Kenaikan Juz' : customCertType.toUpperCase().replace('PTS', 'PTS ').replace('PAS', 'PAS '),
        semester: customCertType.includes('2') ? '2' : '1',
        template: customTemplateSelect,
        jumlahHafalan: customTotalJuz.toString(),
        peringkat: customRank,
        juaraType: customJuaraType,
        totalJuz: customTotalJuz,
        halaqah: stripTeacherPrefix(customGuru || '-'),
        data: {
          lembaga: customLembaga,
          jumlah_hafalan: customTotalJuz.toString(),
          guru_halaqah: stripTeacherPrefix(customGuru || '-'),
          student_guru_halaqah: stripTeacherPrefix(customGuru || '-')
        }
      };

      const generator = new (window as any).CertificateGenerator();
      await generator.generateCertificate(certData);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal generate sertifikat custom', variant: 'destructive' });
    }
  };

  // Render Loading State
  if ((loading || studentLoading) && Object.keys(students).length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-950 flex flex-col justify-center items-center p-6">
        <div className="relative">
          <div className="w-16 h-16 border-4 border-emerald-200 border-t-emerald-600 rounded-full animate-spin"></div>
          <Sparkles className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-emerald-600 w-6 h-6 animate-pulse" />
        </div>
        <p className="mt-4 text-slate-600 dark:text-slate-400 font-semibold text-lg animate-pulse">Menghubungkan ke Database RTDB...</p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0f1117] text-slate-900 dark:text-slate-100 font-sans relative pb-20">
      
      {/* ============================== VIEW 1: HUB LANDING PAGE ============================== */}
      {view === 'hub' && (
        <div className="p-4 md:p-8 space-y-8 max-w-6xl mx-auto animate-in fade-in duration-300">
          
          {/* Header Banner */}
          <div className="relative overflow-hidden rounded-[2.5rem] bg-gradient-to-br from-emerald-600 to-teal-700 dark:from-emerald-950 dark:to-teal-900 p-8 md:p-12 text-white shadow-xl flex flex-col items-center justify-center text-center">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-white/10 via-transparent to-transparent opacity-60"></div>
            <div className="relative z-10 space-y-4 max-w-2xl">
              <div className="inline-flex p-3 bg-white/10 rounded-2xl backdrop-blur-md mb-2 shadow-inner">
                <Award className="w-12 h-12 text-yellow-300" />
              </div>
              <h1 className="text-3xl md:text-5xl font-black tracking-tight leading-none">
                PUSAT DOKUMEN & SERTIFIKAT
              </h1>
              <p className="text-sm md:text-base font-bold text-emerald-100 uppercase tracking-widest">
                Sistem Informasi Pengujian & Laporan Tahfizh Al-Qur'an (SIPELTA)
              </p>
              <div className="w-24 h-1 bg-yellow-300 mx-auto rounded-full mt-4"></div>
              <p className="text-xs md:text-sm text-white/80 max-w-lg mx-auto leading-relaxed pt-2">
                Kelola pencetakan sertifikat santri secara profesional baik otomatis berbasis database maupun kustom secara fleksibel.
              </p>
            </div>
          </div>

          {/* Cards Hub Selection Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8 pt-4">
            
            {/* Card 1: Automatic Certificate */}
            <div 
              onClick={() => setView('auto')}
              className="group cursor-pointer bg-white dark:bg-slate-900 rounded-[2rem] p-8 border border-slate-100 dark:border-white/5 shadow-md hover:shadow-2xl hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-10 group-hover:scale-125 transition-all duration-500">
                <Sparkles className="w-48 h-48 text-emerald-600" />
              </div>
              
              <div className="space-y-6 relative z-10">
                <div className="w-14 h-14 bg-emerald-100 dark:bg-emerald-500/10 rounded-2xl flex items-center justify-center text-emerald-600 shadow-inner group-hover:rotate-6 transition-transform">
                  <Trophy className="w-7 h-7" />
                </div>
                <div className="space-y-2">
                  <div className="inline-flex px-3 py-1 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-emerald-200/30">
                    Sistem Otomatis
                  </div>
                  <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 group-hover:text-emerald-600 transition-colors">
                    Sertifikat Otomatis
                  </h2>
                  <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                    Generate sertifikat kelulusan juz, ujian kenaikan marhalah, tengah semester (PTS), akhir semester (PAS) atau penghargaan Top 3 santri berprestasi langsung dari data ujian sistem.
                  </p>
                </div>
              </div>

              <div className="flex items-center text-emerald-600 font-black text-sm uppercase tracking-wider pt-8 group-hover:translate-x-2 transition-transform">
                Mulai Cetak Otomatis <ChevronRight className="w-5 h-5 ml-1" />
              </div>
            </div>

            {/* Card 2: Custom Certificate (Super Admin, Admin & TU) */}
            {canAccessCustomCert && (
              <div 
                onClick={() => setView('custom')}
                className="group cursor-pointer bg-white dark:bg-slate-900 rounded-[2rem] p-8 border border-slate-100 dark:border-white/5 shadow-md hover:shadow-2xl hover:scale-[1.02] active:scale-[0.99] transition-all duration-300 flex flex-col justify-between relative overflow-hidden"
              >
                <div className="absolute top-0 right-0 p-8 opacity-[0.03] group-hover:opacity-10 group-hover:scale-125 transition-all duration-500">
                  <Settings className="w-48 h-48 text-indigo-600" />
                </div>
                
                <div className="space-y-6 relative z-10">
                  <div className="w-14 h-14 bg-indigo-100 dark:bg-indigo-500/10 rounded-2xl flex items-center justify-center text-indigo-600 shadow-inner group-hover:rotate-6 transition-transform">
                    <Sliders className="w-7 h-7" />
                  </div>
                  <div className="space-y-2">
                    <div className="inline-flex px-3 py-1 bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 text-[10px] font-black uppercase tracking-widest rounded-full border border-indigo-200/30">
                      Input Manual
                    </div>
                    <h2 className="text-2xl font-black tracking-tight text-slate-800 dark:text-slate-100 group-hover:text-indigo-600 transition-colors">
                      Sertifikat Kustom
                    </h2>
                    <p className="text-slate-500 dark:text-slate-400 text-sm leading-relaxed">
                      Formulir bebas untuk mencetak sertifikat kustom secara manual. Input nama santri, kelas, nilai, predikat, dan peringkat secara bebas menggunakan 8 pilihan bingkai estetis kami.
                    </p>
                  </div>
                </div>

                <div className="flex items-center text-indigo-600 font-black text-sm uppercase tracking-wider pt-8 group-hover:translate-x-2 transition-transform">
                  Mulai Cetak Kustom <ChevronRight className="w-5 h-5 ml-1" />
                </div>
              </div>
            )}

          </div>

        </div>
      )}

      {/* ============================== VIEW 2: AUTOMATIC GENERATOR ============================== */}
      {view === 'auto' && (
        <div className="p-4 md:p-8 space-y-6 max-w-6xl mx-auto animate-in fade-in duration-300">
          
          {/* Header Title with Back Button */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <button 
                onClick={() => setView('hub')}
                className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center border border-slate-100 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-400 shadow-sm"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight">Sertifikat Otomatis</h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Generate sertifikat berdasarkan hasil rekapan database ujian</p>
              </div>
            </div>
            
            {/* Batch download button at top right */}
            {loadedCertificates.length > 0 && (
              <button 
                onClick={handleBatchDownload}
                className="inline-flex items-center gap-2 px-6 py-3 bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white rounded-2xl font-bold shadow-lg shadow-blue-500/25 transition-all text-sm active:scale-[0.98]"
              >
                <Download className="w-4 h-4" /> Download Semua ({loadedCertificates.length} PDF)
              </button>
            )}
          </div>

          {/* Sub Navigation Tabs */}
          <div className="flex p-1.5 bg-slate-200/70 dark:bg-slate-900 rounded-[1.5rem] w-full max-w-md border border-slate-300/30 dark:border-white/5">
            <button 
              onClick={() => setAutoTab('keikutsertaan')}
              className={`flex-1 py-3 text-xs md:text-sm font-black uppercase tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 ${autoTab === 'keikutsertaan' ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
            >
              <Award className="w-4 h-4" /> Jenis Sertifikat
            </button>
            <button 
              onClick={() => setAutoTab('juara')}
              className={`flex-1 py-3 text-xs md:text-sm font-black uppercase tracking-widest rounded-2xl transition-all duration-300 flex items-center justify-center gap-2 ${autoTab === 'juara' ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-md' : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}
            >
              <Trophy className="w-4 h-4" /> Sertifikat Juara
            </button>
          </div>

          {/* Filters Card */}
          <div className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-[2rem] border border-slate-100 dark:border-white/5 shadow-md">
            
            {/* Tab 1: Keikutsertaan Filters form */}
            {autoTab === 'keikutsertaan' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-2">
                  <Sliders className="w-5 h-5" />
                  <span className="text-sm font-black uppercase tracking-wider">Filter Keikutsertaan</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Filter 1: Jenis Sertifikat */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Jenis Sertifikat</label>
                    <select 
                      value={certType} 
                      onChange={e => setCertType(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="ujian_akhir">Sertifikat Ujian Akhir Program</option>
                      <option value="ijazah_tahfizh">Ijazah Tahfizh Al-Qur'an</option>
                      <option value="prestasi">Prestasi Hafalan (Skor &ge; 86)</option>
                      <option value="semester">PTS (Tengah Semester)</option>
                      <option value="akhir_semester">PAS (Akhir Semester)</option>
                      <option value="kenaikan_juz">Ujian Kenaikan Juz</option>
                      <option value="marhalah">Ujian Marhalah</option>
                    </select>
                  </div>

                  {/* Filter 2: Lembaga */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Lembaga</label>
                    <select 
                      value={lembagaFilter} 
                      onChange={e => {
                        setLembagaFilter(e.target.value);
                        setStudentFilter(''); // reset student
                      }} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="">Semua Lembaga</option>
                      <option value="SDITA">SDITA</option>
                      <option value="SMPITA">SMPITA</option>
                      <option value="SMAITA">SMAITA</option>
                      <option value="MTA">MTA</option>
                    </select>
                  </div>

                  {/* Filter 3: Periode */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Periode</label>
                    <input 
                      type="month" 
                      value={periodeFilter} 
                      onChange={e => setPeriodeFilter(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    />
                  </div>

                  {/* Filter 4: Guru Halaqah */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Guru Halaqah</label>
                    <select 
                      value={guruFilter} 
                      onChange={e => {
                        setGuruFilter(e.target.value);
                        setStudentFilter(''); // reset student
                      }} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="">Semua Guru</option>
                      {guruList.map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>

                  {/* Filter 5: Santri */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Santri</label>
                    <select 
                      value={studentFilter} 
                      onChange={e => setStudentFilter(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="">Semua Santri</option>
                      {filteredStudentsForDropdown.map(s => <option key={s.id} value={s.id}>{s.nama}</option>)}
                    </select>
                  </div>

                  {/* Filter 6: Design Template */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Template Bingkai</label>
                    <select 
                      id="templateSelect"
                      value={templateSelect} 
                      onChange={e => setTemplateSelect(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="professional-blue-white">Frame Biru Profesional</option>
                      <option value="elegant-gold-frame">Frame Emas Elegan</option>
                      <option value="no-frame">Tanpa Frame (Kertas Pre-printed)</option>
                      <option value="elegant-frame-f1">Frame Klasik Gelap</option>
                      <option value="classic-blue">Classic Blue</option>
                      <option value="elegant-gold">Elegant Gold</option>
                      <option value="modern-green">Modern Green</option>
                      <option value="royal-purple">Royal Purple</option>
                      <option value="warm-orange">Warm Orange</option>
                    </select>
                  </div>

                </div>
              </div>
            )}

            {/* Tab 2: Juara Filters form (Cascade Cerdas) */}
            {autoTab === 'juara' && (
              <div className="space-y-6">
                <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400 mb-2">
                  <Sparkles className="w-5 h-5" />
                  <span className="text-sm font-black uppercase tracking-wider">Cascade Filter Perangkingan Juara</span>
                </div>
                
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  
                  {/* Filter 1: Jenis Juara */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Kategori Juara</label>
                    <select 
                      value={juaraType} 
                      onChange={e => setJuaraType(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="juara_pts1">Juara Per Kelas - PTS 1</option>
                      <option value="juara_pts2">Juara Per Kelas - PTS 2</option>
                      <option value="juara_pas1">Juara Per Kelas - PAS 1</option>
                      <option value="juara_pas2">Juara Per Kelas - PAS 2</option>
                      <option value="juara_umum">Juara Umum Akhir Program</option>
                    </select>
                  </div>

                  {/* Filter 2: Lembaga */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Lembaga (Cascade Trigger)</label>
                    <select 
                      value={lembagaJuaraFilter} 
                      onChange={e => {
                        setLembagaJuaraFilter(e.target.value);
                        setKelasJuaraFilter(''); // reset kelas
                        setGuruJuaraFilter(''); // reset guru
                      }} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="SDITA">SDITA</option>
                      <option value="SMPITA">SMPITA</option>
                      <option value="SMAITA">SMAITA</option>
                      <option value="MTA">MTA</option>
                    </select>
                  </div>

                  {/* Filter 3: Kelas */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Kelas (Dinamis)</label>
                    <select 
                      value={kelasJuaraFilter} 
                      onChange={e => {
                        setKelasJuaraFilter(e.target.value);
                        setGuruJuaraFilter(''); // reset guru
                      }}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                      disabled={juaraType === 'juara_umum'}
                    >
                      <option value="">{juaraType === 'juara_umum' ? 'Semua Kelas Akhir' : 'Semua Kelas'}</option>
                      {availableClassesForJuara.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>

                  {/* Filter 4: Guru Halaqah */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Guru Halaqah (Cascade)</label>
                    <select 
                      value={guruJuaraFilter} 
                      onChange={e => setGuruJuaraFilter(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="">Semua Guru</option>
                      {getFilteredGuruListForJuara().map(g => <option key={g} value={g}>{g}</option>)}
                    </select>
                  </div>

                  {/* Filter 5: Periode */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Periode</label>
                    <input 
                      type="month" 
                      value={periodeJuaraFilter} 
                      onChange={e => setPeriodeJuaraFilter(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    />
                  </div>

                  {/* Filter 6: Design Template */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Template Bingkai Juara</label>
                    <select 
                      id="templateJuaraSelect"
                      value={templateJuaraSelect} 
                      onChange={e => setTemplateJuaraSelect(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-emerald-500 outline-none transition-all"
                    >
                      <option value="elegant-gold-frame">Frame Emas Elegan (Juara)</option>
                      <option value="professional-blue-white">Frame Biru Profesional</option>
                      <option value="no-frame">Tanpa Frame (Kertas Pre-printed)</option>
                      <option value="elegant-frame-f1">Frame Klasik Gelap</option>
                      <option value="classic-blue">Classic Blue</option>
                      <option value="elegant-gold">Elegant Gold</option>
                      <option value="modern-green">Modern Green</option>
                      <option value="royal-purple">Royal Purple</option>
                      <option value="warm-orange">Warm Orange</option>
                    </select>
                  </div>

                </div>
              </div>
            )}

          </div>

          {/* Results Grid List */}
          <div className="space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-white/5 pb-2">
              <h2 className="text-xl font-black tracking-tight text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Search className="w-5 h-5 text-emerald-600" /> Hasil Pencarian ({loadedCertificates.length})
              </h2>
              {autoTab === 'juara' && (
                <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-bold bg-amber-50 dark:bg-amber-950/20 px-3 py-1 rounded-full border border-amber-200/20">
                  <Info className="w-3.5 h-3.5" /> Hanya santri yang memenuhi target kurikulum
                </div>
              )}
            </div>

            {loadedCertificates.length === 0 ? (
              <div className="text-center p-16 bg-white dark:bg-slate-900 rounded-[2rem] border border-slate-100 dark:border-white/5 shadow-sm space-y-3">
                <Info className="w-12 h-12 text-slate-400 mx-auto animate-bounce" />
                <p className="text-slate-500 dark:text-slate-400 font-bold">Tidak ada data ujian yang sesuai dengan kriteria filter.</p>
                <p className="text-xs text-slate-400 dark:text-slate-500">Pastikan Anda memilih Lembaga dan Guru yang tepat, atau cek data hasil ujian.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4">
                {loadedCertificates.map((item: any, index) => {
                  const badge = getBadgeConfig(autoTab === 'juara' ? (item.juaraType === 'umum_jenjang' ? 'juara_umum' : 'juara') : item.examCategory);
                  
                  return (
                    <div 
                      key={item.id || `${item.studentId}_${index}`} 
                      className="bg-white dark:bg-slate-900 rounded-[1.5rem] p-6 border border-slate-100 dark:border-white/5 shadow-sm hover:border-emerald-500/50 hover:shadow-lg transition-all duration-300 flex flex-col md:flex-row md:items-center justify-between gap-6"
                    >
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center gap-3">
                          <span className={`px-3 py-0.5 text-[10px] font-black uppercase tracking-wide whitespace-nowrap rounded-full border ${badge.bg}`}>
                            {badge.label}
                          </span>
                          {item.peringkat && (
                            <span className="px-3 py-0.5 bg-yellow-400 text-slate-950 border border-yellow-500 text-[9px] font-black uppercase tracking-widest rounded-full">
                              🥇 PERINGKAT {item.peringkat}
                            </span>
                          )}
                          <span className="text-xs text-slate-400 dark:text-slate-500 font-bold">
                            {new Date(item.date).toLocaleDateString('id-ID', { year: 'numeric', month: 'long', day: 'numeric' })}
                          </span>
                        </div>
                        
                        <h3 className="text-lg font-black tracking-tight text-slate-800 dark:text-slate-100">
                          {item.studentName}
                        </h3>
                        
                        <div className="flex flex-wrap items-center gap-y-2 gap-x-6 text-xs text-slate-500 dark:text-slate-400 font-semibold">
                          <div>
                            <span className="text-slate-400">Kelas:</span> {item.studentClass} ({item.studentLembaga})
                          </div>
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>
                          <div>
                            <span className="text-slate-400">Guru:</span> {item.guruHalaqah}
                          </div>
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>
                          {item.juz && (
                            <div>
                              <span className="text-slate-400">Sertifikasi Juz:</span> {item.juz}
                            </div>
                          )}
                          {item.totalJuz !== undefined && (
                            <div>
                              <span className="text-slate-400">Total Juz Lulus:</span> {item.totalJuz}
                            </div>
                          )}
                          {students[item.studentId]?.totalHafalan !== undefined && (
                            <>
                              <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>
                              <div>
                                <span className="text-slate-400">Total Hafalan:</span> {students[item.studentId]?.totalHafalan || 0} Juz
                              </div>
                            </>
                          )}
                          <div className="w-1.5 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 hidden sm:block"></div>
                          <div>
                            <span className="text-slate-400">Nilai:</span> <span className="text-emerald-600 dark:text-emerald-400 font-black">{item.score || item.avgScore}</span>
                          </div>
                        </div>
                      </div>
                      
                      <button 
                        onClick={() => handleSingleDownload(item)}
                        className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-emerald-50 dark:bg-emerald-950/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200/50 hover:bg-emerald-600 hover:text-white rounded-xl font-bold transition-all text-sm self-start md:self-auto active:scale-[0.98]"
                      >
                        <Download className="w-4 h-4" /> Download PDF
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

        </div>
      )}

      {/* ============================== VIEW 3: CUSTOM MANUAL GENERATOR ============================== */}
      {view === 'custom' && canAccessCustomCert && (
        <div className="p-4 md:p-8 space-y-6 max-w-4xl mx-auto animate-in fade-in duration-300">
          
          {/* Header Title */}
          <div className="flex items-center gap-4">
            <button 
              onClick={() => setView('hub')}
              className="w-12 h-12 bg-white dark:bg-slate-900 rounded-2xl flex items-center justify-center border border-slate-100 dark:border-white/5 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors text-slate-600 dark:text-slate-400 shadow-sm"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
            <div>
              <h1 className="text-2xl md:text-3xl font-black tracking-tight">Sertifikat Kustom (Manual)</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400 font-semibold">Cetak sertifikat kustom secara cepat tanpa terikat database hasil ujian</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            {/* Form Column */}
            <div className="lg:col-span-2">
              <form onSubmit={handleCustomGenerate} className="bg-white dark:bg-slate-900 p-6 md:p-8 rounded-[2rem] border border-slate-100 dark:border-white/5 shadow-md space-y-6">
                
                <div className="flex items-center gap-2 text-indigo-600 dark:text-indigo-400 border-b border-slate-100 dark:border-white/5 pb-2">
                  <Sliders className="w-5 h-5" />
                  <span className="text-sm font-black uppercase tracking-wider">Parameter Sertifikat</span>
                </div>
                
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  
                  {/* Nama Santri */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Nama Santri *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Masukkan nama lengkap santri"
                      value={customName}
                      onChange={e => setCustomName(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Kelas */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Kelas *</label>
                    <input 
                      type="text" 
                      required
                      placeholder="Contoh: 6A, 9B, MTA 1"
                      value={customClass}
                      onChange={e => setCustomClass(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Nilai */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Skor Rata-Rata (0-100)</label>
                    <input 
                      type="number" 
                      min="0"
                      max="100"
                      value={customScore}
                      onChange={e => setCustomScore(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Tanggal */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Tanggal Cetak</label>
                    <input 
                      type="date" 
                      value={customDate}
                      onChange={e => setCustomDate(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Guru Halaqah */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Guru Halaqah (Pembimbing)</label>
                    <input 
                      type="text" 
                      placeholder="Nama pembimbing halaqah"
                      value={customGuru}
                      onChange={e => setCustomGuru(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Penguji */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Penguji / Examiner</label>
                    <input 
                      type="text" 
                      placeholder="Nama penguji"
                      value={customExaminer}
                      onChange={e => setCustomExaminer(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                  </div>

                  {/* Lembaga */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Lembaga</label>
                    <select 
                      value={customLembaga} 
                      onChange={e => setCustomLembaga(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    >
                      <option value="SDITA">SDITA</option>
                      <option value="SMPITA">SMPITA</option>
                      <option value="SMAITA">SMAITA</option>
                      <option value="MTA">MTA</option>
                    </select>
                  </div>

                  {/* Kategori Ujian / Tipe */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Tipe Ujian (Jika Bukan Juara)</label>
                    <select 
                      value={customCertType} 
                      onChange={e => setCustomCertType(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      disabled={customJuaraType !== 'none'}
                    >
                      <option value="kenaikan_juz">Ujian Kenaikan Juz</option>
                      <option value="ujian_akhir">Ujian Akhir Program</option>
                      <option value="pts1">Tengah Semester - PTS 1</option>
                      <option value="pts2">Tengah Semester - PTS 2</option>
                      <option value="pas1">Akhir Semester - PAS 1</option>
                      <option value="pas2">Akhir Semester - PAS 2</option>
                      <option value="marhalah">Marhalah</option>
                    </select>
                  </div>

                  {/* Juz yang Diuji — hanya untuk Kenaikan Juz */}
                  {customCertType === 'kenaikan_juz' && customJuaraType === 'none' && (
                    <div>
                      <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Juz yang Diuji (No. Juz)</label>
                      <input
                        type="number"
                        min="1"
                        max="30"
                        value={customJuzDiuji}
                        onChange={e => setCustomJuzDiuji(Number(e.target.value))}
                        className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                      />
                      <p className="text-xs text-slate-400 mt-1">Nomor juz yang diuji, tampil di sertifikat (misal: 5)</p>
                    </div>
                  )}

                  {/* Total Juz / Juz target */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">
                      {customCertType === 'kenaikan_juz' && customJuaraType === 'none' ? 'Total Hafalan Santri (Juz)' : 'Total Juz / Target Juz'}
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="30"
                      value={customTotalJuz}
                      onChange={e => setCustomTotalJuz(Number(e.target.value))}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all text-slate-800 dark:text-slate-100"
                    />
                    {customCertType === 'kenaikan_juz' && customJuaraType === 'none' && (
                      <p className="text-xs text-slate-400 mt-1">Total hafalan keseluruhan santri, tampil di footer sertifikat</p>
                    )}
                  </div>

                  {/* Bingkai Desain */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Desain Bingkai</label>
                    <select 
                      value={customTemplateSelect} 
                      onChange={e => setCustomTemplateSelect(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    >
                      <option value="professional-blue-white">Frame Biru Profesional</option>
                      <option value="elegant-gold-frame">Frame Emas Elegan</option>
                      <option value="no-frame">Tanpa Frame (Kertas Pre-printed)</option>
                      <option value="elegant-frame-f1">Frame Klasik Gelap</option>
                      <option value="classic-blue">Classic Blue</option>
                      <option value="elegant-gold">Elegant Gold</option>
                      <option value="modern-green">Modern Green</option>
                      <option value="royal-purple">Royal Purple</option>
                      <option value="warm-orange">Warm Orange</option>
                    </select>
                  </div>

                  {/* Juara Type */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Tipe Juara (Aktifkan Format Juara)</label>
                    <select 
                      value={customJuaraType} 
                      onChange={e => setCustomJuaraType(e.target.value)} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    >
                      <option value="none">Bukan Format Juara (Format Biasa)</option>
                      <option value="per_halaqah">Juara Per Halaqah</option>
                      <option value="per_kelas">Juara Per Kelas</option>
                      <option value="umum_jenjang">Juara Umum Lembaga / Tingkat</option>
                    </select>
                  </div>

                  {/* Peringkat Juara */}
                  <div>
                    <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2">Peringkat Juara (1, 2, atau 3)</label>
                    <select 
                      value={customRank} 
                      onChange={e => setCustomRank(Number(e.target.value))} 
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl px-4 py-3 text-sm focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      disabled={customJuaraType === 'none'}
                    >
                      <option value="1">1 (🥇 Emas)</option>
                      <option value="2">2 (🥈 Perak)</option>
                      <option value="3">3 (🥉 Perunggu)</option>
                    </select>
                  </div>

                </div>

                <div className="flex justify-end pt-4">
                  <button 
                    type="submit"
                    className="inline-flex items-center gap-2 px-8 py-4 bg-gradient-to-r from-indigo-600 to-purple-600 hover:from-indigo-700 hover:to-purple-700 text-white rounded-2xl font-bold shadow-lg shadow-indigo-500/25 transition-all text-sm active:scale-[0.98]"
                  >
                    <Award className="w-5 h-5" /> Generate & Cetak PDF
                  </button>
                </div>

              </form>
            </div>

            {/* Preview Column */}
            <div className="lg:col-span-1 space-y-6">
              
              <div className="bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-white/5 p-6 rounded-[2rem] shadow-sm space-y-4">
                <h3 className="text-sm font-black uppercase tracking-widest text-slate-500 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-indigo-600" /> Pratinjau Teks
                </h3>
                
                <div className="bg-white dark:bg-slate-950 rounded-2xl p-6 border border-slate-100 dark:border-white/5 text-xs space-y-4 leading-relaxed font-mono shadow-inner text-slate-600 dark:text-slate-400">
                  <div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">NAMA:</span> {customName || '[Nama Santri]'}
                  </div>
                  <div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">KELAS:</span> {customClass || '[Kelas]'} ({customLembaga})
                  </div>
                  <div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">FORMAT:</span> {customJuaraType !== 'none' ? `JUARA (${customJuaraType.toUpperCase()})` : 'SERTIFIKAT BIASA'}
                  </div>
                  {customJuaraType !== 'none' && (
                    <div>
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold">PRESTASI:</span> Juara {customRank} tingkat {customJuaraType === 'umum_jenjang' ? customLembaga : (customJuaraType === 'per_kelas' ? `Kelas ${customClass}` : `Halaqah ${customGuru || '[Nama Guru]'}`)}
                    </div>
                  )}
                  <div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">TABEL:</span> Nilai {customScore} | Predikat {customScore ? (customScore >= TAHFIZH_PREDIKAT_THRESHOLDS.sangatBaik ? 'MUMTAZ' : (customScore >= TAHFIZH_PREDIKAT_THRESHOLDS.baik ? 'JAYYID JIDDAN' : (customScore >= TAHFIZH_PREDIKAT_THRESHOLDS.cukup ? 'JAYYID' : 'MAQBUL'))) : 'xx'} | Total {customTotalJuz} Juz
                  </div>
                  <div>
                    <span className="text-indigo-600 dark:text-indigo-400 font-bold">BINGKAI:</span> {customTemplateSelect}
                  </div>
                </div>

                <div className="flex items-start gap-3 bg-indigo-50 dark:bg-indigo-950/20 p-4 rounded-2xl border border-indigo-200/20 text-xs leading-relaxed text-indigo-600 dark:text-indigo-400">
                  <Info className="w-5 h-5 shrink-0 mt-0.5" />
                  <p>Mencetak sertifikat kustom secara manual tidak akan mempengaruhi atau menyimpan data apa pun ke database hasil ujian. Data murni hanya digunakan untuk proses render file PDF sekali pakai.</p>
                </div>
              </div>

            </div>

          </div>

        </div>
      )}

    </div>
  );
};

export default CertificatePage;
