import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
// RTDB -> Cloudflare D1: drop-in pengganti RTDB (rtdbShim) dan
// rute /api/raport untuk tabel raport_data.
import { ref, set, get, remove } from '@/services/d1/rtdbShim';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { isStudentActive } from '@/utils/studentUtils';
import { useStudentData } from '@/hooks/useStudentData';
import { sesiUjianApi } from '@/services/sipaksaApi';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  FileText,
  Download,
  Settings,
  RotateCcw,
  Save,
  X,
  Volume2,
  Check,
  Search,
  Award,
  Sparkles,
  ChevronRight,
  ChevronDown,
  ExternalLink,
  Layers,
  Smartphone,
  Plus,
  Trash2,
  Edit3,
  User,
  UserCheck,
  Play,
  Printer,
  Minus,
  Clock,
  Calendar,
  Bot,
  Wand2,
  RefreshCw,
  Sliders,
  Key,
  FolderPlus,
  Library
} from 'lucide-react';
import {
  GuideDoc,
  TajwidMaterialPackage,
  ALL_PRESET_TAJWID_PACKAGES,
  PACKAGE_AL_HALQ,
  TAJWID_SAMPLE_VERSES,
  TAJWID_VERSE_BUNDLES,
  TajwidSampleVerse,
  TajwidVerseBundle
} from '@/data/tajwidPackagesData';
import {
  generatePraktikAyatWithAi,
  generateSoalPGWithAi,
  generateFullTajwidPackageWithAi,
  GeneratedPraktikAyat,
  GeneratedSoalPG,
  GeneratedExamPackage
} from '@/services/tajwidAiGeneratorService';
import { printTajwidSantriSheet } from '@/utils/printTajwidSantriSheet';

const DEFAULT_GUIDE_DATA: GuideDoc = PACKAGE_AL_HALQ.guideDoc;
const RTDB_BASE_PATH = 'panduan_materi_tajwid';

