import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { getAuth } from 'firebase/auth';
import { isStudentActive } from '@/utils/studentUtils';
import { TAHFIZH_PREDIKAT_THRESHOLDS } from '@/utils/tahfizhPredikat';
import { updateStudentD1 } from '@/services/studentSyncService';
import { geminiGenerate } from '@/services/geminiClient';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { jsPDF } from 'jspdf';
import domtoimage from 'dom-to-image-more';
import { 
  Award, 
  BookOpen, 
  Settings, 
  Search, 
  RefreshCw, 
  Trash2, 
  Edit, 
  Calculator, 
  Download, 
  Check, 
  AlertCircle, 
  Info, 
  X, 
  ChevronRight,
  FileText,
  Printer,
  Sparkles,
  UserCheck,
  Star,
  Shield,
  GraduationCap,
  ScrollText,
  Users,
  Lock,
  ChevronDown,
  Zap,
  CheckCircle2
} from 'lucide-react';

interface SesiUjian {
  id: string;
  juz: number;
  santri_id: string;
  santri_name: string;
  tipe_ujian?: string;  // optional - some sessions may not have this
  generated_at: string;
  locked_at?: string;   // added: some sessions use locked_at instead of selesai_at
  selesai_at?: string;  // optional
  status: string;
  total_skor?: number;
  rata_rata?: number;
  keterangan?: 'lulus' | 'tidak_lulus';
  deleted?: boolean;
}

interface Student {
  id: string;
  nama: string;
  nama_arab?: string;
  kelas: string;
  lembaga: 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';
  nisn?: string;
  tempat_lahir?: string;
  tempat_lahir_arab?: string;
  tanggal_lahir?: string;
  nama_ayah?: string;
  nama_ayah_arab?: string;
  jumlah_hafalan?: number | string;
}

interface IjazahConfig {
  nomor_awal: number;
  prefix: string;
}

interface IjazahRecord {
  nomor_urut: number;
  nomor_ijazah: string;
  tanggal_terbit: string;
  tanggal_terbit_hijriyah: string;
  tanggal_terbit_hijriyah_arab?: string;
  student_id?: string;
  student_name?: string;
  kelas?: string;
  lembaga?: string;
  tahun_ajaran?: string;
}

interface TranslitRow {
  id: string;
  nama: string;
  nama_arab: string;
  nama_ayah: string;
  nama_ayah_arab: string;
  tempat_lahir: string;
  tempat_lahir_arab: string;
}

const SIGNATORIES = {
  mudir: { nama: 'Ali Agustian Bahri, S.Pt., Lc.', jabatan: 'Mudir Umum' },
  rais_mta: { nama: 'Azali', jabatan: 'Rais MTA' }
};

const BULAN_ROMAWI = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];

const BULAN_ARAB = [
  'يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 
  'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'
];

const PREDIKAT_ARAB: Record<string, string> = {
  'MUMTAZ': 'مُمْتَاز',
  'JAYYID JIDDAN': 'جَيِّدٌ جِدًّا',
  'JAYYID': 'جَيِّد',
  'MAQBUL': 'مَقْبُول'
};

const PREDIKAT_INDO: Record<string, string> = {
  'MUMTAZ': 'MUMTAZ (Sangat Baik)',
  'JAYYID JIDDAN': 'JAYYID JIDDAN (Baik)',
  'JAYYID': 'JAYYID (Cukup)',
  'MAQBUL': 'MAQBUL (Kurang)'
};

const KKK = 86;
const MIN_JUZ_LULUS = 5;

const D1_BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const token = await getAuth().currentUser?.getIdToken();
    if (token) {
      return { Authorization: `Bearer ${token}` };
    }
  } catch {
    // ignore
  }
  return {};
}

const toArabicNumeral = (num: number | string): string => {
  const arabicDigits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num).split('').map(d => /\d/.test(d) ? arabicDigits[parseInt(d)] : d).join('');
};

const formatTanggalIndo = (dateStr: string): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch {
    return dateStr;
  }
};

const formatTanggalArab = (dateStr: string): string => {
  if (!dateStr) return '';
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    const day = toArabicNumeral(d.getDate());
    const month = BULAN_ARAB[d.getMonth()];
    const year = toArabicNumeral(d.getFullYear());
    return `${day} ${month} ${year}`;
  } catch {
    return dateStr;
  }
};

const getTahunAjaran = (dateStr?: string): string => {
  const d = dateStr ? new Date(dateStr) : new Date();
  const y = isNaN(d.getTime()) ? new Date() : d;
  const year = y.getFullYear();
  const month = y.getMonth(); // 0-indexed
  return month >= 6 ? `${year}/${year + 1}` : `${year - 1}/${year}`;
};

// Generate gradient color from name initials
const getAvatarGradient = (name: string) => {
  const gradients = [
    'from-teal-500 to-emerald-600',
    'from-blue-500 to-indigo-600',
    'from-violet-500 to-purple-600',
    'from-amber-500 to-orange-600',
    'from-rose-500 to-pink-600',
    'from-cyan-500 to-sky-600',
  ];
  const idx = name.charCodeAt(0) % gradients.length;
  return gradients[idx];
};