export default function PanduanUjianKelas7Page() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { currentUser, role } = useAuth();

  const [guideData, setGuideData] = useState<GuideDoc>(DEFAULT_GUIDE_DATA);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'panduan' | 'soal-pg' | 'praktik' | 'rubrik' | 'pdf' | 'ujian' | 'bank-soal'>('bank-soal');
  const [customBankPackages, setCustomBankPackages] = useState<TajwidMaterialPackage[]>([]);
  const [isSavingCustomPackage, setIsSavingCustomPackage] = useState(false);
  const [saveModalOpen, setSaveModalOpen] = useState(false);
  const [newPackageMeta, setNewPackageMeta] = useState({
    nama: '',
    jenjang: 'Semua Jenjang / Umum',
    badge: 'Bank Soal',
    deskripsi: ''
  });
  const [filterBankJenjang, setFilterBankJenjang] = useState<string>('semua');
  const [filterBankSearch, setFilterBankSearch] = useState<string>('');
  const [filterSantriJenjang, setFilterSantriJenjang] = useState<string>('7');
  const [searchQuery, setSearchQuery] = useState('');
  const [revealedKeys, setRevealedKeys] = useState<Record<number, boolean>>({});

  // ── Mode Uji Langsung Khusus Kelas 7 State ─────────────────────────────
  // Gunakan hook terpusat (Firestore/D1) agar konsisten dengan halaman lain
  const { students: rawStudentsList, loading: loadingStudents } = useStudentData();
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [searchStudentQuery, setSearchStudentQuery] = useState<string>('');
  const [filterKelas7, setFilterKelas7] = useState<string>('all'); // 'all' | '7A' | '7B' | '7C' | '7D'
  const [isStudentDropdownOpen, setIsStudentDropdownOpen] = useState(false);
  const studentDropdownRef = useRef<HTMLDivElement>(null);

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (studentDropdownRef.current && !studentDropdownRef.current.contains(e.target as Node)) {
        setIsStudentDropdownOpen(false);
      }
    };
    if (isStudentDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isStudentDropdownOpen]);
  
  // Penilaian Jawaban PG (no -> 'benar' | 'salah')
  const [pgAnswers, setPgAnswers] = useState<Record<number, 'benar' | 'salah'>>({});
  // Penilaian Kesalahan Praktik Ayat (no -> { kr: number, ks: number, kb: number })
  const [ayatErrors, setAyatErrors] = useState<Record<number, { kr: number; ks: number; kb: number }>>({});
  // Penilaian Suara (no -> 'benar' | 'salah')
  const [suaraAnswers, setSuaraAnswers] = useState<Record<number, 'benar' | 'salah'>>({});
  // Predikat Makharijul Huruf (Tajwid)
  const [makhrajPredikat, setMakhrajPredikat] = useState<'Istimewa' | 'Baik' | 'Cukup' | 'Kurang'>('Istimewa');
  const [isPredikatManual, setIsPredikatManual] = useState<boolean>(false);
  const [examNotes, setExamNotes] = useState('');
  const [isSavingExam, setIsSavingExam] = useState(false);
  const [savedExamResult, setSavedExamResult] = useState<any | null>(null);
  const [examTimer, setExamTimer] = useState(0);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const timerIntervalRef = useRef<any>(null);

  // Admin visual form editor state
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editTab, setEditTab] = useState<'info' | 'pg' | 'ayat'>('info');
  const [formDraft, setFormDraft] = useState<GuideDoc>(DEFAULT_GUIDE_DATA);
  const [saving, setSaving] = useState(false);

  // Pustaka Bank Contoh Ayat Tajwid State
  const [isVersePickerOpen, setIsVersePickerOpen] = useState(false);
  const [targetAyatIndex, setTargetAyatIndex] = useState<number | null>(null);
  const [verseCategoryFilter, setVerseCategoryFilter] = useState<string>('all');
  const [verseSearchQuery, setVerseSearchQuery] = useState<string>('');

  // ── AI Tajwid Generator State (Gemini Flash & ChatGPT) ──────────────────
  const [isAiGeneratorOpen, setIsAiGeneratorOpen] = useState(false);
  const [aiTargetType, setAiTargetType] = useState<'paket' | 'ayat' | 'pg'>('ayat');
  const [aiProvider, setAiProvider] = useState<'gemini' | 'openai'>('gemini');
  const [aiTopic, setAiTopic] = useState<string>('Hukum Nun Sukun & Tanwin (Izhar, Idgham, Iqlab, Ikhfa)');
  const [aiCustomTopic, setAiCustomTopic] = useState<string>('');
  const [aiJuzRange, setAiJuzRange] = useState<string>('Juz 1 s/d 5 (Al-Baqarah, Ali Imran, An-Nisa)');
  const [aiCustomJuz, setAiCustomJuz] = useState<string>('');
  const [aiDifficulty, setAiDifficulty] = useState<'Dasar' | 'Menengah' | 'Tantangan Tinggi'>('Menengah');
  const [aiCustomNotes, setAiCustomNotes] = useState<string>('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiGeneratedResult, setAiGeneratedResult] = useState<{
    type: 'paket' | 'ayat' | 'pg';
    packageData?: GeneratedExamPackage;
    ayatList?: GeneratedPraktikAyat[];
    pgList?: GeneratedSoalPG[];
  } | null>(null);
  const [aiCustomOpenAiKey, setAiCustomOpenAiKey] = useState<string>(() => localStorage.getItem('ic_openai_api_key') || '');
  const [showKeyConfig, setShowKeyConfig] = useState(false);

  // ── Lembar Soal Meja Santri (Standar Mushaf) State ──────────────────────
  const [isPrintSheetModalOpen, setIsPrintSheetModalOpen] = useState(false);
  const [printSheetMode, setPrintSheetMode] = useState<'santri' | 'penguji'>('santri');
  const [printSheetFontSize, setPrintSheetFontSize] = useState<'normal' | 'large' | 'extralarge'>('large');
  const [useSelectedStudentForPrint, setUseSelectedStudentForPrint] = useState(false);
  const [showStudentNamePrint, setShowStudentNamePrint] = useState<boolean>(true); // Pilihan Tampil / Tidak Tampil Label Nama Santri

  const isAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    return r === 'admin' || r === 'super_admin' || r === 'superadmin';
  }, [role]);

  const isSuperAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    return r === 'super_admin' || r === 'superadmin';
  }, [role]);

  // ── Target Periode Raport State ──────────────────────────────────────────
  const [selectedPeriodeRaport, setSelectedPeriodeRaport] = useState<'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2'>('PTS 1');

  // ── Pilihan Paket Materi Tajwid State ──────────────────────────────────
  const [selectedPackageId, setSelectedPackageId] = useState<string>('al-halq');
  const [isPackageDropdownOpen, setIsPackageDropdownOpen] = useState(false);
  const packageDropdownRef = useRef<HTMLDivElement>(null);

  // Close package dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (packageDropdownRef.current && !packageDropdownRef.current.contains(e.target as Node)) {
        setIsPackageDropdownOpen(false);
      }
    };
    if (isPackageDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isPackageDropdownOpen]);

  // Handle edit modal: ESC key & body scroll lock (prevents double scrollbars)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isEditOpen) {
        setIsEditOpen(false);
      }
    };

    if (isEditOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isEditOpen]);

  const allPackages = useMemo(() => {
    return [...ALL_PRESET_TAJWID_PACKAGES, ...customBankPackages];
  }, [customBankPackages]);

  const currentPackage = useMemo(() => {
    return allPackages.find(p => p.id === selectedPackageId) || PACKAGE_AL_HALQ;
  }, [allPackages, selectedPackageId]);

  // Fetch guide data per paket materi — one-shot get, tidak butuh real-time
  useEffect(() => {
    setLoading(true);
    const guideRef = ref(`${RTDB_BASE_PATH}/${selectedPackageId}`);
    get(guideRef)
      .then((snap) => {
        if (snap.exists()) {
          const val = snap.val();
          setGuideData({ ...currentPackage.guideDoc, ...val });
        } else {
          setGuideData(currentPackage.guideDoc);
        }
      })
      .catch((err) => {
        console.error('[PanduanUjianKelas7] guide fetch error:', err);
        setGuideData(currentPackage.guideDoc);
      })
      .finally(() => setLoading(false));

    // Reset jawaban penilaian saat ganti materi agar bersih
    setPgAnswers({});
    setAyatErrors({});
    setSuaraAnswers({});
    setIsPredikatManual(false);
    setExamNotes('');
    setSavedExamResult(null);
  }, [selectedPackageId, currentPackage]);

  // OPTIMIZED: Bank soal tajwid & students - one-time fetch parallel
  useEffect(() => {
    Promise.all([
      get(ref('bank_soal_tajwid')),
    ]).then(([bankSnap]) => {
      if (bankSnap.exists()) {
        const raw = bankSnap.val() as Record<string, any>;
        const customList: TajwidMaterialPackage[] = Object.entries(raw).map(([key, val]) => ({
          id: key,
          nama: val.nama || 'Paket Tajwid AI / Kustom',
          badge: val.badge || 'Kustom',
          jenjang: val.jenjang || 'Semua Jenjang',
          deskripsi: val.deskripsi || 'Paket soal tajwid bank soal.',
          focusRules: Array.isArray(val.focusRules) ? val.focusRules : ['Tajwid Teori & Praktik'],
          guideDoc: val.guideDoc || DEFAULT_GUIDE_DATA
        }));
        setCustomBankPackages(customList);
      } else {
        setCustomBankPackages([]);
      }
    });
  }, []);


  // Petakan data dari useStudentData hook ke format lokal yang dipakai komponen
  const studentsList = useMemo(() => {
    return rawStudentsList.map(s => ({
      id: s.id,
      nama: s.nama || '',
      kelas: (s.kelas || '').trim(),
      tingkat: (s.tingkat || s.lembaga || '').trim().toUpperCase(),
      guruHalaqah: s.guruHalaqah || '',
      id_santri: s.id_santri || s.nis || s.nisn || s.id
    })).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [rawStudentsList]);



  // Timer ujian
  useEffect(() => {
    if (isTimerRunning) {
      timerIntervalRef.current = setInterval(() => {
        setExamTimer(prev => prev + 1);
      }, 1000);
    } else if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
    }
    return () => {
      if (timerIntervalRef.current) clearInterval(timerIntervalRef.current);
    };
  }, [isTimerRunning]);

  const selectedStudent = useMemo(() => {
    return studentsList.find(s => s.id === selectedStudentId) || null;
  }, [studentsList, selectedStudentId]);

  const filteredStudents = useMemo(() => {
    return studentsList.filter(s => {
      const k = (s.kelas || '').toUpperCase().trim();
      const t = (s.tingkat || '').toUpperCase().trim();

      // Jenjang Filter
      if (filterSantriJenjang === '7') {
        const is7 = (
          k.startsWith('7') || 
          k.includes('7A') || 
          k.includes('7B') || 
          k.includes('7C') || 
          k.includes('7D') || 
          k.includes('KELAS 7') || 
          k.includes('KLAS 7') || 
          k.startsWith('VII') || 
          (t.includes('SMP') && (k.includes('7') || k.includes('VII')))
        ) && !k.startsWith('8') && !k.startsWith('9') && !k.includes('8') && !k.includes('9');
        if (!is7) return false;
      } else if (filterSantriJenjang === '8') {
        const is8 = (
          k.startsWith('8') || 
          k.includes('8A') || 
          k.includes('8B') || 
          k.includes('8C') || 
          k.includes('8D') || 
          k.includes('KELAS 8') || 
          k.includes('KLAS 8') || 
          k.startsWith('VIII') || 
          (t.includes('SMP') && (k.includes('8') || k.includes('VIII')))
        ) && !k.startsWith('9') && !k.includes('9');
        if (!is8) return false;
      } else if (filterSantriJenjang === '9') {
        const is9 = (
          k.startsWith('9') || 
          k.includes('9A') || 
          k.includes('9B') || 
          k.includes('9C') || 
          k.includes('9D') || 
          k.includes('KELAS 9') || 
          k.includes('KLAS 9') || 
          k.startsWith('IX') || 
          (t.includes('SMP') && (k.includes('9') || k.includes('IX')))
        );
        if (!is9) return false;
      } else if (filterSantriJenjang === 'sma') {
        const isSma = t.includes('SMA') || k.startsWith('10') || k.startsWith('11') || k.startsWith('12') || k.startsWith('X') || k.startsWith('XI') || k.startsWith('XII') || k.includes('SMA');
        if (!isSma) return false;
      } else if (filterSantriJenjang === 'mta') {
        const isMta = t.includes('MTA') || k.includes('MTA');
        if (!isMta) return false;
      } else if (filterSantriJenjang === 'sd') {
        const isSd = t.includes('SD') || ['1', '2', '3', '4', '5', '6'].some(num => k === num || k.startsWith(num + ' ') || k.startsWith(num + '-'));
        if (!isSd) return false;
      }

      // Filter sub-kelas 7 jika dipilih
      if (filterKelas7 === '7A' && !(k.includes('7A') || k.includes('7-A') || k.includes('7 A') || k === '7A')) return false;
      if (filterKelas7 === '7B' && !(k.includes('7B') || k.includes('7-B') || k.includes('7 B') || k === '7B')) return false;
      if (filterKelas7 === '7C' && !(k.includes('7C') || k.includes('7-C') || k.includes('7 C') || k === '7C')) return false;
      if (filterKelas7 === '7D' && !(k.includes('7D') || k.includes('7-D') || k.includes('7 D') || k === '7D')) return false;

      if (searchStudentQuery.trim()) {
        const q = searchStudentQuery.toLowerCase().trim();
        return (
          s.nama.toLowerCase().includes(q) ||
          (s.kelas || '').toLowerCase().includes(q) ||
          (s.tingkat || '').toLowerCase().includes(q) ||
          (s.guruHalaqah || '').toLowerCase().includes(q) ||
          (s.id_santri || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [studentsList, filterSantriJenjang, filterKelas7, searchStudentQuery]);

  // Filter contoh ayat tajwid siap pakai
  const filteredSampleVerses = useMemo(() => {
    return TAJWID_SAMPLE_VERSES.filter(v => {
      if (verseCategoryFilter !== 'all' && v.kategori !== verseCategoryFilter) return false;
      if (verseSearchQuery.trim()) {
        const q = verseSearchQuery.toLowerCase().trim();
        return (
          v.namaAyat.toLowerCase().includes(q) ||
          v.subKategori.toLowerCase().includes(q) ||
          v.kategoriLabel.toLowerCase().includes(q) ||
          v.kataKunci.toLowerCase().includes(q) ||
          v.fokus.toLowerCase().includes(q) ||
          v.ayatArab.includes(q)
        );
      }
      return true;
    });
  }, [verseCategoryFilter, verseSearchQuery]);

  // Kalkulasi Skor Real-Time (Modal 100)
  // PG: Tiap butir salah = -2 Poin (KS)
  // Suara: Tiap butir salah = -2 Poin (KS)
  // Praktik Ayat: Tiap KR (-1), KS (-2), KB (-3)
  const examScoreCalculation = useMemo(() => {
    let penguranganPG = 0;
    Object.values(pgAnswers).forEach(ans => {
      if (ans === 'salah') penguranganPG += 2;
    });

    let penguranganSuara = 0;
    Object.values(suaraAnswers).forEach(ans => {
      if (ans === 'salah') penguranganSuara += 2;
    });

    let penguranganAyat = 0;
    let totalKR = 0;
    let totalKS = 0;
    let totalKB = 0;

    Object.values(ayatErrors).forEach(err => {
      totalKR += (err.kr || 0);
      totalKS += (err.ks || 0);
      totalKB += (err.kb || 0);
      penguranganAyat += (err.kr || 0) * 1 + (err.ks || 0) * 2 + (err.kb || 0) * 3;
    });

    const totalPengurangan = penguranganPG + penguranganSuara + penguranganAyat;
    // Nilai Ujian Murni bermodal 100 berkurang sesuai kesalahan
    const nilaiMurniHafalan = Math.max(0, 100 - totalPengurangan);

    // Nilai Akhir berawal dari modal 100 penuh
    const nilaiAkhir = nilaiMurniHafalan;
    const isLulus = nilaiAkhir >= 75;

    return {
      penguranganPG,
      penguranganSuara,
      penguranganAyat,
      totalKR,
      totalKS,
      totalKB,
      totalPengurangan,
      nilaiMurniHafalan,
      nilaiAkhir,
      isLulus
    };
  }, [pgAnswers, suaraAnswers, ayatErrors]);

  // Predikat Makharijul Huruf Otomatis berdasarkan skor modal 100
  const autoPredikat: 'Istimewa' | 'Baik' | 'Cukup' | 'Kurang' = useMemo(() => {
    if (examScoreCalculation.nilaiAkhir >= 91) return 'Istimewa';
    if (examScoreCalculation.nilaiAkhir >= 75) return 'Baik';
    if (examScoreCalculation.nilaiAkhir >= 60) return 'Cukup';
    return 'Kurang';
  }, [examScoreCalculation.nilaiAkhir]);

  // Predikat Aktif (Otomatis atau Manual Penguji)
  const activePredikat = isPredikatManual ? makhrajPredikat : autoPredikat;

  const tajwidNumeric = useMemo(() => {
    return {
      'Istimewa': 95,
      'Baik': 85,
      'Cukup': 70,
      'Kurang': 55
    }[activePredikat] || 85;
  }, [activePredikat]);

  // Handler Pilih Santri & Mulai
  const handleSelectStudent = (stId: string) => {
    setSelectedStudentId(stId);
    setPgAnswers({});
    setAyatErrors({});
    setSuaraAnswers({});
    setIsPredikatManual(false);
    setMakhrajPredikat('Istimewa');
    setExamNotes('');
    setExamTimer(0);
    setIsTimerRunning(true);
    setSavedExamResult(null);
  };

  const handleResetExamForm = async () => {
    const ok = await confirm({
      title: 'Kosongkan penilaian santri ini?',
      description: 'Form akan dikosongkan dan dimulai dari awal.',
      confirmLabel: 'Kosongkan',
      tone: 'danger',
    });
    if (!ok) return;
    setPgAnswers({});
    setAyatErrors({});
    setSuaraAnswers({});
    setIsPredikatManual(false);
    setMakhrajPredikat('Istimewa');
    setExamNotes('');
    setExamTimer(0);
    setIsTimerRunning(true);
    setSavedExamResult(null);
  };

  // Simpan Ujian Langsung ke Firebase Realtime Database
  const handleSaveExamDirect = async () => {
    if (!selectedStudent) {
      toast({
        title: "Pilih Santri Terlebih Dahulu",
        description: "Silakan pilih santri kelas 7 yang sedang diuji.",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsSavingExam(true);
      const examinerName = (currentUser?.displayName || 'Penguji').trim();
      const sesiId = `ujian_kls7_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
      const nowISO = new Date().toISOString();

      // Buat rincian soal untuk disimpan ke DB
      const rincianSoal: any[] = [];

      // 1. Soal PG
      guideData.soalPilihanGanda.forEach(pg => {
        const status = pgAnswers[pg.no] || 'benar';
        rincianSoal.push({
          id: `pg_${pg.no}`,
          tipe: 'Teori Makhraj (PG)',
          pertanyaan: pg.pertanyaan,
          jawaban_ref: `Kunci: ${pg.kunci}`,
          skor: status === 'benar' ? 20 : 0,
          maxScore: 20,
          status,
          ks: status === 'salah' ? 1 : 0
        });
      });

      // 2. Analisis Suara
      guideData.soalAnalisisSuara.forEach(s => {
        const status = suaraAnswers[s.no] || 'benar';
        rincianSoal.push({
          id: `suara_${s.no}`,
          tipe: 'Uji Bunyi Huruf',
          pertanyaan: s.judul,
          jawaban_ref: s.instruksi,
          skor: status === 'benar' ? 20 : 0,
          maxScore: 20,
          status,
          ks: status === 'salah' ? 1 : 0
        });
      });

      // 3. Praktik Ayat
      guideData.praktikAyat.forEach(ay => {
        const err = ayatErrors[ay.no] || { kr: 0, ks: 0, kb: 0 };
        const deduct = (err.kr || 0) * 1 + (err.ks || 0) * 2 + (err.kb || 0) * 3;
        rincianSoal.push({
          id: `ayat_${ay.no}`,
          tipe: 'Praktik Pelafalan Ayat',
          pertanyaan: ay.namaAyat,
          tampil: ay.ayatArab,
          skor: Math.max(0, 10 - deduct),
          maxScore: 10,
          kr: err.kr || 0,
          ks: err.ks || 0,
          kb: err.kb || 0
        });
      });

      const currentSem = selectedPeriodeRaport.endsWith('1') ? '1' : '2';
      const targetJuz = selectedPeriodeRaport === 'PAS 2' ? 29 : 30;
      const academicYear = '2026/2027';

      const examPayload = {
        id: sesiId,
        santri_id: selectedStudent.id,
        santri_name: selectedStudent.nama,
        kelas: selectedStudent.kelas,
        tingkat: 'SMPITA',
        tipe_ujian: `${selectedPeriodeRaport} - Tahsin ${currentPackage.nama}`,
        periode: selectedPeriodeRaport,
        semester: currentSem,
        tahun_ajaran: academicYear,
        materi_display: currentPackage.nama,
        juz: targetJuz,
        paket: 1,
        status: 'selesai',
        generated_at: nowISO,
        locked_at: nowISO,
        selesai_at: nowISO,
        durasi_detik: examTimer,
        total_skor: examScoreCalculation.nilaiAkhir,
        nilai_hafalan: examScoreCalculation.nilaiAkhir,
        nilai_tajwid: tajwidNumeric,
        rata_rata: examScoreCalculation.nilaiAkhir,
        keterangan: examScoreCalculation.isLulus ? 'lulus' : 'tidak_lulus',
        penguji: examinerName,
        examiner_name: examinerName,
        catatan: examNotes || `Ujian lisan tahsin materi ${currentPackage.nama}. Predikat: ${activePredikat} (${isPredikatManual ? 'Manual Penguji' : 'Otomatis Skor'}).`,
        tajwid: {
          assessments: {
            makhraj: activePredikat,
            sifat: activePredikat === 'Istimewa' || activePredikat === 'Baik' ? 'Baik' : 'Cukup'
          },
          makhraj: activePredikat === 'Istimewa' ? 30 : activePredikat === 'Baik' ? 25 : 20,
          sifat: activePredikat === 'Istimewa' ? 30 : activePredikat === 'Baik' ? 25 : 20,
          total: tajwidNumeric
        },
        soal: rincianSoal
      };

      // 1. Simpan ke Cloudflare D1 via sesiUjianApi (satu-satunya datastore sesi ujian)
      await sesiUjianApi.create(examPayload as any);

      // 3. Sinkronkan otomatis ke modul Raport Tahfizh (Cloudflare D1 & RTDB)
      const raportKey = `${selectedStudent.id}_${selectedPeriodeRaport}_${currentSem}_${academicYear}`.replace(/\s+/g, '_').replace(/\//g, '_');
      const updatedRaportPayload = {
        id: raportKey,
        student_id: selectedStudent.id,
        exam_type: selectedPeriodeRaport,
        semester: currentSem,
        tahun_ajaran: academicYear,
        makhraj_huruf: activePredikat,
        shifatul_huruf: activePredikat === 'Istimewa' || activePredikat === 'Baik' ? 'Baik' : 'Cukup',
        catatan_makhraj: examNotes || `Makharijul huruf materi ${currentPackage.nama} (${activePredikat}, nilai: ${examScoreCalculation.nilaiAkhir}).`,
        catatan_shifatul: activePredikat === 'Istimewa' ? 'Penerapan sifatul huruf sudah sangat baik dan sempurna.' : 'Penerapan sifatul huruf sudah baik, terus dipertahankan.',
        updated_at: nowISO
      };

      // Tulis ke Cloudflare D1 /api/raport/data
      try {
        await fetch('https://sipaksa.azaseradigital.workers.dev/api/raport/data', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(updatedRaportPayload)
        });
      } catch (d1RaportErr) {
        console.warn('Gagal simpan ke D1 raport_data:', d1RaportErr);
      }

      setIsTimerRunning(false);
      setSavedExamResult(examPayload);
      toast({
        title: "Nilai Ujian Berhasil Disimpan! 🎉",
        description: `Hasil ujian ${selectedStudent.nama} (${examScoreCalculation.nilaiAkhir} - ${examScoreCalculation.isLulus ? 'LULUS' : 'REMIDI'}) resmi masuk database & Raport ${selectedPeriodeRaport}.`,
        variant: "default"
      });
    } catch (err: any) {
      toast({
        title: "Gagal Menyimpan Ujian",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsSavingExam(false);
    }
  };

  // Export Lembar Hasil ke PDF
  const handlePrintExamPDF = (sesi: any) => {
    try {
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      let y = 16;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(6, 95, 70); // Emerald 800
      doc.text("LEMBAR PENILAIAN UJIAN LISAN TAHSIN AL-QUR'AN", pageWidth / 2, y, { align: 'center' });

      y += 6;
      doc.setFontSize(10);
      doc.setTextColor(30, 41, 59);
      doc.text("PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID — SMPITA AT-TAUHID", pageWidth / 2, y, { align: 'center' });

      y += 4;
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.text(`Materi: ${sesi.materi_display || currentPackage.nama} | Standar Kelulusan: KKM 75`, pageWidth / 2, y, { align: 'center' });

      y += 4;
      doc.setDrawColor(6, 95, 70);
      doc.setLineWidth(0.8);
      doc.line(margin, y, pageWidth - margin, y);
      y += 6;

      // Info Santri
      const infoRows = [
        [
          { content: 'Nama Santri', styles: { fontStyle: 'bold' as const } },
          `:  ${sesi.santri_name}`,
          { content: 'Tanggal Ujian', styles: { fontStyle: 'bold' as const } },
          `:  ${new Date(sesi.selesai_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`
        ],
        [
          { content: 'Kelas / Jenjang', styles: { fontStyle: 'bold' as const } },
          `:  ${sesi.kelas} (SMPITA At-Tauhid)`,
          { content: 'Penguji', styles: { fontStyle: 'bold' as const } },
          `:  ${sesi.penguji}`
        ],
        [
          { content: 'Durasi Ujian', styles: { fontStyle: 'bold' as const } },
          `:  ${Math.floor((sesi.durasi_detik || 0) / 60)} Menit ${(sesi.durasi_detik || 0) % 60} Detik`,
          { content: 'Materi Ujian', styles: { fontStyle: 'bold' as const } },
          `:  ${sesi.materi_display || currentPackage.nama}`
        ]
      ];

      (doc as any).autoTable({
        body: infoRows,
        startY: y,
        theme: 'plain',
        styles: { fontSize: 8.5, cellPadding: 1.5, textColor: [30, 41, 59] },
        columnStyles: { 0: { cellWidth: 32 }, 1: { cellWidth: 64 }, 2: { cellWidth: 30 }, 3: { cellWidth: 54 } },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 4;

      // Skor Table
      const scoreRows = [
        [
          `${sesi.nilai_hafalan}`,
          `${sesi.nilai_tajwid}`,
          `${sesi.rata_rata}`,
          sesi.keterangan === 'lulus' ? 'LULUS (MEMENUHI KKM)' : 'REMIDI (BELUM KKM)'
        ]
      ];

      (doc as any).autoTable({
        head: [['Skor Praktik & Teori', 'Predikat Makhraj', 'Nilai Akhir', 'Status Kelulusan']],
        body: scoreRows,
        startY: y,
        theme: 'grid',
        headStyles: { fillColor: [6, 95, 70], textColor: [255, 255, 255], fontStyle: 'bold', halign: 'center', fontSize: 8.5 },
        bodyStyles: { halign: 'center', fontSize: 10, fontStyle: 'bold', cellPadding: 3 },
        columnStyles: {
          2: { textColor: [6, 95, 70], fontSize: 12 },
          3: { textColor: sesi.keterangan === 'lulus' ? [6, 95, 70] : [220, 38, 38] }
        },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 6;

      // Rincian Soal
      if (sesi.soal && Array.isArray(sesi.soal)) {
        const detailRows = sesi.soal.map((q: any, idx: number) => {
          let errNotes = '-';
          if (q.kr !== undefined || q.ks !== undefined || q.kb !== undefined) {
            errNotes = `KR:${q.kr || 0} | KS:${q.ks || 0} | KB:${q.kb || 0}`;
          } else if (q.status) {
            errNotes = q.status === 'benar' ? '✓ Benar' : '✗ Salah (KS)';
          }
          return [idx + 1, q.tipe, q.pertanyaan, errNotes, `${q.skor}/${q.maxScore}`];
        });

        (doc as any).autoTable({
          head: [['No', 'Tipe Bagian', 'Butir Uji / Ayat', 'Evaluasi Kesalahan', 'Skor']],
          body: detailRows,
          startY: y,
          theme: 'grid',
          headStyles: { fillColor: [51, 65, 85], textColor: [255, 255, 255], fontSize: 8, halign: 'center' },
          bodyStyles: { fontSize: 7.5, cellPadding: 2 },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { cellWidth: 38 },
            2: { cellWidth: 80 },
            3: { halign: 'center', cellWidth: 32 },
            4: { halign: 'center', cellWidth: 20, fontStyle: 'bold' }
          },
          margin: { left: margin, right: margin }
        });

        y = (doc as any).lastAutoTable.finalY + 6;
      }

      // Catatan
      if (sesi.catatan) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 41, 59);
        doc.text("Catatan Evaluasi Penguji:", margin, y);
        y += 4;
        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.text(`"${sesi.catatan}"`, margin, y);
        y += 8;
      }

      // Tanda Tangan
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.text(`Pangkalpinang, ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, pageWidth - margin - 35, y, { align: 'center' });
      y += 4;
      doc.text("Penguji Ujian Tahsin,", pageWidth - margin - 35, y, { align: 'center' });
      y += 16;
      doc.setFont('helvetica', 'bold');
      doc.text(`( ${sesi.penguji} )`, pageWidth - margin - 35, y, { align: 'center' });

      doc.save(`Ujian_Tahsin_Kls7_${sesi.santri_name.replace(/\s+/g, '_')}.pdf`);
    } catch (err: any) {
      toast({ title: 'Gagal cetak PDF', description: err.message, variant: 'destructive' });
    }
  };

  const handleOpenEdit = () => {
    // Clone guideData ke draft form
    setFormDraft(JSON.parse(JSON.stringify(guideData)));
    setIsEditOpen(true);
  };

  // Handler memilih 1 contoh ayat dari bank tajwid ke butir soal tertentu
  const handleSelectSampleVerse = (verse: TajwidSampleVerse) => {
    if (targetAyatIndex === null) return;
    setFormDraft(prev => {
      const list = [...prev.praktikAyat];
      if (list[targetAyatIndex]) {
        list[targetAyatIndex] = {
          ...list[targetAyatIndex],
          namaAyat: `${verse.namaAyat} (${verse.kategoriLabel})`,
          ayatArab: verse.ayatArab,
          fokus: verse.fokus,
          tindakanPenguji: verse.tindakanPenguji
        };
      }
      return { ...prev, praktikAyat: list };
    });
    setIsVersePickerOpen(false);
    setTargetAyatIndex(null);
    toast({
      title: "Ayat Berhasil Dipasang! ✨",
      description: `${verse.namaAyat} (${verse.kategoriLabel}) otomatis dimasukkan ke butir soal.`,
      variant: "default"
    });
  };

  // Handler menerapkan 1 paket bundle sekaligus (semua 5-6 ayat)
  const handleApplyBundle = async (bundle: TajwidVerseBundle) => {
    const ok = await confirm({
      title: `Terapkan "${bundle.judul}"?`,
      description: 'Ke-5 ayat praktik akan diisi secara otomatis.',
      confirmLabel: 'Terapkan',
    });
    if (!ok) return;
    setFormDraft(prev => {
      const newList = bundle.ayatList.map((ay, idx) => ({
        no: 8 + idx, // Mulai dari nomor 8 mengikuti kelanjutan nomor PG & Suara
        namaAyat: ay.namaAyat,
        ayatArab: ay.ayatArab,
        fokus: ay.fokus,
        tindakanPenguji: ay.tindakanPenguji
      }));
      return { ...prev, praktikAyat: newList };
    });
    toast({
      title: "Paket Tajwid Diterapkan! 🎉",
      description: `${bundle.judul} berhasil mengisi seluruh butir soal praktik ayat.`,
      variant: "default"
    });
  };

  // ── HANDLER CETAK / DOWNLOAD LEMBAR SOAL MEJA SANTRI (STANDAR MUSHAF) ────
  const handleTriggerPrintSheet = () => {
    printTajwidSantriSheet({
      title: guideData.title || 'Panduan Ujian Lisan Tajwid',
      subtitle: guideData.subtitle || "SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA At-Tauhid)",
      materiName: currentPackage?.nama || "Materi Tajwid & Makharijul Huruf",
      studentName: useSelectedStudentForPrint && selectedStudent ? selectedStudent.nama : "",
      studentClass: useSelectedStudentForPrint && selectedStudent ? `${selectedStudent.kelas} (SMPITA At-Tauhid)` : "Kelas 7 (SMPITA At-Tauhid)",
      examinerName: currentUser?.displayName || (currentUser as any)?.nama || (role === 'admin' ? 'Penguji Tahsin At-Tauhid' : ''),
      mode: printSheetMode,
      fontSize: printSheetFontSize,
      showStudentMeta: showStudentNamePrint,
      ayatList: guideData.praktikAyat || []
    });
  };

  // ── AI GENERATOR HANDLERS (GEMINI FLASH & CHATGPT) ──────────────────────
  const handleSaveCustomOpenAiKey = (key: string) => {
    const trimmed = key.trim();
    setAiCustomOpenAiKey(trimmed);
    if (trimmed) {
      localStorage.setItem('ic_openai_api_key', trimmed);
      toast({
        title: "API Key OpenAI Disimpan!",
        description: "API Key Anda tersimpan di browser untuk digunakan pada AI Generator.",
        variant: "default"
      });
    } else {
      localStorage.removeItem('ic_openai_api_key');
      toast({
        title: "API Key Dihapus",
        description: "Sistem akan menggunakan Google Gemini Flash bawaan secara otomatis.",
        variant: "default"
      });
    }
  };

  const handleRunAiGenerator = async () => {
    const effectiveTopic = aiTopic === 'Kustom' ? aiCustomTopic.trim() : aiTopic;
    if (!effectiveTopic) {
      toast({
        title: "Materi Belum Diisi",
        description: "Silakan pilih atau ketik materi tajwid yang ingin diuji.",
        variant: "destructive"
      });
      return;
    }

    const effectiveJuz = aiJuzRange === 'Kustom' ? aiCustomJuz.trim() : aiJuzRange;
    if (!effectiveJuz) {
      toast({
        title: "Rentang Juz Belum Diisi",
        description: "Silakan pilih atau tentukan rentang Juz Al-Qur'an sumber ayat.",
        variant: "destructive"
      });
      return;
    }

    setIsAiGenerating(true);
    setAiGeneratedResult(null);

    try {
      const options = {
        provider: aiProvider,
        topic: effectiveTopic,
        juzRange: effectiveJuz,
        difficulty: aiDifficulty,
        customNotes: aiCustomNotes.trim()
      };

      if (aiTargetType === 'paket') {
        const res = await generateFullTajwidPackageWithAi(options);
        setAiGeneratedResult({
          type: 'paket',
          packageData: res
        });
      } else if (aiTargetType === 'ayat') {
        const res = await generatePraktikAyatWithAi({
          ...options,
          count: 5,
          startNumber: 8
        });
        setAiGeneratedResult({
          type: 'ayat',
          ayatList: res
        });
      } else if (aiTargetType === 'pg') {
        const res = await generateSoalPGWithAi({
          ...options,
          count: 5,
          startNumber: 1
        });
        setAiGeneratedResult({
          type: 'pg',
          pgList: res
        });
      }

      toast({
        title: "Soal Berhasil Dibuat AI! ✨",
        description: `AI berhasil menyusun ${aiTargetType === 'paket' ? 'Paket Lengkap' : aiTargetType === 'ayat' ? '5 Ayat Praktik' : '5 Soal Teori'} dari ${effectiveJuz}. Silakan tinjau dan terapkan.`,
        variant: "default"
      });
    } catch (err: any) {
      console.error('[AI Generator Error]:', err);
      toast({
        title: "Gagal Generate Soal dengan AI",
        description: err.message || "Terjadi kesalahan saat menghubungi layanan AI.",
        variant: "destructive"
      });
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleApplyAiResult = () => {
    if (!aiGeneratedResult) return;

    if (aiGeneratedResult.type === 'paket' && aiGeneratedResult.packageData) {
      const pkg = aiGeneratedResult.packageData;
      setFormDraft(prev => ({
        ...prev,
        title: pkg.title || prev.title,
        subtitle: pkg.subtitle || prev.subtitle,
        soalPilihanGanda: pkg.soalPilihanGanda,
        praktikAyat: pkg.praktikAyat
      }));
      toast({
        title: "Paket Lengkap Ujian Diterapkan! 🚀",
        description: "Judul, 5 soal PG, dan 5 ayat praktik berhasil diperbarui dengan hasil AI.",
        variant: "default"
      });
    } else if (aiGeneratedResult.type === 'ayat' && aiGeneratedResult.ayatList) {
      setFormDraft(prev => ({
        ...prev,
        praktikAyat: aiGeneratedResult.ayatList!
      }));
      toast({
        title: "5 Ayat Praktik Diterapkan! 📖",
        description: "Ke-5 butir soal praktik ayat berhasil diperbarui dengan ayat Al-Qur'an hasil AI.",
        variant: "default"
      });
    } else if (aiGeneratedResult.type === 'pg' && aiGeneratedResult.pgList) {
      setFormDraft(prev => ({
        ...prev,
        soalPilihanGanda: aiGeneratedResult.pgList!
      }));
      toast({
        title: "5 Soal Teori Diterapkan! 📝",
        description: "Ke-5 butir soal pilihan ganda berhasil diperbarui dengan soal buatan AI.",
        variant: "default"
      });
    }

    setIsAiGeneratorOpen(false);
    setAiGeneratedResult(null);
  };

  const handleSaveEdit = async () => {
    try {
      setSaving(true);
      const updated = {
        ...formDraft,
        lastUpdated: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
      };
      await set(ref(`${RTDB_BASE_PATH}/${selectedPackageId}`), updated);
      setGuideData(updated);
      setIsEditOpen(false);
      toast({
        title: "Perubahan Disimpan! 🎉",
        description: `Materi "${currentPackage.nama}" berhasil diperbarui di Realtime Database.`,
        variant: "default"
      });
    } catch (err: any) {
      toast({
        title: "Gagal Menyimpan",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  const handleResetDefault = async () => {
    const ok = await confirm({
      title: `Reset materi "${currentPackage.nama}"?`,
      description: 'Materi akan dikembalikan ke format standar bawaan pondok.',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      setSaving(true);
      await set(ref(`${RTDB_BASE_PATH}/${selectedPackageId}`), currentPackage.guideDoc);
      setGuideData(currentPackage.guideDoc);
      setIsEditOpen(false);
      toast({
        title: "Reset Berhasil",
        description: `Materi "${currentPackage.nama}" dikembalikan ke template resmi standar pondok.`,
        variant: "default"
      });
    } catch (err: any) {
      toast({
        title: "Gagal Reset",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setSaving(false);
    }
  };

  // ── Simpan Paket Soal ke Bank Soal Tajwid Permanen (RTDB: bank_soal_tajwid) ──
  const handleSaveToBankSoal = async () => {
    if (!newPackageMeta.nama.trim()) {
      toast({
        title: "Nama Paket Belum Diisi",
        description: "Silakan masukkan nama paket soal tajwid.",
        variant: "destructive"
      });
      return;
    }

    try {
      setIsSavingCustomPackage(true);
      const pkgId = 'bank_tajwid_' + Date.now();
      const newPackage: TajwidMaterialPackage = {
        id: pkgId,
        nama: newPackageMeta.nama.trim(),
        jenjang: newPackageMeta.jenjang.trim() || 'Semua Jenjang',
        badge: newPackageMeta.badge.trim() || 'Bank Soal',
        deskripsi: newPackageMeta.deskripsi.trim() || 'Paket soal ujian tajwid tersimpan di bank soal.',
        focusRules: [newPackageMeta.badge || 'Kaidah Tajwid', newPackageMeta.jenjang || 'Umum'],
        guideDoc: {
          ...formDraft,
          title: newPackageMeta.nama.trim(),
          subtitle: `Paket Ujian Tajwid (${newPackageMeta.jenjang}) - Islamic Centre At-Tauhid`,
          lastUpdated: new Date().toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })
        }
      };

      await set(ref(`bank_soal_tajwid/${pkgId}`), newPackage);
      // Simpan juga salinan langsung ke panduan_materi_tajwid agar bisa dipakai
      await set(ref(`${RTDB_BASE_PATH}/${pkgId}`), newPackage.guideDoc);

      setSaveModalOpen(false);
      setSelectedPackageId(pkgId);
      toast({
        title: "Tersimpan ke Bank Soal! 📚✨",
        description: `Paket "${newPackage.nama}" berhasil disimpan ke Bank Soal Tajwid dan siap digunakan untuk ujian santri!`,
        variant: "default"
      });
    } catch (err: any) {
      toast({
        title: "Gagal Menyimpan ke Bank Soal",
        description: err.message,
        variant: "destructive"
      });
    } finally {
      setIsSavingCustomPackage(false);
    }
  };

  const handleDeleteBankPackage = async (pkgId: string, pkgNama: string) => {
    const ok = await confirm({
      title: `Hapus paket "${pkgNama}"?`,
      description: 'Paket ini akan dihapus dari Bank Soal.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      // set(ref, null) tidak didukung shim -> hapus dokumen bank_soal_tajwid/{pkgId}
      await remove(ref(`bank_soal_tajwid/${pkgId}`));
      if (selectedPackageId === pkgId) {
        setSelectedPackageId('al-halq');
      }
      toast({
        title: "Paket Terhapus",
        description: `Paket "${pkgNama}" telah dihapus dari Bank Soal.`,
        variant: "default"
      });
    } catch (err: any) {
      toast({
        title: "Gagal Menghapus",
        description: err.message,
        variant: "destructive"
      });
    }
  };

  const toggleRevealKey = (no: number) => {
    setRevealedKeys(prev => ({ ...prev, [no]: !prev[no] }));
  };

  const filteredPG = useMemo(() => {
    if (!searchQuery.trim()) return guideData.soalPilihanGanda;
    const q = searchQuery.toLowerCase();
    return guideData.soalPilihanGanda.filter(
      item => item.pertanyaan.toLowerCase().includes(q) || item.penjelasan.toLowerCase().includes(q)
    );
  }, [guideData.soalPilihanGanda, searchQuery]);

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 font-sans pb-16 text-slate-900 dark:text-slate-100">
      {/* HEADER (Clean Style based on UI UJIAN TAJWID.html) */}
      <header className="bg-gradient-to-br from-[#0d5c4e] to-[#083d34] text-white shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => navigate(-1)}
                className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center text-white transition-all shrink-0 cursor-pointer"
                title="Kembali"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <div>
                <h1 className="text-xl font-bold tracking-tight text-white mb-0.5">
                  Bank Soal & Ujian Tajwid
                </h1>
                <p className="text-xs sm:text-sm text-white/85">
                  Bank naskah soal teori & lembar praktik ayat tajwid Al-Qur'an siap pakai dan mode penguji interaktif
                </p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center gap-2.5 flex-wrap self-end md:self-auto">
              <button
                type="button"
                onClick={() => setIsPrintSheetModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#f0c040] hover:bg-[#e0b030] text-[#083d34] text-xs font-bold shadow-sm transition-all hover:-translate-y-0.5 cursor-pointer"
                title="Cetak atau download lembar soal potongan ayat Al-Qur'an untuk meja santri saat ujian (Standar Mushaf)"
              >
                <Printer className="w-4 h-4 text-[#083d34]" />
                <span>🖨️ Cetak Lembar Meja Santri</span>
              </button>

              <a
                href={guideData.pdfUrl || "/Panduan_Ujian_Kelas_7.pdf"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/30 text-white text-xs font-semibold transition-all cursor-pointer"
                title="Unduh / Buka Dokumen PDF Asli"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PDF</span>
              </a>

              <button
                type="button"
                onClick={() => navigate('/bank-soal')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 border border-white/30 text-white text-xs font-semibold transition-all cursor-pointer"
              >
                <Smartphone className="w-3.5 h-3.5" />
                <span>Buka Ujian</span>
              </button>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={handleOpenEdit}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-amber-400/20 hover:bg-amber-400/30 border border-amber-300/40 text-amber-200 text-xs font-bold transition-all cursor-pointer"
                  title="Edit Soal & Panduan Secara Mudah (Formulir Pengguna)"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Edit Soal & Panduan</span>
                </button>
              )}
            </div>
          </div>

          {/* Metadata bar */}
          <div className="flex items-center gap-2.5 mt-3 pt-3 border-t border-white/15 flex-wrap text-xs text-white/90">
            <span className="inline-flex items-center gap-1 bg-[#f0c040] text-[#083d34] font-bold px-2.5 py-0.5 rounded-full shadow-xs">
              ✓ SOP PENGUJI RESMI
            </span>
            <span className="inline-flex items-center bg-white/15 px-2.5 py-0.5 rounded-full font-medium">
              KKM 75
            </span>
            <span className="inline-flex items-center bg-white/15 px-2.5 py-0.5 rounded-full font-medium">
              📅 Updated: {guideData.lastUpdated || 'September 2026'}
            </span>
            <span className="inline-flex items-center bg-white/15 px-2.5 py-0.5 rounded-full font-medium">
              Semua Jenjang: SMPITA • SMAITA • MTA • SDITA
            </span>
          </div>
        </div>

        {/* STEPPER NAV */}
        <nav className="bg-[#147a67] px-4 sm:px-6 py-2.5 overflow-x-auto no-scrollbar shadow-inner border-t border-white/10">
          <div className="flex items-center gap-1.5 min-w-max mx-auto max-w-7xl">
            {[
              { id: 'bank-soal', label: 'Bank Soal Tajwid' },
              { id: 'ujian', label: 'Mode Uji Langsung' },
              { id: 'panduan', label: 'Petunjuk & SOP' },
              { id: 'soal-pg', label: 'Naskah Soal PG (5)' },
              { id: 'praktik', label: 'Suara & Praktik Ayat (7)' },
              { id: 'rubrik', label: 'Rubrik Skor & KKM' },
              { id: 'pdf', label: 'Pratinjau PDF Asli' },
            ].map((tab, idx, arr) => {
              const isActive = activeTab === tab.id;
              return (
                <div key={tab.id} className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id as any)}
                    className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      isActive
                        ? 'bg-white text-[#083d34] font-bold shadow-sm'
                        : 'bg-white/10 text-white/85 hover:bg-white/20 hover:text-white'
                    }`}
                  >
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[11px] font-bold ${
                      isActive ? 'bg-[#0d5c4e] text-white' : 'bg-white/20 text-white'
                    }`}>
                      {idx + 1}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                  {idx < arr.length - 1 && (
                    <div className="w-3.5 h-[2px] bg-white/25 shrink-0" />
                  )}
                </div>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content Area */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 mt-6">
        {/* TAB KHUSUS: BANK SOAL TAJWID (TEORI & PRAKTIK SEMUA JENJANG) */}
        {activeTab === 'bank-soal' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Hero Header Bank Soal */}
            <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 rounded-3xl p-6 sm:p-8 text-white shadow-xl border border-emerald-500/20 relative overflow-hidden">
              <div className="absolute right-0 top-0 translate-x-8 -translate-y-8 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
              <div className="relative z-10 flex flex-col md:flex-row md:items-center md:justify-between gap-6">
                <div>
                  <div className="flex items-center gap-2 mb-2 flex-wrap">
                    <span className="px-3 py-1 rounded-full text-xs font-black bg-amber-400 text-amber-950 uppercase tracking-wider">
                      Bank Soal Resmi Ponpes
                    </span>
                    <span className="px-3 py-1 rounded-full text-xs font-bold bg-white/10 text-emerald-200 border border-white/15">
                      Total {allPackages.length} Paket Soal ({customBankPackages.length} Paket AI/Kustom)
                    </span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-black tracking-tight text-white">
                    Bank Soal Ujian Tajwid (Teori & Praktik)
                  </h2>
                  <p className="text-xs sm:text-sm text-emerald-100/90 mt-1 max-w-2xl leading-relaxed">
                    Koleksi lengkap materi ujian tajwid untuk semua jenjang santri: <b>SMPITA (Kls 7, 8, 9)</b>, <b>SMAITA</b>, <b>MTA (30 Juz Mundur)</b>, dan <b>SDITA</b>. Dibuat dengan format baku, siap cetak lembar meja penguji standar mushaf, atau langsung diuji ke santri.
                  </p>
                </div>

                {isSuperAdmin && (
                  <div className="flex items-center gap-3 shrink-0 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setAiTargetType('paket');
                        setIsAiGeneratorOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-slate-950 font-black text-xs sm:text-sm shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 transition-all"
                    >
                      <Sparkles className="w-4 h-4 text-slate-950" />
                      <span>🤖 Generate Soal AI Baru</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setNewPackageMeta({
                          nama: formDraft.title || 'Paket Ujian Tajwid Baru',
                          jenjang: 'Semua Jenjang / Umum',
                          badge: 'Tajwid Umum',
                          deskripsi: formDraft.subtitle || 'Paket ujian tajwid komprehensif.'
                        });
                        setSaveModalOpen(true);
                      }}
                      className="inline-flex items-center gap-2 px-4 py-3 rounded-2xl bg-white/15 hover:bg-white/25 text-white border border-white/25 font-bold text-xs sm:text-sm shadow-md transition-all"
                    >
                      <FolderPlus className="w-4 h-4 text-emerald-300" />
                      <span>💾 Simpan Paket Saat Ini</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Filter Jenjang & Search Bar */}
              <div className="mt-6 pt-5 border-t border-white/15 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                {/* Filter Kategori Jenjang */}
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-0.5">
                  <span className="text-xs font-semibold text-white/90 mr-1 shrink-0">Jenjang:</span>
                  {[
                    { id: 'semua', label: 'Semua Paket' },
                    { id: 'smp', label: 'SMPITA (Kls 7-9)' },
                    { id: 'sma', label: 'SMAITA' },
                    { id: 'mta', label: 'MTA At-Tauhid (30 Juz)' },
                    { id: 'sd', label: 'SDITA' },
                    { id: 'kustom', label: '✨ AI & Kustom Saja' }
                  ].map(btn => (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => setFilterBankJenjang(btn.id)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all whitespace-nowrap cursor-pointer ${
                        filterBankJenjang === btn.id
                          ? 'bg-[#f0c040] text-[#083d34] font-bold shadow-sm'
                          : 'bg-white/10 hover:bg-white/20 text-white border border-white/20'
                      }`}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                {/* Search Bar Paket */}
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-white/60 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={filterBankSearch}
                    onChange={e => setFilterBankSearch(e.target.value)}
                    placeholder="Cari materi tajwid / kaidah..."
                    className="w-full pl-9 pr-3.5 py-2 rounded-lg bg-white/10 border border-white/30 text-white placeholder:text-white/60 text-xs focus:bg-white/15 focus:border-[#f0c040] outline-none transition-all"
                  />
                </div>
              </div>
            </div>

            {/* Grid Kartu Bank Soal (Minimalis Modern Style) */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {allPackages
                .filter(pkg => {
                  const isCustom = customBankPackages.some(c => c.id === pkg.id);
                  if (filterBankJenjang === 'kustom' && !isCustom) return false;
                  if (filterBankJenjang === 'smp' && !pkg.jenjang.toLowerCase().includes('smp') && !pkg.jenjang.toLowerCase().includes('kelas 7') && !pkg.jenjang.toLowerCase().includes('semua')) return false;
                  if (filterBankJenjang === 'sma' && !pkg.jenjang.toLowerCase().includes('sma') && !pkg.jenjang.toLowerCase().includes('semua')) return false;
                  if (filterBankJenjang === 'mta' && !pkg.jenjang.toLowerCase().includes('mta') && !pkg.jenjang.toLowerCase().includes('semua')) return false;
                  if (filterBankJenjang === 'sd' && !pkg.jenjang.toLowerCase().includes('sdi') && !pkg.jenjang.toLowerCase().includes('semua')) return false;

                  if (filterBankSearch.trim()) {
                    const q = filterBankSearch.toLowerCase().trim();
                    return (
                      pkg.nama.toLowerCase().includes(q) ||
                      pkg.badge.toLowerCase().includes(q) ||
                      pkg.deskripsi.toLowerCase().includes(q) ||
                      pkg.focusRules.some(r => r.toLowerCase().includes(q))
                    );
                  }
                  return true;
                })
                .map((pkg, idx) => {
                  const isCustom = customBankPackages.some(c => c.id === pkg.id);
                  const isSelected = selectedPackageId === pkg.id;
                  const pgCount = pkg.guideDoc?.soalPilihanGanda?.length || 5;
                  const ayatCount = pkg.guideDoc?.praktikAyat?.length || 5;

                  // Category color styling based on badge
                  const badgeLow = pkg.badge.toLowerCase();
                  let catColor = 'bg-teal-50 dark:bg-teal-950/60 text-teal-800 dark:text-teal-300 border-teal-200/50';
                  if (badgeLow.includes('halq') || badgeLow.includes('mad')) {
                    catColor = 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 border-emerald-200/50';
                  } else if (badgeLow.includes('nun') || badgeLow.includes('izhar') || badgeLow.includes('idgham') || badgeLow.includes('ikhfa')) {
                    catColor = 'bg-blue-50 dark:bg-blue-950/60 text-blue-800 dark:text-blue-300 border-blue-200/50';
                  } else if (badgeLow.includes('mim') || badgeLow.includes('ghunnah') || badgeLow.includes('syafawi')) {
                    catColor = 'bg-amber-50 dark:bg-amber-950/60 text-amber-900 dark:text-amber-300 border-amber-200/50';
                  }

                  return (
                    <div
                      key={pkg.id}
                      className={`bg-white dark:bg-slate-900 rounded-2xl p-5 border transition-all duration-200 flex flex-col justify-between relative group ${
                        isSelected
                          ? 'border-[#0d5c4e] ring-2 ring-[#0d5c4e]/20 shadow-[0_4px_16px_rgba(13,92,78,0.12)]'
                          : 'border-slate-200/90 dark:border-slate-800 shadow-[0_1px_3px_rgba(0,0,0,0.04)] hover:shadow-[0_8px_24px_rgba(0,0,0,0.08)] hover:-translate-y-0.5 hover:border-[#147a67]/60'
                      }`}
                    >
                      {/* Top Header Card */}
                      <div>
                        {/* Number Badge at Top-Right & Tags at Top-Left */}
                        <div className="flex items-start justify-between gap-2 mb-2.5">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold tracking-wide uppercase ${
                              isCustom 
                                ? 'bg-indigo-600 text-white' 
                                : 'bg-[#0d5c4e] text-white'
                            }`}>
                              {isCustom ? 'AI / Kustom' : 'Baku Pondok'}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded text-[11px] font-semibold border ${catColor}`}>
                              {pkg.badge}
                            </span>
                          </div>

                          <span className="text-xs font-semibold text-slate-400 dark:text-slate-500 font-mono">
                            #{idx + 1}
                          </span>
                        </div>

                        {/* Title */}
                        <h3 className="text-base sm:text-[17px] font-bold text-slate-900 dark:text-white leading-snug group-hover:text-[#0d5c4e] dark:group-hover:text-emerald-400 transition-colors mb-1">
                          {pkg.nama}
                        </h3>

                        {/* Description */}
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed mb-3">
                          {pkg.deskripsi}
                        </p>

                        {/* Topics List with Left Accent Border (UI UJIAN TAJWID Style) */}
                        <div className="bg-slate-50 dark:bg-slate-800/60 rounded-lg p-2.5 border-l-[3px] border-[#147a67] space-y-1.5 mb-3.5">
                          {pkg.focusRules.slice(0, 3).map((rule, rIdx) => (
                            <div key={rIdx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-1.5 leading-snug">
                              <span className="text-[#0d5c4e] dark:text-emerald-400 font-bold shrink-0 leading-none mt-0.5">•</span>
                              <span className="line-clamp-1">{rule}</span>
                            </div>
                          ))}
                          {pkg.focusRules.length > 3 && (
                            <div className="text-[11px] text-slate-400 dark:text-slate-500 pl-3">
                              +{pkg.focusRules.length - 3} lagi
                            </div>
                          )}
                        </div>

                        {/* Statistics Badge */}
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs text-slate-500">
                          <span className="flex items-center gap-1.5 font-medium text-slate-600 dark:text-slate-300">
                            <BookOpen className="w-3.5 h-3.5 text-[#0d5c4e] dark:text-emerald-400" />
                            <span>{pgCount} Soal Teori & {ayatCount} Ayat</span>
                          </span>
                          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 rounded-full border border-slate-200/50 dark:border-slate-700/50">
                            {pkg.jenjang}
                          </span>
                        </div>
                      </div>

                      {/* Card Actions */}
                      <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPackageId(pkg.id);
                            setActiveTab('ujian');
                            toast({
                              title: "Materi Terpilih! 🚀",
                              description: `Paket "${pkg.nama}" siap diujikan di Mode Uji Langsung.`,
                              variant: "default"
                            });
                          }}
                          className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 px-3.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#10b981] hover:bg-[#059669] text-white font-bold shadow-xs'
                              : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#147a67]'
                          }`}
                        >
                          <Play className={`w-3.5 h-3.5 ${isSelected ? 'fill-current' : ''}`} />
                          <span>{isSelected ? 'Sedang Dipakai (Uji)' : 'Gunakan Paket'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setSelectedPackageId(pkg.id);
                            setIsPrintSheetModalOpen(true);
                          }}
                          className="w-9 h-9 shrink-0 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 hover:text-[#0d5c4e] flex items-center justify-center transition-all shadow-xs cursor-pointer"
                          title="Cetak Lembar Soal Santri Standar Mushaf"
                        >
                          <Printer className="w-4 h-4" />
                        </button>

                        {isCustom && isSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => handleDeleteBankPackage(pkg.id, pkg.nama)}
                            className="w-9 h-9 shrink-0 rounded-lg border border-rose-200 dark:border-rose-900/50 bg-rose-50/80 hover:bg-rose-100 text-rose-600 flex items-center justify-center transition-all shadow-xs cursor-pointer"
                            title="Hapus paket ini dari Bank Soal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}

        {/* TAB 0: MODE UJI LANGSUNG KHUSUS KELAS 7 */}
        {activeTab === 'ujian' && (
          <div className="space-y-6 animate-fadeIn">
            {/* ── CARD SELEKTOR MATERI TAJWID YANG DIUJI ── */}
            <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white p-4 sm:p-5 rounded-2xl border border-emerald-500/30 shadow-lg relative" ref={packageDropdownRef}>
              <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                {/* Info Materi Aktif */}
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-2xl bg-gradient-to-br from-emerald-500 to-teal-600 text-white flex items-center justify-center shrink-0 shadow-md">
                    <BookOpen className="w-5 h-5 sm:w-6 sm:h-6" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-300">
                        Materi Ujian Tajwid Aktif:
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-400 text-amber-950">
                        {currentPackage.badge}
                      </span>
                      <span className="text-[11px] text-slate-300 hidden sm:inline">
                        • {currentPackage.jenjang}
                      </span>
                    </div>
                    <h2 className="text-base sm:text-lg font-black tracking-tight mt-0.5 text-white truncate">
                      {currentPackage.nama}
                    </h2>
                    <p className="text-xs text-emerald-100/80 mt-0.5 line-clamp-1">
                      {currentPackage.deskripsi}
                    </p>
                  </div>
                </div>

                {/* Tombol Ganti Paket Materi */}
                <div className="shrink-0 self-start md:self-center">
                  <button
                    type="button"
                    onClick={() => setIsPackageDropdownOpen(prev => !prev)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white text-emerald-900 hover:bg-emerald-50 text-xs font-black shadow-md transition-all group"
                  >
                    <Layers className="w-4 h-4 text-emerald-700" />
                    <span>Pilih Paket Materi ({ALL_PRESET_TAJWID_PACKAGES.length})</span>
                    <ChevronDown className={`w-4 h-4 text-emerald-700 transition-transform ${isPackageDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Focus Rules Pills */}
              <div className="mt-3 pt-3 border-t border-white/10 flex items-center gap-1.5 flex-wrap">
                <span className="text-[11px] font-bold text-emerald-300 mr-1">Fokus Kaidah:</span>
                {currentPackage.focusRules.map((rule, idx) => (
                  <span
                    key={idx}
                    className="px-2.5 py-0.5 rounded-lg text-[11px] font-semibold bg-white/10 text-emerald-100 border border-white/15"
                  >
                    {rule}
                  </span>
                ))}
              </div>

              {/* FLOATING DROPDOWN LIST PAKET MATERI */}
              {isPackageDropdownOpen && (
                <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150 text-slate-900 dark:text-slate-100">
                  <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        Pilih Bank Materi Tajwid:
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Klik salah satu materi untuk langsung men-generate soal teori & ayat praktiknya
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsPackageDropdownOpen(false)}
                      className="p-1 rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="p-2 space-y-1.5 max-h-80 overflow-y-auto">
                    {ALL_PRESET_TAJWID_PACKAGES.map((pkg, idx) => {
                      const isSelected = pkg.id === selectedPackageId;
                      return (
                        <button
                          key={pkg.id}
                          type="button"
                          onClick={() => {
                            setSelectedPackageId(pkg.id);
                            setIsPackageDropdownOpen(false);
                            toast({
                              title: "Materi Ujian Diganti! 📖",
                              description: `Soal & ayat praktik otomatis diperbarui ke materi: ${pkg.nama}.`,
                              variant: "default"
                            });
                          }}
                          className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-start justify-between gap-3 ${
                            isSelected
                              ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-500 shadow-sm ring-1 ring-emerald-500/40'
                              : 'bg-white dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 hover:border-emerald-300 hover:bg-slate-50 dark:hover:bg-slate-800/80'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                              isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-600'
                            }`}>
                              {idx + 1}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-xs sm:text-sm font-black text-slate-900 dark:text-slate-100">
                                  {pkg.nama}
                                </span>
                                <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${
                                  isSelected
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-slate-100 dark:bg-slate-700 text-slate-700 dark:text-slate-300'
                                }`}>
                                  {pkg.badge}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 line-clamp-1">
                                {pkg.deskripsi}
                              </p>
                              <div className="flex items-center gap-1 mt-1.5 flex-wrap">
                                {pkg.focusRules.slice(0, 3).map((r, rIdx) => (
                                  <span
                                    key={rIdx}
                                    className="px-2 py-0.5 rounded text-[10px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300"
                                  >
                                    {r}
                                  </span>
                                ))}
                                {pkg.focusRules.length > 3 && (
                                  <span className="text-[10px] text-slate-400 font-medium">
                                    +{pkg.focusRules.length - 3} lagi
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="shrink-0 flex items-center gap-1.5 self-center">
                            {isSelected ? (
                              <span className="flex items-center gap-1 text-[11px] font-black text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-950 px-2.5 py-1 rounded-full border border-emerald-300/40">
                                <Check className="w-3.5 h-3.5" />
                                <span>Aktif</span>
                              </span>
                            ) : (
                              <span className="text-xs font-bold text-slate-400 group-hover:text-emerald-600">
                                Pilih →
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Top Bar: Selector Santri & Timer */}
            <div className="bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-md">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                {/* Left: Santri Selector Modern */}
                <div className="flex-1 relative" ref={studentDropdownRef}>
                  <div className="flex items-center justify-between gap-3 mb-2.5 flex-wrap">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <UserCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                        <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200">
                          Santri Kelas 7:
                        </label>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/40">
                          {loadingStudents ? 'Memuat...' : `${filteredStudents.length} Santri`}
                        </span>
                      </div>

                      {/* Filter Multi-Jenjang Pondok */}
                      <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-xl border border-slate-200 dark:border-slate-700 overflow-x-auto no-scrollbar">
                        {[
                          { id: 'all', label: 'Semua' },
                          { id: '7', label: 'Kls 7' },
                          { id: '8', label: 'Kls 8' },
                          { id: '9', label: 'Kls 9' },
                          { id: 'sma', label: 'SMAITA' },
                          { id: 'mta', label: 'MTA (30J)' },
                          { id: 'sd', label: 'SDITA' }
                        ].map(btn => (
                          <button
                            key={btn.id}
                            type="button"
                            onClick={() => setFilterSantriJenjang(btn.id)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                              filterSantriJenjang === btn.id
                                ? 'bg-emerald-600 text-white shadow-sm'
                                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>

                      {/* Subfilter Kelas 7A/7B/7C/7D jika di jenjang kelas 7 */}
                      {filterSantriJenjang === '7' && (
                        <div className="flex items-center gap-1 bg-emerald-50 dark:bg-emerald-950/40 p-0.5 rounded-xl border border-emerald-200 dark:border-emerald-800">
                          {(['all', '7A', '7B', '7C', '7D'] as const).map(kls => (
                            <button
                              key={kls}
                              type="button"
                              onClick={() => setFilterKelas7(kls)}
                              className={`px-2 py-0.5 rounded-lg text-[10px] font-bold ${
                                filterKelas7 === kls ? 'bg-emerald-700 text-white' : 'text-emerald-800 dark:text-emerald-300'
                              }`}
                            >
                              {kls === 'all' ? '7 Semua' : kls}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Target Periode Raport SMPITA */}
                    <div className="flex items-center gap-1.5 bg-indigo-50/80 dark:bg-indigo-950/40 p-1 rounded-xl border border-indigo-200/70 dark:border-indigo-800/70 shadow-xs">
                      <div className="flex items-center gap-1 px-1.5 text-indigo-700 dark:text-indigo-300">
                        <Calendar className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                        <span className="text-[11px] font-black uppercase tracking-wider">Target Raport:</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {(['PTS 1', 'PAS 1', 'PTS 2', 'PAS 2'] as const).map(per => (
                          <button
                            key={per}
                            type="button"
                            onClick={() => setSelectedPeriodeRaport(per)}
                            className={`px-2.5 py-1 rounded-lg text-[11px] font-black transition-all ${
                              selectedPeriodeRaport === per
                                ? 'bg-indigo-600 text-white shadow-sm scale-105'
                                : 'text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100/70 dark:hover:bg-indigo-900/60'
                            }`}
                            title={`Hasil ujian akan otomatis dimasukkan ke Raport ${per} SMPITA (Juz ${per === 'PAS 2' ? 29 : 30})`}
                          >
                            {per}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Trigger Box / Selected Student Card */}
                  {!selectedStudent ? (
                    <button
                      type="button"
                      onClick={() => setIsStudentDropdownOpen(prev => !prev)}
                      className="w-full text-left p-3.5 rounded-2xl border-2 border-dashed border-emerald-300 dark:border-emerald-700 bg-emerald-50/40 dark:bg-emerald-950/20 hover:bg-emerald-50/80 hover:border-emerald-500 transition-all flex items-center justify-between gap-3 group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-xl bg-emerald-100 dark:bg-emerald-900/50 text-emerald-700 dark:text-emerald-300 flex items-center justify-center font-black shrink-0 group-hover:scale-105 transition-transform">
                          <User className="w-5 h-5" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-slate-800 dark:text-slate-200">
                            Pilih Santri Kelas 7...
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            Klik untuk mencari santri ({filteredStudents.length} santri siap diuji)
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="hidden sm:inline-block px-3 py-1.5 rounded-xl text-xs font-bold bg-emerald-600 text-white shadow-sm">
                          Pilih Santri
                        </span>
                        <ChevronDown className={`w-5 h-5 text-slate-400 group-hover:text-emerald-600 transition-transform ${isStudentDropdownOpen ? 'rotate-180' : ''}`} />
                      </div>
                    </button>
                  ) : (
                    <div className="p-3.5 rounded-2xl border border-emerald-200 dark:border-emerald-800 bg-gradient-to-r from-emerald-50/80 via-teal-50/40 to-white dark:from-emerald-950/40 dark:via-slate-900 dark:to-slate-900 shadow-sm flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center font-black text-base shadow-sm shrink-0">
                          {selectedStudent.nama.charAt(0).toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white truncate">
                              {selectedStudent.nama}
                            </h3>
                            <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-emerald-600 text-white shadow-xs">
                              {selectedStudent.kelas || 'Kelas 7'}
                            </span>
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-2 flex-wrap">
                            {selectedStudent.guruHalaqah && (
                              <span>Halaqah: <b className="text-slate-700 dark:text-slate-300 font-semibold">{selectedStudent.guruHalaqah}</b></span>
                            )}
                            {selectedStudent.id_santri && (
                              <>
                                <span className="text-slate-500 dark:text-slate-400">•</span>
                                <span className="font-mono text-[11px] text-slate-400">NIS: {selectedStudent.id_santri}</span>
                              </>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setIsStudentDropdownOpen(prev => !prev)}
                          className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-emerald-500 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:text-emerald-600 transition-all flex items-center gap-1.5 shadow-xs"
                          title="Ganti Santri yang Diuji"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                          <span>Ganti</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleResetExamForm}
                          className="hidden sm:inline-flex px-2.5 py-1.5 rounded-xl text-xs font-medium text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-all"
                          title="Bersihkan skor & mulai ulang form ujian ini"
                        >
                          Reset Skor
                        </button>
                      </div>
                    </div>
                  )}

                  {/* FLOATING MODERN SEARCHABLE DROPDOWN POPOVER */}
                  {isStudentDropdownOpen && (
                    <div className="absolute left-0 right-0 top-full mt-2 z-50 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                      {/* Search Input Box */}
                      <div className="p-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/60">
                        <div className="relative">
                          <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                          <input
                            type="text"
                            placeholder="Ketik nama santri kelas 7..."
                            value={searchStudentQuery}
                            onChange={e => setSearchStudentQuery(e.target.value)}
                            autoFocus
                            className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium text-slate-800 dark:text-slate-100"
                          />
                          {searchStudentQuery && (
                            <button
                              type="button"
                              onClick={() => setSearchStudentQuery('')}
                              className="absolute right-2.5 top-2.5 p-0.5 rounded-full hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mt-2 px-1">
                          <span>{filteredStudents.length} santri kelas 7 ditemukan</span>
                          {filterKelas7 !== 'all' && (
                            <span className="text-emerald-600 dark:text-emerald-400 font-bold">Filter: Kelas {filterKelas7}</span>
                          )}
                        </div>
                      </div>

                      {/* List of Students */}
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                        {loadingStudents ? (
                          <div className="p-6 text-center text-slate-400">
                            <RefreshCw className="w-6 h-6 mx-auto mb-2 animate-spin text-emerald-500" />
                            <p className="text-xs font-semibold">Memuat data santri...</p>
                            <p className="text-[11px] mt-0.5 opacity-70">Mengambil data dari server...</p>
                          </div>
                        ) : filteredStudents.length === 0 ? (
                          <div className="p-6 text-center text-slate-400">
                            <User className="w-8 h-8 mx-auto mb-1 opacity-40" />
                            <p className="text-xs font-semibold">Tidak ditemukan santri yang sesuai</p>
                            <p className="text-[11px] mt-0.5 opacity-70">Pastikan ejaan nama benar atau ubah filter kelas di atas</p>
                          </div>
                        ) : (
                          filteredStudents.map(st => {
                            const isSelected = st.id === selectedStudentId;
                            return (
                              <button
                                key={st.id}
                                type="button"
                                onClick={() => {
                                  handleSelectStudent(st.id);
                                  setIsStudentDropdownOpen(false);
                                  setSearchStudentQuery('');
                                }}
                                className={`w-full text-left p-3 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 transition-colors flex items-center justify-between gap-3 ${
                                  isSelected ? 'bg-emerald-50/90 dark:bg-emerald-950/60 font-bold' : ''
                                }`}
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-black shrink-0 ${
                                    isSelected
                                      ? 'bg-emerald-600 text-white shadow-xs'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                                  }`}>
                                    {st.nama.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="min-w-0">
                                    <div className="text-xs sm:text-sm font-bold text-slate-900 dark:text-slate-100 truncate">
                                      {st.nama}
                                    </div>
                                    <div className="text-[11px] text-slate-400 flex items-center gap-1.5 truncate mt-0.5">
                                      <span className="font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 px-1.5 py-0.5 rounded border border-emerald-200/50 dark:border-emerald-800/50">
                                        {st.kelas || 'Kls 7'}
                                      </span>
                                      {st.guruHalaqah && (
                                        <>
                                          <span>•</span>
                                          <span>Halaqah {st.guruHalaqah}</span>
                                        </>
                                      )}
                                    </div>
                                  </div>
                                </div>

                                <div className="shrink-0 flex items-center gap-1.5">
                                  {isSelected && (
                                    <span className="flex items-center gap-1 text-[11px] font-bold text-emerald-600 dark:text-emerald-400 bg-emerald-100 dark:bg-emerald-900/60 px-2.5 py-0.5 rounded-full">
                                      <Check className="w-3.5 h-3.5" />
                                      <span>Terpilih</span>
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Right: Stopwatch & Live Score Badge */}
                <div className="flex items-center gap-3 shrink-0 self-end lg:self-center">
                  <div className="bg-slate-100 dark:bg-slate-800 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center gap-2">
                    <Clock className="w-4 h-4 text-slate-500" />
                    <div>
                      <div className="text-[10px] uppercase font-bold text-slate-400 leading-none">Waktu Ujian</div>
                      <div className="text-sm font-mono font-black text-slate-800 dark:text-slate-100">
                        {Math.floor(examTimer / 60).toString().padStart(2, '0')}:{(examTimer % 60).toString().padStart(2, '0')}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsTimerRunning(!isTimerRunning)}
                      className="ml-1 p-1.5 rounded-lg bg-emerald-100 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 text-xs font-bold"
                      title={isTimerRunning ? 'Jeda Waktu' : 'Jalankan Timer'}
                    >
                      {isTimerRunning ? '⏸' : '▶'}
                    </button>
                  </div>

                  <div className={`px-4 py-2 rounded-xl border shadow-sm text-right ${
                    examScoreCalculation.isLulus
                      ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-400 text-emerald-900 dark:text-emerald-100'
                      : 'bg-rose-50 dark:bg-rose-950/60 border-rose-400 text-rose-900 dark:text-rose-100'
                  }`}>
                    <div className="text-[10px] uppercase font-bold opacity-80 leading-none">Nilai Akhir (KKM 75)</div>
                    <div className="text-xl font-black mt-0.5">
                      {examScoreCalculation.nilaiAkhir} <span className="text-xs font-bold">/ 100</span>
                    </div>
                    <div className={`text-[10px] font-black uppercase ${
                      examScoreCalculation.isLulus ? 'text-emerald-700 dark:text-emerald-300' : 'text-rose-600 dark:text-rose-300'
                    }`}>
                      {examScoreCalculation.isLulus ? '✓ LULUS' : '✗ REMIDI'}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* If No Student Selected Notice */}
            {!selectedStudent && (
              <div className="bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-800 rounded-2xl p-6 text-center shadow-sm">
                <User className="w-10 h-10 text-amber-600 mx-auto mb-2 opacity-80" />
                <h3 className="text-base font-black text-amber-900 dark:text-amber-200">
                  Pilih Santri di Dropdown Atas untuk Memulai Ujian
                </h3>
                <p className="text-xs text-amber-800 dark:text-amber-300 mt-1 max-w-md mx-auto">
                  Setelah santri dipilih, Anda dapat langsung membacakan pertanyaan & menyimak bacaan. 
                  Cukup tap tombol penilaian di masing-masing kartu soal. Nilai otomatis terkalkulasi!
                </p>
              </div>
            )}

            {/* Active Exam Question Sheet */}
            {selectedStudent && (
              <div className="space-y-6">
                {/* ── BAGIAN 1: SOAL PILIHAN GANDA (TEORI) ── */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <HelpCircle className="w-5 h-5 text-emerald-600" />
                      <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                        Bagian 1: 5 Butir Soal Teori Lisan (Pilihan Ganda)
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      Salah Jawab = -2 Poin (KS)
                    </span>
                  </div>

                  <div className="space-y-4">
                    {guideData.soalPilihanGanda.map((pg) => {
                      const answerStatus = pgAnswers[pg.no] || 'benar';
                      return (
                        <div
                          key={pg.no}
                          className={`p-4 rounded-xl border transition-all ${
                            answerStatus === 'benar'
                              ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/40'
                              : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1.5">
                                <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                                  {pg.no}
                                </span>
                                <h4 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                                  "{pg.pertanyaan}"
                                </h4>
                              </div>

                              {/* Opsi & Kunci Singkat */}
                              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 my-2">
                                {pg.opsi.map(op => (
                                  <div
                                    key={op.label}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                                      op.label === pg.kunci
                                        ? 'bg-emerald-200/70 dark:bg-emerald-900/60 font-black text-emerald-950 dark:text-emerald-100 border border-emerald-400'
                                        : 'bg-white/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                    }`}
                                  >
                                    <span className="font-black">{op.label}.</span>
                                    <span className="truncate">{op.text}</span>
                                  </div>
                                ))}
                              </div>

                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                💡 Kunci: <b>{pg.kunci}</b> — {pg.penjelasan}
                              </div>
                            </div>

                            {/* Tombol Nilai Benar / Salah */}
                            <div className="flex flex-col sm:flex-row items-center gap-1.5 shrink-0 self-center">
                              <button
                                type="button"
                                onClick={() => setPgAnswers(prev => ({ ...prev, [pg.no]: 'benar' }))}
                                className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${
                                  answerStatus === 'benar'
                                    ? 'bg-emerald-600 text-white shadow-md'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Benar (Penuh)</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setPgAnswers(prev => ({ ...prev, [pg.no]: 'salah' }))}
                                className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${
                                  answerStatus === 'salah'
                                    ? 'bg-rose-600 text-white shadow-md'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'
                                }`}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Salah (-2 KS)</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── BAGIAN 2: UJI ANALISIS SUARA HURUF ── */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <Volume2 className="w-5 h-5 text-teal-600" />
                      <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                        Bagian 2: Uji Analisis Perbedaan Bunyi Huruf ({guideData.soalAnalisisSuara.length} Soal)
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      Salah Suara = -2 Poin (KS)
                    </span>
                  </div>

                  <div className="space-y-4">
                    {guideData.soalAnalisisSuara.map((s) => {
                      const status = suaraAnswers[s.no] || 'benar';
                      return (
                        <div
                          key={s.no}
                          className={`p-4 rounded-xl border transition-all ${
                            status === 'benar'
                              ? 'bg-teal-50/40 dark:bg-teal-950/20 border-teal-200 dark:border-teal-800/40'
                              : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/50'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="w-6 h-6 rounded-lg bg-teal-600 text-white text-xs font-black flex items-center justify-center shrink-0">
                                  {s.no}
                                </span>
                                <h4 className="text-xs sm:text-sm font-black text-slate-800 dark:text-slate-100">
                                  {s.judul}
                                </h4>
                              </div>
                              <p className="text-xs font-bold text-teal-900 dark:text-teal-200 mb-1.5">
                                Instruksi Penguji: "{s.instruksi}"
                              </p>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                🎯 Catatan: {s.tindakanPenguji}
                              </div>
                            </div>

                            <div className="flex flex-col sm:flex-row items-center gap-1.5 shrink-0 self-center">
                              <button
                                type="button"
                                onClick={() => setSuaraAnswers(prev => ({ ...prev, [s.no]: 'benar' }))}
                                className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${
                                  status === 'benar'
                                    ? 'bg-teal-600 text-white shadow-md'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <Check className="w-3.5 h-3.5" />
                                <span>Tepat & Bersih</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => setSuaraAnswers(prev => ({ ...prev, [s.no]: 'salah' }))}
                                className={`px-3 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1 ${
                                  status === 'salah'
                                    ? 'bg-rose-600 text-white shadow-md'
                                    : 'bg-white dark:bg-slate-800 text-slate-600 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                <X className="w-3.5 h-3.5" />
                                <span>Keliru (-2 KS)</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── BAGIAN 3: PRAKTIK POTONGAN AYAT DENGAN COUNTER KR, KS, KB ── */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-5 h-5 text-emerald-600" />
                      <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide">
                        Bagian 3: Praktik Pelafalan Potongan Ayat ({guideData.praktikAyat.length} Ayat)
                      </h3>
                    </div>
                    <span className="text-xs font-bold text-slate-500">
                      Tap Counter Kesalahan (KR -1, KS -2, KB -3)
                    </span>
                  </div>

                  <div className="space-y-4">
                    {guideData.praktikAyat.map((ay) => {
                      const curErr = ayatErrors[ay.no] || { kr: 0, ks: 0, kb: 0 };
                      const totalDeductAyat = (curErr.kr * 1) + (curErr.ks * 2) + (curErr.kb * 3);
                      const ayatScore = Math.max(0, 10 - totalDeductAyat);

                      return (
                        <div
                          key={ay.no}
                          className="p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 hover:border-emerald-400 transition-all"
                        >
                          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
                            <div className="flex-1">
                              <div className="flex items-center justify-between mb-2">
                                <div className="flex items-center gap-2">
                                  <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white text-xs font-black flex items-center justify-center">
                                    {ay.no}
                                  </span>
                                  <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                                    {ay.namaAyat}
                                  </span>
                                </div>
                                <span className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                                  ayatScore === 10
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                    : ayatScore >= 7
                                      ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                                      : 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                                }`}>
                                  Skor: {ayatScore} / 10 pt
                                </span>
                              </div>

                              {/* Teks Arab */}
                              <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-right mb-2">
                                <span dir="rtl" className="text-lg sm:text-xl font-bold font-serif text-slate-800 dark:text-slate-100 leading-relaxed block">
                                  {ay.ayatArab}
                                </span>
                              </div>

                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                🎯 <b>Fokus Telinga:</b> {ay.fokus}
                              </div>
                            </div>

                            {/* Counter Spinner KR, KS, KB */}
                            <div className="flex items-center gap-2 shrink-0 self-end md:self-center bg-white dark:bg-slate-900 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 shadow-sm">
                              {/* KR */}
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-black text-amber-700 dark:text-amber-400">KR (-1)</span>
                                <div className="flex items-center gap-1 mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), kr: Math.max(0, curErr.kr - 1) }
                                    }))}
                                    className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-black"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-xs font-black font-mono">{curErr.kr}</span>
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), kr: curErr.kr + 1 }
                                    }))}
                                    className="w-6 h-6 rounded bg-amber-500 hover:bg-amber-600 text-white text-xs font-black"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 mx-1" />

                              {/* KS */}
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-black text-orange-700 dark:text-orange-400">KS (-2)</span>
                                <div className="flex items-center gap-1 mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), ks: Math.max(0, curErr.ks - 1) }
                                    }))}
                                    className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-black"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-xs font-black font-mono">{curErr.ks}</span>
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), ks: curErr.ks + 1 }
                                    }))}
                                    className="w-6 h-6 rounded bg-orange-500 hover:bg-orange-600 text-white text-xs font-black"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>

                              <div className="w-px h-8 bg-slate-200 dark:bg-slate-700 mx-1" />

                              {/* KB */}
                              <div className="flex flex-col items-center">
                                <span className="text-[10px] font-black text-rose-700 dark:text-rose-400">KB (-3)</span>
                                <div className="flex items-center gap-1 mt-1">
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), kb: Math.max(0, curErr.kb - 1) }
                                    }))}
                                    className="w-6 h-6 rounded bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 text-xs font-black"
                                  >
                                    -
                                  </button>
                                  <span className="w-5 text-center text-xs font-black font-mono">{curErr.kb}</span>
                                  <button
                                    type="button"
                                    onClick={() => setAyatErrors(p => ({
                                      ...p,
                                      [ay.no]: { ...(p[ay.no] || { kr: 0, ks: 0, kb: 0 }), kb: curErr.kb + 1 }
                                    }))}
                                    className="w-6 h-6 rounded bg-rose-600 hover:bg-rose-700 text-white text-xs font-black"
                                  >
                                    +
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* ── BAGIAN 4: PREDIKAT MAKHARIJUL HURUF & CATATAN PENGUJI ── */}
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm">
                  <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
                    <h3 className="text-sm font-black text-slate-800 dark:text-slate-100 uppercase tracking-wide flex items-center gap-2">
                      <Award className="w-5 h-5 text-emerald-600" />
                      Penetapan Predikat Makharijul Huruf (Tajwid)
                    </h3>
                    <div className="flex items-center gap-2">
                      {!isPredikatManual ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300/50 shadow-xs">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Otomatis Mengikuti Skor: <b>{activePredikat}</b></span>
                        </span>
                      ) : (
                        <div className="flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 border border-amber-300/50">
                            <span>Manual Penguji: <b>{activePredikat}</b></span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setIsPredikatManual(false)}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-950/80 border border-emerald-300/40 transition-all"
                            title="Kembalikan agar kartu predikat otomatis mengikuti nilai santri"
                          >
                            <RotateCcw className="w-3 h-3" />
                            <span>Kembalikan ke Auto</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
                    {[
                      { id: 'Istimewa', range: 'Skor 91 – 100', label: 'Istimewa', sub: 'Makhraj murni & fasih tanpa cela' },
                      { id: 'Baik', range: 'Skor 75 – 90', label: 'Baik (Standar KKM)', sub: 'Sesuai kaidah, ada jeda wajar' },
                      { id: 'Cukup', range: 'Skor 60 – 74', label: 'Cukup', sub: 'Beberapa huruf agak sengau / tipis' },
                      { id: 'Kurang', range: 'Skor < 60', label: 'Kurang (Remidi)', sub: 'Huruf tertukar / belum fasih' }
                    ].map(p => {
                      const isSelected = activePredikat === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => {
                            setIsPredikatManual(true);
                            setMakhrajPredikat(p.id as any);
                          }}
                          className={`p-3.5 rounded-xl border text-left transition-all relative ${
                            isSelected
                              ? 'bg-emerald-600 text-white border-emerald-600 shadow-md transform -translate-y-0.5'
                              : 'bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-emerald-300'
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <div className="text-xs font-black">{p.label}</div>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-white" />
                            )}
                          </div>
                          <div className={`text-[10px] mt-1 ${isSelected ? 'text-emerald-100' : 'text-slate-500'}`}>
                            {p.sub}
                          </div>
                          <div className={`text-[11px] font-mono font-bold mt-2.5 px-2 py-0.5 rounded-md inline-block ${
                            isSelected 
                              ? 'bg-emerald-700/80 text-amber-300 border border-emerald-500' 
                              : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                          }`}>
                            {p.range}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  <div>
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-300 block mb-1">
                      Catatan Tambahan Penguji (Opsional):
                    </label>
                    <textarea
                      rows={2}
                      value={examNotes}
                      onChange={e => setExamNotes(e.target.value)}
                      placeholder="Contoh: Perlu perhatian khusus pada huruf 'Ain agar tidak sengau..."
                      className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {/* ── STICKY BOTTOM ACTIONS: SIMPAN & HASIL ── */}
                <div className="sticky bottom-4 z-20 bg-card/95 backdrop-blur-md text-foreground p-4 rounded-2xl shadow-2xl border border-border flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <div>
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">Modal Awal 100</div>
                      <div className="text-xs font-medium text-foreground">
                        Skor: <b>{examScoreCalculation.nilaiAkhir}</b> | Predikat: <b>{activePredikat}</b>
                        {examScoreCalculation.totalPengurangan > 0 && (
                          <span className="ml-1 text-rose-600 dark:text-rose-400 font-bold">(-{examScoreCalculation.totalPengurangan})</span>
                        )}
                      </div>
                    </div>
                    <div className="h-8 w-px bg-border" />
                    <div>
                      <div className="text-[10px] font-mono uppercase text-muted-foreground">Nilai Akhir</div>
                      <div className="text-xl font-black text-amber-600 dark:text-amber-400 leading-none">
                        {examScoreCalculation.nilaiAkhir}{' '}
                        <span className={`text-xs font-bold px-2 py-0.5 rounded-full ${
                          examScoreCalculation.isLulus ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'
                        }`}>
                          {examScoreCalculation.isLulus ? 'LULUS' : 'REMIDI'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto">
                    {savedExamResult && (
                      <>
                        <button
                          type="button"
                          onClick={() => handlePrintExamPDF(savedExamResult)}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-lg transition-all"
                        >
                          <Printer className="w-4 h-4" />
                          <span>Cetak Ujian (PDF)</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => navigate('/raport')}
                          className="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-4 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-lg transition-all"
                          title="Buka Halaman Raport Tahfizh"
                        >
                          <ExternalLink className="w-4 h-4" />
                          <span>Buka Raport</span>
                        </button>
                      </>
                    )}

                    <button
                      type="button"
                      onClick={handleSaveExamDirect}
                      disabled={isSavingExam}
                      className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black text-xs sm:text-sm shadow-xl transition-all disabled:opacity-50"
                    >
                      <Save className="w-4 h-4" />
                      <span>{isSavingExam ? 'Menyimpan...' : '✓ Simpan Nilai Ujian Santri'}</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 1: PANDUAN & ALUR APLIKASI */}
        {activeTab === 'panduan' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Quick Alert Card */}
            <div className="bg-emerald-50 dark:bg-emerald-950/40 border-2 border-emerald-500/30 rounded-2xl p-5 shadow-sm">
              <div className="flex items-start gap-3">
                <Sparkles className="w-6 h-6 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-black text-emerald-900 dark:text-emerald-200">
                    Prinsip Pengujian di Meja: Praktis, Nyaman, dan Otomatis
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-800 dark:text-emerald-300 mt-1 leading-relaxed">
                    Penguji cukup memegang HP / Tablet. Semua butir pertanyaan ditanyakan secara lisan tanpa kertas. 
                    Cukup tekan tombol panah <b>▲</b> pada <b>KR / KS / KB</b> jika santri keliru; sistem yang akan menghitung angka pengurangan secara otomatis dari modal 100!
                  </p>
                </div>
              </div>
            </div>

            {/* Petunjuk Umum */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-emerald-600" />
                Petunjuk Umum Pelaksanaan Ujian Lisan
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {guideData.petunjukUmum.map((item, idx) => (
                  <div key={idx} className="flex items-start gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-100 dark:border-slate-800">
                    <div className="w-6 h-6 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 font-bold text-xs flex items-center justify-center shrink-0">
                      {idx + 1}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Langkah Operasi di Layar HP / Tablet */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl p-6 border border-slate-200 dark:border-slate-800 shadow-sm">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
                <Smartphone className="w-4 h-4 text-emerald-600" />
                Alur Operasi di Aplikasi iCentre Smart (Meja Penguji)
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {guideData.langkahAplikasi.map((step, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col justify-between p-5 rounded-2xl bg-gradient-to-b from-slate-50 to-white dark:from-slate-800/60 dark:to-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm hover:border-emerald-400 transition-all"
                  >
                    <div>
                      <div className="inline-block px-3 py-1 rounded-lg bg-emerald-600 text-white text-xs font-black mb-3">
                        {step.tahap}
                      </div>
                      <p className="text-xs font-bold text-slate-500 dark:text-slate-400 mb-3">
                        {step.deskripsi}
                      </p>
                      <ul className="space-y-2">
                        {step.poin.map((p, pIdx) => (
                          <li key={pIdx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2">
                            <span className="text-emerald-600 font-bold">•</span>
                            <span>{p}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Call to action */}
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setActiveTab('soal-pg')}
                className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm shadow-md transition-all hover:gap-3"
              >
                <span>Lanjut ke Naskah Soal Pilihan Ganda</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* TAB 2: NASKAH SOAL PILIHAN GANDA */}
        {activeTab === 'soal-pg' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Header with Search */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white dark:bg-slate-900 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm">
              <div>
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100 flex items-center gap-2">
                  <HelpCircle className="w-5 h-5 text-emerald-600" />
                  Bagian 1: {guideData.soalPilihanGanda.length} Butir Soal Pilihan Ganda (Teori Makhraj Al-Halq)
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Penguji membacakan pertanyaan lisan. Santri menjawab langsung di meja.
                </p>
              </div>
              <div className="relative min-w-[240px]">
                <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari pertanyaan..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {/* PG Cards */}
            <div className="space-y-5">
              {filteredPG.map((soal) => {
                const isKeyRevealed = revealedKeys[soal.no] ?? false;
                return (
                  <div
                    key={soal.no}
                    className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm hover:shadow-md transition-all"
                  >
                    {/* Soal Header */}
                    <div className="flex items-start justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3 mb-4">
                      <div className="flex items-center gap-2.5">
                        <span className="w-7 h-7 rounded-xl bg-emerald-600 text-white font-black text-xs flex items-center justify-center shadow-sm">
                          {soal.no}
                        </span>
                        <span className="text-xs font-black uppercase tracking-wider text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/60 px-2.5 py-1 rounded-lg border border-emerald-200 dark:border-emerald-800/40">
                          Pilihan Ganda Lisan
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => toggleRevealKey(soal.no)}
                        className={`text-xs px-3 py-1.5 rounded-xl font-bold transition-all border ${
                          isKeyRevealed
                            ? 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border-emerald-300'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {isKeyRevealed ? 'Sembunyikan Kunci' : 'Tampilkan Kunci & Solusi'}
                      </button>
                    </div>

                    {/* Pertanyaan */}
                    <p className="text-sm sm:text-base font-bold text-slate-800 dark:text-slate-100 mb-4 leading-relaxed">
                      "{soal.pertanyaan}"
                    </p>

                    {/* Opsi Jawaban Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
                      {soal.opsi.map((op) => {
                        const isCorrect = op.label === soal.kunci;
                        return (
                          <div
                            key={op.label}
                            className={`p-3 rounded-xl border transition-all flex items-center gap-3 ${
                              isKeyRevealed && isCorrect
                                ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-500 font-black text-emerald-950 dark:text-emerald-200 ring-2 ring-emerald-400/20'
                                : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            <span
                              className={`w-6 h-6 rounded-lg text-xs font-black flex items-center justify-center ${
                                isKeyRevealed && isCorrect
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-600'
                              }`}
                            >
                              {op.label}
                            </span>
                            <span className="text-xs sm:text-sm">{op.text}</span>
                          </div>
                        );
                      })}
                    </div>

                    {/* Penjelasan & Tindakan Penguji */}
                    {isKeyRevealed && (
                      <div className="p-4 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/50 text-xs space-y-2 animate-fadeIn">
                        <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200 font-bold">
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Kunci Benar: <b>Opsi {soal.kunci}</b></span>
                        </div>
                        <p className="text-slate-700 dark:text-slate-300">
                          <b>Penjelasan Kaidah:</b> {soal.penjelasan}
                        </p>
                        <div className="pt-1 border-t border-amber-200 dark:border-amber-900/50 text-amber-800 dark:text-amber-300 font-semibold">
                          💡 <b>Tindakan Penguji di Layar:</b> {soal.tindakanPenguji}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: UJI SUARA & PRAKTIK AYAT */}
        {activeTab === 'praktik' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Bagian 2: Analisis Suara */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <Volume2 className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
                  Bagian 2: Uji Analisis Perbedaan Bunyi Huruf ({guideData.soalAnalisisSuara.length} Soal Peragaan)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                Penguji meminta santri mendemonstrasikan kontras pelafalan makhraj secara lisan.
              </p>

              <div className="space-y-4">
                {guideData.soalAnalisisSuara.map((item) => (
                  <div key={item.no} className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800">
                    <div className="flex items-center gap-2 mb-2">
                      <span className="w-6 h-6 rounded-lg bg-teal-600 text-white font-bold text-xs flex items-center justify-center">
                        {item.no}
                      </span>
                      <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                        {item.judul}
                      </h3>
                    </div>
                    <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold text-teal-800 dark:text-teal-300 mb-3">
                      Instruksi Penguji: "{item.instruksi}"
                    </div>
                    <div className="space-y-1.5 mb-3">
                      <p className="text-xs font-bold text-slate-600 dark:text-slate-400">Kunci Standar Ketepatan:</p>
                      {item.kunci.map((k, kIdx) => (
                        <div key={kIdx} className="text-xs text-slate-700 dark:text-slate-300 flex items-start gap-2 pl-2">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                          <span>{k}</span>
                        </div>
                      ))}
                    </div>
                    <div className="text-xs font-semibold text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/40 p-2.5 rounded-xl border border-rose-200 dark:border-rose-900/50">
                      ⚡ <b>Tindakan Penguji:</b> {item.tindakanPenguji}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Bagian 3: Praktik Potongan Ayat */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center gap-2 mb-4">
                <BookOpen className="w-5 h-5 text-emerald-600" />
                <h2 className="text-base font-black text-slate-800 dark:text-slate-100">
                  Bagian 3: Praktik Pelafalan Potongan Ayat Al-Qur'an ({guideData.praktikAyat.length} Potongan Ayat)
                </h2>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mb-5">
                Penguji menunjuk potongan ayat berikut, santri membacanya secara tartil di hadapan penguji.
              </p>

              <div className="space-y-4">
                {guideData.praktikAyat.map((ayat) => (
                  <div
                    key={ayat.no}
                    className="p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 hover:border-emerald-400 transition-all"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center justify-center">
                          {ayat.no}
                        </span>
                        <span className="text-xs font-bold text-slate-500 dark:text-slate-400">
                          {ayat.namaAyat}
                        </span>
                      </div>
                      <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-900/60 text-emerald-800 dark:text-emerald-200 border border-emerald-300 w-fit">
                        Maks 10 Poin
                      </span>
                    </div>

                    {/* Ayat Arabic Box */}
                    <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-700 text-right mb-3 shadow-inner">
                      <span
                        dir="rtl"
                        className="text-xl sm:text-2xl font-bold text-slate-800 dark:text-slate-100 font-serif leading-loose tracking-wide block"
                      >
                        {ayat.ayatArab}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                      <div className="bg-emerald-50/70 dark:bg-emerald-950/40 p-3 rounded-xl border border-emerald-200 dark:border-emerald-900/50">
                        <p className="font-bold text-emerald-900 dark:text-emerald-200 mb-1">🎯 Fokus Telinga Penguji:</p>
                        <p className="text-slate-700 dark:text-slate-300">{ayat.fokus}</p>
                      </div>
                      <div className="bg-amber-50/70 dark:bg-amber-950/40 p-3 rounded-xl border border-amber-200 dark:border-amber-900/50">
                        <p className="font-bold text-amber-900 dark:text-amber-200 mb-1">⚡ Tombol Layar Penguji:</p>
                        <p className="text-slate-700 dark:text-slate-300">{ayat.tindakanPenguji}</p>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: RUBRIK SKOR & KKM */}
        {activeTab === 'rubrik' && (
          <div className="space-y-6 animate-fadeIn">
            {/* Tabel KR / KS / KB */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-4 flex items-center gap-2">
                <Layers className="w-4 h-4 text-emerald-600" />
                Bobot Pengurangan Kesalahan (Counter KR, KS, KB)
              </h2>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-400 uppercase font-black bg-slate-50 dark:bg-slate-800/40">
                      <th className="p-3">Kode</th>
                      <th className="p-3">Klasifikasi</th>
                      <th className="p-3 text-center">Pengurangan</th>
                      <th className="p-3">Kriteria & Fokus</th>
                      <th className="p-3">Contoh di Meja Ujian</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-medium">
                    {guideData.tabelPengurangan.map((r) => (
                      <tr key={r.kode} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="p-3">
                          <span className="px-2.5 py-1 rounded-lg font-black text-xs bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-300 dark:border-slate-700 font-mono">
                            {r.kode}
                          </span>
                        </td>
                        <td className="p-3 font-bold text-slate-800 dark:text-slate-100">{r.jenis}</td>
                        <td className="p-3 text-center">
                          <span className="px-2.5 py-1 rounded-full font-black text-xs bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                            {r.bobot}
                          </span>
                        </td>
                        <td className="p-3 text-slate-600 dark:text-slate-300">{r.kriteria}</td>
                        <td className="p-3 text-slate-500 dark:text-slate-400 italic">{r.contoh}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Standar Kelulusan KKM 75 */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm">
              <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
                <h2 className="text-sm font-black uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
                  <Award className="w-4 h-4 text-emerald-600" />
                  Standar Kelulusan Raport Tahfizh (KKM 75)
                </h2>
                <span className="px-3 py-1 rounded-xl bg-emerald-100 text-emerald-800 text-xs font-black">
                  SMPITA At-Tauhid
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {guideData.standarKelulusan.map((std, idx) => {
                  const isPass = std.status.includes('LULUS');
                  return (
                    <div
                      key={idx}
                      className={`p-4 rounded-2xl border transition-all ${
                        isPass
                          ? 'bg-emerald-50/60 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800/50'
                          : 'bg-rose-50/60 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800/50'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-lg font-black text-slate-800 dark:text-slate-100 font-mono">
                          {std.rentang}
                        </span>
                        <span
                          className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
                            isPass
                              ? 'bg-emerald-600 text-white'
                              : 'bg-rose-600 text-white'
                          }`}
                        >
                          {std.status}
                        </span>
                      </div>
                      <p className="text-xs font-black text-emerald-800 dark:text-emerald-300 mb-1">
                        {std.predikat}
                      </p>
                      <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                        {std.keterangan}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: PREVIEW PDF ASLI */}
        {activeTab === 'pdf' && (
          <div className="space-y-4 animate-fadeIn">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between shadow-sm">
              <div>
                <h3 className="text-sm font-black text-slate-800 dark:text-slate-100">
                  Pratinjau Berkas PDF Resmi
                </h3>
                <p className="text-xs text-slate-400">
                  Dokumen asli "Panduan Ujian kelas 7.pdf" yang terintegrasi di sistem.
                </p>
              </div>
              <a
                href={guideData.pdfUrl || "/Panduan_Ujian_Kelas_7.pdf"}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold shadow"
              >
                <ExternalLink className="w-4 h-4" />
                <span>Buka Tab Baru</span>
              </a>
            </div>

            <div className="w-full h-[750px] bg-slate-200 dark:bg-slate-800 rounded-2xl overflow-hidden border border-slate-300 dark:border-slate-700 shadow-inner">
              <iframe
                src={`${guideData.pdfUrl || '/Panduan_Ujian_Kelas_7.pdf'}#toolbar=1`}
                className="w-full h-full border-0"
                title="Panduan Ujian Kelas 7 PDF"
              />
            </div>
          </div>
        )}
      </div>

      {/* ADMIN EDIT MODAL: FORMULIR RAMAH PENGGUNA AWAM (TANPA JSON) */}
      {isEditOpen && (
        <div 
          onClick={() => setIsEditOpen(false)} 
          className="fixed inset-0 bg-slate-950/70 backdrop-blur-sm z-50 flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        >
          <div 
            onClick={e => e.stopPropagation()} 
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-200/90 hover:bg-slate-300 dark:bg-slate-700 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-xs font-bold transition-all shadow-xs border border-slate-300 dark:border-slate-600 shrink-0"
                  title="Kembali ke Menu Ujian Sebelumnya"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span className="hidden sm:inline">Kembali</span>
                </button>
                <div className="w-9 h-9 rounded-2xl bg-amber-500/15 text-amber-600 flex items-center justify-center shrink-0">
                  <Edit3 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-slate-800 dark:text-slate-100 truncate">
                    Formulir Pengelola Soal & Panduan
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    Mudah diisi seperti formulir biasa. Perubahan otomatis tersimpan ke sistem.
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all border border-slate-300/80 dark:border-slate-700 shadow-xs"
                  title="Kembali ke Menu Ujian Sebelumnya"
                >
                  <ArrowLeft className="w-4 h-4 text-slate-600 dark:text-slate-300" />
                  <span>Kembali ke Menu Ujian</span>
                  <X className="w-3.5 h-3.5 text-slate-400 ml-1" />
                </button>
              </div>
            </div>

            {/* Sub-tab di dalam Form Editor & Tombol AI Generator */}
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-4 sm:px-5 pt-3 gap-2 bg-slate-100/50 dark:bg-slate-800/30 flex-wrap">
              <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar">
                {[
                  { id: 'info', label: '1. Judul & Dokumen' },
                  { id: 'pg', label: `2. Soal Pilihan Ganda (${formDraft.soalPilihanGanda.length})` },
                  { id: 'ayat', label: `3. Praktik Ayat (${formDraft.praktikAyat.length})` },
                ].map(st => (
                  <button
                    key={st.id}
                    onClick={() => setEditTab(st.id as any)}
                    className={`px-3 sm:px-4 py-2 text-xs font-bold rounded-t-xl border-b-2 transition-all whitespace-nowrap ${
                      editTab === st.id
                        ? 'border-emerald-600 text-emerald-700 dark:text-emerald-400 bg-white dark:bg-slate-900 shadow-2xs'
                        : 'border-transparent text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>

              {isSuperAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setAiTargetType(editTab === 'ayat' ? 'ayat' : editTab === 'pg' ? 'pg' : 'paket');
                    setIsAiGeneratorOpen(true);
                  }}
                  className="mb-1.5 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-gradient-to-r from-teal-600 via-emerald-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white text-xs font-black shadow-xs hover:shadow-md transition-all active:scale-95 shrink-0 animate-pulse"
                  title="Generate soal ujian tajwid lintas juz Al-Qur'an menggunakan AI"
                >
                  <Bot className="w-3.5 h-3.5 text-amber-300" />
                  <Sparkles className="w-3 h-3 text-white" />
                  <span>🤖 AI Generator Soal (Lintas 30 Juz)</span>
                </button>
              )}
            </div>

            {/* Modal Body Scrollable */}
            <div className="p-5 flex-1 overflow-y-auto space-y-5">
              {/* SUBTAB 1: JUDUL & INFORMASI */}
              {editTab === 'info' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Judul Panduan Ujian:
                    </label>
                    <input
                      type="text"
                      value={formDraft.title}
                      onChange={e => setFormDraft(prev => ({ ...prev, title: e.target.value }))}
                      className="w-full text-sm p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Sub-judul / Keterangan Kelas:
                    </label>
                    <input
                      type="text"
                      value={formDraft.subtitle}
                      onChange={e => setFormDraft(prev => ({ ...prev, subtitle: e.target.value }))}
                      className="w-full text-sm p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-medium focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                      Tautan File PDF (bisa diganti file baru kapan saja):
                    </label>
                    <input
                      type="text"
                      value={formDraft.pdfUrl || ''}
                      onChange={e => setFormDraft(prev => ({ ...prev, pdfUrl: e.target.value }))}
                      placeholder="/Panduan_Ujian_Kelas_7.pdf atau link Google Drive / Cloud"
                      className="w-full text-sm p-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono text-xs focus:ring-2 focus:ring-emerald-500 outline-none"
                    />
                  </div>

                  <div className="pt-2">
                    <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-2">
                      Poin Petunjuk Umum:
                    </label>
                    <div className="space-y-2">
                      {formDraft.petunjukUmum.map((item, idx) => (
                        <div key={idx} className="flex gap-2 items-center">
                          <span className="w-6 text-center text-xs font-bold text-slate-400">{idx + 1}.</span>
                          <input
                            type="text"
                            value={item}
                            onChange={e => {
                              const val = e.target.value;
                              setFormDraft(prev => {
                                const nextList = [...prev.petunjukUmum];
                                nextList[idx] = val;
                                return { ...prev, petunjukUmum: nextList };
                              });
                            }}
                            className="flex-1 text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 focus:ring-2 focus:ring-emerald-500 outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* SUBTAB 2: SOAL PILIHAN GANDA */}
              {editTab === 'pg' && (
                <div className="space-y-5">
                  {/* AI HELPER BANNER FOR PG */}
                  <div className="p-3.5 rounded-2xl bg-indigo-50/80 dark:bg-slate-800 border border-indigo-200/80 dark:border-indigo-900/50 flex items-center justify-between gap-3 flex-wrap shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center font-bold shrink-0">
                        <Bot className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-xs font-black text-indigo-950 dark:text-indigo-200">
                          AI Generator Soal Teori Tajwid
                        </div>
                        <div className="text-[11px] text-indigo-700/80 dark:text-indigo-300">
                          Buat 5 soal teori pilihan ganda otomatis lengkap dengan 4 opsi, kunci, & pembahasan kaidah.
                        </div>
                      </div>
                    </div>
                    {isSuperAdmin && (
                      <button
                        type="button"
                        onClick={() => {
                          setAiTargetType('pg');
                          setIsAiGeneratorOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-black shadow-xs transition-all active:scale-95 shrink-0"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                        <span>Generate Soal Teori via AI</span>
                      </button>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Edit teks pertanyaan, opsi jawaban A/B/C/D, dan kunci jawaban langsung di bawah ini:
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        const nextNo = formDraft.soalPilihanGanda.length + 1;
                        setFormDraft(prev => ({
                          ...prev,
                          soalPilihanGanda: [
                            ...prev.soalPilihanGanda,
                            {
                              no: nextNo,
                              pertanyaan: `Pertanyaan baru nomor ${nextNo}...`,
                              opsi: [
                                { label: "A", text: "Opsi A" },
                                { label: "B", text: "Opsi B" },
                                { label: "C", text: "Opsi C" },
                                { label: "D", text: "Opsi D" }
                              ],
                              kunci: "A",
                              penjelasan: "Penjelasan kaidah makhraj...",
                              tindakanPenguji: "Jika salah jawab, tap tombol KS (▲) [kurang 2 poin]."
                            }
                          ]
                        }));
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold hover:bg-emerald-100"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Tambah Soal Baru</span>
                    </button>
                  </div>

                  {formDraft.soalPilihanGanda.map((soal, sIdx) => (
                    <div
                      key={sIdx}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="px-2.5 py-0.5 rounded-lg bg-emerald-600 text-white font-bold text-xs">
                          Soal Nomor {sIdx + 1}
                        </span>
                        {formDraft.soalPilihanGanda.length > 1 && (
                          <button
                            type="button"
                            onClick={async () => {
                              const okHapusSoal = await confirm({
                                title: `Hapus soal nomor ${sIdx + 1}?`,
                                confirmLabel: 'Hapus',
                                tone: 'danger',
                              });
                              if (!okHapusSoal) return;
                              setFormDraft(prev => ({
                                ...prev,
                                soalPilihanGanda: prev.soalPilihanGanda
                                  .filter((_, idx) => idx !== sIdx)
                                  .map((it, idx) => ({ ...it, no: idx + 1 }))
                              }));
                            }}
                            className="text-rose-600 hover:text-rose-700 p-1 text-xs font-bold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Hapus</span>
                          </button>
                        )}
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Kalimat Pertanyaan yang Dibacakan Penguji:
                        </label>
                        <textarea
                          rows={2}
                          value={soal.pertanyaan}
                          onChange={e => {
                            const val = e.target.value;
                            setFormDraft(prev => {
                              const list = [...prev.soalPilihanGanda];
                              list[sIdx].pertanyaan = val;
                              return { ...prev, soalPilihanGanda: list };
                            });
                          }}
                          className="w-full text-xs p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold focus:ring-2 focus:ring-emerald-500 outline-none"
                        />
                      </div>

                      {/* Opsi A, B, C, D */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {soal.opsi.map((op, opIdx) => (
                          <div key={op.label} className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-black text-xs flex items-center justify-center shrink-0">
                              {op.label}
                            </span>
                            <input
                              type="text"
                              value={op.text}
                              onChange={e => {
                                const val = e.target.value;
                                setFormDraft(prev => {
                                  const list = [...prev.soalPilihanGanda];
                                  list[sIdx].opsi[opIdx].text = val;
                                  return { ...prev, soalPilihanGanda: list };
                                });
                              }}
                              className="flex-1 text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-emerald-500 outline-none"
                            />
                          </div>
                        ))}
                      </div>

                      {/* Kunci Jawaban Dropdown */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            Kunci Jawaban yang Benar:
                          </label>
                          <select
                            value={soal.kunci}
                            onChange={e => {
                              const val = e.target.value;
                              setFormDraft(prev => {
                                const list = [...prev.soalPilihanGanda];
                                list[sIdx].kunci = val;
                                return { ...prev, soalPilihanGanda: list };
                              });
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-emerald-400 bg-emerald-50/50 dark:bg-emerald-950/40 font-black text-emerald-900 dark:text-emerald-200 outline-none"
                          >
                            <option value="A">Pilihan A</option>
                            <option value="B">Pilihan B</option>
                            <option value="C">Pilihan C</option>
                            <option value="D">Pilihan D</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            Instruksi Tombol Layar Jika Salah:
                          </label>
                          <input
                            type="text"
                            value={soal.tindakanPenguji}
                            onChange={e => {
                              const val = e.target.value;
                              setFormDraft(prev => {
                                const list = [...prev.soalPilihanGanda];
                                list[sIdx].tindakanPenguji = val;
                                return { ...prev, soalPilihanGanda: list };
                              });
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Penjelasan Kaidah / Pembahasan:
                        </label>
                        <input
                          type="text"
                          value={soal.penjelasan}
                          onChange={e => {
                            const val = e.target.value;
                            setFormDraft(prev => {
                              const list = [...prev.soalPilihanGanda];
                              list[sIdx].penjelasan = val;
                              return { ...prev, soalPilihanGanda: list };
                            });
                          }}
                          className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* SUBTAB 3: PRAKTIK AYAT */}
              {editTab === 'ayat' && (
                <div className="space-y-5">
                  {/* AI GENERATOR BANNER FOR AYAT LINTAS JUZ */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-700 text-white shadow-md flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-black text-amber-300 shrink-0">
                        <Bot className="w-6 h-6" />
                      </div>
                      <div>
                        <h4 className="text-xs sm:text-sm font-black flex items-center gap-2">
                          <span>AI Generator Ayat Al-Qur'an (Juz 1 s/d 29 & Lintas 30 Juz)</span>
                          <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-900 text-[10px] font-black uppercase tracking-wider">
                            Aktif
                          </span>
                        </h4>
                        <p className="text-[11px] text-teal-100 mt-0.5 max-w-xl">
                          Generate 5 ayat praktik baru berharakat lengkap dari Juz mana pun di luar Juz 30 (Al-Baqarah, Ali 'Imran, An-Nisa, Tabarak, dll) agar ujian santri tidak terbatas pada surat pendek yang sudah dihafal.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setIsPrintSheetModalOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black shadow transition-all active:scale-95 shrink-0"
                        title="Pratinjau & Cetak Lembar Soal Meja Santri (A4 / Standar Mushaf)"
                      >
                        <Printer className="w-3.5 h-3.5 text-slate-950" />
                        <span>🖨️ Cetak Lembar Meja</span>
                      </button>

                      {isSuperAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setAiTargetType('ayat');
                            setIsAiGeneratorOpen(true);
                          }}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white text-teal-900 hover:bg-teal-50 text-xs font-black shadow transition-all hover:scale-105 active:scale-95 shrink-0"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-teal-600" />
                          <span>✨ Generate 5 Ayat via AI</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* PILIHAN CEPAT: PASANG PAKET TEMPLATE TAJWID SEKILAS */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-teal-50 via-emerald-50 to-indigo-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border-2 border-teal-300/80 dark:border-teal-700 shadow-sm space-y-3">
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                        <h4 className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                          Pilihan Cepat: Pasang Paket Soal Tajwid Sekaligus (1-Klik)
                        </h4>
                      </div>
                      <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 bg-teal-100 dark:bg-teal-950 px-2.5 py-0.5 rounded-full">
                        Otomatis mengisi ke-5 ayat praktik
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {TAJWID_VERSE_BUNDLES.map(bundle => (
                        <button
                          key={bundle.id}
                          type="button"
                          onClick={() => handleApplyBundle(bundle)}
                          className="text-left p-3 rounded-xl bg-white dark:bg-slate-900 border border-teal-200 dark:border-slate-700 hover:border-teal-500 hover:shadow-md transition-all group"
                        >
                          <div className="flex items-center justify-between gap-1 mb-1">
                            <span className="text-xs font-black text-slate-900 dark:text-slate-100 group-hover:text-teal-600 truncate">
                              {bundle.judul}
                            </span>
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-teal-100 dark:bg-teal-950 text-teal-800 dark:text-teal-300 shrink-0">
                              {bundle.badge}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                            {bundle.deskripsi}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Ubah teks ayat Arab atau klik tombol <b>"Pilih dari Bank Ayat Tajwid"</b> pada tiap butir soal:
                    </p>
                  </div>

                  {formDraft.praktikAyat.map((ayat, aIdx) => (
                    <div
                      key={aIdx}
                      className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 space-y-3 shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2.5 py-1 rounded-lg bg-teal-600 text-white font-bold text-xs shadow-2xs">
                            Ayat Nomor {ayat.no}
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              setTargetAyatIndex(aIdx);
                              setIsVersePickerOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl bg-emerald-100 hover:bg-emerald-200 dark:bg-emerald-950 dark:hover:bg-emerald-900 text-emerald-900 dark:text-emerald-200 text-xs font-black transition-all border border-emerald-300 dark:border-emerald-800 shadow-xs group"
                            title="Pilih contoh ayat Izhar, Idgham, Iqlab, Ikhfa, dll"
                          >
                            <Sparkles className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 group-hover:scale-110 transition-transform" />
                            <span>✨ Bank Ayat Preset</span>
                          </button>
                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                setTargetAyatIndex(aIdx);
                                setAiTargetType('ayat');
                                setIsAiGeneratorOpen(true);
                              }}
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-indigo-100 hover:bg-indigo-200 dark:bg-indigo-950 dark:hover:bg-indigo-900 text-indigo-900 dark:text-indigo-200 text-xs font-black transition-all border border-indigo-300 dark:border-indigo-800 shadow-2xs group"
                              title="Cari ayat Al-Qur'an baru dari Juz 1-29 menggunakan AI"
                            >
                              <Bot className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 group-hover:scale-110 transition-transform" />
                              <span>🤖 AI Lintas Juz</span>
                            </button>
                          )}
                        </div>

                        <input
                          type="text"
                          value={ayat.namaAyat}
                          onChange={e => {
                            const val = e.target.value;
                            setFormDraft(prev => {
                              const list = [...prev.praktikAyat];
                              list[aIdx].namaAyat = val;
                              return { ...prev, praktikAyat: list };
                            });
                          }}
                          className="text-xs p-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-bold flex-1 min-w-[180px] max-w-sm"
                          placeholder="Nama Surat / Ayat"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold text-slate-500 mb-1">
                          Teks Ayat Al-Qur'an (Arab):
                        </label>
                        <input
                          type="text"
                          dir="rtl"
                          value={ayat.ayatArab}
                          onChange={e => {
                            const val = e.target.value;
                            setFormDraft(prev => {
                              const list = [...prev.praktikAyat];
                              list[aIdx].ayatArab = val;
                              return { ...prev, praktikAyat: list };
                            });
                          }}
                          className="w-full text-lg p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-serif text-right font-bold outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            Fokus Telinga Penguji:
                          </label>
                          <textarea
                            rows={2}
                            value={ayat.fokus}
                            onChange={e => {
                              const val = e.target.value;
                              setFormDraft(prev => {
                                const list = [...prev.praktikAyat];
                                list[aIdx].fokus = val;
                                return { ...prev, praktikAyat: list };
                              });
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-slate-500 mb-1">
                            Tombol di Layar Penguji:
                          </label>
                          <textarea
                            rows={2}
                            value={ayat.tindakanPenguji}
                            onChange={e => {
                              const val = e.target.value;
                              setFormDraft(prev => {
                                const list = [...prev.praktikAyat];
                                list[aIdx].tindakanPenguji = val;
                                return { ...prev, praktikAyat: list };
                              });
                            }}
                            className="w-full text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <button
                type="button"
                onClick={handleResetDefault}
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold border border-rose-200 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Reset ke Standar</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsEditOpen(false)}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-200 dark:text-slate-200 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 transition-all shadow-xs"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Kembali ke Menu Ujian</span>
                </button>
                <button
                  type="button"
                  onClick={handleSaveEdit}
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition-all"
                >
                  <Save className="w-4 h-4" />
                  <span>{saving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PUSTAKA BANK CONTOH AYAT TAJWID */}
      {isVersePickerOpen && (
        <div 
          onClick={() => { setIsVersePickerOpen(false); setTargetAyatIndex(null); }}
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-md z-[60] flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
        >
          <div 
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-3xl max-h-[88vh] rounded-3xl border border-slate-200 dark:border-slate-700 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-teal-50/80 to-emerald-50/50 dark:from-slate-800 dark:to-slate-800 gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-teal-600 text-white flex items-center justify-center font-black shadow-sm shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="text-base font-black text-slate-900 dark:text-slate-100 truncate">
                      Pustaka Bank Contoh Ayat Tajwid
                    </h3>
                    {targetAyatIndex !== null && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-black bg-teal-600 text-white shadow-xs">
                        Untuk Ayat No. {formDraft.praktikAyat[targetAyatIndex]?.no}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                    Pilih ayat contoh Izhar, Idgham, Iqlab, Ikhfa, dll. Klik "Gunakan Ayat" untuk memasukkan otomatis.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => { setIsVersePickerOpen(false); setTargetAyatIndex(null); }}
                className="p-2 rounded-xl hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-600 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search & Filter Bar */}
            <div className="p-4 border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/40 space-y-3">
              <div className="relative">
                <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
                <input
                  type="text"
                  placeholder="Cari ayat, nama surat, hukum tajwid (contoh: Izhar, Idgham, Nun sukun, Al-Kautsar)..."
                  value={verseSearchQuery}
                  onChange={e => setVerseSearchQuery(e.target.value)}
                  className="w-full pl-10 pr-9 py-2 text-xs sm:text-sm rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 focus:ring-2 focus:ring-teal-500 outline-none font-medium"
                />
                {verseSearchQuery && (
                  <button
                    type="button"
                    onClick={() => setVerseSearchQuery('')}
                    className="absolute right-3 top-2.5 p-0.5 rounded-full hover:bg-slate-200 text-slate-400"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Category Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
                {[
                  { id: 'all', label: `Semua (${TAJWID_SAMPLE_VERSES.length})` },
                  { id: 'izhar', label: 'Izhar Halqi' },
                  { id: 'idgham_bighunnah', label: 'Idgham Bighunnah' },
                  { id: 'idgham_bilaghunnah', label: 'Idgham Bilaghunnah' },
                  { id: 'iqlab', label: 'Iqlab' },
                  { id: 'ikhfa', label: "Ikhfa' Haqiqi" },
                  { id: 'mim_sukun', label: 'Mim Sukun' },
                  { id: 'qalqalah', label: 'Qalqalah' },
                  { id: 'mad', label: 'Hukum Mad' },
                  { id: 'makhraj', label: 'Makharijul Huruf' }
                ].map(cat => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setVerseCategoryFilter(cat.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap ${
                      verseCategoryFilter === cat.id
                        ? 'bg-teal-600 text-white shadow-xs'
                        : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
            </div>

            {/* List of Verses Scrollable */}
            <div className="p-4 sm:p-5 flex-1 overflow-y-auto space-y-3.5">
              {filteredSampleVerses.length === 0 ? (
                <div className="p-8 text-center text-slate-400">
                  <p className="text-sm font-bold">Tidak ada ayat yang cocok dengan kata kunci</p>
                  <p className="text-xs mt-1">Coba gunakan kata kunci lain atau pilih filter kategori di atas</p>
                </div>
              ) : (
                filteredSampleVerses.map(verse => (
                  <div
                    key={verse.id}
                    className="p-4 rounded-2xl bg-slate-50/80 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 hover:border-teal-400 dark:hover:border-teal-600 transition-all space-y-3 hover:shadow-sm"
                  >
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className={`px-2.5 py-0.5 rounded-md text-[11px] font-black ${
                          verse.kategori === 'izhar' ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' :
                          verse.kategori.includes('idgham') ? 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300' :
                          verse.kategori === 'iqlab' ? 'bg-purple-100 text-purple-800 dark:bg-purple-950 dark:text-purple-300' :
                          verse.kategori === 'ikhfa' ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' :
                          'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300'
                        }`}>
                          {verse.kategoriLabel}
                        </span>
                        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                          {verse.namaAyat}
                        </span>
                        <span className="text-xs text-slate-400">•</span>
                        <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                          {verse.subKategori}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleSelectSampleVerse(verse)}
                        className="inline-flex items-center gap-1 px-4 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-xs hover:shadow transition-all"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Gunakan Ayat Ini →</span>
                      </button>
                    </div>

                    {/* Arabic Text */}
                    <div className="p-3.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 text-right">
                      <div className="text-xl font-serif font-bold text-slate-900 dark:text-white leading-relaxed" dir="rtl">
                        {verse.ayatArab}
                      </div>
                    </div>

                    {/* Explanation */}
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                      <div className="flex items-start gap-1.5">
                        <span className="font-bold text-teal-700 dark:text-teal-400 shrink-0">Titik Fokus:</span>
                        <span>{verse.fokus}</span>
                      </div>
                      <div className="flex items-start gap-1.5 text-[11px] text-slate-400">
                        <span className="font-semibold shrink-0">Instruksi Penguji:</span>
                        <span>{verse.tindakanPenguji}</span>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <span className="text-xs text-slate-400 font-medium">
                Menampilkan {filteredSampleVerses.length} contoh ayat tajwid siap pakai
              </span>
              <button
                type="button"
                onClick={() => { setIsVersePickerOpen(false); setTargetAyatIndex(null); }}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 transition-all border border-slate-300 dark:border-slate-700"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL AI GENERATOR SOAL TAJWID LINTAS 30 JUZ */}
      {isAiGeneratorOpen && (
        <div
          onClick={() => { if (!isAiGenerating) setIsAiGeneratorOpen(false); }}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[70] flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-teal-600 via-emerald-600 to-indigo-700 text-white gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-black text-amber-300 shadow-xs shrink-0">
                  <Bot className="w-6 h-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black truncate">
                      AI Generator Soal Tajwid Al-Qur'an
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                      Lintas 30 Juz
                    </span>
                  </div>
                  <p className="text-xs text-teal-100 truncate mt-0.5">
                    Generate soal teori & ayat Al-Qur'an dari Juz 1 s/d 29 secara otomatis tanpa terbatas Juz 30.
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={isAiGenerating}
                onClick={() => setIsAiGeneratorOpen(false)}
                className="p-2 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors shrink-0 disabled:opacity-40"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Scrollable */}
            <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6">
              {/* CONFIG STEP 1: TARGET & AI ENGINE */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* TARGET TYPE */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    1. Apa yang Ingin Dibuat AI?
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {[
                      { id: 'ayat', label: '5 Praktik Ayat', sub: 'Soal 8 - 12 (Lintas Juz)' },
                      { id: 'pg', label: '5 Soal Teori', sub: 'Pilihan Ganda 1 - 5' },
                      { id: 'paket', label: 'Paket Lengkap', sub: 'Judul + Teori + Praktik' }
                    ].map(t => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setAiTargetType(t.id as any);
                          setAiGeneratedResult(null);
                        }}
                        className={`p-2.5 rounded-xl text-left border transition-all ${
                          aiTargetType === t.id
                            ? 'bg-teal-600 text-white border-teal-600 shadow-sm font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-teal-400'
                        }`}
                      >
                        <div className="text-xs font-bold">{t.label}</div>
                        <div className={`text-[10px] mt-0.5 ${aiTargetType === t.id ? 'text-teal-100' : 'text-slate-400'}`}>
                          {t.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI ENGINE PROVIDER */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      2. Mesin AI (Model)
                    </label>
                    <button
                      type="button"
                      onClick={() => setShowKeyConfig(!showKeyConfig)}
                      className="text-[11px] font-bold text-teal-600 dark:text-teal-400 hover:underline flex items-center gap-1"
                    >
                      <Key className="w-3 h-3" />
                      <span>{showKeyConfig ? 'Tutup Pengaturan Key' : 'Atur Key OpenAI'}</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setAiProvider('gemini')}
                      className={`p-2.5 rounded-xl text-left border transition-all ${
                        aiProvider === 'gemini'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <div className="text-xs font-black flex items-center gap-1">
                        <span>⚡ Gemini Flash</span>
                      </div>
                      <div className={`text-[10px] mt-0.5 ${aiProvider === 'gemini' ? 'text-emerald-100' : 'text-slate-400'}`}>
                        Bawaan App • Gratis & Cepat
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAiProvider('openai')}
                      className={`p-2.5 rounded-xl text-left border transition-all ${
                        aiProvider === 'openai'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <div className="text-xs font-black flex items-center gap-1">
                        <span>🤖 ChatGPT</span>
                      </div>
                      <div className={`text-[10px] mt-0.5 ${aiProvider === 'openai' ? 'text-indigo-100' : 'text-slate-400'}`}>
                        GPT-4o-mini (Kunci Sendiri)
                      </div>
                    </button>
                  </div>

                  {showKeyConfig && (
                    <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 space-y-2 mt-2">
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-400">
                        API Key OpenAI (Opsional, jika ingin memakai kuota ChatGPT pribadi):
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="password"
                          placeholder="sk-proj-..."
                          value={aiCustomOpenAiKey}
                          onChange={e => setAiCustomOpenAiKey(e.target.value)}
                          className="flex-1 text-xs p-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveCustomOpenAiKey(aiCustomOpenAiKey)}
                          className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold"
                        >
                          Simpan
                        </button>
                      </div>
                      <p className="text-[10px] text-slate-400">
                        *Jika dikosongkan, sistem selalu menggunakan Google Gemini Flash bawaan yang sudah aktif.
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* CONFIG STEP 2: RENTANG JUZ AL-QUR'AN (SOLUSI UTAMA USER REQUEST) */}
              <div className="p-4 sm:p-5 rounded-2xl bg-gradient-to-r from-emerald-50/70 via-teal-50/50 to-indigo-50/70 dark:from-slate-800/60 dark:via-slate-800/60 dark:to-slate-800/60 border border-teal-300/80 dark:border-teal-700/60 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="flex items-center gap-2">
                    <BookOpen className="w-4 h-4 text-teal-600 dark:text-teal-400" />
                    <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                      3. Sumber Rentang Juz Al-Qur'an (Bebas Lintas 30 Juz)
                    </label>
                  </div>
                  <span className="text-[11px] font-bold text-teal-800 dark:text-teal-300 bg-teal-100 dark:bg-teal-950 px-2.5 py-0.5 rounded-full">
                    Santri tidak lagi hanya diuji surat Juz 30!
                  </span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                  {[
                    { id: 'Juz 1 s/d 5 (Al-Baqarah, Ali Imran, An-Nisa)', label: 'Juz 1 s/d 5', desc: 'Al-Baqarah - An-Nisa' },
                    { id: 'Juz 6 s/d 10 (Al-Maidah, Al-Anam, Al-Araf, At-Taubah)', label: 'Juz 6 s/d 10', desc: "Al-Ma'idah - At-Taubah" },
                    { id: 'Juz 11 s/d 15 (Yunus, Hud, Yusuf, Ar-Rad, Al-Isra)', label: 'Juz 11 s/d 15', desc: 'Yunus - Al-Isra' },
                    { id: 'Juz 16 s/d 20 (Al-Kahfi, Maryam, Thaha, Al-Anbiya)', label: 'Juz 16 s/d 20', desc: 'Al-Kahfi - Al-Hajj' },
                    { id: 'Juz 21 s/d 25 (Al-Ankabut, Luqman, Yasin, Asy-Syura)', label: 'Juz 21 s/d 25', desc: 'Al-Ankabut - Al-Jatsiyah' },
                    { id: 'Juz 26 s/d 28 (Al-Ahqaf, Al-Fath, Ar-Rahman, Al-Mulk)', label: 'Juz 26 s/d 28', desc: 'Al-Ahqaf - At-Tahrim' },
                    { id: 'Juz 29 (Tabarak: Al-Mulk, Al-Qalam, Al-Mursalat)', label: 'Juz 29 (Tabarak)', desc: 'Al-Mulk - Al-Mursalat' },
                    { id: 'Juz 1 s/d 29 (Lintas Juz Luar Juz 30)', label: 'Juz 1 s/d 29 Bebas', desc: 'Luar Juz 30' },
                    { id: 'Seluruh Al-Qur\'an (Juz 1 - 30)', label: 'Semua 30 Juz', desc: 'Juz 1 s/d 30 Lengkap' },
                    { id: 'Juz 30 (Juz \'Amma)', label: 'Juz 30', desc: "Juz 'Amma" },
                    { id: 'Kustom', label: '✏️ Kustom Sendiri', desc: 'Tentukan surat bebas' }
                  ].map(j => (
                    <button
                      key={j.id}
                      type="button"
                      onClick={() => setAiJuzRange(j.id)}
                      className={`p-2.5 rounded-xl text-left border transition-all ${
                        aiJuzRange === j.id
                          ? 'bg-teal-600 text-white border-teal-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                      }`}
                    >
                      <div className="text-xs font-black">{j.label}</div>
                      <div className={`text-[10px] truncate mt-0.5 ${aiJuzRange === j.id ? 'text-teal-100' : 'text-slate-400'}`}>
                        {j.desc}
                      </div>
                    </button>
                  ))}
                </div>

                {aiJuzRange === 'Kustom' && (
                  <div className="pt-2">
                    <input
                      type="text"
                      placeholder="Ketik surat atau rentang juz khusus (contoh: QS. Al-Baqarah ayat 1-100, atau QS. Maryam s/d Thaha)..."
                      value={aiCustomJuz}
                      onChange={e => setAiCustomJuz(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-teal-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium focus:ring-2 focus:ring-teal-500 outline-none"
                    />
                  </div>
                )}
              </div>

              {/* CONFIG STEP 3: MATERI TAJWID YANG DIUJI */}
              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-3">
                <div className="flex items-center gap-2">
                  <Sliders className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                  <label className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100">
                    4. Kaidah / Materi Tajwid yang Diuji
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                  {[
                    'Hukum Nun Sukun & Tanwin (Izhar, Idgham, Iqlab, Ikhfa)',
                    'Khusus Izhar Halqi (6 Huruf Tenggorokan)',
                    'Khusus Idgham (Bighunnah & Bilaghunnah)',
                    'Khusus Iqlab & Ikhfa\' Haqiqi (Tingkatan Ikhfa)',
                    'Hukum Mim Sukun (Ikhfa Syafawi, Idgham Mimi, Izhar Syafawi)',
                    'Hukum Qalqalah (Sughra & Kubra)',
                    'Hukum Mad (Wajib Muttashil, Jaiz Munfashil, Lazim, Aridh)',
                    'Makharijul Huruf (Al-Halq, Al-Lisan, Asy-Syafatain, dll)',
                    'Sifat-Sifat Huruf (Hams, Jahr, Isti\'la, Istifal, dll)',
                    'Kustom'
                  ].map(m => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAiTopic(m)}
                      className={`p-2.5 rounded-xl text-left border transition-all text-xs ${
                        aiTopic === m
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-indigo-400 font-medium'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>

                {aiTopic === 'Kustom' && (
                  <div className="pt-2">
                    <input
                      type="text"
                      placeholder="Ketik kaidah tajwid yang ingin diuji secara bebas (contoh: Hukum Ra Tafkhim & Tarqiq, Hamzah Washal & Qatha)..."
                      value={aiCustomTopic}
                      onChange={e => setAiCustomTopic(e.target.value)}
                      className="w-full text-xs p-2.5 rounded-xl border border-indigo-300 dark:border-slate-700 bg-white dark:bg-slate-900 font-medium focus:ring-2 focus:ring-indigo-500 outline-none"
                    />
                  </div>
                )}
              </div>

              {/* CONFIG STEP 4: TINGKAT KESULITAN & CATATAN KHUSUS */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    5. Tingkat Kesulitan
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['Dasar', 'Menengah', 'Tantangan Tinggi'] as const).map(diff => (
                      <button
                        key={diff}
                        type="button"
                        onClick={() => setAiDifficulty(diff)}
                        className={`p-2 rounded-xl text-center text-xs font-bold border transition-all ${
                          aiDifficulty === diff
                            ? 'bg-amber-500 text-white border-amber-500 shadow-xs'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                        }`}
                      >
                        {diff}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    6. Catatan Khusus Penguji (Opsional)
                  </label>
                  <input
                    type="text"
                    placeholder="Misal: 'Pilih ayat yang pendek', 'fokuskan huruf Kha dan Ghain'..."
                    value={aiCustomNotes}
                    onChange={e => setAiCustomNotes(e.target.value)}
                    className="w-full text-xs p-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 outline-none"
                  />
                </div>
              </div>

              {/* GENERATE ACTION BUTTON */}
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  disabled={isAiGenerating}
                  onClick={handleRunAiGenerator}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-8 py-3.5 rounded-2xl bg-gradient-to-r from-teal-600 via-emerald-600 to-indigo-600 hover:from-teal-700 hover:to-indigo-700 text-white font-black text-sm shadow-lg hover:shadow-xl transition-all active:scale-95 disabled:opacity-50 cursor-pointer"
                >
                  {isAiGenerating ? (
                    <>
                      <RefreshCw className="w-5 h-5 animate-spin" />
                      <span>AI Sedang Merancang Soal Tajwid Berharakat... (Mohon Tunggu)</span>
                    </>
                  ) : (
                    <>
                      <Wand2 className="w-5 h-5 text-amber-300" />
                      <span>🚀 Rancang Soal dengan AI Sekarang ({aiProvider === 'gemini' ? 'Gemini Flash' : 'ChatGPT'})</span>
                    </>
                  )}
                </button>
              </div>

              {/* HASIL PRATINJAU AI GENERATED */}
              {aiGeneratedResult && (
                <div className="p-5 rounded-3xl bg-slate-100/90 dark:bg-slate-800/80 border-2 border-teal-400 dark:border-teal-600 space-y-5 animate-fadeIn">
                  <div className="flex items-center justify-between gap-3 flex-wrap">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center font-black">
                        <Check className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-sm font-black text-slate-900 dark:text-white">
                          Pratinjau Hasil Rancangan AI ({aiGeneratedResult.type === 'paket' ? 'Paket Lengkap Ujian' : aiGeneratedResult.type === 'ayat' ? '5 Ayat Praktik Lintas Juz' : '5 Soal Teori Pilihan Ganda'})
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          Tinjau teks ayat Arab berharakat dan fokus tajwid di bawah. Klik "Terapkan" jika sudah cocok.
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunAiGenerator}
                        disabled={isAiGenerating}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-200 text-xs font-bold border border-slate-300 dark:border-slate-700 transition-all"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Generate Ulang</span>
                      </button>

                      <button
                        type="button"
                        onClick={handleApplyAiResult}
                        className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md transition-all active:scale-95"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>✨ Terapkan ke Formulir Ujian</span>
                      </button>
                    </div>
                  </div>

                  {/* HASIL AYAT */}
                  {(aiGeneratedResult.ayatList || aiGeneratedResult.packageData?.praktikAyat) && (
                    <div className="space-y-3">
                      <h5 className="text-xs font-black uppercase tracking-wider text-teal-800 dark:text-teal-300">
                        Daftar Ayat Praktik Lintas Juz ({((aiGeneratedResult.ayatList || aiGeneratedResult.packageData?.praktikAyat) || []).length} Ayat):
                      </h5>
                      <div className="space-y-3">
                        {((aiGeneratedResult.ayatList || aiGeneratedResult.packageData?.praktikAyat) || []).map((ay, idx) => (
                          <div
                            key={idx}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-3 shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <span className="px-2.5 py-0.5 rounded-md text-xs font-black bg-teal-100 dark:bg-teal-950 text-teal-900 dark:text-teal-200">
                                Ayat No. {ay.no} • {ay.namaAyat}
                              </span>
                            </div>

                            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-right">
                              <div className="text-xl font-serif font-bold text-slate-900 dark:text-white leading-relaxed" dir="rtl">
                                {ay.ayatArab}
                              </div>
                            </div>

                            <div className="text-xs space-y-1 text-slate-600 dark:text-slate-300">
                              <div>
                                <span className="font-bold text-teal-700 dark:text-teal-400">Titik Fokus Penguji: </span>
                                <span>{ay.fokus}</span>
                              </div>
                              <div className="text-slate-400 text-[11px]">
                                <span className="font-semibold">Tombol Penguji: </span>
                                <span>{ay.tindakanPenguji}</span>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* HASIL SOAL PG */}
                  {(aiGeneratedResult.pgList || aiGeneratedResult.packageData?.soalPilihanGanda) && (
                    <div className="space-y-3 pt-3">
                      <h5 className="text-xs font-black uppercase tracking-wider text-indigo-800 dark:text-indigo-300">
                        Daftar Soal Teori Pilihan Ganda ({((aiGeneratedResult.pgList || aiGeneratedResult.packageData?.soalPilihanGanda) || []).length} Butir):
                      </h5>
                      <div className="space-y-3">
                        {((aiGeneratedResult.pgList || aiGeneratedResult.packageData?.soalPilihanGanda) || []).map((soal, sIdx) => (
                          <div
                            key={sIdx}
                            className="p-4 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 space-y-2.5 shadow-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="px-2.5 py-0.5 rounded-md text-xs font-black bg-indigo-100 dark:bg-indigo-950 text-indigo-900 dark:text-indigo-200">
                                Soal No. {soal.no}
                              </span>
                              <span className="px-2.5 py-0.5 rounded-md text-xs font-black bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300">
                                Kunci: {soal.kunci}
                              </span>
                            </div>

                            <p className="text-xs font-bold text-slate-800 dark:text-slate-100">
                              {soal.pertanyaan}
                            </p>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                              {soal.opsi.map(op => (
                                <div
                                  key={op.label}
                                  className={`p-2 rounded-lg text-xs flex items-center gap-2 border ${
                                    op.label === soal.kunci
                                      ? 'bg-emerald-50 dark:bg-emerald-950/50 border-emerald-300 dark:border-emerald-700 font-bold text-emerald-900 dark:text-emerald-200'
                                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                                  }`}
                                >
                                  <span className="w-5 h-5 rounded-md bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-[10px] font-black shrink-0">
                                    {op.label}
                                  </span>
                                  <span>{op.text}</span>
                                </div>
                              ))}
                            </div>

                            {soal.penjelasan && (
                              <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1">
                                <span className="font-bold text-slate-700 dark:text-slate-300">Pembahasan: </span>
                                <span>{soal.penjelasan}</span>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Mesin aktif: <b>{aiProvider === 'gemini' ? 'Google Gemini Flash (Gratis & Siap Pakai)' : 'OpenAI ChatGPT (GPT-4o-mini)'}</b>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isAiGenerating}
                  onClick={() => setIsAiGeneratorOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 transition-all border border-slate-300 dark:border-slate-700"
                >
                  Tutup
                </button>
                {aiGeneratedResult && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        if (aiGeneratedResult && aiGeneratedResult.type === 'paket' && aiGeneratedResult.packageData) {
                          setFormDraft(prev => ({
                            ...prev,
                            title: aiGeneratedResult.packageData!.title || prev.title,
                            subtitle: aiGeneratedResult.packageData!.subtitle || prev.subtitle,
                            soalPilihanGanda: aiGeneratedResult.packageData!.soalPilihanGanda,
                            praktikAyat: aiGeneratedResult.packageData!.praktikAyat
                          }));
                          setNewPackageMeta({
                            nama: aiGeneratedResult.packageData!.title || 'Paket AI: ' + aiTopic,
                            jenjang: 'Semua Jenjang / Umum',
                            badge: 'AI Tajwid',
                            deskripsi: aiGeneratedResult.packageData!.subtitle || 'Paket tajwid hasil generate AI.'
                          });
                        } else {
                          handleApplyAiResult();
                          setNewPackageMeta({
                            nama: 'Paket Ujian: ' + aiTopic,
                            jenjang: 'Semua Jenjang / Umum',
                            badge: 'AI Tajwid',
                            deskripsi: 'Paket soal tajwid hasil AI lintas surat Al-Qur\'an.'
                          });
                        }
                        setSaveModalOpen(true);
                        setIsAiGeneratorOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-black shadow-md transition-all active:scale-95"
                      title="Simpan langsung paket ini ke Bank Soal permanen"
                    >
                      <FolderPlus className="w-4 h-4" />
                      <span>💾 Simpan ke Bank Soal</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleApplyAiResult}
                      className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black shadow-md transition-all active:scale-95"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>✨ Terapkan ke Sesi Ini</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL CETAK / DOWNLOAD LEMBAR SOAL MEJA SANTRI (STANDAR MUSHAF) */}
      {isPrintSheetModalOpen && (
        <div
          onClick={() => setIsPrintSheetModalOpen(false)}
          className="fixed inset-0 bg-slate-950/85 backdrop-blur-md z-[80] flex items-center justify-center p-3 sm:p-5 animate-fadeIn"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-4xl max-h-[92vh] rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl flex flex-col overflow-hidden"
          >
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-gradient-to-r from-emerald-800 via-teal-700 to-cyan-900 text-white gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-2xl bg-white/15 backdrop-blur-md flex items-center justify-center font-black text-amber-300 shadow-xs shrink-0">
                  <Printer className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm sm:text-base font-black truncate">
                      Cetak / Unduh Lembar Soal Meja Santri
                    </h3>
                    <span className="px-2 py-0.5 rounded-full bg-amber-400 text-slate-950 text-[10px] font-black uppercase tracking-wider">
                      Standar Mushaf A4
                    </span>
                  </div>
                  <p className="text-xs text-emerald-100 truncate mt-0.5">
                    Layout nyaman & elegan untuk diletakkan di meja penguji agar dibaca langsung oleh santri.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsPrintSheetModalOpen(false)}
                className="p-2 rounded-xl hover:bg-white/20 text-white/80 hover:text-white transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body Scrollable */}
            <div className="p-4 sm:p-6 flex-1 overflow-y-auto space-y-6">
              {/* OPSI PENGATURAN CETAK */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* 1. MODE LEMBAR */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    1. Tipe Lembar Meja
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() => setPrintSheetMode('santri')}
                      className={`p-2.5 rounded-xl text-left border transition-all ${
                        printSheetMode === 'santri'
                          ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-emerald-400'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <span>🎓 Lembar Meja Santri</span>
                      </div>
                      <div className={`text-[10px] mt-0.5 ${printSheetMode === 'santri' ? 'text-emerald-100' : 'text-slate-400'}`}>
                        Murni potongan ayat (tanpa bocoran hukum tajwid)
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPrintSheetMode('penguji')}
                      className={`p-2.5 rounded-xl text-left border transition-all ${
                        printSheetMode === 'penguji'
                          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm font-bold'
                          : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-700 hover:border-indigo-400'
                      }`}
                    >
                      <div className="text-xs font-bold flex items-center gap-1.5">
                        <span>👨‍🏫 Lembar Master Penguji</span>
                      </div>
                      <div className={`text-[10px] mt-0.5 ${printSheetMode === 'penguji' ? 'text-indigo-100' : 'text-slate-400'}`}>
                        Ayat + titik fokus telinga + checklist nilai
                      </div>
                    </button>
                  </div>
                </div>

                {/* 2. UKURAN FONT MUSHAF */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2">
                  <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    2. Ukuran Teks Arab Mushaf
                  </label>
                  <div className="grid grid-cols-1 gap-1.5">
                    {[
                      { id: 'large', label: 'Besar (28px) — Rekomendasi', sub: 'Paling nyaman dibaca jarak meja' },
                      { id: 'extralarge', label: 'Sangat Besar (32px)', sub: 'Ekstra jelas dan tegas' },
                      { id: 'normal', label: 'Sedang (24px)', sub: 'Kompak 1 lembar penuh' }
                    ].map(f => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setPrintSheetFontSize(f.id as any)}
                        className={`p-2 rounded-xl text-left border transition-all ${
                          printSheetFontSize === f.id
                            ? 'bg-teal-600 text-white border-teal-600 shadow-xs font-bold'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-teal-400'
                        }`}
                      >
                        <div className="text-xs font-bold">{f.label}</div>
                        <div className={`text-[10px] ${printSheetFontSize === f.id ? 'text-teal-100' : 'text-slate-400'}`}>
                          {f.sub}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. FORMAT IDENTITAS & LABEL NAMA SANTRI */}
                <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                      3. Label Nama Santri
                    </label>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider ${
                      showStudentNamePrint ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-300'
                    }`}>
                      {showStudentNamePrint ? '✓ Ditampilkan' : '✗ Disembunyikan'}
                    </span>
                  </div>

                  {/* Toggle Pilihan: Tampil / Tidak Tampil Label Nama */}
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-200/70 dark:bg-slate-900 border border-slate-300/60 dark:border-slate-700">
                    <button
                      type="button"
                      onClick={() => setShowStudentNamePrint(true)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                        showStudentNamePrint
                          ? 'bg-emerald-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Tampilkan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowStudentNamePrint(false)}
                      className={`py-1.5 px-2 rounded-lg text-xs font-black transition-all flex items-center justify-center gap-1.5 ${
                        !showStudentNamePrint
                          ? 'bg-rose-600 text-white shadow-xs'
                          : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Tidak Tampil</span>
                    </button>
                  </div>

                  {/* Sub-opsi jika ditampilkan: Kosongkan (Titik-Titik) atau Nama Spesifik */}
                  {showStudentNamePrint ? (
                    <div className="space-y-1.5 pt-1">
                      <button
                        type="button"
                        onClick={() => setUseSelectedStudentForPrint(false)}
                        className={`w-full p-2 rounded-xl text-left border transition-all ${
                          !useSelectedStudentForPrint
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/40'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-bold">📄 Kosongkan Nama (Garis / Titik-titik)</div>
                        <div className="text-[10px] text-slate-400">
                          Bisa dilaminating di meja untuk semua santri
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() => setUseSelectedStudentForPrint(true)}
                        disabled={!selectedStudent}
                        className={`w-full p-2 rounded-xl text-left border transition-all disabled:opacity-40 ${
                          useSelectedStudentForPrint
                            ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-500 font-bold text-emerald-900 dark:text-emerald-200 ring-1 ring-emerald-500/40'
                            : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                        }`}
                      >
                        <div className="text-[11px] font-bold">👤 Cetak Nama Santri Terpilih</div>
                        <div className="text-[10px] text-slate-400 truncate">
                          {selectedStudent ? `${selectedStudent.nama} (${selectedStudent.kelas})` : 'Pilih santri terlebih dahulu'}
                        </div>
                      </button>
                    </div>
                  ) : (
                    <div className="p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-[11px] text-slate-500 dark:text-slate-400">
                      ℹ️ Kotak nama santri, kelas, dan penguji akan <b>dihilangkan sepenuhnya</b> sehingga lembar soal murni hanya berisi potongan ayat Al-Qur'an bersih.
                    </div>
                  )}
                </div>
              </div>

              {/* ACTION BUTTON CETAK / SIMPAN PDF */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-4 rounded-2xl bg-gradient-to-r from-emerald-50 via-teal-50 to-indigo-50 dark:from-slate-800 dark:via-slate-800 dark:to-slate-800 border-2 border-emerald-300 dark:border-emerald-700">
                <div>
                  <h4 className="text-xs sm:text-sm font-black text-slate-900 dark:text-white flex items-center gap-2">
                    <span>Siap Dicetak atau Disimpan sebagai PDF (Kertas A4)</span>
                  </h4>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                    Klik tombol di samping untuk membuka tampilan cetak resolusi tinggi. Pilih printer atau "Save as PDF".
                  </p>
                </div>

                <button
                  type="button"
                  onClick={handleTriggerPrintSheet}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow-md transition-all active:scale-95 shrink-0"
                >
                  <Printer className="w-4 h-4 text-amber-300" />
                  <span>🖨️ Buka & Cetak / Download PDF (A4)</span>
                </button>
              </div>

              {/* PRATINJAU LANGSUNG DI LAYAR (MOCKUP KERTAS A4) */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-300">
                    Pratinjau Tata Letak Kertas (Layout Nyaman & Standar Mushaf):
                  </h4>
                  <span className="text-[11px] text-slate-400 font-medium">
                    Font: Amiri Quran / Scheherazade New • Format A4
                  </span>
                </div>

                {/* SIMULASI LEMBAR KERTAS A4 */}
                <div className="bg-white text-slate-900 rounded-2xl border-2 border-emerald-600/60 p-6 sm:p-8 shadow-md space-y-6">
                  {/* KOP RESMI */}
                  <div className="text-center border-b-2 border-emerald-700 pb-3">
                    <span className="inline-block text-[10px] font-extrabold tracking-widest text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-0.5 rounded-full uppercase mb-1">
                      Ponpes Islamic Centre At-Tauhid Babel
                    </span>
                    <h2 className="text-base font-black text-emerald-950 uppercase tracking-wide">
                      Pondok Pesantren Islamic Centre At-Tauhid
                    </h2>
                    <h3 className="text-xs font-bold text-emerald-800">
                      SMP Islam Tahfizh Al-Qur'an At-Tauhid (SMPITA At-Tauhid)
                    </h3>
                    <h4 className="text-xs font-black text-slate-900 uppercase mt-1">
                      {guideData.title}
                    </h4>
                    <p className="text-[11px] text-slate-600 font-semibold">
                      {currentPackage?.nama || "Materi Ujian Tajwid"} • {printSheetMode === 'santri' ? 'LEMBAR MEJA SANTRI (BACAAN LISAN)' : 'LEMBAR MASTER PENGUJI'}
                    </p>
                  </div>

                  {/* IDENTITAS (Bisa ditampilkan atau disembunyikan sesuai pilihan) */}
                  {showStudentNamePrint && (
                    <div className="bg-slate-50 border border-slate-300 rounded-xl p-3 text-xs grid grid-cols-2 gap-2 animate-fadeIn">
                      <div>
                        <span className="font-bold text-slate-600">Nama Santri: </span>
                        <span className="font-semibold text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          {useSelectedStudentForPrint && selectedStudent ? selectedStudent.nama : '____________________________________'}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-600">Tanggal: </span>
                        <span className="font-semibold text-slate-900">
                          {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-600">Kelas / Halaqah: </span>
                        <span className="font-semibold text-slate-900">
                          {useSelectedStudentForPrint && selectedStudent ? `${selectedStudent.kelas} (SMPITA At-Tauhid)` : 'Kelas 7 (SMPITA At-Tauhid)'}
                        </span>
                      </div>
                      <div>
                        <span className="font-bold text-slate-600">Penguji: </span>
                        <span className="font-semibold text-slate-900 border-b border-dotted border-slate-400 pb-0.5">
                          {currentUser?.displayName || '____________________________________'}
                        </span>
                      </div>
                    </div>
                  )}

                  {/* BASMALAH */}
                  <div className="text-center py-1">
                    <div className="text-2xl font-serif font-bold text-emerald-900" dir="rtl">
                      بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ
                    </div>
                    <p className="text-[11px] text-slate-500 italic mt-1">
                      "Bacalah setiap potongan ayat Al-Qur'an berikut dengan tartil dan sempurnakan makhrajnya."
                    </p>
                  </div>

                  {/* DAFTAR AYAT DENGAN FONT MUSHAF LEGA */}
                  <div className="space-y-4">
                    {guideData.praktikAyat.map((ay, idx) => (
                      <div
                        key={idx}
                        className="rounded-2xl border-2 border-emerald-600/70 p-4 bg-slate-50/40 space-y-3 shadow-2xs"
                      >
                        <div className="flex items-center justify-between border-b border-slate-200 pb-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-emerald-700 text-white font-black text-xs">
                            Ayat No. {idx + 1}
                          </span>
                          <span className="text-xs font-bold text-slate-800 bg-white border border-slate-300 px-2.5 py-0.5 rounded-lg">
                            {ay.namaAyat}
                          </span>
                        </div>

                        {/* TEKS AYAT ARAB MUSHAF */}
                        <div className="p-4 rounded-xl bg-white border border-slate-200 text-right">
                          <div
                            className={`font-serif font-bold text-slate-950 leading-loose tracking-wide ${
                              printSheetFontSize === 'extralarge' ? 'text-3xl' : printSheetFontSize === 'normal' ? 'text-xl' : 'text-2xl'
                            }`}
                            dir="rtl"
                          >
                            {ay.ayatArab}
                          </div>
                        </div>

                        {printSheetMode === 'penguji' && (
                          <div className="text-xs pt-2 border-t border-dashed border-slate-300 text-slate-700 space-y-1">
                            <div>
                              <span className="font-bold text-emerald-800">Titik Fokus Penguji: </span>
                              <span>{ay.fokus}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 flex items-center justify-between">
                              <span>Instruksi: {ay.tindakanPenguji}</span>
                              <span className="font-mono text-slate-400">[ ] Lulus  [ ] KR  [ ] KS  [ ] KB</span>
                            </div>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>

                  {/* FOOTER LEMBAR */}
                  <div className="pt-4 flex items-end justify-between border-t border-slate-300 text-xs">
                    <div className="text-slate-500 text-[11px]">
                      Pondok Pesantren Islamic Centre At-Tauhid • Lembar Ujian Resmi
                    </div>
                    <div className="text-center">
                      <div>Pangkalpinang, {new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
                      <div className="font-bold mt-1">Penguji Ujian Tahsin / Tajwid,</div>
                      <div className="h-12"></div>
                      <div className="font-bold border-t border-slate-400 min-w-[160px] pt-1">
                        ( {currentUser?.displayName || '........................................'} )
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50 dark:bg-slate-800/50">
              <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                Kertas A4 • Ukuran font: <b>{printSheetFontSize === 'extralarge' ? 'Sangat Besar (32px)' : printSheetFontSize === 'normal' ? 'Sedang (24px)' : 'Besar (28px)'}</b>
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsPrintSheetModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-200 dark:text-slate-300 dark:hover:bg-slate-800 transition-all border border-slate-300 dark:border-slate-700"
                >
                  Tutup
                </button>
                <button
                  type="button"
                  onClick={handleTriggerPrintSheet}
                  className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition-all active:scale-95"
                >
                  <Printer className="w-4 h-4" />
                  <span>🖨️ Cetak / Download PDF (A4)</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    
      {/* MODAL SIMPAN PAKET KE BANK SOAL TAJWID */}
      {saveModalOpen && (
        <div
          onClick={() => setSaveModalOpen(false)}
          className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[95] flex items-center justify-center p-3 sm:p-4 animate-fadeIn"
        >
          <div
            onClick={e => e.stopPropagation()}
            className="bg-white dark:bg-slate-900 w-full max-w-lg rounded-3xl border border-slate-200 dark:border-slate-800 shadow-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-600 flex items-center justify-center font-bold">
                  <Library className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-black text-slate-800 dark:text-slate-100">
                    Simpan ke Bank Soal Tajwid
                  </h3>
                  <p className="text-xs text-slate-500">
                    Paket ini akan tersimpan permanen dan dapat diakses semua guru/penguji
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Nama Paket Ujian Tajwid: *
                </label>
                <input
                  type="text"
                  value={newPackageMeta.nama}
                  onChange={e => setNewPackageMeta(prev => ({ ...prev, nama: e.target.value }))}
                  placeholder="Contoh: Paket Ujian Bab Idzhar & Idgham - Al-Baqarah"
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-bold outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Target Jenjang:
                  </label>
                  <select
                    value={newPackageMeta.jenjang}
                    onChange={e => setNewPackageMeta(prev => ({ ...prev, jenjang: e.target.value }))}
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                  >
                    <option value="Semua Jenjang / Umum">Semua Jenjang / Umum</option>
                    <option value="SMPITA (Kls 7, 8, 9)">SMPITA (Kls 7, 8, 9)</option>
                    <option value="SMPITA Kelas 7">SMPITA Kelas 7</option>
                    <option value="SMPITA Kelas 8">SMPITA Kelas 8</option>
                    <option value="SMPITA Kelas 9">SMPITA Kelas 9</option>
                    <option value="SMAITA At-Tauhid">SMAITA At-Tauhid</option>
                    <option value="MTA At-Tauhid (30 Juz)">MTA At-Tauhid (30 Juz)</option>
                    <option value="SDITA At-Tauhid">SDITA At-Tauhid</option>
                  </select>
                </div>

                <div>
                  <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                    Label Badge / Topik:
                  </label>
                  <input
                    type="text"
                    value={newPackageMeta.badge}
                    onChange={e => setNewPackageMeta(prev => ({ ...prev, badge: e.target.value }))}
                    placeholder="Contoh: Nun Sukun, Mad, dsb"
                    className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-semibold outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block font-bold text-slate-700 dark:text-slate-300 mb-1">
                  Deskripsi Singkat:
                </label>
                <textarea
                  rows={2}
                  value={newPackageMeta.deskripsi}
                  onChange={e => setNewPackageMeta(prev => ({ ...prev, deskripsi: e.target.value }))}
                  placeholder="Keterangan materi yang diujikan..."
                  className="w-full p-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900/50 text-amber-900 dark:text-amber-200 text-[11px] leading-relaxed">
                ℹ️ Paket ini akan otomatis menyertakan <b>{formDraft.soalPilihanGanda.length} soal teori</b> dan <b>{formDraft.praktikAyat.length} butir praktik ayat</b> standar mushaf yang saat ini telah dibuat/digenerate.
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSaveModalOpen(false)}
                disabled={isSavingCustomPackage}
                className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveToBankSoal}
                disabled={isSavingCustomPackage}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black shadow-md transition-all active:scale-95"
              >
                <Save className="w-4 h-4" />
                <span>{isSavingCustomPackage ? 'Menyimpan...' : 'Simpan Sekarang'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
</div>
  );
}