const getInitials = (name: string) => {
  const parts = name.trim().split(' ');
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

const IjazahPage: React.FC = () => {
  const { role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const { toast } = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(true);
  const [students, setStudents] = useState<Student[]>([]);
  const [sessions, setSessions] = useState<SesiUjian[]>([]);
  const [configs, setConfigs] = useState<Record<string, IjazahConfig>>({});
  const [records, setRecords] = useState<Record<string, IjazahRecord>>({});
  
  const [generatingPDF, setGeneratingPDF] = useState(false);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(null);

  const [selectedLembaga, setSelectedLembaga] = useState<'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('SDITA');
  const [selectedLang, setSelectedLang] = useState<'id' | 'ar'>('id');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(null);
  const [configOpen, setConfigOpen] = useState(true);
  const [onlyKelasAkhir, setOnlyKelasAkhir] = useState(true);
  const [onlyLulus, setOnlyLulus] = useState(false);
  // Separate lang state for the hidden print template – prevents wrong template capture
  const [printLang, setPrintLang] = useState<'id' | 'ar'>('id');

  const [configNomorAwal, setConfigNomorAwal] = useState<number>(1);
  const [configPrefix, setConfigPrefix] = useState<string>('IJZ-TFHZ/SDITA-IC-AT');
  const [configTglMasehi, setConfigTglMasehi] = useState<string>(new Date().toISOString().split('T')[0]);
  const [configTglHijriyah, setConfigTglHijriyah] = useState<string>('27 Dzulqa\'dah 1447 H');
  const [configTglHijriyahArab, setConfigTglHijriyahArab] = useState<string>('٢٧ ذو القعدة ١٤٤٧ هـ');

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editStudentId, setEditStudentId] = useState<string | null>(null);
  
  const [formNama, setFormNama] = useState('');
  const [formNamaArab, setFormNamaArab] = useState('');
  const [formNisn, setFormNisn] = useState('');
  const [formTempatLahir, setFormTempatLahir] = useState('');
  const [formTempatLahirArab, setFormTempatLahirArab] = useState('');
  const [formTanggalLahir, setFormTanggalLahir] = useState('');
  const [formNamaAyah, setFormNamaAyah] = useState('');
  const [formNamaAyahArab, setFormNamaAyahArab] = useState('');

  // Auto-transliterasi nama Arab (Gemini) — isi massal lalu direview sebelum simpan
  const [isTranslitOpen, setIsTranslitOpen] = useState(false);
  const [translitRows, setTranslitRows] = useState<TranslitRow[]>([]);
  const [translitBusy, setTranslitBusy] = useState(false);
  const [translitProgress, setTranslitProgress] = useState('');

  const printPreviewRef = useRef<HTMLDivElement>(null);
  const recordsRef = useRef<Record<string, IjazahRecord>>(records);
  useEffect(() => { recordsRef.current = records; }, [records]);

  useEffect(() => {
    // Inject Google Fonts for Arabic rendering
    const linkId = 'google-fonts-arabic-ijazah';
    if (!document.getElementById(linkId)) {
      const link = document.createElement('link');
      link.id = linkId;
      link.rel = 'stylesheet';
      link.href = 'https://fonts.googleapis.com/css2?family=Amiri:ital,wght@0,400;0,700;1,400&family=Scheherazade+New:wght@400;500;600;700&display=swap';
      document.head.appendChild(link);
    }
  }, []);

  useEffect(() => {
    setLoading(true);

    const loadIjazahAll = async () => {
      try {
        const authHeader = await getAuthHeader();
        const res = await fetch(`${D1_BASE_URL}/api/ijazah/all`, { headers: authHeader });
        const json = await res.json();
        if (json.ok && json.data) {
          const { configs: cfg, records: rec, students: stu, sessions: ses } = json.data;
          setConfigs(cfg || {});
          setRecords(rec || {});
          setStudents(stu || []);
          setSessions(ses || []);
          setLoading(false);
          return;
        }
      } catch (err) {
        console.warn('[IjazahPage] Worker /api/ijazah/all error, fallback to RTDB:', err);
      }

      // Sumber data: Cloudflare D1 (Firebase hanya untuk login)
      setLoading(false);
    };

    loadIjazahAll();
  }, []);

  useEffect(() => {
    const currentYear = new Date().getFullYear();
    const key = `${currentYear - 1}_${currentYear}_${selectedLembaga}`;
    const existing = configs[key];
    const defaultPrefix = `IJZ-TFHZ/${selectedLembaga}-IC-AT`;

    // Cari nomor urut ijazah tertinggi yang sudah terbit di lembaga terpilih (dari seluruh tahun sebelumnya)
    const existingLembagaUruts = Object.entries(records)
      .filter(([id, r]) => {
        const s = students.find(x => x.id === id);
        const recordLembaga = (r as any).lembaga || s?.lembaga;
        return recordLembaga === selectedLembaga && typeof r.nomor_urut === 'number' && !isNaN(r.nomor_urut);
      })
      .map(([, r]) => r.nomor_urut);

    const maxExistingUrut = existingLembagaUruts.length > 0 ? Math.max(...existingLembagaUruts) : 0;
    // Aturan: Melanjutkan nomor tahun sebelumnya (nomor awal otomatis = nomor_tertinggi_sebelumnya + 1)
    const calculatedNextNomorAwal = maxExistingUrut > 0 ? maxExistingUrut + 1 : 1;

    if (existing) {
      // Jika config tersimpan nomor_awal-nya masih lebih kecil dari nomor terakhir yang ada, otomatis lanjutkan
      const savedNomorAwal = Number(existing.nomor_awal) || 1;
      setConfigNomorAwal(savedNomorAwal < calculatedNextNomorAwal ? calculatedNextNomorAwal : savedNomorAwal);

      const p = existing.prefix || '';
      const hasOtherLembaga = /(?:MTA|SDITA|SMPITA|SMAITA)/.test(p);
      if (p && hasOtherLembaga && !p.includes(selectedLembaga)) {
        const updatedPrefix = p.replace(/(MTA|SDITA|SMPITA|SMAITA)(?:-ICAT|-ICT|-IC-AT)?/g, `${selectedLembaga}-IC-AT`);
        setConfigPrefix(updatedPrefix);
      } else if (p) {
        const normalized = p.replace(/(?:-ICAT|-ICT|-ICaT)$/, '-IC-AT');
        setConfigPrefix(normalized);
      } else {
        setConfigPrefix(defaultPrefix);
      }
    } else {
      setConfigNomorAwal(calculatedNextNomorAwal);
      setConfigPrefix(defaultPrefix);
    }
  }, [selectedLembaga, configs, records, students]);

  const checkKelasAkhir = (kelas: string, lembaga: string): boolean => {
    const cleanKelas = (kelas || '').trim().toLowerCase();
    const match = cleanKelas.match(/\d+/);
    if (!match) return false;
    const num = parseInt(match[0]);
    if (lembaga === 'SDITA') return num === 6;
    if (lembaga === 'SMPITA') return num === 9;
    if (lembaga === 'SMAITA') return num === 12;
    return true;
  };

  const getStudentExamStats = (studentId: string) => {
    // Filter sessions to only keep non-corrupted completed exams for this student
    const allStudentExams = sessions.filter(ses => 
      ses.santri_id === studentId && 
      (typeof ses.rata_rata === 'number' || typeof ses.total_skor === 'number')
    );

    // Group exams by Juz number
    const juzExamsGroup: Record<number, SesiUjian[]> = {};
    allStudentExams.forEach(ses => {
      if (typeof ses.juz !== 'number') return;
      if (!juzExamsGroup[ses.juz]) juzExamsGroup[ses.juz] = [];
      juzExamsGroup[ses.juz].push(ses);
    });

    const finalJuzScores: { juz: number; score: number; attempt: number; isRemedial: boolean; date: string }[] = [];

    Object.entries(juzExamsGroup).forEach(([juzStr, exams]) => {
      const juzNum = parseInt(juzStr);
      
      // Priority: exam containing 'akhir' in exam type for this specific Juz
      const akhirExams = exams.filter(ses => (ses.tipe_ujian || '').toLowerCase().includes('akhir'));
      const examsToUse = akhirExams.length > 0 ? akhirExams : exams;

      // Sort by completion date ascending (first attempt first)
      const sortedAttempts = [...examsToUse].sort((a, b) => 
        new Date(a.selesai_at || a.locked_at || a.generated_at).getTime() - 
        new Date(b.selesai_at || b.locked_at || b.generated_at).getTime()
      );

      const firstAttempt = sortedAttempts[0];
      const firstScore = firstAttempt.rata_rata || firstAttempt.total_skor || 0;
      const isRemedial = firstScore < KKK;

      let finalScore = firstScore;
      let dateUsed = firstAttempt.selesai_at || firstAttempt.generated_at || firstAttempt.locked_at || '';

      if (isRemedial) {
        let maxPassedScore = firstScore;
        sortedAttempts.forEach((att, idx) => {
          if (idx === 0) return;
          const attScore = att.rata_rata || att.total_skor || 0;
          if (attScore > maxPassedScore) {
            maxPassedScore = attScore;
            dateUsed = att.selesai_at || att.generated_at || att.locked_at || '';
          }
        });
        finalScore = maxPassedScore >= KKK ? KKK : maxPassedScore;
      } else {
        sortedAttempts.forEach(att => {
          const attScore = att.rata_rata || att.total_skor || 0;
          if (attScore > finalScore) {
            finalScore = attScore;
            dateUsed = att.selesai_at || att.generated_at || att.locked_at || '';
          }
        });
      }

      finalJuzScores.push({
        juz: juzNum,
        score: Math.round(finalScore * 100) / 100,
        attempt: sortedAttempts.length,
        isRemedial,
        date: dateUsed
      });
    });

    const passedJuz = finalJuzScores.filter(x => x.score >= KKK).sort((a, b) => a.juz - b.juz);
    const isLulus = passedJuz.length >= MIN_JUZ_LULUS;
    const avgScore = passedJuz.length > 0 
      ? passedJuz.reduce((acc, curr) => acc + curr.score, 0) / passedJuz.length 
      : 0;

    let predikat = 'MAQBUL';
    if (avgScore >= TAHFIZH_PREDIKAT_THRESHOLDS.sangatBaik) predikat = 'MUMTAZ';
    else if (avgScore >= TAHFIZH_PREDIKAT_THRESHOLDS.baik) predikat = 'JAYYID JIDDAN';
    else if (avgScore >= TAHFIZH_PREDIKAT_THRESHOLDS.cukup) predikat = 'JAYYID';

    return {
      isLulus,
      passedJuz,
      totalPassedJuz: passedJuz.length,
      avgScore: Math.round(avgScore * 100) / 100,
      predikat,
      juzDetail: finalJuzScores
    };
  };

  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      if (s.lembaga !== selectedLembaga) return false;
      if (onlyKelasAkhir && !checkKelasAkhir(s.kelas, selectedLembaga)) return false;
      if (searchQuery) {
        const query = searchQuery.toLowerCase();
        if (!s.nama.toLowerCase().includes(query) && 
            !s.kelas.toLowerCase().includes(query) && 
            !(s.nisn || '').toLowerCase().includes(query)) return false;
      }
      return true;
    }).map(s => ({
      ...s,
      _stats: getStudentExamStats(s.id)
    })).filter(s => {
      // Apply lulus filter after stats calculation
      if (onlyLulus && !s._stats.isLulus) return false;
      return true;
    }).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [students, sessions, selectedLembaga, selectedLang, searchQuery, onlyKelasAkhir, onlyLulus]);

  const activeStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    const found = students.find(s => s.id === selectedStudentId);
    if (!found) return null;
    return {
      ...found,
      _stats: getStudentExamStats(found.id),
      _record: records[found.id]
    };
  }, [selectedStudentId, students, sessions, records]);

  useEffect(() => {
    if (filteredStudents.length > 0) {
      const isStillInList = filteredStudents.some(s => s.id === selectedStudentId);
      if (!selectedStudentId || !isStillInList) {
        setSelectedStudentId(filteredStudents[0].id);
      }
    } else {
      setSelectedStudentId(null);
    }
  }, [filteredStudents, selectedStudentId]);

  const handleSaveNumberingConfig = async () => {
    const currentYear = new Date().getFullYear();
    const key = `${currentYear - 1}_${currentYear}_${selectedLembaga}`;
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/ijazah/config/${encodeURIComponent(key)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          nomor_awal: Number(configNomorAwal),
          prefix: configPrefix
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      toast({ title: 'Konfigurasi penomoran tersimpan', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal menyimpan konfigurasi penomoran',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const generateNomorIjazahForStudent = async (student: Student) => {
    // Ref, bukan state: di dalam loop massal, closure `records` adalah snapshot saat
    // tombol ditekan, sehingga semua santri baru akan mendapat nomor urut yang sama.
    const liveRecords = recordsRef.current;
    if (liveRecords[student.id]) return liveRecords[student.id];

    const currentYear = new Date().getFullYear();
    const key = `${currentYear - 1}_${currentYear}_${selectedLembaga}`;
    const config = configs[key] || { nomor_awal: 1, prefix: `IJZ-TFHZ/${selectedLembaga}-IC-AT` };
    
    // Hanya bandingkan dengan nomor urut yang sudah terpakai pada lembaga yang sama
    const lembagaUruts = Object.entries(liveRecords)
      .filter(([id, r]) => {
        const s = students.find(x => x.id === id);
        const recordLembaga = (r as any).lembaga || s?.lembaga;
        return recordLembaga === (student.lembaga || selectedLembaga);
      })
      .map(([, r]) => r.nomor_urut);

    let newUrut = Number(configNomorAwal) || config.nomor_awal || 1;
    while (lembagaUruts.includes(newUrut)) newUrut++;

    const paddedUrut = String(newUrut).padStart(3, '0');
    const terbitDate = new Date(configTglMasehi);
    const romawiBulan = BULAN_ROMAWI[terbitDate.getMonth()];
    const terbitTahun = terbitDate.getFullYear();
    const fullNomor = `${paddedUrut}/${config.prefix}/${romawiBulan}/${terbitTahun}`;

    const payload: IjazahRecord = {
      nomor_urut: newUrut,
      nomor_ijazah: fullNomor,
      tanggal_terbit: configTglMasehi,
      tanggal_terbit_hijriyah: configTglHijriyah,
      tanggal_terbit_hijriyah_arab: configTglHijriyahArab
    };

    try {
      const authHeader = await getAuthHeader();
        const res = await fetch(`${D1_BASE_URL}/api/ijazah/records`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({
          student_id: student.id,
          nomor_urut: newUrut,
          nomor_ijazah: fullNomor,
          student_name: student.nama,
          kelas: student.kelas,
          lembaga: student.lembaga,
          tahun_ajaran: getTahunAjaran(configTglMasehi),
          tanggal_terbit: configTglMasehi,
          tanggal_terbit_hijriyah: configTglHijriyah,
          tanggal_terbit_hijriyah_arab: configTglHijriyahArab
        })
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        console.warn('Worker ijazah record POST error:', errJson.error || `HTTP ${res.status}`);
      } else {
        // Tanpa ini, sertifikat santri yang nomornya baru dibuat tercetak dengan "Nomor: ..."
        // sampai halaman dimuat ulang, karena records hanya diisi dari /api/ijazah/all.
        const next = { ...recordsRef.current, [student.id]: payload };
        recordsRef.current = next;
        setRecords(next);
      }

      return payload;
    } catch (err) {
      console.error(err);
      return null;
    }
  };

  const handleResetNomorSantri = async () => {
    if (!selectedStudentId) return;
    const ok = await confirm({
      title: 'Hapus nomor ijazah santri terpilih?',
      description: 'Nomor ijazah santri yang dipilih akan dihapus dan dapat dibuat ulang.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/ijazah/records/${encodeURIComponent(selectedStudentId)}`, {
        method: 'DELETE',
        headers: authHeader,
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        throw new Error(errJson.error || `HTTP ${res.status}`);
      }

      setRecords(prev => {
        const next = { ...prev };
        delete next[selectedStudentId];
        return next;
      });


      toast({ title: 'Nomor ijazah santri direset', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal mereset nomor ijazah',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const handleResetSemuaNomor = async () => {
    const ok = await confirm({
      title: `Hapus SEMUA nomor ijazah ${selectedLembaga}?`,
      description: 'Tindakan ini menghapus seluruh nomor ijazah lembaga terpilih dan tidak dapat dibatalkan.',
      confirmLabel: 'Hapus Semua',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      const recordsToClean = Object.keys(records).filter(id => {
        const s = students.find(x => x.id === id);
        return s && s.lembaga === selectedLembaga;
      });
      const authHeader = await getAuthHeader();
      for (const id of recordsToClean) {
        const res = await fetch(`${D1_BASE_URL}/api/ijazah/records/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: authHeader,
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          console.warn(`Worker ijazah bulk DELETE error for ${id}:`, errJson.error || `HTTP ${res.status}`);
        }

      }
      setRecords(prev => {
        const next = { ...prev };
        recordsToClean.forEach(id => delete next[id]);
        return next;
      });
      toast({
        title: `Nomor ijazah ${selectedLembaga} dihapus`,
        description: `${recordsToClean.length} nomor ijazah dihapus.`,
        variant: 'success',
      });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal menghapus nomor ijazah',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const handleFixPrefix = async () => {
    const ok = await confirm({
      title: 'Perbarui prefix semua nomor ijazah?',
      description: 'Format prefix seluruh nomor ijazah yang tersimpan untuk lembaga terpilih akan diperbarui.',
      confirmLabel: 'Perbarui',
    });
    if (!ok) return;
    try {
      const recordsToUpdate = Object.entries(records).filter(([id]) => {
        const s = students.find(x => x.id === id);
        return s && s.lembaga === selectedLembaga;
      });

      const payload: Array<IjazahRecord & Record<string, any>> = recordsToUpdate.map(([id, rec]) => {
        const s = students.find(x => x.id === id);
        const terbitDate = new Date(rec.tanggal_terbit);
        const paddedUrut = String(rec.nomor_urut).padStart(3, '0');
        const romawiBulan = BULAN_ROMAWI[terbitDate.getMonth()];
        const terbitTahun = terbitDate.getFullYear();
        const fixedNomor = `${paddedUrut}/${configPrefix}/${romawiBulan}/${terbitTahun}`;
        return {
          ...(rec as any),
          student_id: id,
          nomor_ijazah: fixedNomor,
          student_name: s?.nama || '',
          kelas: s?.kelas || '',
          lembaga: s?.lembaga || selectedLembaga,
          tahun_ajaran: getTahunAjaran(rec.tanggal_terbit),
        };
      });

      if (payload.length > 0) {
        const authHeader = await getAuthHeader();
        const res = await fetch(`${D1_BASE_URL}/api/ijazah/records`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', ...authHeader },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          const errJson = await res.json().catch(() => ({}));
          throw new Error(errJson.error || `HTTP ${res.status}`);
        }

        const byId: Record<string, IjazahRecord> = {};
        payload.forEach(p => { byId[p.student_id] = p; });
        setRecords(prev => ({ ...prev, ...byId }));
      }
      toast({ title: 'Prefix nomor ijazah diperbarui', variant: 'success' });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal merapikan prefix',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const openEditMetadataModal = (student: Student) => {
    setEditStudentId(student.id);
    setFormNama(student.nama || '');
    setFormNamaArab(student.nama_arab || '');
    setFormNisn(student.nisn || '');
    setFormTempatLahir(student.tempat_lahir || '');
    setFormTempatLahirArab(student.tempat_lahir_arab || '');
    setFormTanggalLahir(student.tanggal_lahir || '');
    setFormNamaAyah(student.nama_ayah || '');
    setFormNamaAyahArab(student.nama_ayah_arab || '');
    setIsEditModalOpen(true);
  };

  const handleSaveMetadataSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStudentId) return;
    try {
      const patch = {
        nama: formNama,
        nama_arab: formNamaArab,
        nisn: formNisn,
        tempat_lahir: formTempatLahir,
        tempatLahir: formTempatLahir,
        tempat_lahir_arab: formTempatLahirArab,
        tanggal_lahir: formTanggalLahir,
        tanggalLahir: formTanggalLahir,
        nama_ayah: formNamaAyah,
        namaAyah: formNamaAyah,
        nama_ayah_arab: formNamaAyahArab
      };
      await updateStudentD1(editStudentId, patch);
      setStudents(prev => prev.map(s => s.id === editStudentId ? { ...s, ...patch } : s));
      toast({ title: 'Metadata ijazah santri diperbarui', variant: 'success' });
      setIsEditModalOpen(false);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menyimpan metadata santri', variant: 'destructive' });
    }
  };

  // ── Auto-transliterasi nama Arab (Gemini) ─────────────────────────────────
  const openTranslitModal = () => {
    const target = students.filter(s =>
      s.lembaga === selectedLembaga &&
      (!s.nama_arab || !s.nama_ayah_arab || !s.tempat_lahir_arab)
    );
    if (target.length === 0) {
      toast({ title: `Semua santri ${selectedLembaga} sudah punya data nama Arab` });
      return;
    }
    setTranslitRows(target.map(s => ({
      id: s.id,
      nama: s.nama || '',
      nama_arab: s.nama_arab || '',
      nama_ayah: s.nama_ayah || '',
      nama_ayah_arab: s.nama_ayah_arab || '',
      tempat_lahir: s.tempat_lahir || '',
      tempat_lahir_arab: s.tempat_lahir_arab || '',
    })));
    setTranslitProgress('');
    setIsTranslitOpen(true);
  };

  const translitBatchPrompt = (items: { id: string; nama: string; nama_ayah: string; tempat_lahir: string }[]) =>
    'Tugasmu: transliterasi (alih aksara, BUKAN terjemah makna) teks Latin-Indonesia ke aksara Arab untuk ijazah resmi.\n' +
    'Aturan:\n' +
    '1. Nama berakar Arab pakai ejaan Arab baku: Ahmad→أحمد, Muhammad→محمد, Fatimah→فاطمة, Aisyah→عائشة, Zakiyah→زكية, Abdul [X]→عبد ال[X], Nur→نور, bin/binti sesuai teks.\n' +
    '2. Nama bukan Arab ditransliterasi fonetis per suku kata.\n' +
    '3. tempat_lahir (nama kota) eja fonetis, mis. Bandarlampung→باندار لامبونغ, Jakarta→جاكرتا.\n' +
    '4. Field kosong/kurang dari 2 huruf → kembalikan "".\n' +
    '5. Tanpa harakat kecuali wajib.\n' +
    'Balas HANYA JSON array, urutan sama persis dengan masukan, tiap objek {"id":"...","nama_arab":"...","nama_ayah_arab":"...","tempat_lahir_arab":"..."}.\n' +
    `Masukan:\n${JSON.stringify(items)}`;

  const parseTranslitJson = (text: string): any[] => {
    const cleaned = text.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    const start = cleaned.indexOf('[');
    const end = cleaned.lastIndexOf(']');
    if (start === -1 || end === -1) return [];
    try {
      const arr = JSON.parse(cleaned.slice(start, end + 1));
      return Array.isArray(arr) ? arr : [];
    } catch { return []; }
  };

  const runTranslit = async () => {
    if (translitBusy || translitRows.length === 0) return;
    const BATCH = 20;
    const rows = translitRows;
    setTranslitBusy(true);
    const hasil: Record<string, Partial<TranslitRow>> = {};
    try {
      for (let i = 0; i < rows.length; i += BATCH) {
        const chunk = rows.slice(i, i + BATCH);
        setTranslitProgress(`Memproses ${Math.min(i + BATCH, rows.length)}/${rows.length}…`);
        const items = chunk.map(r => ({ id: r.id, nama: r.nama, nama_ayah: r.nama_ayah, tempat_lahir: r.tempat_lahir }));
        const res = await geminiGenerate('gemini-2.5-flash', {
          contents: [{ role: 'user', parts: [{ text: translitBatchPrompt(items) }] }],
          generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
        });
        if (!res.ok) {
          const msg = await res.text().catch(() => '');
          throw new Error(`Layanan AI menolak (${res.status}). ${msg.slice(0, 120)}`);
        }
        const data = await res.json();
        const parts: any[] = data?.candidates?.[0]?.content?.parts || [];
        const text = parts.map(p => p?.text || '').join('');
        const byId: Record<string, any> = {};
        parseTranslitJson(text).forEach(p => { if (p && p.id) byId[String(p.id)] = p; });
        chunk.forEach(r => {
          const g = byId[r.id];
          if (g) hasil[r.id] = {
            nama_arab: String(g.nama_arab || '').trim(),
            nama_ayah_arab: String(g.nama_ayah_arab || '').trim(),
            tempat_lahir_arab: String(g.tempat_lahir_arab || '').trim(),
          };
        });
      }
      setTranslitRows(prev => prev.map(r => ({ ...r, ...(hasil[r.id] || {}) })));
      setTranslitProgress('Selesai. Periksa kolom Arab, sunting bila perlu, lalu Simpan.');
    } catch (err) {
      setTranslitProgress(`Gagal: ${(err as Error).message}`);
    } finally {
      setTranslitBusy(false);
    }
  };

  const editTranslitRow = (id: string, field: keyof TranslitRow, value: string) => {
    setTranslitRows(prev => prev.map(r => r.id === id ? { ...r, [field]: value } : r));
  };

  const saveTranslit = async () => {
    if (translitBusy) return;
    const terisi = translitRows.filter(r => r.nama_arab || r.nama_ayah_arab || r.tempat_lahir_arab);
    if (terisi.length === 0) {
      toast({ title: 'Belum ada hasil transliterasi untuk disimpan', description: 'Jalankan transliterasi dulu.', variant: 'destructive' });
      return;
    }
    setTranslitBusy(true);
    let ok = 0, gagal = 0;
    try {
      for (let i = 0; i < terisi.length; i++) {
        const r = terisi[i];
        setTranslitProgress(`Menyimpan ${i + 1}/${terisi.length}…`);
        const patch: Record<string, string> = {};
        if (r.nama_arab) patch.nama_arab = r.nama_arab;
        if (r.nama_ayah_arab) patch.nama_ayah_arab = r.nama_ayah_arab;
        if (r.tempat_lahir_arab) patch.tempat_lahir_arab = r.tempat_lahir_arab;
        const saved = await updateStudentD1(r.id, patch);
        if (saved) { ok++; setStudents(prev => prev.map(s => s.id === r.id ? { ...s, ...patch } : s)); }
        else gagal++;
      }
      setTranslitProgress(`Tersimpan ${ok}${gagal ? `, gagal ${gagal}` : ''}.`);
      toast({
        title: `Translasi tersimpan: ${ok} santri`,
        description: gagal ? `${gagal} santri gagal diperbarui.` : undefined,
        variant: gagal ? 'destructive' : 'success',
      });
    } finally {
      setTranslitBusy(false);
    }
  };

  const loadImageAsBase64 = (url: string): Promise<string> => {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        try {
          const canvas = document.createElement('canvas');
          canvas.width = img.width;
          canvas.height = img.height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0);
            resolve(canvas.toDataURL('image/png'));
          } else {
            reject(new Error('Failed to get canvas context'));
          }
        } catch (err) {
          reject(err);
        }
      };
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
      img.src = url;
    });
  };

  const preloadImages = (urls: string[]): Promise<void[]> => {
    return Promise.all(
      urls.map(url => 
        new Promise<void>((resolve, reject) => {
          const img = new Image();
          img.crossOrigin = 'anonymous';
          img.onload = () => {
            console.log(`Preloaded: ${url}, size: ${img.width}x${img.height}`);
            resolve();
          };
          img.onerror = () => {
            console.warn(`Failed to preload image: ${url}`);
            resolve(); // Continue even if image fails
          };
          img.src = url;
        })
      )
    );
  };

  const handleDownloadIndonesianPDF = async (s: any) => {
    if (!s._stats.isLulus) {
      toast({ title: 'Santri belum memenuhi syarat kelulusan Ijazah', variant: 'destructive' });
      return;
    }
    setPrintLang('id');
    setGeneratingPDF(true);
    const numRecord = await generateNomorIjazahForStudent(s);
    if (!numRecord) {
      toast({ title: 'Gagal membuat nomor ijazah otomatis', variant: 'destructive' });
      setGeneratingPDF(false);
      return;
    }

    setSelectedStudentId(s.id);
    
    setTimeout(async () => {
      if (!printPreviewRef.current) {
        toast({ title: 'Kontainer pratinjau ijazah tidak ditemukan', variant: 'destructive' });
        setGeneratingPDF(false);
        return;
      }
      try {
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pages = printPreviewRef.current.querySelectorAll('.print-page-pdf');
        if (pages.length === 0) {
          toast({ title: 'Halaman pratinjau ijazah kosong', variant: 'destructive' });
          setGeneratingPDF(false);
          return;
        }
        
        // Convert first page to image using dom-to-image
        const dataUrl1 = await domtoimage.toPng(pages[0] as HTMLElement, {
          width: 794,
          height: 1123,
          pixelRatio: 4,
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left'
          }
        });
        pdf.addImage(dataUrl1, 'PNG', 0, 0, 210, 297);
        
        if (pages[1]) {
          pdf.addPage();
          const dataUrl2 = await domtoimage.toPng(pages[1] as HTMLElement, {
            width: 794,
            height: 1123,
            pixelRatio: 4,
            style: {
              transform: 'scale(1)',
              transformOrigin: 'top left'
            }
          });
          pdf.addImage(dataUrl2, 'PNG', 0, 0, 210, 297);
        }
        
        pdf.save(`Ijazah_Indonesia_${s.nama.replace(/\s+/g, '_')}.pdf`);
      } catch (err) {
        console.error(err);
        toast({
          title: 'Gagal merender Ijazah Indonesia',
          description: (err as Error).message,
          variant: 'destructive',
        });
      } finally {
        setGeneratingPDF(false);
      }
    }, 1500);
  };

  const handleDownloadArabicPDF = async (s: any) => {
    if (!s._stats.isLulus) {
      toast({ title: 'Santri belum memenuhi syarat kelulusan Ijazah', variant: 'destructive' });
      return;
    }
    setPrintLang('ar');
    setGeneratingPDF(true);
    const numRecord = await generateNomorIjazahForStudent(s);
    if (!numRecord) {
      toast({ title: 'Gagal membuat nomor ijazah otomatis', variant: 'destructive' });
      setGeneratingPDF(false);
      return;
    }

    setSelectedStudentId(s.id);
    
    setTimeout(async () => {
      if (!printPreviewRef.current) {
        toast({ title: 'Kontainer pratinjau ijazah tidak ditemukan', variant: 'destructive' });
        setGeneratingPDF(false);
        return;
      }
      
      try {
        const pdf = new jsPDF('p', 'mm', 'a4');
        const pages = printPreviewRef.current.querySelectorAll('.print-page-pdf');
        if (pages.length === 0) {
          toast({ title: 'Halaman pratinjau ijazah kosong', variant: 'destructive' });
          setGeneratingPDF(false);
          return;
        }
        
        // Convert first page to image using dom-to-image
        const dataUrl1 = await domtoimage.toPng(pages[0] as HTMLElement, {
          width: 794,
          height: 1123,
          pixelRatio: 4,
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left'
          }
        });
        pdf.addImage(dataUrl1, 'PNG', 0, 0, 210, 297);
        
        if (pages[1]) {
          pdf.addPage();
          const dataUrl2 = await domtoimage.toPng(pages[1] as HTMLElement, {
            width: 794,
            height: 1123,
            pixelRatio: 4,
            style: {
              transform: 'scale(1)',
              transformOrigin: 'top left'
            }
          });
          pdf.addImage(dataUrl2, 'PNG', 0, 0, 210, 297);
        }
        
        pdf.save(`Ijazah_Arab_${(s.nama_arab || s.nama).replace(/\s+/g, '_')}.pdf`);
      } catch (err) {
        console.error(err);
        toast({
          title: 'Gagal merender Ijazah Arab',
          description: (err as Error).message,
          variant: 'destructive',
        });
      } finally {
        setGeneratingPDF(false);
      }
    }, 1500);
  };

  /**
   * Cetak ijazah sebagai PDF vektor (teks asli, bukan gambar).
   * Unduhan biasa meraster halaman menjadi PNG lalu menempelkannya ke jsPDF,
   * jadi teks tampak pecah saat di-zoom atau dicetak. Di sini salinan markup
   * halaman disuntikkan ke iframe tersembunyi yang membawa stylesheet aplikasi,
   * lalu dialog cetak browser dipakai — hasilnya teks tajam, Arabic tetap
   * tersambung, dan berkasnya kecil.
   */
  const printIjazahPages = async (pagesHtml: string[], title: string) => {
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;height:297mm;border:0;';
    try {
      document.body.appendChild(frame);
      const doc = frame.contentDocument;
      const win = frame.contentWindow;
      if (!doc || !win) throw new Error('Iframe cetak tidak tersedia di browser ini.');

      const assets = Array.from(document.querySelectorAll('style, link[rel="stylesheet"]'))
        .map(node => node.outerHTML)
        .join('\n');

      doc.open();
      doc.write(
        `<!doctype html><html><head><meta charset="utf-8">` +
        `<base href="${window.location.origin}/">${assets}` +
        `<title>${title}</title>` +
        `<style>@page{size:A4;margin:0}` +
        `html,body{margin:0!important;padding:0!important;background:#fff;width:210mm}` +
        `.print-page-pdf{width:210mm!important;height:297mm!important;margin:0!important;` +
        `box-shadow:none!important;border:0!important;overflow:hidden;` +
        `-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;` +
        `break-after:page;page-break-after:always}` +
        `.print-page-pdf:last-child{break-after:auto;page-break-after:auto}</style>` +
        `</head><body>${pagesHtml.join('')}</body></html>`
      );
      doc.close();

      try {
        await (win as any).fonts?.ready;
      } catch { /* font belum siap — cetak tetap jalan */ }
      await Promise.all(
        Array.from(doc.images).map(img =>
          img.complete
            ? Promise.resolve()
            : new Promise<void>(resolve => { img.onload = img.onerror = () => resolve(); })
        )
      );
      await new Promise(r => setTimeout(r, 400));

      win.focus();
      win.print();
      // Dialog cetak bisa lama; iframe dibersihkan setelah diberi waktu.
      setTimeout(() => frame.remove(), 120000);
    } catch (err) {
      frame.remove();
      throw err;
    }
  };

  const handlePrintIjazah = async () => {
    const s = activeStudent;
    if (!s) return;
    if (!s._stats.isLulus) {
      toast({ title: 'Santri belum memenuhi syarat kelulusan Ijazah', variant: 'destructive' });
      return;
    }
    setPrintLang(selectedLang);
    setGeneratingPDF(true);
    const numRecord = await generateNomorIjazahForStudent(s);
    if (!numRecord) {
      toast({ title: 'Gagal membuat nomor ijazah otomatis', variant: 'destructive' });
      setGeneratingPDF(false);
      return;
    }
    setSelectedStudentId(s.id);
    await new Promise(r => setTimeout(r, 1500));

    const shell = printPreviewRef.current;
    if (!shell) {
      toast({ title: 'Kontainer pratinjau ijazah tidak ditemukan', variant: 'destructive' });
      setGeneratingPDF(false);
      return;
    }

    try {
      const pages = Array.from(shell.querySelectorAll('.print-page-pdf'))
        .map(node => (node as HTMLElement).outerHTML);
      if (pages.length === 0) {
        toast({ title: 'Halaman pratinjau ijazah kosong', variant: 'destructive' });
        return;
      }
      await printIjazahPages(pages, `Ijazah ${s.nama}`);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal mencetak ijazah',
        description: (err as Error).message,
        variant: 'destructive',
      });
    } finally {
      setGeneratingPDF(false);
    }
  };

  /**
   * Vektor massal: DOM hanya bisa dibentuk jadi PDF vektor lewat dialog cetak
   * browser, dan satu dialog hanya memuat satu dokumen. Jadi seluruh santri
   * dikumpulkan lebih dulu (render bergantian di kontainer tersembunyi), lalu
   * halaman-halamannya ditulis sekaligus ke satu iframe — satu dialog untuk
   * semua santri, bukan satu dialog per santri.
   */
  const handleBatchPrintAllLulus = async () => {
    const lulusList = filteredStudents.filter(s => s._stats.isLulus);
    if (lulusList.length === 0) {
      toast({ title: 'Tidak ada santri lulus yang sesuai filter untuk dicetak massal', variant: 'destructive' });
      return;
    }
    const lanjutCetak = await confirm({
      title: `Cetak massal ${lulusList.length} ijazah?`,
      description:
        `${lulusList.length} santri lulus akan dikumpulkan jadi SATU dokumen vektor ` +
        `(${lulusList.length * 2} halaman). Butuh ±1 detik per santri untuk menyiapkan halaman, ` +
        `lalu SATU dialog cetak dibuka — pilih "Save as PDF". Jangan tutup tab selama proses.`,
      confirmLabel: 'Lanjutkan',
    });
    if (!lanjutCetak) return;
    if (lulusList.length > 60) {
      const tetapLanjut = await confirm({
        title: 'Dokumen cetak sangat besar',
        description:
          `Catatan: ${lulusList.length * 2} halaman dalam satu dialog cetak bisa membuat Chrome lambat ` +
          `atau macet saat menampilkan pratinjau. Lebih aman pakai tombol "Download Semua Lulus" (raster) ` +
          `atau perkecil filter.`,
        confirmLabel: 'Tetap Lanjutkan',
        tone: 'danger',
      });
      if (!tetapLanjut) return;
    }

    setPrintLang(selectedLang);
    setGeneratingPDF(true);
    setBatchProgress({ done: 0, total: lulusList.length });

    try {
      const chunks: string[] = [];
      let done = 0;

      for (const s of lulusList) {
        const numRecord = await generateNomorIjazahForStudent(s);
        if (!numRecord) {
          throw new Error(`Nomor ijazah ${s.nama} gagal dibuat — proses dihentikan agar tidak ada santri yang terlewat.`);
        }

        setSelectedStudentId(s.id);
        await new Promise(r => setTimeout(r, 1000));

        const shell = printPreviewRef.current;
        if (!shell) throw new Error('Kontainer pratinjau ijazah tidak ditemukan.');
        const pages = Array.from(shell.querySelectorAll('.print-page-pdf'));
        if (pages.length === 0) throw new Error(`Halaman cetak ${s.nama} kosong.`);
        pages.forEach(node => chunks.push((node as HTMLElement).outerHTML));

        done++;
        setBatchProgress({ done, total: lulusList.length });
      }

      await printIjazahPages(chunks, `Ijazah Gabungan ${selectedLembaga} ${selectedLang.toUpperCase()}`);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal mencetak ijazah massal',
        description: (err as Error).message,
        variant: 'destructive',
      });
    } finally {
      setGeneratingPDF(false);
      setBatchProgress(null);
      setSelectedStudentId(null);
    }
  };

  const handleBatchDownloadAllLulus = async () => {
    const lulusList = filteredStudents.filter(s => s._stats.isLulus);
    if (lulusList.length === 0) {
      toast({ title: 'Tidak ada santri lulus yang sesuai filter untuk diunduh massal', variant: 'destructive' });
      return;
    }
    const lanjutUnduh = await confirm({
      title: `Unduh ${lulusList.length} ijazah sebagai satu PDF?`,
      description:
        `${lulusList.length} santri lulus akan dirender jadi SATU berkas PDF gabungan (2 halaman per santri, 384 DPI). ` +
        `Perkiraan waktu ±${Math.max(1, Math.round(lulusList.length * 3))} detik. Jangan tutup tab selama proses.`,
      confirmLabel: 'Lanjutkan',
    });
    if (!lanjutUnduh) return;

    setPrintLang(selectedLang); // sync print template lang with current UI lang
    setGeneratingPDF(true);
    
    // Preload all images before batch processing
    await preloadImages([
      '/cetak/logo/ikon-ict.png',
      '/cetak/logo/logo-mta.png'
    ]);
    
    try {
      const pdf = new jsPDF('p', 'mm', 'a4');
      setBatchProgress({ done: 0, total: lulusList.length });
      let studentIndex = 0;
      let pageWritten = 0;

      const renderPage = async (node: Element) => {
        const dataUrl = await domtoimage.toJpeg(node as HTMLElement, {
          width: 794,
          height: 1123,
          pixelRatio: 4,
          quality: 0.92,
          bgcolor: '#ffffff',
          style: {
            transform: 'scale(1)',
            transformOrigin: 'top left'
          }
        });
        if (pageWritten > 0) pdf.addPage();
        pdf.addImage(dataUrl, 'JPEG', 0, 0, 210, 297);
        pageWritten++;
      };

      for (const s of lulusList) {
        const numRecord = await generateNomorIjazahForStudent(s);
        if (!numRecord) continue;

        setSelectedStudentId(s.id);
        // Wait for DOM to re-render with new student's data
        await new Promise(r => setTimeout(r, 1200));

        if (printPreviewRef.current) {
          const pages = printPreviewRef.current.querySelectorAll('.print-page-pdf');
          if (pages.length > 0) {
            await renderPage(pages[0]);
            if (pages[1]) await renderPage(pages[1]);
          }
        }
        studentIndex++;
        setBatchProgress({ done: studentIndex, total: lulusList.length });
      }

      if (pageWritten === 0) {
        toast({ title: 'Tidak ada halaman yang berhasil dirender', variant: 'destructive' });
        return;
      }
      pdf.save(`Ijazah_Gabungan_${selectedLembaga}_${selectedLang.toUpperCase()}_${studentIndex}santri.pdf`);
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal menghasilkan ijazah gabungan massal',
        description: (err as Error).message,
        variant: 'destructive',
      });
    } finally {
      setGeneratingPDF(false);
      setBatchProgress(null);
      setSelectedStudentId(null);
    }
  };

  const lulusCount = filteredStudents.filter(s => s._stats.isLulus).length;
  const totalCount = filteredStudents.length;

  // Predikat badge color
  const getPrediakatColor = (predikat: string) => {
    if (predikat === 'MUMTAZ') return 'text-amber-600 bg-amber-50 dark:bg-amber-950/30 border-amber-200/50';
    if (predikat === 'JAYYID JIDDAN') return 'text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200/50';
    if (predikat === 'JAYYID') return 'text-sky-600 bg-sky-50 dark:bg-sky-950/30 border-sky-200/50';
    return 'text-slate-600 bg-slate-50 dark:bg-slate-800/50 border-slate-200/50';
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-[#0b0f1a] text-slate-900 dark:text-slate-100 font-sans">
      
      {/* Ambient background blobs */}
      <div className="fixed inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute -top-40 -right-40 w-96 h-96 bg-teal-500/10 dark:bg-teal-500/5 rounded-full blur-3xl" />
        <div className="absolute -bottom-40 -left-40 w-96 h-96 bg-emerald-500/10 dark:bg-emerald-500/5 rounded-full blur-3xl" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-80 h-80 bg-amber-500/5 rounded-full blur-3xl" />
      </div>

      <div className="relative z-10 p-4 md:p-8 pb-24 space-y-6 max-w-8xl mx-auto">
        
        {/* ====== HERO HEADER ====== */}
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-600 via-emerald-600 to-teal-700 dark:from-teal-900 dark:via-emerald-900 dark:to-slate-900 p-8 md:p-10 text-white shadow-2xl shadow-teal-500/20">
          {/* Background ornament */}
          <div className="absolute inset-0 overflow-hidden">
            <div className="absolute -top-20 -right-20 w-72 h-72 bg-white/5 rounded-full" />
            <div className="absolute -bottom-10 -left-10 w-48 h-48 bg-white/5 rounded-full" />
            <div className="absolute top-1/2 right-1/4 w-32 h-32 bg-white/5 rounded-full" />
            {/* Grid pattern */}
            <svg className="absolute inset-0 w-full h-full opacity-10" xmlns="http://www.w3.org/2000/svg">
              <defs>
                <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
                  <path d="M 40 0 L 0 0 0 40" fill="none" stroke="white" strokeWidth="0.5"/>
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill="url(#grid)" />
            </svg>
          </div>
          
          <div className="relative z-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="p-4 bg-white/10 backdrop-blur-sm rounded-2xl border border-white/20 shadow-lg">
                <ScrollText className="w-9 h-9 text-amber-300" />
              </div>
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[10px] font-black uppercase tracking-[0.2em] text-teal-200/80 bg-white/10 px-3 py-0.5 rounded-full border border-white/10">SIPELTA • Modul Syahadah</span>
                </div>
                <h1 className="text-2xl md:text-3xl font-black tracking-tight">Cetak Ijazah Tahfizh</h1>
                <p className="text-sm text-teal-100/80 mt-1 font-medium">Penerbitan & Manajemen Sertifikat Hafalan Al-Qur'an</p>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {loading ? (
                <div className="flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl text-xs font-bold">
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  Memuat data...
                </div>
              ) : (
                <div className="flex items-center gap-3">
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3 border border-white/10 text-center">
                    <p className="text-2xl font-black text-amber-300">{lulusCount}</p>
                    <p className="text-[9px] uppercase tracking-wider text-white/60 font-bold mt-0.5">Lulus</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3 border border-white/10 text-center">
                    <p className="text-2xl font-black">{totalCount}</p>
                    <p className="text-[9px] uppercase tracking-wider text-white/60 font-bold mt-0.5">Total</p>
                  </div>
                  <div className="bg-white/10 backdrop-blur-sm rounded-2xl px-5 py-3 border border-white/10 text-center" title="Total sesi ujian di database">
                    <p className="text-2xl font-black text-teal-200">{sessions.length}</p>
                    <p className="text-[9px] uppercase tracking-wider text-white/60 font-bold mt-0.5">Sesi Ujian</p>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* ====== ACCESS DENIED ====== */}
        {!isAdmin && (
          <div className="flex items-start gap-4 bg-red-50 dark:bg-red-950/20 p-5 rounded-2xl border border-red-200/30 dark:border-red-800/30">
            <div className="p-2 bg-red-100 dark:bg-red-950/40 rounded-xl">
              <Lock className="w-5 h-5 text-red-500" />
            </div>
            <div>
              <p className="font-black text-red-700 dark:text-red-400 text-sm">Akses Ditolak</p>
              <p className="text-red-600/80 dark:text-red-400/80 text-xs leading-relaxed mt-0.5">Halaman penerbitan dan cetak ijazah ini dikunci ketat khusus untuk Administrator Lembaga dan Super Admin SIPELTA.</p>
            </div>
          </div>
        )}

        {isAdmin && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            
            {/* ====== LEFT SIDEBAR ====== */}
            <div className="xl:col-span-4 space-y-5">
              
              {/* === CONFIG PANEL === */}
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-sm rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-sm overflow-hidden">
                
                {/* Config header - collapsible */}
                <button
                  onClick={() => setConfigOpen(v => !v)}
                  className="w-full flex items-center justify-between p-5 hover:bg-slate-50 dark:hover:bg-white/2 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-teal-100 dark:bg-teal-950/50 rounded-xl">
                      <Settings className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    </div>
                    <div className="text-left">
                      <p className="text-sm font-black text-slate-800 dark:text-slate-100">Konfigurasi Ijazah</p>
                      <p className="text-[10px] text-slate-400 font-semibold uppercase tracking-wider">{selectedLembaga} • {selectedLang === 'id' ? 'Indonesia' : 'Arab'}</p>
                    </div>
                  </div>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${configOpen ? 'rotate-180' : ''}`} />
                </button>

                {configOpen && (
                  <div className="px-5 pb-5 space-y-4 border-t border-slate-100 dark:border-white/5 pt-4">
                    
                    {/* Lembaga & Bahasa */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Lembaga</label>
                        <select
                          value={selectedLembaga}
                          onChange={e => { setSelectedLembaga(e.target.value as any); setSelectedStudentId(null); }}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer transition-all"
                        >
                          <option value="SDITA">SDITA</option>
                          <option value="SMPITA">SMPITA</option>
                          <option value="SMAITA">SMAITA</option>
                          <option value="MTA">MTA</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Bahasa</label>
                        <select
                          value={selectedLang}
                          onChange={e => setSelectedLang(e.target.value as any)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 cursor-pointer transition-all"
                        >
                          <option value="id">🇮🇩 Indonesia</option>
                          <option value="ar">🇸🇦 العربية</option>
                        </select>
                      </div>
                    </div>

                    {/* Nomor config */}
                    <div className="space-y-3">
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Nomor Awal Ijazah</label>
                        <input 
                          type="number"
                          value={configNomorAwal}
                          onChange={e => setConfigNomorAwal(Number(e.target.value))}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Format Prefix</label>
                        <input 
                          type="text"
                          value={configPrefix}
                          onChange={e => setConfigPrefix(e.target.value)}
                          placeholder="IJZ-TFHZ/SMPITA-IC-AT"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 font-mono"
                        />
                      </div>
                    </div>

                    <button
                      onClick={handleSaveNumberingConfig}
                      className="w-full py-2.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98]"
                    >
                      Simpan Konfigurasi Nomor
                    </button>

                    {/* Date configs */}
                    <div className="space-y-3 pt-1 border-t border-slate-100 dark:border-white/5">
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tanggal Terbit (Masehi)</label>
                        <input 
                          type="date"
                          value={configTglMasehi}
                          onChange={e => setConfigTglMasehi(e.target.value)}
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tanggal Hijriyah (ID)</label>
                        <input 
                          type="text"
                          value={configTglHijriyah}
                          onChange={e => setConfigTglHijriyah(e.target.value)}
                          placeholder="27 Dzulqa'dah 1447 H"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tanggal Hijriyah (Arab)</label>
                        <input 
                          type="text"
                          value={configTglHijriyahArab}
                          onChange={e => setConfigTglHijriyahArab(e.target.value)}
                          placeholder="٢٧ ذو القعدة ١٤٤٧ هـ"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 text-right font-serif"
                        />
                      </div>
                    </div>

                    {/* Danger actions */}
                    <div className="grid grid-cols-3 gap-2 pt-1 border-t border-slate-100 dark:border-white/5">
                      <button
                        onClick={handleResetNomorSantri}
                        disabled={!selectedStudentId}
                        title="Reset nomor santri terpilih"
                        className="py-2 bg-red-50 dark:bg-red-950/20 hover:bg-red-500 text-red-600 dark:text-red-400 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-wide transition-all disabled:opacity-40 active:scale-95"
                      >
                        Reset Satu
                      </button>
                      <button
                        onClick={handleResetSemuaNomor}
                        title="Reset seluruh nomor lembaga aktif"
                        className="py-2 bg-red-50 dark:bg-red-950/20 hover:bg-red-600 text-red-600 dark:text-red-400 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-wide transition-all active:scale-95"
                      >
                        Reset All
                      </button>
                      <button
                        onClick={handleFixPrefix}
                        title="Perbarui prefix massal"
                        className="py-2 bg-amber-50 dark:bg-amber-950/20 hover:bg-amber-500 text-amber-600 dark:text-amber-400 hover:text-white rounded-xl text-[9px] font-black uppercase tracking-wide transition-all active:scale-95"
                      >
                        Fix Prefix
                      </button>
                    </div>

                    {/* Auto-transliterasi nama Arab */}
                    <div className="pt-1 border-t border-slate-100 dark:border-white/5">
                      <button
                        onClick={openTranslitModal}
                        className="w-full py-2.5 flex items-center justify-center gap-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider shadow-lg shadow-violet-500/20 transition-all active:scale-[0.98]"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Isi Otomatis Nama Arab
                      </button>
                      <p className="text-[9px] text-slate-400 font-semibold mt-1.5 leading-relaxed">
                        Menyalin lafal Indonesia → aksara Arab untuk santri {selectedLembaga} yang belum punya, memakai AI. Hasil direview dulu sebelum disimpan.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* === STUDENT LIST PANEL === */}
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-sm rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-sm overflow-hidden">
                
                {/* Panel header */}
                <div className="flex items-center justify-between p-5 border-b border-slate-100 dark:border-white/5">
                  <div className="flex items-center gap-3">
                    <div className="p-2 bg-emerald-100 dark:bg-emerald-950/50 rounded-xl">
                      <Users className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-black text-slate-800 dark:text-slate-100">Daftar Santri</p>
                      <p className="text-[10px] text-slate-400 font-semibold">{lulusCount} lulus dari {totalCount} santri</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setOnlyLulus(prev => !prev)}
                      title="Klik untuk menampilkan hanya santri yang lulus"
                      className={`text-[8px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border transition-all cursor-pointer active:scale-95 ${
                        onlyLulus
                          ? 'text-teal-600 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/40 border-teal-200/30 dark:border-teal-800/30 hover:bg-teal-100 dark:hover:bg-teal-950/60'
                          : 'text-slate-500 bg-slate-50/80 dark:bg-slate-800/80 border-slate-200/50 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {onlyLulus ? '✓ Hanya Lulus' : 'Semua Status'}
                    </button>
                    <button
                      onClick={() => setOnlyKelasAkhir(prev => !prev)}
                      title="Klik untuk beralih antara semua kelas dan kelas akhir saja"
                      className={`text-[8px] font-black uppercase tracking-wider px-2.5 py-1 rounded-lg border transition-all cursor-pointer active:scale-95 ${
                        onlyKelasAkhir
                          ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/30 dark:border-emerald-800/30 hover:bg-emerald-100 dark:hover:bg-emerald-950/60'
                          : 'text-slate-500 bg-slate-50/80 dark:bg-slate-800/80 border-slate-200/50 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-700'
                      }`}
                    >
                      {onlyKelasAkhir ? 'Kelas Akhir' : 'Semua Kelas'}
                    </button>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  {/* Search */}
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input 
                      type="text"
                      placeholder="Cari nama, kelas, NISN..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl pl-9 pr-4 py-2.5 text-xs outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 placeholder:text-slate-400"
                    />
                  </div>

                  {/* Progress bar */}
                  {totalCount > 0 && (
                    <div className="space-y-1">
                      <div className="flex items-center justify-between text-[9px] font-bold text-slate-400 uppercase tracking-wider">
                        <span>Kelulusan</span>
                        <span>{Math.round((lulusCount / totalCount) * 100)}%</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div 
                          className="h-full bg-gradient-to-r from-teal-500 to-emerald-500 rounded-full transition-all duration-700"
                          style={{ width: `${(lulusCount / totalCount) * 100}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {/* Student list */}
                  <div className="space-y-2 max-h-[360px] overflow-y-auto pr-0.5 -mr-1 custom-scrollbar">
                    {filteredStudents.length === 0 ? (
                      <div className="py-10 text-center space-y-2">
                        <div className="w-12 h-12 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center mx-auto">
                          <Info className="w-5 h-5 text-slate-400" />
                        </div>
                        <p className="text-xs font-bold text-slate-400">Tidak ada santri yang sesuai filter.</p>
                      </div>
                    ) : (
                      filteredStudents.map(s => {
                        const isSel = s.id === selectedStudentId;
                        const hasNo = !!records[s.id];
                        const initials = getInitials(s.nama);
                        const gradient = getAvatarGradient(s.nama);
                        const juzPct = Math.min((s._stats.totalPassedJuz / 30) * 100, 100);
                        
                        return (
                          <div 
                            key={s.id}
                            onClick={() => setSelectedStudentId(s.id)}
                            className={`group relative p-3 rounded-2xl border cursor-pointer transition-all duration-150 ${
                              isSel 
                                ? 'bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-950/30 dark:to-emerald-950/30 border-teal-300/60 dark:border-teal-700/40 shadow-sm' 
                                : 'bg-slate-50/60 dark:bg-slate-800/20 hover:bg-slate-50 dark:hover:bg-slate-800/40 border-slate-200/60 dark:border-white/5 hover:border-slate-300/60'
                            }`}
                          >
                            <div className="flex items-center gap-3">
                              {/* Avatar */}
                              <div className={`w-9 h-9 rounded-xl bg-gradient-to-br ${gradient} flex items-center justify-center shrink-0`}>
                                <span className="text-[10px] font-black text-white">{initials}</span>
                              </div>

                              {/* Info */}
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <h4 className="text-xs font-bold text-slate-700 dark:text-slate-300 truncate group-hover:text-teal-600 dark:group-hover:text-teal-400 transition-colors">
                                    {s.nama}
                                  </h4>
                                  {hasNo && (
                                    <span className="w-1.5 h-1.5 bg-teal-500 rounded-full shrink-0" title="Sudah bernomor" />
                                  )}
                                </div>
                                <div className="flex items-center gap-2 mt-0.5">
                                  <p className="text-[9px] text-slate-400 font-semibold">{s.kelas}</p>
                                  <span className="text-slate-500 dark:text-slate-400">•</span>
                                  <p className="text-[9px] font-bold text-slate-500">{s._stats.totalPassedJuz} Juz</p>
                                </div>
                                {/* Juz progress */}
                                <div className="mt-1.5 h-1 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                                  <div 
                                    className={`h-full rounded-full transition-all duration-500 ${s._stats.isLulus ? 'bg-gradient-to-r from-teal-400 to-emerald-500' : 'bg-gradient-to-r from-slate-400 to-slate-500'}`}
                                    style={{ width: `${juzPct}%` }}
                                  />
                                </div>
                              </div>

                              {/* Status & actions */}
                              <div className="flex flex-col items-end gap-1.5 shrink-0">
                                <span className={`text-[8px] font-black px-1.5 py-0.5 rounded-md uppercase tracking-wide ${
                                  s._stats.isLulus 
                                    ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400' 
                                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                                }`}>
                                  {s._stats.isLulus ? '✓ Lulus' : 'Belum'}
                                </span>
                                <button
                                  onClick={e => { e.stopPropagation(); openEditMetadataModal(s); }}
                                  className="p-1 hover:bg-teal-100 dark:hover:bg-teal-950/40 text-slate-400 hover:text-teal-600 rounded-lg transition-all"
                                  title="Edit metadata ijazah"
                                >
                                  <Edit className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {/* Batch download */}
                <div className="p-4 border-t border-slate-100 dark:border-white/5">
                  <button
                    onClick={handleBatchDownloadAllLulus}
                    disabled={lulusCount === 0 || generatingPDF}
                    className="w-full py-3 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-2xl text-xs font-black uppercase tracking-wider shadow-lg shadow-teal-500/20 active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {generatingPDF ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        {batchProgress ? `Memproses ${batchProgress.done}/${batchProgress.total} santri…` : 'Memproses...'}
                      </>
                    ) : (
                      <>
                        <Download className="w-3.5 h-3.5" />
                        Download Semua Lulus ({lulusCount})
                      </>
                    )}
                  </button>
                  <p className="mt-2 text-[9px] leading-relaxed text-slate-400 font-semibold">
                    Satu berkas PDF berisi {lulusCount} santri × 2 halaman, 384 DPI. Butuh ±3 detik per
                    santri — jangan tutup tab sampai unduhan muncul.
                  </p>
                  <button
                    onClick={handleBatchPrintAllLulus}
                    disabled={lulusCount === 0 || generatingPDF}
                    title="Semua santri digabung jadi SATU dokumen, lalu satu dialog cetak dibuka. Teks benar-benar vektor; pilih tujuan 'Save as PDF'."
                    className="mt-3 w-full py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-2xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {generatingPDF && batchProgress ? (
                      <>
                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        Menyiapkan {batchProgress.done}/{batchProgress.total} santri…
                      </>
                    ) : (
                      <>
                        <Printer className="w-3.5 h-3.5" />
                        Cetak Semua Lulus — Vektor ({lulusCount})
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            {/* ====== RIGHT AREA - PREVIEWER ====== */}
            <div className="xl:col-span-8 space-y-5">
              
              {/* Toolbar */}
              <div className="bg-white dark:bg-slate-900/80 backdrop-blur-sm rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-sm p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-violet-100 dark:bg-violet-950/50 rounded-xl">
                    <FileText className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                  </div>
                  <div>
                    <p className="text-sm font-black text-slate-800 dark:text-slate-100">Pratinjau Dokumen Ijazah</p>
                    <p className="text-[10px] text-slate-400 font-semibold">
                      {activeStudent ? activeStudent.nama : 'Pilih santri dari daftar kiri'}
                    </p>
                  </div>
                </div>

                {activeStudent && (
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => (selectedLang === 'ar' ? handleDownloadArabicPDF(activeStudent) : handleDownloadIndonesianPDF(activeStudent))}
                      disabled={!activeStudent._stats.isLulus || generatingPDF}
                      title="Langsung terunduh jadi PDF 2 halaman (depan & belakang), 384 DPI — tajam untuk dicetak, tanpa dialog browser"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-teal-500/20 active:scale-[0.97] transition-all disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{selectedLang === 'ar' ? 'Unduh PDF Arab' : 'Unduh PDF Indonesia'}</span>
                    </button>

                    <button
                      onClick={handlePrintIjazah}
                      disabled={!activeStudent._stats.isLulus || generatingPDF}
                      title="Lewat dialog cetak browser — teks benar-benar vektor; pilih tujuan 'Save as PDF'"
                      className="inline-flex items-center gap-2 px-4 py-2.5 bg-slate-800 dark:bg-slate-700 hover:bg-slate-700 dark:hover:bg-slate-600 text-white rounded-xl text-xs font-bold shadow-md active:scale-[0.97] transition-all disabled:opacity-50"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Cetak / Vektor</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Preview area */}
              {!activeStudent ? (
                <div className="bg-white dark:bg-slate-900/80 rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-sm p-20 text-center space-y-4">
                  <div className="w-20 h-20 bg-gradient-to-br from-slate-100 to-slate-200 dark:from-slate-800 dark:to-slate-700 rounded-3xl flex items-center justify-center mx-auto">
                    <ScrollText className="w-8 h-8 text-slate-400 dark:text-slate-500" />
                  </div>
                  <div>
                    <p className="text-base font-black text-slate-500 dark:text-slate-400">Belum Ada Santri Terpilih</p>
                    <p className="text-xs text-slate-400 font-semibold max-w-xs mx-auto mt-1 leading-relaxed">
                      Pilih salah satu santri di panel kiri untuk memproses nomor otomatis dan melihat pratinjau ijazah.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  
                  {/* Student quick stats */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-white/5 p-4 space-y-1">
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Juz Lulus</p>
                      <p className="text-2xl font-black text-teal-600 dark:text-teal-400">{activeStudent._stats.totalPassedJuz}</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-white/5 p-4 space-y-1">
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Rata-rata</p>
                      <p className="text-2xl font-black text-slate-800 dark:text-slate-100">{activeStudent._stats.avgScore}</p>
                    </div>
                    <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-white/5 p-4 space-y-1">
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Predikat</p>
                      <span className={`text-xs font-black px-2 py-0.5 rounded-lg border ${getPrediakatColor(activeStudent._stats.predikat)}`}>
                        {activeStudent._stats.predikat}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-slate-900/80 rounded-2xl border border-slate-200/60 dark:border-white/5 p-4 space-y-1">
                      <p className="text-[9px] font-black uppercase tracking-widest text-slate-400">Nomor</p>
                      <p className="text-xs font-black text-amber-500 dark:text-amber-400 truncate">
                        {activeStudent._record ? String(activeStudent._record.nomor_urut).padStart(3,'0') : '—'}
                      </p>
                    </div>
                  </div>

                  {/* Certificate preview */}
                  <div className="bg-gradient-to-br from-slate-200 to-slate-300 dark:from-slate-950 dark:to-slate-900 p-6 rounded-3xl border border-slate-300/50 dark:border-white/5 overflow-x-auto">
                    
                    {/* Preview label */}
                    <div className="flex items-center gap-2 mb-4">
                      <div className="w-2 h-2 rounded-full bg-red-500 shadow-sm shadow-red-500/50" />
                      <div className="w-2 h-2 rounded-full bg-amber-500 shadow-sm shadow-amber-500/50" />
                      <div className="w-2 h-2 rounded-full bg-emerald-500 shadow-sm shadow-emerald-500/50" />
                      <span className="text-[10px] font-bold text-slate-500 dark:text-slate-400 ml-2 uppercase tracking-wider">Pratinjau Cetak</span>
                    </div>

                    <div className="flex justify-center">
                      {/* A4 Certificate */}
                      <div 
                        className="bg-white text-slate-950 w-[680px] min-h-[960px] shadow-2xl rounded-sm relative flex flex-col shrink-0"
                        style={{ 
                          fontFamily: selectedLang === 'ar' ? "'Scheherazade New', serif" : 'serif',
                          direction: selectedLang === 'ar' ? 'rtl' : 'ltr'
                        }}
                      >
                        {/* Decorative borders */}
                        <div className="absolute inset-3 border-2 border-emerald-600/70 pointer-events-none z-10" />
                        <div className="absolute inset-4 border border-amber-500/60 pointer-events-none z-10" />
                        <div className="absolute inset-5 border border-emerald-600/40 pointer-events-none z-10" />
                        <div className="relative z-10 p-8 flex-grow flex flex-col justify-between">
                          {/* KOP */}
                          <div className="flex items-center justify-between pb-3 border-b-4 border-double border-slate-950" style={{ gap: '10px', direction: 'ltr' }}>
                            <img src="/cetak/logo/ikon-ict.png" style={{ width: '97px', height: '97px', objectFit: 'contain', flexShrink: 0 }} alt="Logo ICT" />
                            <div className="text-center flex-1 min-w-0" style={{ fontFamily: 'Helvetica, Arial, sans-serif', color: '#0f172a' }}>
                              <div style={{ fontSize: '17px', fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>PONDOK PESANTREN</div>
                              <div style={{ fontSize: '10px', fontWeight: 700, letterSpacing: '0.4px', whiteSpace: 'nowrap' }}>ISLAMIC CENTRE&nbsp;&nbsp;AT-TAUHID BANGKA BELITUNG</div>
                              <div style={{ fontSize: '14px', fontWeight: 800, margin: '3px 0 2px', whiteSpace: 'nowrap' }}>MANZHUMAH TAKHOSHUSH AL QUR'AN AT-TAUHID</div>
                              <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic', fontSize: '7px', lineHeight: 1.3 }}>Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkal Pinang</div>
                            </div>
                            <img src="/cetak/logo/logo-mta.png" style={{ width: '97px', height: '97px', objectFit: 'contain', flexShrink: 0 }} alt="Logo MTA" />
                          </div>

                          {/* BISMILLAH & SHOLAWAT */}
                          <div className="text-center text-sm italic" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                            بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ
                          </div>
                          <div className="text-center text-[10px] leading-relaxed text-slate-800 mt-1" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif", direction: 'rtl' }}>
                            الْحَمْدُ لِلَّهِ وَالصَّلَاةُ وَالصَّلَامُ عَلَى رَسُولِ اللهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ الْعَلِيِّ الْعَظِيمِ
                          </div>

                          {/* TITLE */}
                          {selectedLang === 'id' ? (
                            <div className="text-center space-y-1">
                              <h2 className="text-[20px] font-bold text-slate-900" style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>IJAZAH TAHFIZH AL-QUR'AN</h2>
                              <div className="flex items-center justify-center gap-2">
                                <span className="w-8 h-[1px] bg-amber-500" />
                                <span className="w-2 h-2 bg-amber-500 rotate-45 inline-block" />
                                <span className="w-8 h-[1px] bg-amber-500" />
                              </div>
                              <p className="text-[9px] text-slate-500 font-mono font-bold tracking-widest">
                                Nomor: {activeStudent._record ? activeStudent._record.nomor_ijazah : `000/${configPrefix}/${BULAN_ROMAWI[new Date(configTglMasehi).getMonth()]}/${new Date(configTglMasehi).getFullYear()}`}
                              </p>
                            </div>
                          ) : (
                            <>
                              <div style={{ textAlign: 'center', margin: '5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                                <span>✦</span>
                                <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                              </div>
                              <div className="text-center space-y-1">
                                <h2 className="text-2xl font-black text-emerald-900" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}>إِجَازَةُ تَحْفِيظِ الْقُرْآنِ الْكَرِيمِ</h2>
                                <p className="text-[9px] text-slate-500 font-sans font-bold tracking-widest" style={{ direction: 'ltr' }}>
                                  Nomor: {activeStudent._record ? activeStudent._record.nomor_ijazah : '...'}
                                </p>
                              </div>
                              <div style={{ textAlign: 'center', margin: '5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                                <span>✦</span>
                                <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                              </div>
                            </>
                          )}

                          {/* PENGANTAR */}
                          {selectedLang === 'id' ? (
                            <>
                              <p className="text-[10px] text-center text-slate-600 leading-relaxed">
                                Kepala Manzhumah Takhoshush Al Qur'an At Tauhid Pangkal Pinang
                              </p>
                              <p className="text-[10px] text-center italic text-slate-600">
                                Menerangkan dengan sebenarnya bahwa:
                              </p>
                            </>
                          ) : (
                            <div className="text-center font-serif" style={{ margin: '10px 0 6px' }}>
                              <div className="font-bold text-[17px]" style={{ lineHeight: '1.8' }}>رَئِيسُ مَنْظُومَةِ تَخَصُّصِ الْقُرْآنِ التَّوْحِيدِ بَانْكَالْبِينَانْج</div>
                              <div className="text-[16px]" style={{ marginTop: '6px' }}>يَشْهَدُ بِصِدْقٍ وَأَمَانَةٍ أَنَّ:</div>
                            </div>
                          )}

                          {/* STUDENT INFO BOX */}
                          <div className="border border-slate-300 rounded-sm bg-slate-50/50 p-4">
                            {selectedLang === 'id' ? (
                              <div className="space-y-1.5 text-[10px]">
                                {[
                                  ['Nama', activeStudent.nama],
                                  ['Tempat/Tgl. Lahir', `${activeStudent.tempat_lahir || '___'}, ${formatTanggalIndo(activeStudent.tanggal_lahir || '') || '___'}`],
                                  ['Nama Orang Tua', activeStudent.nama_ayah || '___'],
                                  ['NISN', activeStudent.nisn || '___'],
                                ].map(([label, value]) => (
                                  <div key={label} className="grid grid-cols-5 gap-1">
                                    <span className="col-span-2 font-semibold text-slate-600">{label}</span>
                                    <span className="col-span-3 font-bold text-slate-900">: {value}</span>
                                  </div>
                                ))}
                              </div>
                            ) : (
                              <table style={{ width: '78%', margin: '8px auto', fontSize: '16px', direction: 'rtl', borderCollapse: 'collapse', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                <tbody>
                                  <tr>
                                    <td style={{ padding: '3px 8px', fontWeight: 600, width: '175px' }}>الاسم</td>
                                    <td style={{ width: '18px', textAlign: 'center', color: '#8B6914' }}>:</td>
                                    <td style={{ padding: '3px 8px' }}>{activeStudent.nama_arab || activeStudent.nama}</td>
                                  </tr>
                                  <tr>
                                    <td style={{ padding: '3px 8px', fontWeight: 600 }}>مكان / تاريخ الميلاد</td>
                                    <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                                    <td style={{ padding: '3px 8px' }}>
                                      {activeStudent.tempat_lahir_arab || activeStudent.tempat_lahir || ''}، {activeStudent.tanggal_lahir ? formatTanggalArab(activeStudent.tanggal_lahir) : ''}م
                                    </td>
                                  </tr>
                                  <tr>
                                    <td style={{ padding: '3px 8px', fontWeight: 600 }}>اسم الوالد</td>
                                    <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                                    <td style={{ padding: '3px 8px' }}>{activeStudent.nama_ayah_arab || activeStudent.nama_ayah || '-'}</td>
                                  </tr>
                                  <tr>
                                    <td style={{ padding: '3px 8px', fontWeight: 600 }}>رقم الطالب الوطني (NISN)</td>
                                    <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                                    <td style={{ padding: '3px 8px', direction: 'ltr', textAlign: 'right' }}>{activeStudent.nisn || '-'}</td>
                                  </tr>
                                </tbody>
                              </table>
                            )}
                          </div>

                          {/* ACHIEVEMENT */}
                          <div className="text-center space-y-2 py-2" style={{ fontFamily: selectedLang === 'ar' ? "'Scheherazade New', 'Amiri', serif" : 'serif' }}>
                            {selectedLang === 'id' ? (
                              <>
                                <p className="text-[10px] text-slate-600">Telah menyelesaikan hafalan Al-Qur'an sebanyak</p>
                                <h3 className="text-xl font-black text-slate-900">{activeStudent._stats.totalPassedJuz} JUZ</h3>
                                <p className="text-[10px] text-slate-600">dan dinyatakan LULUS dalam Ujian Tahfizh Akhir</p>
                                <p className="text-[9px] text-slate-500">yang diselenggarakan oleh Manzhumah Takhoshush Al Qur'an At Tauhid Pangkal Pinang</p>
                                <p className="text-[9px] text-slate-500">Tahun Ajaran {activeStudent._record ? getTahunAjaran(activeStudent._record.tanggal_terbit) : getTahunAjaran(configTglMasehi)}</p>
                                <p className="text-[10px] text-slate-600 mt-1">dengan Predikat:</p>
                                <div className="inline-block border border-slate-950 px-6 py-1 font-bold">
                                  <h4 className="text-[13px] font-bold text-slate-900">{PREDIKAT_INDO[activeStudent._stats.predikat] || activeStudent._stats.predikat}</h4>
                                </div>
                              </>
                            ) : (
                              <>
                                <div className="text-center" style={{ margin: '10px 0 4px', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                  <div style={{ fontSize: '16px', lineHeight: 2 }}>قَدْ أَتَمَّ حِفْظَ الْقُرْآنِ الْكَرِيمِ بِمِقْدَارِ</div>
                                  <span style={{ fontFamily: 'Amiri, serif', fontSize: '38px', fontWeight: 700, color: '#7a5b10' }}>{toArabicNumeral(activeStudent._stats.totalPassedJuz)}</span>
                                  <span style={{ fontSize: '22px', fontWeight: 700, color: '#7a5b10', marginRight: '10px' }}>أَجْزَاء</span>
                                </div>
                                <div className="text-center" style={{ margin: '10px 0', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                  <div style={{ display: 'inline-block', border: '1px solid #000', padding: '4px 40px', fontSize: '20px', fontWeight: 700 }}>
                                    <span style={{ fontSize: '15px', fontWeight: 'normal' }}>بِتَقْدِيرٍ: </span>
                                    <span style={{ color: '#7a5b10' }}>{PREDIKAT_ARAB[activeStudent._stats.predikat] || 'مَقْبُول'}</span>
                                  </div>
                                </div>
                                <div className="text-center" style={{ fontSize: '11.5px', lineHeight: 1.7, margin: '8px auto', maxWidth: '490px', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                  صَدَرَتْ هَذِهِ الْإِجَازَةُ دَلِيلاً رَسْمِيًّا عَلَى إِنْجَازِ الْحِفْظِ،<br />
                                  وَتَذْكِيرًا بِالْأَمَانَةِ فِي الْمُحَافَظَةِ عَلَى الْقُرْآنِ الْكَرِيمِ وَتَطْبِيقِهِ.
                                </div>
                                <hr style={{ border: 'none', borderTop: '1px solid #c8a84b', margin: '8px 0 6px' }} />
                              </>
                            )}
                          </div>

                          {/* DATES & SIGNATURES */}
                          <div className="mt-auto space-y-4" style={{ fontFamily: selectedLang === 'ar' ? "'Scheherazade New', 'Amiri', serif" : 'serif' }}>
                            <div className="text-center text-[9px] space-y-0.5 text-slate-600">
                              {selectedLang === 'id' ? (
                                <>
                                  <p>Pangkal Pinang, {activeStudent._record ? formatTanggalIndo(activeStudent._record.tanggal_terbit) : formatTanggalIndo(configTglMasehi)}</p>
                                  <p className="text-[9px] text-slate-500">{activeStudent._record?.tanggal_terbit_hijriyah || configTglHijriyah}</p>
                                </>
                              ) : (
                                <>
                                  <p style={{ textAlign: 'center', fontSize: '13px', margin: '6px 0 0', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                    بَانْكَالْبِينَانْج، {(() => {
                                      const ijDate = activeStudent._record?.tanggal_terbit ? new Date(activeStudent._record.tanggal_terbit) : (configTglMasehi ? new Date(configTglMasehi) : new Date());
                                      const day = toArabicNumeral(ijDate.getDate());
                                      const month = BULAN_ARAB[ijDate.getMonth()];
                                      const year = toArabicNumeral(ijDate.getFullYear());
                                      return `${day} ${month} ${year}م`;
                                    })()}
                                  </p>
                                  <p style={{ textAlign: 'center', fontSize: '13px', margin: '2px 0 0', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                                    {activeStudent._record?.tanggal_terbit_hijriyah_arab || configTglHijriyahArab}
                                  </p>
                                </>
                              )}
                            </div>
                            
                            <div className="pt-2 border-t border-slate-200">
                              {selectedLang === 'id' ? (
                                <div className="grid grid-cols-2 gap-4 text-center text-[10px]">
                                  <div className="space-y-1">
                                    <p className="font-semibold text-slate-500">{SIGNATORIES.mudir.jabatan}</p>
                                    <div className="h-12" />
                                    <p className="font-bold text-slate-800 border-b border-slate-400 pb-0.5 inline-block">{SIGNATORIES.mudir.nama}</p>
                                  </div>
                                  <div className="space-y-1">
                                    <p className="font-semibold text-slate-500">{SIGNATORIES.rais_mta.jabatan}</p>
                                    <div className="h-12" />
                                    <p className="font-bold text-slate-800 border-b border-slate-400 pb-0.5 inline-block">{SIGNATORIES.rais_mta.nama}</p>
                                  </div>
                                </div>
                              ) : (
                                <div className="flex justify-between" style={{ padding: '0 20px', marginTop: '14px', direction: 'rtl' }}>
                                  <div style={{ textAlign: 'center', width: '210px' }}>
                                    <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>مُدِيرُ الْمَعْهَد</div>
                                    <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>الأستاذ علي أغوستيان بحري، S.Pt., Lc.</div>
                                  </div>
                                  <div style={{ textAlign: 'center', width: '210px' }}>
                                    <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>رَئِيسُ مَنْظُومَةِ تَخَصُّصِ الْقُرْآنِ</div>
                                    <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>أَزَالِي</div>
                                  </div>
                                </div>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Corner ornaments */}
                        <div className="absolute top-2 left-2 w-6 h-6 border-l-2 border-t-2 border-emerald-600/80" />
                        <div className="absolute top-2 right-2 w-6 h-6 border-r-2 border-t-2 border-emerald-600/80" />
                        <div className="absolute bottom-2 left-2 w-6 h-6 border-l-2 border-b-2 border-emerald-600/80" />
                        <div className="absolute bottom-2 right-2 w-6 h-6 border-r-2 border-b-2 border-emerald-600/80" />
                      </div>
                    </div>
                  </div>

                  {/* Transkrip preview (collapsible table) */}
                  {activeStudent._stats.passedJuz.length > 0 && (
                    <div className="bg-white dark:bg-slate-900/80 rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-sm overflow-hidden">
                      <div className="flex items-center gap-3 p-5 border-b border-slate-100 dark:border-white/5">
                        <div className="p-2 bg-indigo-100 dark:bg-indigo-950/50 rounded-xl">
                          <BookOpen className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        </div>
                        <p className="text-sm font-black text-slate-800 dark:text-slate-100">Transkrip Nilai Juz</p>
                        <span className="ml-auto text-[10px] font-black text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">{activeStudent._stats.passedJuz.length} Juz</span>
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs">
                          <thead>
                            <tr className="bg-slate-50 dark:bg-slate-800/50">
                              <th className="text-left px-5 py-3 font-black text-slate-500 uppercase tracking-widest text-[9px]">No</th>
                              <th className="text-left px-5 py-3 font-black text-slate-500 uppercase tracking-widest text-[9px]">Juz Al-Qur'an</th>
                              <th className="text-right px-5 py-3 font-black text-slate-500 uppercase tracking-widest text-[9px]">Skor</th>
                              <th className="text-right px-5 py-3 font-black text-slate-500 uppercase tracking-widest text-[9px]">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                            {activeStudent._stats.passedJuz.map((item: any, idx: number) => (
                              <tr key={idx} className="hover:bg-slate-50 dark:hover:bg-white/2 transition-colors">
                                <td className="px-5 py-3 font-bold text-slate-500">{idx + 1}</td>
                                <td className="px-5 py-3 font-bold text-slate-800 dark:text-slate-200">Juz {item.juz}</td>
                                <td className="px-5 py-3 text-right font-black text-teal-600 dark:text-teal-400">{item.score}</td>
                                <td className="px-5 py-3 text-right">
                                  <span className="inline-flex items-center gap-1 text-[9px] font-black px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400">
                                    <CheckCircle2 className="w-2.5 h-2.5" />
                                    LULUS
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                          <tfoot>
                            <tr className="bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-950/20 dark:to-emerald-950/20 border-t-2 border-teal-200/50 dark:border-teal-800/30">
                              <td colSpan={2} className="px-5 py-3 text-left font-black text-slate-500 uppercase tracking-widest text-[9px]">Rata-rata</td>
                              <td colSpan={2} className="px-5 py-3 text-right font-black text-teal-600 dark:text-teal-400">{activeStudent._stats.avgScore}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ====== HIDDEN PDF RENDER CONTAINER ====== */}
      {activeStudent && (
        <div className="absolute -left-[9999px] -top-[9999px] overflow-hidden">
          <div ref={printPreviewRef} className="space-y-12">
            
            {printLang === 'ar' ? (
              <>
                {/* Page 1: Arabic Syahadah */}
                <div 
                  className="print-page-pdf bg-white text-slate-950 p-[10mm] w-[794px] h-[1123px] shadow-none border-0 relative flex flex-col justify-between" 
                  style={{ 
                    fontFamily: "'Scheherazade New', 'Amiri', serif", 
                    direction: 'rtl'
                  }}
                >
                  <div className="absolute inset-3 border-2 border-black pointer-events-none z-10" />
                  <div className="relative z-10 p-[3mm] space-y-6 flex-grow flex flex-col justify-between">
                    {/* Header Kop */}
                    <div className="flex items-center justify-between pb-2 border-b-4 border-double border-slate-950" style={{ gap: '10px', direction: 'ltr' }}>
                      <img src="/cetak/logo/ikon-ict.png" crossOrigin="anonymous" className="object-contain shrink-0" style={{ width: '30mm', height: '30mm' }} alt="Logo Ponpes" />
                      <div className="text-center flex-1 min-w-0" style={{ fontFamily: 'Helvetica, Arial, sans-serif', color: '#000000' }}>
                        <div style={{ fontSize: '20px', fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>PONDOK PESANTREN</div>
                        <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>ISLAMIC CENTRE&nbsp;&nbsp;AT-TAUHID BANGKA BELITUNG</div>
                        <div style={{ fontSize: '16px', fontWeight: 800, margin: '3px 0 2px', whiteSpace: 'nowrap' }}>MANZHUMAH TAKHOSHUSH AL QUR'AN AT-TAUHID</div>
                        <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic', fontSize: '8.5px', lineHeight: 1.3 }}>Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkal Pinang</div>
                      </div>
                      <img src="/cetak/logo/logo-mta.png" crossOrigin="anonymous" className="object-contain shrink-0" style={{ width: '30mm', height: '30mm' }} alt="Logo MTA" />
                    </div>

                    <div className="text-center font-serif text-base italic mt-2" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}>بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ</div>
                    <div className="text-center font-serif text-xs leading-relaxed text-slate-800" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif", direction: 'rtl' }}>
                      الْحَمْدُ لِلَّهِ وَالصَّلَاةُ وَالصَّلَامُ عَلَى رَسُولِ اللهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ الْعَلِيِّ الْعَظِيمِ
                    </div>
                    
                    <div style={{ textAlign: 'center', margin: '5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                      <span>✦</span>
                      <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                    </div>
                    <div className="text-center space-y-2.5">
                      <h2 className="text-3xl font-black font-serif text-emerald-900" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif", lineHeight: 1.45 }}>إِجَازَةُ تَحْفِيظِ الْقُرْآنِ الْكَرِيمِ</h2>
                      <p className="text-[11px] text-slate-600 font-sans" style={{ direction: 'ltr' }}>Nomor: {activeStudent._record ? activeStudent._record.nomor_ijazah : '...'}</p>
                    </div>
                    <div style={{ textAlign: 'center', margin: '5px 0', display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                      <span>✦</span>
                      <span style={{ flex: 1, height: '1px', background: 'linear-gradient(to right,transparent,#000,transparent)' }}></span>
                    </div>

                    <div className="text-center font-serif" style={{ margin: '10px 0 6px' }}>
                      <div className="font-bold text-[17px]" style={{ lineHeight: '1.8' }}>رَئِيسُ مَنْظُومَةِ تَخَصُّصِ الْقُرْآنِ التَّوْحِيدِ بَانْكَالْبِينَانْج</div>
                      <div className="text-[16px]" style={{ marginTop: '6px' }}>يَشْهَدُ بِصِدْقٍ وَأَمَانَةٍ أَنَّ:</div>
                    </div>
                    
                    <table style={{ width: '78%', margin: '8px auto', fontSize: '16px', direction: 'rtl', borderCollapse: 'collapse', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                      <tbody>
                        <tr>
                          <td style={{ padding: '3px 8px', fontWeight: 600, width: '175px' }}>الاسم</td>
                          <td style={{ width: '18px', textAlign: 'center', color: '#8B6914' }}>:</td>
                          <td style={{ padding: '3px 8px' }}>{activeStudent.nama_arab || activeStudent.nama}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '3px 8px', fontWeight: 600 }}>مكان / تاريخ الميلاد</td>
                          <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                          <td style={{ padding: '3px 8px' }}>
                            {activeStudent.tempat_lahir_arab || activeStudent.tempat_lahir || ''}، {activeStudent.tanggal_lahir ? formatTanggalArab(activeStudent.tanggal_lahir) : ''}م
                          </td>
                        </tr>
                        <tr>
                          <td style={{ padding: '3px 8px', fontWeight: 600 }}>اسم الوالد</td>
                          <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                          <td style={{ padding: '3px 8px' }}>{activeStudent.nama_ayah_arab || activeStudent.nama_ayah || '-'}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '3px 8px', fontWeight: 600 }}>رقم الطالب الوطني (NISN)</td>
                          <td style={{ textAlign: 'center', color: '#8B6914' }}>:</td>
                          <td style={{ padding: '3px 8px', direction: 'ltr', textAlign: 'right' }}>{activeStudent.nisn || '-'}</td>
                        </tr>
                      </tbody>
                    </table>

                    <div className="text-center font-serif" style={{ margin: '10px 0 4px', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                      <div style={{ fontSize: '16px', lineHeight: 2 }}>قَدْ أَتَمَّ حِفْظَ الْقُرْآنِ الْكَرِيمِ بِمِقْدَارِ</div>
                      <span style={{ fontFamily: 'Amiri, serif', fontSize: '38px', fontWeight: 700, color: '#7a5b10' }}>{toArabicNumeral(activeStudent._stats.totalPassedJuz)}</span>
                      <span style={{ fontSize: '22px', fontWeight: 700, color: '#7a5b10', marginRight: '10px' }}>أَجْزَاء</span>
                    </div>

                    <div className="text-center font-serif" style={{ margin: '10px 0', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                      <div style={{ display: 'inline-block', border: '1px solid #000', padding: '4px 40px', fontSize: '20px', fontWeight: 700 }}>
                        <span style={{ fontSize: '15px', fontWeight: 'normal' }}>بِتَقْدِيرٍ: </span>
                        <span style={{ color: '#7a5b10' }}>{PREDIKAT_ARAB[activeStudent._stats.predikat] || 'مَقْبُول'}</span>
                      </div>
                    </div>

                    <div className="text-center font-serif" style={{ fontSize: '11.5px', lineHeight: 1.7, margin: '8px auto', maxWidth: '490px', fontFamily: "'Scheherazade New', 'Amiri', serif" }}>
                      صَدَرَتْ هَذِهِ الْإِجَازَةُ دَلِيلاً رَسْمِيًّا عَلَى إِنْجَازِ الْحِفْظِ،<br />
                      وَتَذْكِيرًا بِالْأَمَانَةِ فِي الْمُحَافَظَةِ عَلَى الْقُرْآنِ الْكَرِيمِ وَتَطْبِيقِهِ.
                    </div>

                    <hr style={{ border: 'none', borderTop: '1px solid #c8a84b', margin: '8px 0 6px' }} />

                    <div className="space-y-4 font-serif">
                      <div className="text-center text-[10px] space-y-0.5">
                        <p style={{ fontSize: '13px', margin: '6px 0 0' }}>
                          بَانْكَالْبِينَانْج، {(() => {
                            const ijDate = activeStudent._record?.tanggal_terbit ? new Date(activeStudent._record.tanggal_terbit) : (configTglMasehi ? new Date(configTglMasehi) : new Date());
                            const day = toArabicNumeral(ijDate.getDate());
                            const month = BULAN_ARAB[ijDate.getMonth()];
                            const year = toArabicNumeral(ijDate.getFullYear());
                            return `${day} ${month} ${year}م`;
                          })()}
                        </p>
                        <p style={{ fontSize: '13px', margin: '2px 0 0' }}>
                          {activeStudent._record?.tanggal_terbit_hijriyah_arab || configTglHijriyahArab}
                        </p>
                      </div>
                      <div className="flex justify-between" style={{ padding: '0 20px', marginTop: '14px', direction: 'rtl' }}>
                        <div style={{ textAlign: 'center', width: '210px' }}>
                          <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>مُدِيرُ الْمَعْهَد</div>
                          <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>الأستاذ علي أغوستيان بحري، S.Pt., Lc.</div>
                        </div>
                        <div style={{ textAlign: 'center', width: '210px' }}>
                          <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>رَئِيسُ مَنْظُومَةِ تَخَصُّصِ الْقُرْآنِ</div>
                          <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>أَزَالِي</div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Page 2: Arabic Transkrip */}
                <div 
                  className="print-page-pdf bg-white text-slate-950 p-[10mm] w-[794px] h-[1123px] shadow-none border-0 relative flex flex-col justify-between" 
                  style={{ 
                    fontFamily: "'Scheherazade New', 'Amiri', serif", 
                    direction: 'rtl'
                  }}
                >
                  <div className="absolute inset-3 border-2 border-black pointer-events-none z-10" />
                  <div className="relative z-10 p-[3mm] flex-grow flex flex-col justify-between">
                    <div style={{ padding: '20px 12px' }}>
                      <h2 style={{ textAlign: 'center', fontSize: '22px', fontWeight: 700, marginBottom: '4px' }}>نَتَائِجُ الامْتِحَانِ النِّهَائِيِّ لِلتَّحْفِيظِ</h2>
                      <p style={{ textAlign: 'center', fontSize: '14px', marginBottom: '20px' }}>
                        لِلْعَامِ الدِّرَاسِيِّ {(() => {
                          const ta = activeStudent._record ? getTahunAjaran(activeStudent._record.tanggal_terbit) : getTahunAjaran(configTglMasehi);
                          const parts = ta.split('/');
                          return `${toArabicNumeral(parts[0])} / ${toArabicNumeral(parts[1])}`;
                        })()}م
                      </p>
                      
                      <table style={{ width: '80%', margin: '0 auto 16px', fontSize: '14px', borderCollapse: 'collapse' }}>
                        <tbody>
                          <tr>
                            <td style={{ padding: '4px 8px', fontWeight: 600, width: '130px' }}>الاسم</td>
                            <td style={{ width: '14px' }}>:</td>
                            <td>{activeStudent.nama_arab || activeStudent.nama}</td>
                          </tr>
                          <tr>
                            <td style={{ padding: '4px 8px', fontWeight: 600 }}>الفصل</td>
                            <td>:</td>
                            <td>{activeStudent.kelas}</td>
                          </tr>
                        </tbody>
                      </table>

                      <table style={{ width: '88%', margin: '0 auto', borderCollapse: 'collapse', fontSize: '14px' }}>
                        <thead>
                          <tr style={{ background: '#f5f0e8' }}>
                            <th style={{ border: '1.5px solid #000', padding: '8px 12px', width: '50px', textAlign: 'center' }}>الرقم</th>
                            <th style={{ border: '1.5px solid #000', padding: '8px 12px', textAlign: 'center' }}>الجزء المُمْتَحَن</th>
                            <th style={{ border: '1.5px solid #000', padding: '8px 12px', width: '70px', textAlign: 'center' }}>الدرجة</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeStudent._stats.passedJuz.map((item: any, idx: number) => (
                            <tr key={idx}>
                              <td style={{ border: '1px solid #000', padding: '6px 10px', textAlign: 'center' }}>{toArabicNumeral(idx + 1)}</td>
                              <td style={{ border: '1px solid #000', padding: '6px 10px', textAlign: 'center' }}>الجزء {toArabicNumeral(item.juz)}</td>
                              <td style={{ border: '1px solid #000', padding: '6px 10px', textAlign: 'center' }}>{toArabicNumeral(item.score)}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr style={{ background: '#f5f0e8', fontWeight: 700 }}>
                            <td colSpan={2} style={{ border: '1.5px solid #000', padding: '8px 12px', textAlign: 'center' }}>المعدّل</td>
                            <td style={{ border: '1.5px solid #000', padding: '8px 12px', textAlign: 'center' }}>{toArabicNumeral(activeStudent._stats.avgScore)}</td>
                          </tr>
                        </tfoot>
                      </table>

                      <div style={{ marginTop: '40px' }}>
                        <p style={{ textAlign: 'center', fontSize: '14px', marginBottom: '2px' }}>
                          بَانْكَالْبِينَانْج، {(() => {
                            const ijDate = activeStudent._record?.tanggal_terbit ? new Date(activeStudent._record.tanggal_terbit) : (configTglMasehi ? new Date(configTglMasehi) : new Date());
                            const day = toArabicNumeral(ijDate.getDate());
                            const month = BULAN_ARAB[ijDate.getMonth()];
                            const year = toArabicNumeral(ijDate.getFullYear());
                            return `${day} ${month} ${year}م`;
                          })()}
                        </p>
                        <p style={{ textAlign: 'center', fontSize: '14px', marginBottom: '30px' }}>
                          {activeStudent._record?.tanggal_terbit_hijriyah_arab || configTglHijriyahArab}
                        </p>
                        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '0 20px', direction: 'rtl' }}>
                          <div style={{ textAlign: 'center', width: '210px' }}>
                            <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>مُدِيرُ الْمَعْهَد</div>
                            <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>الأستاذ علي أغوستيان بحري، S.Pt., Lc.</div>
                          </div>
                          <div style={{ textAlign: 'center', width: '210px' }}>
                            <div style={{ fontWeight: 700, fontSize: '15px', marginBottom: '80px' }}>رَئِيسُ مَنْظُومَةِ تَخَصُّصِ الْقُرْآنِ</div>
                            <div style={{ borderTop: '1px solid #000', paddingTop: '5px', fontWeight: 700, fontSize: '14px' }}>أَزَالِي</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <>
                {/* Page 1: Indonesian Syahadah */}
                <div 
                  className="print-page-pdf bg-white text-slate-950 p-[10mm] w-[794px] h-[1123px] shadow-none border-0 relative flex flex-col justify-between" 
                  style={{ 
                    fontFamily: "serif", 
                    direction: 'ltr'
                  }}
                >
                  <div className="absolute inset-3 border-2 border-black pointer-events-none z-10" />
                  <div className="relative z-10 p-[3mm] space-y-6 flex-grow flex flex-col justify-between">
                    {/* Header Kop */}
                    <div className="flex items-center justify-between pb-2 border-b-4 border-double border-slate-950" style={{ gap: '10px' }}>
                      <img src="/cetak/logo/ikon-ict.png" crossOrigin="anonymous" className="object-contain shrink-0" style={{ width: '30mm', height: '30mm' }} alt="Logo Ponpes" />
                      <div className="text-center flex-1 min-w-0" style={{ fontFamily: 'Helvetica, Arial, sans-serif', color: '#000000' }}>
                        <div style={{ fontSize: '20px', fontWeight: 800, lineHeight: 1.15, whiteSpace: 'nowrap' }}>PONDOK PESANTREN</div>
                        <div style={{ fontSize: '12px', fontWeight: 700, letterSpacing: '0.5px', whiteSpace: 'nowrap' }}>ISLAMIC CENTRE&nbsp;&nbsp;AT-TAUHID BANGKA BELITUNG</div>
                        <div style={{ fontSize: '16px', fontWeight: 800, margin: '3px 0 2px', whiteSpace: 'nowrap' }}>MANZHUMAH TAKHOSHUSH AL QUR'AN AT-TAUHID</div>
                        <div style={{ fontFamily: "Georgia, 'Times New Roman', serif", fontStyle: 'italic', fontSize: '8.5px', lineHeight: 1.3 }}>Jl. Gerunggang dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkal Pinang</div>
                      </div>
                      <img src="/cetak/logo/logo-mta.png" crossOrigin="anonymous" className="object-contain shrink-0" style={{ width: '30mm', height: '30mm' }} alt="Logo MTA" />
                    </div>

                    {/* Basmalah & Sholawat Arab */}
                    <div className="text-center space-y-1 my-2">
                      <div className="font-serif text-base italic" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif" }}>بِسْمِ اللهِ الرَّحْمَنِ الرَّحِيمِ</div>
                      <div className="font-serif text-[11px] leading-relaxed text-slate-800" style={{ fontFamily: "'Scheherazade New', 'Amiri', serif", direction: 'rtl' }}>
                        الْحَمْدُ لِلَّهِ وَالصَّلَاةُ وَالصَّلَامُ عَلَى رَسُولِ اللهِ، لَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللهِ الْعَلِيِّ الْعَظِيمِ
                      </div>
                    </div>

                    <div className="text-center space-y-1">
                      <h2 className="text-[22px] font-bold text-slate-900 leading-tight" style={{ fontFamily: 'Helvetica, Arial, sans-serif' }}>IJAZAH TAHFIZH AL-QUR'AN</h2>
                      <p className="text-[9px] text-slate-500 tracking-wide">
                        Nomor: {activeStudent._record ? activeStudent._record.nomor_ijazah : `000/${configPrefix}/${BULAN_ROMAWI[new Date(configTglMasehi).getMonth()]}/${new Date(configTglMasehi).getFullYear()}`}
                      </p>
                    </div>

                    <div className="text-center space-y-1 mt-1">
                      <p className="text-[12px] font-bold text-slate-800">Kepala Manzhumah Takhoshush Al Qur'an At Tauhid Pangkal Pinang</p>
                      <p className="text-[11px] italic text-slate-600">Menerangkan dengan sebenarnya bahwa:</p>
                    </div>
                    
                    <div className="max-w-md mx-auto space-y-2 text-[12px] font-medium pl-6">
                      <div className="grid grid-cols-4 gap-1">
                        <span className="text-slate-600 font-semibold">Nama</span>
                        <span className="col-span-3 font-bold text-slate-900">: &nbsp;{activeStudent.nama}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        <span className="text-slate-600 font-semibold">Tempat/Tgl. Lahir</span>
                        <span className="col-span-3">: &nbsp;{activeStudent.tempat_lahir || '___'}, {formatTanggalIndo(activeStudent.tanggal_lahir || '') || '___'}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        <span className="text-slate-600 font-semibold">Nama Orang Tua</span>
                        <span className="col-span-3">: &nbsp;{activeStudent.nama_ayah || '___'}</span>
                      </div>
                      <div className="grid grid-cols-4 gap-1">
                        <span className="text-slate-600 font-semibold">NISN</span>
                        <span className="col-span-3">: &nbsp;{activeStudent.nisn || '___'}</span>
                      </div>
                    </div>

                    <div className="text-center space-y-2 leading-relaxed mt-2">
                      <p className="text-[11px] text-slate-700">Telah menyelesaikan hafalan Al-Qur'an sebanyak</p>
                      <h3 className="text-2xl font-black text-slate-900">{activeStudent._stats.totalPassedJuz} JUZ</h3>
                      
                      <p className="text-[11px] text-slate-700">dan dinyatakan <strong>LULUS</strong> dalam Ujian Tahfizh Akhir</p>
                      <p className="text-[10px] text-slate-600 max-w-lg mx-auto leading-tight">
                        yang diselenggarakan oleh Manzhumah Takhoshush Al Qur'an At Tauhid Pangkal Pinang<br/>
                        Tahun Ajaran {activeStudent._record ? getTahunAjaran(activeStudent._record.tanggal_terbit) : getTahunAjaran(configTglMasehi)}
                      </p>
                      
                      <p className="text-[11px] text-slate-700 mt-1">dengan Predikat:</p>
                      <div className="inline-block border border-slate-950 px-8 py-1.5 font-bold">
                        <h4 className="text-[13px] font-bold text-slate-900">
                          {PREDIKAT_INDO[activeStudent._stats.predikat] || activeStudent._stats.predikat}
                        </h4>
                      </div>
                    </div>

                    <div className="text-center text-[9px] text-slate-500 leading-tight space-y-0.5 mt-2">
                      <p>Ijazah ini diterbitkan sebagai bukti resmi pencapaian hafalan</p>
                      <p>dan sebagai pengingat amanah untuk senantiasa menjaga serta mengamalkan Al-Qur'an Al-Karim.</p>
                    </div>

                    <div className="space-y-4 pt-2 border-t border-slate-200 mt-2">
                      <div className="text-right text-[10px] text-slate-700 pr-4">
                        <p>Pangkal Pinang, {activeStudent._record ? formatTanggalIndo(activeStudent._record.tanggal_terbit) : formatTanggalIndo(configTglMasehi)}</p>
                        <p className="text-[9px] text-slate-500">{activeStudent._record?.tanggal_terbit_hijriyah || configTglHijriyah}</p>
                      </div>
                      <div className="grid grid-cols-2 gap-4 text-center text-xs">
                        <div>
                          <p className="font-semibold text-slate-500">Mudir Ma'had</p>
                          <div className="h-12" />
                          <p className="font-bold border-b border-slate-400 pb-0.5 inline-block">Ustadz Ali Agustian Bahri, S.Pt., Lc.</p>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-500">Kepala MTA</p>
                          <div className="h-12" />
                          <p className="font-bold border-b border-slate-400 pb-0.5 inline-block">Azali</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Page 2: Indonesian Transkrip */}
                <div 
                  className="print-page-pdf bg-white text-slate-950 p-[10mm] w-[794px] h-[1123px] shadow-none border-0 relative flex flex-col justify-between" 
                  style={{ 
                    fontFamily: "serif", 
                    direction: 'ltr'
                  }}
                >
                  <div className="absolute inset-3 border-2 border-black pointer-events-none z-10" />
                  <div className="relative z-10 p-[3mm] space-y-6 flex-grow flex flex-col justify-between">
                    <div className="text-center space-y-1">
                      <h3 className="text-lg font-bold uppercase tracking-wider text-slate-800">NILAI UJIAN AKHIR TAHFIZH</h3>
                      <p className="text-xs text-slate-500">Tahun Pelajaran {activeStudent._record ? getTahunAjaran(activeStudent._record.tanggal_terbit) : getTahunAjaran(configTglMasehi)}</p>
                      <hr className="border-slate-300 mt-2" />
                    </div>
                    <div className="max-w-md ml-12 space-y-1 text-xs text-left">
                      <p>Nama Siswa : {activeStudent.nama}</p>
                      <p>Kelas : {activeStudent.kelas}</p>
                    </div>
                    <div className="px-12 flex-grow">
                      <table className="w-full text-left text-xs border-collapse border border-slate-300">
                        <thead>
                          <tr className="bg-slate-100">
                            <th className="border border-slate-300 p-2.5 w-16 text-center">NO</th>
                            <th className="border border-slate-300 p-2.5">Juz yang Diuji</th>
                            <th className="border border-slate-300 p-2.5 w-28 text-center">Nilai</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeStudent._stats.passedJuz.map((item: any, idx: number) => (
                            <tr key={idx}>
                              <td className="border border-slate-300 p-2.5 text-center">{idx + 1}</td>
                              <td className="border border-slate-300 p-2.5">Juz {item.juz}</td>
                              <td className="border border-slate-300 p-2.5 text-center">{item.score}</td>
                            </tr>
                          ))}
                          <tr className="bg-slate-50 font-bold">
                            <td colSpan={2} className="border border-slate-300 p-2.5 font-bold">Rata-rata</td>
                            <td className="border border-slate-300 p-2.5 text-center">{activeStudent._stats.avgScore}</td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                    <div className="space-y-4 text-right pr-12 pt-6">
                      <p className="text-[10px] text-slate-700">Pangkal Pinang, {activeStudent._record ? formatTanggalIndo(activeStudent._record.tanggal_terbit) : formatTanggalIndo(configTglMasehi)}</p>
                      <p className="text-[9px] text-slate-500">{activeStudent._record?.tanggal_terbit_hijriyah || configTglHijriyah}</p>
                      <div className="grid grid-cols-2 gap-4 text-center text-xs">
                        <div>
                          <p className="font-semibold text-slate-500">Mudir Ma'had</p>
                          <div className="h-12" />
                          <p className="font-bold border-b border-slate-400 pb-0.5 inline-block">Ustadz Ali Agustian Bahri, S.Pt., Lc.</p>
                        </div>
                        <div>
                          <p className="font-semibold text-slate-500">Kepala MTA</p>
                          <div className="h-12" />
                          <p className="font-bold border-b border-slate-400 pb-0.5 inline-block">Azali</p>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ====== EDIT METADATA MODAL ====== */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-2xl w-full max-w-lg overflow-hidden">
            
            <div className="flex items-center justify-between p-6 bg-gradient-to-r from-teal-50 to-emerald-50 dark:from-teal-950/30 dark:to-emerald-950/30 border-b border-slate-100 dark:border-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-teal-100 dark:bg-teal-950/50 rounded-xl">
                  <Edit className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 dark:text-slate-100 text-sm">Sunting Metadata Ijazah</h3>
                  <p className="text-[10px] text-slate-400 font-semibold">Data akan tersimpan ke database santri</p>
                </div>
              </div>
              <button 
                onClick={() => setIsEditModalOpen(false)}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveMetadataSubmit} className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
              <div className="grid grid-cols-1 gap-3">
                {[
                  { label: 'Nama Lengkap (Indonesia)', value: formNama, onChange: setFormNama, required: true, dir: 'ltr' },
                  { label: 'Nama Lengkap (Arab) *', value: formNamaArab, onChange: setFormNamaArab, required: true, placeholder: 'أحمد بن فلان', dir: 'rtl', className: 'font-serif text-right' },
                ].map((field) => (
                  <div key={field.label}>
                    <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">{field.label}</label>
                    <input 
                      type="text"
                      required={field.required}
                      placeholder={field.placeholder}
                      value={field.value}
                      onChange={e => field.onChange(e.target.value)}
                      className={`w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 ${field.className || ''}`}
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">NISN</label>
                  <input type="text" value={formNisn} onChange={e => setFormNisn(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tanggal Lahir</label>
                  <input type="date" value={formTanggalLahir} onChange={e => setFormTanggalLahir(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tempat Lahir (Indo)</label>
                  <input type="text" value={formTempatLahir} onChange={e => setFormTempatLahir(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Tempat Lahir (Arab)</label>
                  <input type="text" placeholder="فانكالبينانج" value={formTempatLahirArab} onChange={e => setFormTempatLahirArab(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 text-right font-serif" />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Nama Ayah (Indo)</label>
                  <input type="text" value={formNamaAyah} onChange={e => setFormNamaAyah(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100" />
                </div>
                <div>
                  <label className="block text-[9px] font-black uppercase tracking-[0.15em] text-slate-400 mb-1.5">Nama Ayah (Arab)</label>
                  <input type="text" placeholder="فلان بن فلان" value={formNamaAyahArab} onChange={e => setFormNamaAyahArab(e.target.value)}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-xl px-4 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-teal-500/40 text-slate-800 dark:text-slate-100 text-right font-serif" />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t border-slate-100 dark:border-white/5">
                <button 
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                >
                  Batal
                </button>
                <button 
                  type="submit"
                  className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-teal-500/20 transition-all active:scale-[0.97]"
                >
                  Simpan Metadata
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {isTranslitOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-sm">
          <div className="bg-white dark:bg-slate-900 rounded-3xl border border-slate-200/60 dark:border-white/5 shadow-2xl w-full max-w-5xl overflow-hidden flex flex-col max-h-[88vh]">

            <div className="flex items-center justify-between p-5 bg-gradient-to-r from-violet-50 to-fuchsia-50 dark:from-violet-950/30 dark:to-fuchsia-950/30 border-b border-slate-100 dark:border-white/5">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-violet-100 dark:bg-violet-950/50 rounded-xl">
                  <Sparkles className="w-4 h-4 text-violet-600 dark:text-violet-400" />
                </div>
                <div>
                  <h3 className="font-black text-slate-800 dark:text-slate-100 text-sm">Isi Otomatis Nama Arab — {selectedLembaga}</h3>
                  <p className="text-[10px] text-slate-400 font-semibold">{translitRows.length} santri • hasil AI, wajib dicek sebelum disimpan</p>
                </div>
              </div>
              <button
                onClick={() => !translitBusy && setIsTranslitOpen(false)}
                disabled={translitBusy}
                className="p-2 hover:bg-slate-200 dark:hover:bg-slate-800 rounded-xl text-slate-400 transition-colors disabled:opacity-40"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-3 px-5 py-3 border-b border-slate-100 dark:border-white/5">
              <button
                onClick={runTranslit}
                disabled={translitBusy || translitRows.length === 0}
                className="px-4 py-2 bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:from-violet-500 hover:to-fuchsia-500 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all active:scale-95 disabled:opacity-50"
              >
                {translitBusy ? 'Memproses…' : 'Transliterasi Sekarang'}
              </button>
              <span className="text-[10px] font-bold text-slate-500 truncate">{translitProgress}</span>
            </div>

            <div className="flex-1 overflow-auto">
              <table className="w-full text-xs border-collapse">
                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-950 z-10">
                  <tr className="text-[9px] uppercase tracking-wider text-slate-400 font-black">
                    <th className="p-2 text-left w-8">#</th>
                    <th className="p-2 text-left">Nama (ID)</th>
                    <th className="p-2 text-right">Nama (Arab)</th>
                    <th className="p-2 text-left">Ayah (ID)</th>
                    <th className="p-2 text-right">Ayah (Arab)</th>
                    <th className="p-2 text-left">Tempat (ID)</th>
                    <th className="p-2 text-right">Tempat (Arab)</th>
                  </tr>
                </thead>
                <tbody>
                  {translitRows.map((r, idx) => (
                    <tr key={r.id} className="border-b border-slate-100 dark:border-white/5 align-top">
                      <td className="p-2 text-slate-400 font-bold">{idx + 1}</td>
                      <td className="p-2 font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap">{r.nama}</td>
                      <td className="p-1">
                        <input value={r.nama_arab} onChange={e => editTranslitRow(r.id, 'nama_arab', e.target.value)} dir="rtl" placeholder="—"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-lg px-2 py-1.5 text-xs font-serif text-right outline-none focus:ring-2 focus:ring-violet-500/40 text-slate-800 dark:text-slate-100" />
                      </td>
                      <td className="p-2 text-slate-500 whitespace-nowrap">{r.nama_ayah || '—'}</td>
                      <td className="p-1">
                        <input value={r.nama_ayah_arab} onChange={e => editTranslitRow(r.id, 'nama_ayah_arab', e.target.value)} dir="rtl" placeholder="—"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-lg px-2 py-1.5 text-xs font-serif text-right outline-none focus:ring-2 focus:ring-violet-500/40 text-slate-800 dark:text-slate-100" />
                      </td>
                      <td className="p-2 text-slate-500 whitespace-nowrap">{r.tempat_lahir || '—'}</td>
                      <td className="p-1">
                        <input value={r.tempat_lahir_arab} onChange={e => editTranslitRow(r.id, 'tempat_lahir_arab', e.target.value)} dir="rtl" placeholder="—"
                          className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/8 rounded-lg px-2 py-1.5 text-xs font-serif text-right outline-none focus:ring-2 focus:ring-violet-500/40 text-slate-800 dark:text-slate-100" />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex justify-end gap-2 p-5 border-t border-slate-100 dark:border-white/5">
              <button
                type="button"
                onClick={() => setIsTranslitOpen(false)}
                disabled={translitBusy}
                className="px-5 py-2.5 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all disabled:opacity-40"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={saveTranslit}
                disabled={translitBusy}
                className="px-5 py-2.5 bg-gradient-to-r from-teal-600 to-emerald-600 hover:from-teal-500 hover:to-emerald-500 text-white rounded-xl text-xs font-bold shadow-lg shadow-teal-500/20 transition-all active:scale-[0.97] disabled:opacity-50"
              >
                Simpan ke Database
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default IjazahPage;
