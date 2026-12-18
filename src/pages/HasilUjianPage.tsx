/**
 * HasilUjianPage.tsx
 * Halaman Hasil Ujian Tahfizh — SiPAKSa / iCentre Smart
 * Menampilkan history ujian yang sudah selesai dengan detail skor dan penilaian
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';

import { useAuth } from '@/contexts/AuthContext';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { sessionFetch } from '@/services/sipaksaApi';
import { useMenuPermissions } from '@/hooks/useMenuPermissions';
import { stripTeacherPrefix, isSameTeacher } from '@/hooks/useStudentData';
import { formatInstitution } from '@/lib/utils';
import { isStudentActive } from '@/utils/studentUtils';
import { getTahfizhPredikat, TAHFIZH_PREDIKAT_THRESHOLDS } from '@/utils/tahfizhPredikat';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { TAJWID_CLUSTERS } from './BankSoalPage';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';

// ─── TYPES ──────────────────────────────────────────────────────────────────

interface SesiUjian {
  id: string;
  juz: number;
  santri_id: string;
  santri_name: string;
  tipe_ujian?: string;
  marhalah?: string;
  paket?: number;
  generated_at: string;
  locked_at: string;
  status: 'aktif' | 'selesai';
  soal: any[];
  total_skor?: number;
  nilai_hafalan?: number;
  nilai_tajwid?: number;
  rata_rata?: number;
  keterangan?: 'lulus' | 'tidak_lulus';
  tajwid?: {
    assessments?: Record<string, string>;
    makhraj?: number;
    sifat?: number;
    ghunnah?: number;
    mad?: number;
    total: number;
  };
  catatan?: string;
  examiner_name?: string;
  penguji?: string;
  pengujiNama?: string;
  ustadz?: string;
  created_by_name?: string;
  selesai_at?: string;
  durasi_detik?: number;
  isBacaFull?: boolean;
  // Metadata materi surat tertentu
  surah_numbers?: number[];
  surah_names?: string[];
  materi_display?: string;
  // Auto-save progress fields
  progress_errors?: Record<string, { kr: number; ks: number; kb: number }>;
  progress_question_index?: number;
  progress_timer?: number;
  progress_saved_at?: string;
}

export const getSessionHafalanScore = (s?: SesiUjian | null): number => {
  if (!s) return 0;
  if (s.nilai_hafalan !== undefined && s.nilai_hafalan !== null) {
    return Number(s.nilai_hafalan) || 0;
  }
  if (s.soal && Array.isArray(s.soal) && s.soal.length > 0) {
    const totalSkor = s.soal.reduce((sum, q) => sum + (q.skor || 0), 0);
    const maxSkor = s.soal.reduce((sum, q) => sum + (q.maxScore || 20), 0);
    if (maxSkor > 0) {
      if (maxSkor === 96) return Math.min(96, Math.max(60, totalSkor));
      return Math.round((totalSkor / maxSkor) * 100);
    }
  }
  if (s.total_skor !== undefined && s.total_skor !== null) {
    return Number(s.total_skor) || 0;
  }
  if (s.rata_rata !== undefined && s.rata_rata !== null) {
    return Number(s.rata_rata) || 0;
  }
  return 0;
};

export const getSessionTajwidScore = (s?: SesiUjian | null): number | null => {
  if (!s) return null;
  if (s.tajwid?.total !== undefined && s.tajwid.total !== null) return Number(s.tajwid.total) || 0;
  if (s.nilai_tajwid !== undefined && s.nilai_tajwid !== null) return Number(s.nilai_tajwid) || 0;
  return null;
};

export const formatScore = (val?: number | null): string => {
  if (val === undefined || val === null || isNaN(Number(val))) return '0';
  const num = Number(val);
  if (Number.isInteger(num)) return num.toString();
  return parseFloat(num.toFixed(2)).toString();
};

export const getSessionRataRata = (s?: SesiUjian | null): number => {
  if (!s) return 0;
  const hafalan = getSessionHafalanScore(s);
  const val = (s.rata_rata !== undefined && s.rata_rata !== null) ? Number(s.rata_rata) : hafalan;
  return parseFloat((Number(val) || 0).toFixed(2));
};

export const sanitizeExaminerName = (raw?: string | null): string => {
  if (!raw) return '';
  let s = String(raw).trim();
  // Bersihkan format kelas santri yang mungkin menempel (misal: "RENDI XII IPS 2" -> "Rendi")
  s = s.replace(/\b(?:x|xi|xii|vii|viii|ix|[1-9]|1[0-2])\s*[-/]?\s*(?:ips|mipa|ipa|[a-f])(?:\s*\d+)?\b/gi, '').trim();
  s = s.replace(/[,;:]+$/, '').trim();
  if (s === s.toUpperCase() && s.length > 2 && !s.includes('.')) {
    s = s.split(/\s+/).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ');
  }
  return s;
};

export const getExaminerName = (session?: SesiUjian | null, student?: any): string => {
  if (!session) return sanitizeExaminerName(student?.guruHalaqah) || 'Penguji';
  const rawName = (session.examiner_name || session.penguji || session.pengujiNama || session.created_by_name || '').trim();
  const name = sanitizeExaminerName(rawName);
  if (name && name.toLowerCase() !== 'ustadz' && name.toLowerCase() !== 'penguji' && name.toLowerCase() !== 'penguji lain') {
    return name;
  }
  return sanitizeExaminerName(student?.guruHalaqah) || 'Penguji';
};

interface Student {
  id: string;
  nama: string;
  kelas: string;
  tingkat: string;
  gender: string;
  nisn?: string;
  guruHalaqah?: string;
  totalHafalan?: number;
}

// ─── RANKING TYPES ──────────────────────────────────────────────────────────

interface RankingRow {
  santriKey: string;
  santriName: string;
  jenisUjian: string;
  kelas: string;
  lembaga: string;
  guruHalaqah: string;
  nilai: number;
  jumlahSesi: number;
  rank: number;
}

interface RankingBlock {
  kelas: string;
  lembaga: string;
  rows: RankingRow[];
}

interface RankingGroup {
  jenisUjian: string;
  blocks: RankingBlock[];
  totalSantri: number;
}

const KELAS_TANPA_DATA = 'Kelas belum tertaut';
const LEMBAGA_ORDER: Record<string, number> = { MTA: 0, SDITA: 1, SMPITA: 2, SMAITA: 3 };
const lembagaOrderRank = (l: string): number => LEMBAGA_ORDER[l] ?? 99;
const kelasNumericRank = (k: string): number => {
  const m = k.match(/(\d+)/);
  return m ? parseInt(m[1], 10) : 0;
};
const sheetNameOf = (label: string): string =>
  label.replace(/[\\/?*[\]:]/g, '-').substring(0, 31) || 'Ranking';

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const C = {
  bg: '#0B1120',
  card: '#131D30',
  cardB: '#1D2B42',
  gold: '#C9A84C',
  goldD: '#7A5C1E',
  goldL: '#E4C06A',
  text: '#F0EAD6',
  muted: '#6B82A8',
  dim: '#3A4D6A',
  ok: '#22C55E',
  warn: '#F59E0B',
  err: '#EF4444',
  primary: '#667eea',
  secondary: '#764ba2',
};

// ─── MAIN COMPONENT ───────────────────────────────────────────────────────────

const HasilUjianContent: React.FC = () => {
  const navigate = useNavigate();
  const { role } = useAuth();
  const { authorizedStaffList } = useAuthorizedStaff();
  const { toast } = useToast();
  const confirm = useConfirm();
  
  const [isDarkMode, setIsDarkMode] = useState(() => {
    return localStorage.getItem('hasilUjianTheme') !== 'light';
  });

  useEffect(() => {
    localStorage.setItem('hasilUjianTheme', isDarkMode ? 'dark' : 'light');
  }, [isDarkMode]);

  const C = isDarkMode ? {
    bg: '#0B1120',
    card: '#131D30',
    cardB: '#1D2B42',
    gold: '#C9A84C',
    goldD: '#7A5C1E',
    goldL: '#E4C06A',
    text: '#F0EAD6',
    muted: '#6B82A8',
    dim: '#3A4D6A',
    ok: '#22C55E',
    warn: '#F59E0B',
    err: '#EF4444',
    primary: '#667eea',
    secondary: '#764ba2',
  } : {
    bg: '#F8FAFC',
    card: '#FFFFFF',
    cardB: '#E2E8F0',
    gold: '#B45309',
    goldD: '#92400E',
    goldL: '#F59E0B',
    text: '#0F172A',
    muted: '#475569',
    dim: '#CBD5E1',
    ok: '#16A34A',
    warn: '#D97706',
    err: '#DC2626',
    primary: '#4F46E5',
    secondary: '#7C3AED',
  };

  // Check if user is admin
  const isAdmin = role === 'admin' || role === 'super_admin';
  
  const [sessions, setSessions] = useState<SesiUjian[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  

  
  // Detail Modal
  const [selectedSession, setSelectedSession] = useState<SesiUjian | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [editingMarhalah, setEditingMarhalah] = useState(false);
  const [pendingMarhalah, setPendingMarhalah] = useState('');

  
  // Filters
  const [filterJuz, setFilterJuz] = useState<string>('all');
  const [filterKelas, setFilterKelas] = useState<string[]>([]);
  const [showKelasDropdown, setShowKelasDropdown] = useState(false);
  const [kelasSearchQuery, setKelasSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [filterTipeUjian, setFilterTipeUjian] = useState<string>('all');
  const [filterGuruHalaqah, setFilterGuruHalaqah] = useState<string>('all');
  const [filterPenguji, setFilterPenguji] = useState<string>('all');
  const [filterLembaga, setFilterLembaga] = useState<string>('all');
  const [filterWaktu, setFilterWaktu] = useState<string>('all');
  const [sortBy, setSortBy] = useState<string>('date_desc');
  const [activeTab, setActiveTab] = useState<'hafalan' | 'surat-pilihan' | 'tajwid'>('hafalan');
  const [searchQuery, setSearchQuery] = useState('');

  // Pagination & Group Collapse State
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [itemsPerPage, setItemsPerPage] = useState<number>(15);
  const [expandedSantri, setExpandedSantri] = useState<Record<string, boolean>>({});
  const [selectedSantri, setSelectedSantri] = useState<Record<string, boolean>>({});
  const [showStudentDetailModal, setShowStudentDetailModal] = useState(false);
  const [selectedStudentGroup, setSelectedStudentGroup] = useState<any>(null);
  const [modalExamTypeFilter, setModalExamTypeFilter] = useState<string>('all');
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);
  const [showExportDropdown, setShowExportDropdown] = useState(false);
  const kelasDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (kelasDropdownRef.current && !kelasDropdownRef.current.contains(event.target as Node)) {
        setShowKelasDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const [certScriptsLoaded, setCertScriptsLoaded] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).jspdf = { jsPDF };
    }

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
        setCertScriptsLoaded(true);
      } catch (err) {
        console.error('Failed to load certificate scripts in HasilUjianPage', err);
      }
    };

    initScripts();
  }, []);

  // Reset pagination when filter changes
  useEffect(() => {
    setCurrentPage(1);
  }, [filterJuz, filterKelas, filterStatus, filterTipeUjian, filterGuruHalaqah, filterPenguji, filterLembaga, filterWaktu, sortBy, activeTab, searchQuery]);

  const toggleSantriExpand = (santriId: string) => {
    setExpandedSantri(prev => ({
      ...prev,
      [santriId]: !prev[santriId]
    }));
  };
  
  // Stats
  const [stats, setStats] = useState({
    total: 0,
    lulus: 0,
    tidakLulus: 0,
    rataRata: 0
  });

  // OPTIMIZED: Students & sessions from Cloudflare Worker D1 API
  useEffect(() => {
    const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
    
    Promise.all([
      sessionFetch(`${API_BASE}/api/students?limit=5000&status=Aktif`).then(r => r.json()).catch(() => null),
      fetch(`${API_BASE}/api/sesi-ujian?limit=10000&status=selesai&include_soal=0`).then(r => r.json()).catch(() => null)
    ]).then(([studentsRes, sessionsRes]) => {
      let studentList: Student[] = [];
      if (studentsRes?.ok && Array.isArray(studentsRes.data)) {
        studentList = studentsRes.data.map((val: any) => ({
          id: val.id,
          nama: val.nama || val.Nama || '',
          kelas: val.kelas || '',
          tingkat: formatInstitution(val.tingkat || val.lembaga || ''),
          gender: val.jenisKelamin || val.gender || '',
          nisn: val.nisn || val.nis || '',
          guruHalaqah: val.guruHalaqah || ''
        }));
        setStudents(studentList);
      }
      if (sessionsRes?.ok && Array.isArray(sessionsRes.data)) {
        const list: SesiUjian[] = sessionsRes.data
          .filter((s: any) => {
            if (s.deleted || s.status === 'dibatalkan') return false;
            if (s.status === 'aktif') return false;
            if (s.catatan && s.catatan.toLowerCase().includes('digenerate ulang')) return false;
            return s.status === 'selesai';
          })
          .sort((a: any, b: any) => new Date(b.selesai_at || b.locked_at || b.generated_at || 0).getTime() - new Date(a.selesai_at || a.locked_at || a.generated_at || 0).getTime());
        setSessions(list);
        calculateStats(list, studentList);
      }
      setLoading(false);
    }).catch(err => {
      console.error('Gagal memuat data hasil ujian dari Worker API:', err);
      setLoading(false);
    });
  }, []);

  const detectLembagaFromKelas = (kelas?: string): string => {
    if (!kelas) return 'Lainnya';
    const cleanKelas = kelas.trim().toUpperCase();
    if (cleanKelas.includes('MTA') || cleanKelas.includes('TAHFIDZ')) return 'MTA';
    if (cleanKelas.includes('SDITA') || cleanKelas.startsWith('SD')) return 'SDITA';
    if (cleanKelas.includes('SMPITA') || cleanKelas.startsWith('SMP')) return 'SMPITA';
    if (cleanKelas.includes('SMAITA') || cleanKelas.startsWith('SMA')) return 'SMAITA';

    // Parse leading or embedded numbers (e.g., "1A", "7B", "10-IPA", "8C")
    const match = cleanKelas.match(/\d+/);
    if (match) {
      const num = parseInt(match[0], 10);
      if (num >= 1 && num <= 6) return 'SDITA';
      if (num >= 7 && num <= 9) return 'SMPITA';
      if (num >= 10 && num <= 12) return 'SMAITA';
    }

    // Roman numerals check
    if (/^(VII|VIII|IX)\b/.test(cleanKelas)) return 'SMPITA';
    if (/^(X|XI|XII)\b/.test(cleanKelas)) return 'SMAITA';
    if (/^(I|II|III|IV|V|VI)\b/.test(cleanKelas)) return 'SDITA';

    return 'Lainnya';
  };

  const getStudentLembaga = (student?: Student | null): string => {
    if (!student) return 'Lainnya';
    const canonical = formatInstitution(student.tingkat);
    if (canonical && ['SDITA', 'SMPITA', 'SMAITA', 'MTA'].includes(canonical)) {
      return canonical;
    }
    return detectLembagaFromKelas(student.kelas);
  };

  // 🏛️ Evaluasi Kelulusan Resmi: MTA (3 Pilar Standar LPTQ) vs Lembaga Lain / Formal (Murni Nilai Akhir)
  const checkSessionGraduation = (
    session?: SesiUjian | null,
    studentObj?: Student | null
  ): { isPass: boolean; reason?: string; kkmHafalan: number; kkmTajwid: number; kkmAkhir: number; hafalan: number; tajwid: number | null; scoreAkhir: number; isMta: boolean } => {
    if (!session) return { isPass: false, kkmHafalan: 75, kkmTajwid: 60, kkmAkhir: 75, hafalan: 0, tajwid: null, scoreAkhir: 0, isMta: false };

    const student = studentObj || students.find(st => (session.santri_id && st.id === session.santri_id) || (st.nama && (st.nama || '').toLowerCase() === (session.santri_name || '').toLowerCase()));
    const studentLembaga = student ? getStudentLembaga(student) : detectLembagaFromKelas(session.marhalah);
    const isMta = studentLembaga === 'MTA' || (session.marhalah && session.marhalah.toUpperCase().includes('MTA'));
    const kkmHafalan = isMta ? 86 : 75;
    const kkmTajwid = 60;
    const kkmAkhir = 75;

    const scoreAkhir = getSessionRataRata(session);
    const hafalan = getSessionHafalanScore(session);
    const tajwid = getSessionTajwidScore(session);

    // 1. KHUSUS MTA: Wajib 3 Pilar Standar LPTQ (Hafalan Mutqin ≥ 86, Tajwid Bebas Lahn Jali ≥ 60, Nilai Akhir ≥ 75)
    if (isMta) {
      // Pilar 1: Kelancaran Hafalan MTA (≥ 86)
      if (hafalan < kkmHafalan) {
        return {
          isPass: false,
          reason: `Hafalan ${formatScore(hafalan)} di bawah KKM Mutqin ${kkmHafalan} (MTA)`,
          kkmHafalan,
          kkmTajwid,
          kkmAkhir,
          hafalan,
          tajwid,
          scoreAkhir,
          isMta: true
        };
      }

      // Pilar 2: Praktik Tajwid MTA (≥ 60)
      if (tajwid !== null && tajwid !== undefined && tajwid < kkmTajwid) {
        return {
          isPass: false,
          reason: `Tajwid ${formatScore(tajwid)} di bawah batas minimal ${kkmTajwid} (MTA)`,
          kkmHafalan,
          kkmTajwid,
          kkmAkhir,
          hafalan,
          tajwid,
          scoreAkhir,
          isMta: true
        };
      }

      // Pilar 3: Nilai Akhir MTA (≥ 75)
      if (scoreAkhir < kkmAkhir) {
        return {
          isPass: false,
          reason: `Nilai Akhir ${formatScore(scoreAkhir)} di bawah KKM ${kkmAkhir}`,
          kkmHafalan,
          kkmTajwid,
          kkmAkhir,
          hafalan,
          tajwid,
          scoreAkhir,
          isMta: true
        };
      }

      return { isPass: true, kkmHafalan, kkmTajwid, kkmAkhir, hafalan, tajwid, scoreAkhir, isMta: true };
    }

    // 2. LEMBAGA LAIN (SDITA, SMPITA, SMAITA): Murni Nilai Akhir ≥ 75
    if (scoreAkhir < kkmAkhir) {
      return {
        isPass: false,
        reason: `Nilai Akhir ${formatScore(scoreAkhir)} di bawah KKM ${kkmAkhir}`,
        kkmHafalan,
        kkmTajwid,
        kkmAkhir,
        hafalan,
        tajwid,
        scoreAkhir,
        isMta: false
      };
    }

    return { isPass: true, kkmHafalan, kkmTajwid, kkmAkhir, hafalan, tajwid, scoreAkhir, isMta: false };
  };

  const calculateStats = (list: SesiUjian[], currentStudents: Student[] = students) => {
    const total = list.length;
    const studentList = currentStudents && currentStudents.length > 0 ? currentStudents : students;
    const lulus = list.filter(s => {
      const student = studentList.find(st => (s.santri_id && st.id === s.santri_id) || (st.nama && (st.nama || '').toLowerCase() === (s.santri_name || '').toLowerCase()));
      return checkSessionGraduation(s, student).isPass;
    }).length;
    const tidakLulus = total - lulus;
    const rataRata = total > 0 
      ? list.reduce((sum, s) => sum + getSessionRataRata(s), 0) / total 
      : 0;
    
    setStats({ total, lulus, tidakLulus, rataRata: parseFloat((rataRata || 0).toFixed(2)) });
  };

  const scoreToPredicate = (score?: number, max: number = 30): string => {
    if (score === undefined || score === null) return '-';
    if (max === 30) {
      if (score >= 26) return 'A';
      if (score >= 22) return 'B';
      if (score >= 18) return 'C';
      if (score >= 14) return 'D';
      return 'E';
    }
    if (max === 20) {
      if (score >= 17) return 'A';
      if (score >= 14) return 'B';
      if (score >= 11) return 'C';
      if (score >= 8) return 'D';
      return 'E';
    }
    // scale 100 (Total)
    if (score >= 90) return 'A';
    if (score >= 80) return 'B';
    if (score >= 70) return 'C';
    if (score >= 60) return 'D';
    return 'E';
  };

  const isSuratPilihanSession = (session: SesiUjian): boolean => {
    const category = (session.tipe_ujian || '').toLowerCase();
    // Only classify as Surat Pilihan if it is explicitly a Surat exam, NOT a Juz or Marhalah exam
    return category === 'surat pilihan' || (category.includes('surat') && !category.includes('marhalah') && !category.includes('juz'));
  };

  const sessionMatchesTab = (session: SesiUjian): boolean => {
    const isTajwid = session.tajwid !== undefined && session.tajwid !== null;
    const isSuratPilihan = isSuratPilihanSession(session);
    if (activeTab === 'hafalan' && isSuratPilihan) return false;
    if (activeTab === 'surat-pilihan' && !isSuratPilihan) return false;
    if (activeTab === 'tajwid' && !isTajwid) return false;
    return true;
  };

  // Semua kriteria filter kecuali isolasi tab — dipakai kartu, badge peringkat & ekspor ranking
  const sessionMatchesFilters = (session: SesiUjian): boolean => {
    if (filterJuz !== 'all' && session.juz !== parseInt(filterJuz)) return false;
    if (filterStatus !== 'all') {
      const student = students.find(s => (session.santri_id && s.id === session.santri_id) || (s.nama && (s.nama || '').toLowerCase() === (session.santri_name || '').toLowerCase()));
      const isPass = checkSessionGraduation(session, student).isPass;
      if (filterStatus === 'lulus' && !isPass) return false;
      if (filterStatus === 'tidak_lulus' && isPass) return false;
    }
    if (filterTipeUjian !== 'all') {
      const currentTipe = (session.tipe_ujian || 'Pekanan').toLowerCase();
      const filterTipe = filterTipeUjian.toLowerCase();
      const fullLabel = session.marhalah ? `${session.tipe_ujian || 'Ujian Marhalah'} (${session.marhalah})`.toLowerCase() : currentTipe;

      const isMatch = fullLabel === filterTipe ||
        currentTipe === filterTipe ||
        (filterTipe.includes('marhalah') && (currentTipe.includes('marhalah') || !!session.marhalah) && (!filterTipe.includes('(') || fullLabel.includes(filterTipe))) ||
        (filterTipe.includes('surat') && currentTipe.includes('surat')) ||
        (filterTipe.includes('tajwid') && currentTipe.includes('tajwid'));
      if (!isMatch) return false;
    }
    
    if (filterKelas.length > 0) {
      const student = students.find(s => (session.santri_id && s.id === session.santri_id) || (s.nama && (s.nama || '').toLowerCase() === (session.santri_name || '').toLowerCase()));
      if (!student || !filterKelas.includes(student.kelas)) return false;
    }

    if (filterGuruHalaqah !== 'all') {
      const student = students.find(s => s.id === session.santri_id);
      if (!student || (student.guruHalaqah !== filterGuruHalaqah && !isSameTeacher(student.guruHalaqah, filterGuruHalaqah))) return false;
    }

    if (filterPenguji !== 'all') {
      const student = students.find(s => s.id === session.santri_id);
      const penguji = getExaminerName(session, student);
      if (penguji !== filterPenguji && !isSameTeacher(penguji, filterPenguji)) return false;
    }

    if (filterLembaga !== 'all') {
      const student = students.find(s => (session.santri_id && s.id === session.santri_id) || (s.nama && (s.nama || '').toLowerCase() === (session.santri_name || '').toLowerCase()));
      if (!student) return false;
      const studentLembaga = getStudentLembaga(student);
      if (studentLembaga !== filterLembaga) return false;
    }
    
    if (filterWaktu !== 'all') {
      const sessionDateStr = session.locked_at || session.generated_at;
      if (!sessionDateStr) return false;
      const sessionDate = new Date(sessionDateStr);
      const now = new Date();
      if (filterWaktu === 'hari_ini') {
        if (sessionDate.toDateString() !== now.toDateString()) return false;
      } else if (filterWaktu === 'pekan_ini') {
        const startOfWeek = new Date(now);
        startOfWeek.setDate(now.getDate() - now.getDay() + (now.getDay() === 0 ? -6 : 1));
        startOfWeek.setHours(0,0,0,0);
        if (sessionDate < startOfWeek) return false;
      } else if (filterWaktu === 'bulan_ini') {
        if (sessionDate.getMonth() !== now.getMonth() || sessionDate.getFullYear() !== now.getFullYear()) return false;
      }
    }
    
    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      if (!(session.santri_name || '').toLowerCase().includes(query)) return false;
    }
    
    return true;
  };

  // Filter sessions
  const filteredSessions = sessions.filter(session => sessionMatchesFilters(session) && sessionMatchesTab(session));

  // ─── RANKING: 1 baris per santri per Jenis Ujian, peringkat dalam Kelas ────

  const jenisUjianLabel = (s: SesiUjian): string => {
    if (s.marhalah) return `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})`;
    return s.tipe_ujian || 'Pekanan';
  };

  const santriKeyOf = (s: { santri_id?: string | null; santri_name?: string | null }): string =>
    (s.santri_id || s.santri_name || 'unknown').trim().toLowerCase();

  const findStudentFor = (s: SesiUjian): Student | undefined =>
    students.find(st =>
      (s.santri_id && st.id === s.santri_id) ||
      ((st.nama || '').toLowerCase() === (s.santri_name || '').toLowerCase())
    );

  const rankingGroups = useMemo<RankingGroup[]>(() => {
    const cells: Record<string, Record<string, { name: string; kelas: string; lembaga: string; guru: string; sum: number; n: number }>> = {};

    sessions.forEach(session => {
      if (!sessionMatchesFilters(session)) return;
      const jenis = jenisUjianLabel(session);
      const key = santriKeyOf(session);
      const student = findStudentFor(session);
      if (!cells[jenis]) cells[jenis] = {};
      const cell = cells[jenis][key] || (cells[jenis][key] = {
        name: session.santri_name || student?.nama || 'Santri',
        kelas: student?.kelas || KELAS_TANPA_DATA,
        lembaga: student ? getStudentLembaga(student) : 'Lainnya',
        guru: student?.guruHalaqah ? stripTeacherPrefix(student.guruHalaqah) : '-',
        sum: 0,
        n: 0
      });
      cell.sum += getSessionRataRata(session);
      cell.n += 1;
    });

    const groups = Object.entries(cells).map(([jenis, santriCells]): RankingGroup => {
      const byKelas: Record<string, RankingRow[]> = {};

      Object.entries(santriCells).forEach(([key, c]) => {
        const row: RankingRow = {
          santriKey: key,
          santriName: c.name,
          jenisUjian: jenis,
          kelas: c.kelas,
          lembaga: c.lembaga,
          guruHalaqah: c.guru,
          nilai: parseFloat((c.sum / c.n).toFixed(2)),
          jumlahSesi: c.n,
          rank: 0
        };
        (byKelas[row.kelas] || (byKelas[row.kelas] = [])).push(row);
      });

      const blocks: RankingBlock[] = Object.entries(byKelas).map(([kelas, rows]) => {
        rows.sort((a, b) => b.nilai - a.nilai || a.santriName.localeCompare(b.santriName));
        let prevNilai: number | null = null;
        let prevRank = 0;
        rows.forEach((r, i) => {
          if (prevNilai !== null && r.nilai === prevNilai) {
            r.rank = prevRank;
          } else {
            r.rank = i + 1;
            prevRank = r.rank;
            prevNilai = r.nilai;
          }
        });
        return { kelas, lembaga: rows[0].lembaga, rows };
      });

      blocks.sort((a, b) =>
        lembagaOrderRank(a.lembaga) - lembagaOrderRank(b.lembaga) ||
        kelasNumericRank(a.kelas) - kelasNumericRank(b.kelas) ||
        a.kelas.localeCompare(b.kelas)
      );

      return { jenisUjian: jenis, blocks, totalSantri: Object.keys(santriCells).length };
    });

    groups.sort((a, b) => a.jenisUjian.localeCompare(b.jenisUjian));
    return groups;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessions, students, filterJuz, filterKelas, filterStatus, filterTipeUjian, filterGuruHalaqah, filterPenguji, filterLembaga, filterWaktu, searchQuery]);

  const rankLookup = useMemo(() => {
    const map = new Map<string, { rank: number; total: number }>();
    rankingGroups.forEach(g => {
      g.blocks.forEach(b => {
        b.rows.forEach(r => map.set(`${g.jenisUjian}||${r.santriKey}`, { rank: r.rank, total: b.rows.length }));
      });
    });
    return map;
  }, [rankingGroups]);

  const getRankOf = (santriKey: string, jenisUjian: string) => rankLookup.get(`${jenisUjian}||${santriKey}`);

  // Sort sessions based on sortBy value
  const sortSessions = (list: SesiUjian[]) => {
    const listCopy = [...list];
    if (sortBy === 'date_desc') {
      return listCopy.sort((a, b) => new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime());
    }
    if (sortBy === 'date_asc') {
      return listCopy.sort((a, b) => new Date(a.locked_at || a.generated_at).getTime() - new Date(b.locked_at || b.generated_at).getTime());
    }
    if (sortBy === 'nilai_desc') {
      return listCopy.sort((a, b) => getSessionRataRata(b) - getSessionRataRata(a));
    }
    if (sortBy === 'student') {
      return listCopy.sort((a, b) => (a.santri_name || '').localeCompare(b.santri_name || ''));
    }
    if (sortBy === 'guru') {
      return listCopy.sort((a, b) => {
        const studentA = students.find(s => s.id === a.santri_id);
        const studentB = students.find(s => s.id === b.santri_id);
        const guruA = studentA?.guruHalaqah || '';
        const guruB = studentB?.guruHalaqah || '';
        if (guruA !== guruB) {
          return guruA.localeCompare(guruB);
        }
        return (a.santri_name || '').localeCompare(b.santri_name || '');
      });
    }
    if (sortBy === 'class') {
      return listCopy.sort((a, b) => {
        const studentA = students.find(s => s.id === a.santri_id);
        const studentB = students.find(s => s.id === b.santri_id);
        const kelasA = studentA?.kelas || '';
        const kelasB = studentB?.kelas || '';
        
        const tingkatA = parseInt(kelasA.split(' ')[0]) || 0;
        const tingkatB = parseInt(kelasB.split(' ')[0]) || 0;
        
        if (tingkatA !== tingkatB) {
          return tingkatA - tingkatB;
        }
        return kelasA.localeCompare(kelasB);
      });
    }
    return listCopy;
  };

  const sortedSessions = sortSessions(filteredSessions);

  // Group sessions by santri and exam date so each card represents 1 exam date
  function groupedBySantri() {
    const grouped: Record<string, {
      groupKey: string;
      santri_id: string;
      santri_name: string;
      dateKey: string;
      student: Student | undefined;
      sessions: SesiUjian[];
      totalUjian: number;
      rataRataKeseluruhan: number;
      juzLulus: number;
      juzTidakLulus: number;
    }> = {};

    filteredSessions.forEach(session => {
      const rawDate = session.locked_at || session.generated_at || '';
      const dateStr = rawDate ? rawDate.split('T')[0] : 'no-date';
      const santriIdClean = (session.santri_id || session.santri_name || 'unknown').trim().toLowerCase();
      const tipeUjianClean = (session.tipe_ujian || 'Pekanan').trim().toLowerCase();
      const groupKey = `${santriIdClean}_${dateStr}_${tipeUjianClean}`;

      if (!grouped[groupKey]) {
        const student = students.find(s => (session.santri_id && s.id === session.santri_id) || (s.nama && (s.nama || '').toLowerCase() === (session.santri_name || '').toLowerCase()));
        grouped[groupKey] = {
          groupKey,
          santri_id: session.santri_id,
          santri_name: session.santri_name || 'Santri',
          dateKey: dateStr,
          student,
          sessions: [],
          totalUjian: 0,
          rataRataKeseluruhan: 0,
          juzLulus: 0,
          juzTidakLulus: 0
        };
      }
      
      grouped[groupKey].sessions.push(session);
      grouped[groupKey].totalUjian++;
      
      const student = grouped[groupKey].student;
      const isPass = checkSessionGraduation(session, student).isPass;
      if (isPass) grouped[groupKey].juzLulus++;
      else grouped[groupKey].juzTidakLulus++;
    });

    // Calculate rata-rata per tanggal ujian santri
    Object.values(grouped).forEach(group => {
      const total = group.sessions.reduce((sum, s) => sum + getSessionRataRata(s), 0);
      group.rataRataKeseluruhan = group.totalUjian > 0 ? parseFloat((total / group.totalUjian).toFixed(2)) : 0;
    });

    // Urutan kartu: peringkat (bila dipilih) atau tanggal terbaru
    if (sortBy === 'nilai_desc') {
      return Object.values(grouped).sort((a, b) => {
        const lembagaA = a.student ? getStudentLembaga(a.student) : 'Lainnya';
        const lembagaB = b.student ? getStudentLembaga(b.student) : 'Lainnya';
        const lc = lembagaOrderRank(lembagaA) - lembagaOrderRank(lembagaB);
        if (lc !== 0) return lc;
        const ka = kelasNumericRank(a.student?.kelas || ''), kb = kelasNumericRank(b.student?.kelas || '');
        if (ka !== kb) return ka - kb;
        const kc = (a.student?.kelas || '').localeCompare(b.student?.kelas || '');
        if (kc !== 0) return kc;
        const rA = getRankOf(santriKeyOf(a), jenisUjianLabel(a.sessions[0]))?.rank ?? 9999;
        const rB = getRankOf(santriKeyOf(b), jenisUjianLabel(b.sessions[0]))?.rank ?? 9999;
        if (rA !== rB) return rA - rB;
        return (a.santri_name || '').localeCompare(b.santri_name || '');
      });
    }

    return Object.values(grouped).sort((a, b) => {
      const dateCmp = b.dateKey.localeCompare(a.dateKey);
      if (dateCmp !== 0) return dateCmp;
      return (a.santri_name || '').localeCompare(b.santri_name || '');
    });
  }

  // Paginate sliced sessions
  const groupedList = groupedBySantri();
  const totalPages = Math.ceil((activeTab === 'hafalan' ? groupedList.length : filteredSessions.length) / itemsPerPage);
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedSessions = sortedSessions.slice(startIndex, startIndex + itemsPerPage);
  const paginatedGroupedList = groupedList.slice(startIndex, startIndex + itemsPerPage);

  const renderPagination = () => {
    if (totalPages <= 1) return null;
    const totalCount = activeTab === 'hafalan' ? groupedList.length : filteredSessions.length;
    const label = activeTab === 'hafalan' ? 'santri' : 'data';
    return (
      <div style={{ 
        display: 'flex', 
        justifyContent: 'space-between', 
        alignItems: 'center', 
        padding: '16px 20px', 
        borderTop: `1px solid ${C.cardB}`,
        background: C.card,
        flexWrap: 'wrap',
        gap: 12
      }}>
        <span style={{ fontSize: 13, color: C.muted }}>
          Menampilkan {startIndex + 1} - {Math.min(startIndex + itemsPerPage, totalCount)} dari {totalCount} {label}
        </span>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            disabled={currentPage === 1}
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            style={{
              background: currentPage === 1 ? 'transparent' : C.bg,
              border: `1px solid ${C.cardB}`,
              color: currentPage === 1 ? C.dim : C.text,
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: 13,
              cursor: currentPage === 1 ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Sebelumnya
          </button>
          <button
            disabled={currentPage === totalPages}
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            style={{
              background: currentPage === totalPages ? 'transparent' : C.bg,
              border: `1px solid ${C.cardB}`,
              color: currentPage === totalPages ? C.dim : C.text,
              padding: '6px 12px',
              borderRadius: 8,
              fontSize: 13,
              cursor: currentPage === totalPages ? 'not-allowed' : 'pointer',
              transition: 'all 0.2s'
            }}
          >
            Berikutnya
          </button>
        </div>
      </div>
    );
  };

  const getSessionStatusText = (s: SesiUjian, studentObj?: Student | null) => {
    const isPtsPas = isPtsPasType(s.tipe_ujian);
    const avg = getSessionRataRata(s);
    if (isPtsPas) {
      const predikat = getTahfizhPredikat(avg);
      return predikat === '-' ? 'Kurang' : predikat;
    } else {
      return checkSessionGraduation(s, studentObj).isPass ? 'Lulus' : 'Tidak Lulus';
    }
  };

  const getKeteranganColor = (session?: SesiUjian | string | any, studentObj?: Student | null) => {
    if (!session) return C.muted;
    if (typeof session === 'object') {
      const isPass = checkSessionGraduation(session, studentObj).isPass;
      return isPass ? C.ok : C.err;
    }
    return session === 'lulus' ? C.ok : C.err;
  };

  const getKeteranganBadge = (session?: SesiUjian | string | any, studentObj?: Student | null) => {
    if (!session) return '⏳ Belum Dinilai';
    if (typeof session === 'object') {
      const isPtsPas = isPtsPasType(session.tipe_ujian);
      const avg = getSessionRataRata(session);
      if (isPtsPas) {
        return getPredikatLabel(avg, session.tipe_ujian);
      }
      const grad = checkSessionGraduation(session, studentObj);
      return grad.isPass ? '✅ Lulus' : '❌ Tidak Lulus';
    }
    return session === 'lulus' ? '✅ Lulus' : '❌ Tidak Lulus';
  };

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatShortDate = (dateStr?: string) => {
    if (!dateStr) return '-';
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return '-';
    return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`;
  };

  const isPtsPasType = (tipe?: string) => {
    if (!tipe) return false;
    const lower = tipe.toLowerCase();
    return lower.includes('pts') || lower.includes('pas');
  };

  const getPredikatLabel = (score: number, tipeUjian?: string) => {
    const isPtsPas = isPtsPasType(tipeUjian);
    if (score < TAHFIZH_PREDIKAT_THRESHOLDS.cukup) {
      return isPtsPas ? 'KURANG' : 'TIDAK LULUS';
    }
    const label = (getTahfizhPredikat(score) as string).toUpperCase();
    return isPtsPas ? label : `${label} (LULUS)`;
  };

  const getPredikatStyle = (label: string) => {
    if (label.includes('SANGAT BAIK')) {
      return { background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.3)' };
    }
    if (label.includes('BAIK')) {
      return { background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1', border: '1px solid rgba(99, 102, 241, 0.3)' };
    }
    if (label.includes('CUKUP')) {
      return { background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)' };
    }
    return { background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' };
  };

  const getAverageScoreStyle = (score: number) => {
    if (score >= TAHFIZH_PREDIKAT_THRESHOLDS.sangatBaik) return { background: 'rgba(34, 197, 94, 0.15)', color: '#22c55e', border: '1px solid rgba(34, 197, 94, 0.3)' };
    if (score >= TAHFIZH_PREDIKAT_THRESHOLDS.baik) return { background: 'rgba(99, 102, 241, 0.15)', color: '#6366f1', border: '1px solid rgba(99, 102, 241, 0.3)' };
    if (score >= TAHFIZH_PREDIKAT_THRESHOLDS.cukup) return { background: 'rgba(245, 158, 11, 0.15)', color: '#f59e0b', border: '1px solid rgba(245, 158, 11, 0.3)' };
    return { background: 'rgba(239, 68, 68, 0.15)', color: '#ef4444', border: '1px solid rgba(239, 68, 68, 0.3)' };
  };

  const getAvatarStyle = (name: string) => {
    const palettes = [
      { bg: 'linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%)', color: '#ffffff' }, // Blue
      { bg: 'linear-gradient(135deg, #6366f1 0%, #4f46e5 100%)', color: '#ffffff' }, // Indigo
      { bg: 'linear-gradient(135deg, #ec4899 0%, #be185d 100%)', color: '#ffffff' }, // Pink
      { bg: 'linear-gradient(135deg, #a855f7 0%, #7e22ce 100%)', color: '#ffffff' }, // Purple
      { bg: 'linear-gradient(135deg, #06b6d4 0%, #0891b2 100%)', color: '#ffffff' }, // Cyan
      { bg: 'linear-gradient(135deg, #10b981 0%, #047857 100%)', color: '#ffffff' }, // Emerald
      { bg: 'linear-gradient(135deg, #f59e0b 0%, #d97706 100%)', color: '#ffffff' }, // Amber
    ];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % palettes.length;
    return palettes[index];
  };

  // List of all classes (unfiltered)
  const allUniqueKelas = useMemo(() => {
    return Array.from(new Set(students.map(s => s.kelas).filter(Boolean) as string[])).sort((a, b) => {
      return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
    });
  }, [students]);

  // List of classes filtered by selected Lembaga
  const uniqueKelas = useMemo(() => {
    if (filterLembaga === 'all') {
      return allUniqueKelas;
    }
    return allUniqueKelas.filter(k => {
      const detected = detectLembagaFromKelas(k);
      if (detected === filterLembaga) return true;
      const matchingStudent = students.find(s => s.kelas === k);
      if (matchingStudent && getStudentLembaga(matchingStudent) === filterLembaga) {
        return true;
      }
      return false;
    });
  }, [allUniqueKelas, filterLembaga, students]);

  const uniqueTipeUjian = useMemo(() => {
    return Array.from(
      new Set(
        sessions.map(s => {
          if (s.marhalah) {
            return `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})`;
          }
          return s.tipe_ujian || 'Pekanan';
        })
      )
    ).filter(Boolean).sort();
  }, [sessions]);

  const uniqueGuruHalaqah = useMemo(() => {
    if (filterLembaga === 'all') {
      return Array.from(new Set(students.map(s => s.guruHalaqah).filter(Boolean))).sort();
    }
    return Array.from(
      new Set(
        students
          .filter(s => getStudentLembaga(s) === filterLembaga)
          .map(s => s.guruHalaqah)
          .filter(Boolean)
      )
    ).sort();
  }, [students, filterLembaga]);
  const uniquePenguji = useMemo(() => {
    const studentMap = new Map<string, Student>();
    students.forEach(st => {
      if (st.id) studentMap.set(st.id, st);
    });

    const targetSessions = filterLembaga === 'all'
      ? sessions
      : sessions.filter(s => {
          const st = (s.santri_id ? studentMap.get(s.santri_id) : null) ||
            students.find(x => x.nama && (x.nama || '').toLowerCase() === (s.santri_name || '').toLowerCase());
          const lembaga = st ? getStudentLembaga(st) : detectLembagaFromKelas(s.marhalah);
          return lembaga === filterLembaga;
        });

    const DEGREE_TEST = /[,.]?\s*(?:s\.[a-z]{1,4}\.?|m\.[a-z]{1,4}\.?|a\.md\.?|lc\.?|[a-z]{1,5}\.(?:pd|kom|md|pdi|ag|si|s|h|sos|t|hum|e|m))\b/i;
    const kept: string[] = [];

    targetSessions.forEach(s => {
      const student = s.santri_id ? studentMap.get(s.santri_id) : undefined;
      let name = getExaminerName(s, student);
      if (!name || name === 'Penguji' || name === 'Penguji Lain') return;

      // Prefer nama resmi dari authorized staff jika terdaftar
      if (authorizedStaffList && authorizedStaffList.length > 0) {
        const staffMatch = authorizedStaffList.find(st => isSameTeacher(st.name, name));
        if (staffMatch && staffMatch.name) {
          name = staffMatch.name.trim();
        }
      }

      const matchIdx = kept.findIndex(k => isSameTeacher(k, name));
      if (matchIdx === -1) {
        kept.push(name);
      } else {
        const existing = kept[matchIdx];
        const existingHasDegree = DEGREE_TEST.test(existing);
        const nameHasDegree = DEGREE_TEST.test(name);
        if (nameHasDegree && !existingHasDegree) {
          kept[matchIdx] = name;
        } else if (!nameHasDegree && existingHasDegree) {
          // Tetap gunakan nama existing yang bergelar resmi
        } else if (name.length > existing.length) {
          kept[matchIdx] = name;
        }
      }
    });

    return kept.sort((a, b) => a.localeCompare(b, 'id'));
  }, [sessions, students, filterLembaga, authorizedStaffList]);


  const openDetailModal = async (session: SesiUjian) => {
    setSelectedSession(session);
    setShowDetailModal(true);
    setEditingMarhalah(false);
    setPendingMarhalah(session.marhalah || '');

    if (!session.soal || session.soal.length === 0) {
      try {
        const res = await fetch(`https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian/${session.id}`);
        const resJson = await res.json();
        if (resJson.ok && resJson.data) {
          setSelectedSession(resJson.data);
        }
      } catch (err) {
        console.warn('Gagal memuat detail soal:', err);
      }
    }
  };

  const closeDetailModal = () => {
    setShowDetailModal(false);
    setEditingMarhalah(false);
    setTimeout(() => setSelectedSession(null), 300);
  };

  const handleSaveMarhalah = async () => {
    if (!selectedSession || !pendingMarhalah) return;
    try {
      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian/${selectedSession.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ marhalah: pendingMarhalah })
      });
      setSelectedSession(prev => prev ? { ...prev, marhalah: pendingMarhalah } : prev);
      setSessions(prev => prev.map(s => s.id === selectedSession.id ? { ...s, marhalah: pendingMarhalah } : s));
      setEditingMarhalah(false);
      toast({ title: 'Marhalah diperbarui', variant: 'success' });
    } catch (err) {
      console.error('Error updating marhalah:', err);
      toast({ title: 'Gagal memperbarui marhalah', variant: 'destructive' });
    }
  };

  // ─── GENERATE SERTIFIKAT SESUAI JENIS UJIAN ─────────────────────────────
  const isCertificateEligible = (session?: SesiUjian | null, studentObj?: Student | null): boolean => {
    if (!session) return false;
    const tipe = (session.tipe_ujian || 'Pekanan').toLowerCase();
    // Ujian Pekanan TIDAK ADA sertifikat
    if (tipe.includes('pekanan')) return false;
    // Syarat: Lulus Ujian Resmi (MTA: 3 Pilar Standar LPTQ, Lembaga Lain: Nilai Akhir ≥ 75)
    const grad = checkSessionGraduation(session, studentObj);
    return grad.isPass && session.keterangan !== 'tidak_lulus';
  };

  const getMappedCertType = (tipeUjian?: string, marhalah?: string): string => {
    const t = (tipeUjian || '').toLowerCase();
    const m = (marhalah || '').toLowerCase();
    const full = `${t} ${m}`;
    
    if (full.includes('marhalah')) return 'marhalah';
    if (t.includes('ijazah')) return 'ijazah_tahfizh';
    if (t.includes('pts') || t.includes('tengah')) return 'tengah_semester';
    if (t.includes('pas') || t.includes('akhir_semester')) return 'akhir_semester';
    if (t.includes('akhir')) return 'ujian_akhir';
    if (t.includes('pekanan') || t.includes('kenaikan') || t.includes('juz')) return 'kenaikan_juz';
    if (t.includes('surat') || t.includes('pilihan')) return 'kenaikan_juz';
    if (t.includes('tajwid')) return 'kenaikan_juz';
    return 'kenaikan_juz';
  };

  const buildCertDataObject = (session: SesiUjian, studentObj?: Student | null) => {
    const student = studentObj || students.find(s => s.id === session.santri_id || s.nama.toLowerCase() === (session.santri_name || '').toLowerCase());
    const score = getSessionRataRata(session);
    const mappedType = getMappedCertType(session.tipe_ujian, session.marhalah);
    const rawLembaga = student?.tingkat || (student ? detectLembagaFromKelas(student.kelas) : detectLembagaFromKelas(session.santri_name));
    const lembaga = rawLembaga && rawLembaga !== 'Lainnya' ? rawLembaga : 'SMPITA';
    const examinerName = getExaminerName(session, student);

    const examCategory = session.marhalah
      ? `Ujian Marhalah (${session.marhalah})`
      : ((session.tipe_ujian === 'Pekanan' || !session.tipe_ujian) ? 'Ujian Kenaikan Juz' : session.tipe_ujian);

    return {
      type: mappedType,
      studentName: session.santri_name || student?.nama || 'Santri',
      studentClass: student?.kelas || 'Unknown',
      score: Math.round(score * 100) / 100,
      date: session.selesai_at || session.locked_at || session.generated_at || new Date().toISOString(),
      examiner: stripTeacherPrefix(examinerName),
      guru_halaqah: stripTeacherPrefix(student?.guruHalaqah || '-'),
      lembaga: lembaga,
      juz: session.juz || 1,
      marhalah: session.marhalah || '',
      examCategory: examCategory,
      semester: (session.tipe_ujian && session.tipe_ujian.includes('2')) ? '2' : '1',
      template: 'professional-blue-white',
      jumlahHafalan: String(student?.totalHafalan || session.juz || '0'),
      totalJuz: 1,
      halaqah: stripTeacherPrefix(student?.guruHalaqah || '-'),
      data: {
        lembaga: lembaga,
        jumlah_hafalan: String(student?.totalHafalan || session.juz || '0'),
        guru_halaqah: stripTeacherPrefix(student?.guruHalaqah || '-'),
        student_guru_halaqah: stripTeacherPrefix(student?.guruHalaqah || '-')
      }
    };
  };

  const handleDownloadSessionCertificate = async (session: SesiUjian, studentObj?: Student | null, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    const tipe = (session.tipe_ujian || 'Pekanan').toLowerCase();
    if (tipe.includes('pekanan')) {
      toast({ title: 'Ujian Pekanan tidak menerbitkan sertifikat', variant: 'destructive' });
      return;
    }

    const grad = checkSessionGraduation(session, studentObj);
    if (!grad.isPass || session.keterangan === 'tidak_lulus') {
      toast({
        title: 'Sertifikat hanya untuk santri yang LULUS',
        description: `Status: Tidak Lulus (${grad.reason || 'Nilai belum memenuhi syarat'}).`,
        variant: 'destructive',
      });
      return;
    }

    if (!(window as any).CertificateGenerator) {
      toast({
        title: 'Modul template sertifikat belum siap',
        description: 'Silakan coba kembali dalam beberapa detik.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const certData = buildCertDataObject(session, studentObj);
      const generator = new (window as any).CertificateGenerator();
      await generator.generateCertificate(certData);
    } catch (err) {
      console.error('Error generating certificate:', err);
      toast({ title: 'Gagal men-generate sertifikat', variant: 'destructive' });
    }
  };

  const handleDownloadGroupCertificate = async (group: any, e?: React.MouseEvent) => {
    if (e) e.stopPropagation();

    const passedSessions = (group.sessions || []).filter((s: SesiUjian) => isCertificateEligible(s, group.student));
    if (passedSessions.length === 0) {
      toast({
        title: 'Tidak ada sesi yang memenuhi syarat sertifikat',
        description: `Ujian Pekanan tidak menerbitkan sertifikat, atau ${group.santri_name} belum memiliki sesi ujian resmi yang LULUS (MTA: 3 Pilar LPTQ, Lembaga Lain: Nilai Akhir ≥ 75).`,
        variant: 'destructive',
      });
      return;
    }

    if (!(window as any).CertificateGenerator) {
      toast({
        title: 'Modul template sertifikat belum siap',
        description: 'Silakan coba kembali dalam beberapa detik.',
        variant: 'destructive',
      });
      return;
    }

    try {
      const generator = new (window as any).CertificateGenerator();
      const certsData = passedSessions.map((s: SesiUjian) => buildCertDataObject(s, group.student));

      if (certsData.length === 1) {
        await generator.generateCertificate(certsData[0]);
      } else {
        const cleanName = (group.santri_name || 'Santri').replace(/[^a-zA-Z0-9]/g, '_');
        const filename = `Sertifikat_${cleanName}_${passedSessions.length}_Juz.pdf`;
        await generator.generateMultipleCertificates(certsData, filename);
      }
    } catch (err) {
      console.error('Error generating group certificate:', err);
      toast({ title: 'Gagal men-generate sertifikat', variant: 'destructive' });
    }
  };

  // Restore sessions that were cancelled inadvertently during multi-juz transitions
  const handleRestoreCancelledSessions = async () => {
    if (!isAdmin) {
      toast({ title: 'Hanya admin yang dapat memulihkan sesi ujian', variant: 'destructive' });
      return;
    }
    const okPulihkan = await confirm({
      title: 'Pulihkan sesi ujian terdahulu?',
      description:
        'Sistem akan memindai database untuk sesi ujian yang sudah dinilai (memiliki skor) namun terflag "dibatalkan" ' +
        'atau terhapus saat alur multi-juz, lalu memulihkannya ke status "selesai".',
      confirmLabel: 'Pulihkan',
    });
    if (!okPulihkan) return;

    try {
      setLoading(true);
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';

      // 1. Coba panggil endpoint server-side recover-hidden terlebih dahulu (cepat, atomic, hemat resource)
      let serverRecovered = false;
      let restoredCount = 0;
      try {
        const resRecover = await sessionFetch(`${API_BASE}/api/sesi-ujian/recover-hidden`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
        });
        if (resRecover && resRecover.ok) {
          const recoverData = await resRecover.json();
          if (recoverData?.ok) {
            serverRecovered = true;
            restoredCount = recoverData.restored || 0;
          }
        }
      } catch (e) {
        console.warn('Server recover-hidden endpoint belum siap, beralih ke scan client-side:', e);
      }

      // 2. Fallback: pemindaian client-side dengan include_soal=0 dan include_deleted=1 (ringan, tidak crash)
      if (!serverRecovered) {
        const res = await sessionFetch(`${API_BASE}/api/sesi-ujian?limit=10000&include_soal=0&include_deleted=1`);
        const data = await res.json();

        if (data?.ok && Array.isArray(data.data)) {
          const allSessions: any[] = data.data;
          const toRestore: string[] = [];

          allSessions.forEach((session: any) => {
            const hasScore = (session.nilai_hafalan !== undefined && session.nilai_hafalan !== null) ||
                             (session.rata_rata !== undefined && session.rata_rata !== null) ||
                             (session.total_skor !== undefined && session.total_skor !== null) ||
                             (session.soal && Array.isArray(session.soal) && session.soal.some((q: any) => q.skor !== undefined && q.skor !== null));

            const isCancelledOrDeleted = session.deleted || session.status === 'dibatalkan' ||
              (session.catatan && session.catatan.toLowerCase().includes('digenerate ulang'));

            if (hasScore && isCancelledOrDeleted) {
              toRestore.push(session.id);
            }
          });

          if (toRestore.length > 0) {
            // Restore satu per satu via Worker API
            await Promise.all(toRestore.map(id =>
              sessionFetch(`${API_BASE}/api/sesi-ujian/${id}/restore`, { method: 'POST' })
            ));
            restoredCount = toRestore.length;
          }
        }
      }

      if (restoredCount > 0) {
        toast({
          title: `${restoredCount} sesi ujian dipulihkan`,
          description: 'Data nilai sekarang akan tampil.',
          variant: 'success',
        });
      } else {
        toast({ title: 'Tidak ditemukan sesi berpenilaian yang tersembunyi/dibatalkan' });
      }

      // Refresh data dari Worker
      const refreshed = await sessionFetch(`${API_BASE}/api/sesi-ujian?limit=10000&status=selesai&include_soal=0`);
      const refreshedData = await refreshed.json();
      if (refreshedData?.ok && Array.isArray(refreshedData.data)) {
        const list = refreshedData.data
          .filter((s: any) => !s.deleted && s.status !== 'dibatalkan' && s.status !== 'aktif' && !(s.catatan && s.catatan.toLowerCase().includes('digenerate ulang')))
          .sort((a: any, b: any) => new Date(b.selesai_at || b.locked_at || b.generated_at || 0).getTime() - new Date(a.selesai_at || a.locked_at || a.generated_at || 0).getTime());
        setSessions(list);
      }
    } catch (err) {
      console.error('Gagal memulihkan sesi:', err);
      toast({ title: 'Gagal memulihkan sesi ujian', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  // Delete session (Admin only) - SOFT DELETE
  const handleDeleteSession = async (sessionId: string, sessionName: string, e?: React.MouseEvent) => {
    // Stop propagation to prevent opening detail modal
    if (e) {
      e.stopPropagation();
    }

    if (!isAdmin) {
      toast({ title: 'Hanya admin yang dapat menghapus hasil ujian', variant: 'destructive' });
      return;
    }

    const confirmed = await confirm({
      title: 'Hapus hasil ujian?',
      description: `Santri: ${sessionName} (ID: ${sessionId}). Data akan dipindahkan ke Arsip dan dapat di-restore.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });

    if (!confirmed) return;

    try {
      await fetch(`https://sipaksa.azaseradigital.workers.dev/api/sesi-ujian/${sessionId}`, {
        method: 'DELETE'
      });
      setSessions(prev => prev.filter(s => s.id !== sessionId));
      toast({ title: 'Hasil ujian dipindahkan ke Arsip', variant: 'success' });
    } catch (error) {
      console.error('Error deleting session:', error);
      toast({ title: 'Gagal menghapus hasil ujian', description: 'Silakan coba lagi.', variant: 'destructive' });
    }
  };

  // ─── EKSPOR RANKING PER JENIS UJIAN (Excel + PDF) ──────────────────────────

  const rankingScopeText = (): string => {
    const parts: string[] = [];
    if (filterLembaga !== 'all') parts.push(`Lembaga ${filterLembaga}`);
    if (filterKelas.length > 0) parts.push(`Kelas ${filterKelas.join(', ')}`);
    if (filterGuruHalaqah !== 'all') parts.push(`Guru ${filterGuruHalaqah}`);
    if (filterPenguji !== 'all') parts.push(`Penguji ${filterPenguji}`);
    if (filterTipeUjian !== 'all') parts.push(`Jenis ${filterTipeUjian}`);
    if (filterJuz !== 'all') parts.push(`Juz ${filterJuz}`);
    if (filterStatus !== 'all') parts.push(filterStatus === 'lulus' ? 'Hanya Lulus' : 'Hanya Remidi');
    if (filterWaktu !== 'all') {
      parts.push(filterWaktu === 'hari_ini' ? 'Hari Ini' : filterWaktu === 'pekan_ini' ? 'Pekan Ini' : 'Bulan Ini');
    }
    if (searchQuery) parts.push(`Cari "${searchQuery}"`);
    return parts.length ? parts.join(' • ') : 'Semua ujian selesai';
  };

  const handleExportRankingExcel = () => {
    try {
      if (rankingGroups.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      const EMPTY = { 'No': '', 'Nama Santri': '', 'Jenis Ujian': '', 'Guru Halaqah': '', 'Kelas': '', 'Lembaga': '', 'Nilai': '' };
      const toRow = (r: RankingRow) => ({
        'No': r.rank,
        'Nama Santri': r.santriName,
        'Jenis Ujian': r.jenisUjian,
        'Guru Halaqah': r.guruHalaqah,
        'Kelas': r.kelas,
        'Lembaga': r.lembaga,
        'Nilai': r.nilai
      });
      const COLS = [{ wch: 6 }, { wch: 30 }, { wch: 26 }, { wch: 26 }, { wch: 12 }, { wch: 10 }, { wch: 9 }];

      const wb = XLSX.utils.book_new();

      // Sheet 1 — semua jenis ujian berdampingan
      const combined: Record<string, any>[] = [{ ...EMPTY, 'Nama Santri': `RANKING NILAI AKHIR — ${rankingScopeText()}` }];
      rankingGroups.forEach(g => {
        combined.push({ ...EMPTY, 'Nama Santri': `=== JENIS UJIAN: ${g.jenisUjian} ===` });
        g.blocks.forEach(b => {
          combined.push({ ...EMPTY, 'Nama Santri': `   -- ${b.kelas} (${b.lembaga})` });
          b.rows.forEach(r => combined.push(toRow(r)));
        });
      });
      const wsCombined = XLSX.utils.json_to_sheet(combined);
      wsCombined['!cols'] = COLS;
      XLSX.utils.book_append_sheet(wb, wsCombined, 'Semua Jenis Ujian');

      // Sheet per jenis ujian
      const usedNames = new Set(['Semua Jenis Ujian']);
      rankingGroups.forEach(g => {
        let name = sheetNameOf(g.jenisUjian);
        let dup = 2;
        while (usedNames.has(name)) {
          name = `${sheetNameOf(g.jenisUjian).substring(0, 26).trimEnd()} (${dup++})`;
        }
        usedNames.add(name);

        const rows: Record<string, any>[] = [];
        g.blocks.forEach(b => {
          if (g.blocks.length > 1) rows.push({ ...EMPTY, 'Nama Santri': `-- ${b.kelas} (${b.lembaga})` });
          b.rows.forEach(r => rows.push(toRow(r)));
        });
        const ws = XLSX.utils.json_to_sheet(rows);
        ws['!cols'] = COLS;
        XLSX.utils.book_append_sheet(wb, ws, name);
      });

      const filename = `Ranking_Hasil_Ujian_Per_Jenis_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);
      toast({ title: 'Ranking diekspor ke Excel', description: filename, variant: 'success' });
    } catch (error: any) {
      console.error('Error exporting ranking Excel:', error);
      toast({ title: 'Gagal mengekspor Ranking', description: error.message, variant: 'destructive' });
    }
  };

  const handleExportRankingPDF = async () => {
    try {
      if (rankingGroups.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pageW = doc.internal.pageSize.getWidth();
      const pageH = doc.internal.pageSize.getHeight();
      const margin = 12;
      let y = 16;

      const totalRows = rankingGroups.reduce((sum, g) => sum + g.totalSantri, 0);
      if (totalRows > 1200) {
        const lanjutCetak = await confirm({
          title: `Cetak ranking ${totalRows} baris?`,
          description:
            'Ranking ini memuat semua jenis ujian, sehingga PDF bisa mencapai ratusan halaman. ' +
            'Pilih "Jenis Ujian" tertentu lebih dulu bila ingin dokumen lebih ringkas.',
          confirmLabel: 'Tetap Cetak',
        });
        if (!lanjutCetak) return;
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(14);
      doc.setTextColor(30, 58, 138);
      doc.text('LAPORAN RANKING HASIL UJIAN', pageW / 2, y, { align: 'center' });
      y += 6;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(71, 85, 105);
      doc.text(
        `Per Jenis Ujian — peringkat dihitung di dalam kelas • Dicetak ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`,
        pageW / 2, y, { align: 'center' }
      );
      y += 5;
      const scopeLines = doc.splitTextToSize(`Data: ${rankingScopeText()}`, pageW - margin * 2);
      doc.text(scopeLines, pageW / 2, y, { align: 'center' });
      y += scopeLines.length * 4.4 + 2;

      const head = [['No', 'Nama Santri', 'Jenis Ujian', 'Guru Halaqah', 'Kelas', 'Lembaga', 'Nilai']];

      rankingGroups.forEach(g => {
        if (y > pageH - 40) {
          doc.addPage();
          y = 16;
        }
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(11);
        doc.setTextColor(180, 83, 9);
        doc.text(`${g.jenisUjian}  (${g.totalSantri} santri)`, margin, y);
        y += 2;

        const body: any[] = [];
        g.blocks.forEach(b => {
          if (g.blocks.length > 1) {
            body.push([{
              content: `${b.kelas} — ${b.lembaga}`,
              colSpan: 7,
              styles: {
                fontStyle: 'bold' as const,
                fillColor: [241, 245, 249] as [number, number, number],
                textColor: [30, 58, 138] as [number, number, number]
              }
            }]);
          }
          b.rows.forEach(r => {
            const top3 = r.rank <= 3;
            body.push([
              { content: String(r.rank), styles: { fontStyle: top3 ? 'bold' as const : 'normal' as const } },
              r.santriName,
              r.jenisUjian,
              r.guruHalaqah,
              r.kelas,
              r.lembaga,
              {
                content: formatScore(r.nilai),
                styles: {
                  fontStyle: 'bold' as const,
                  fillColor: top3 ? [254, 249, 195] as [number, number, number] : [255, 255, 255] as [number, number, number],
                  textColor: top3 ? [146, 64, 14] as [number, number, number] : [15, 23, 42] as [number, number, number]
                }
              }
            ]);
          });
        });

        (doc as any).autoTable({
          head,
          body,
          startY: y + 1,
          theme: 'grid',
          styles: { fontSize: 7.5, cellPadding: 1.8 },
          headStyles: {
            fillColor: [30, 58, 138],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center'
          },
          bodyStyles: { halign: 'center', textColor: [15, 23, 42] },
          columnStyles: {
            1: { cellWidth: 55, halign: 'left' },
            3: { cellWidth: 45, halign: 'left' }
          },
          margin: { left: margin, right: margin, top: 14 },
          didDrawPage: () => {
            doc.setFont('helvetica', 'normal');
            doc.setFontSize(8);
            doc.setTextColor(148, 163, 184);
            doc.text('SiPAKSa iCentre — Ranking Hasil Ujian', margin, pageH - 6);
            doc.text(`Halaman ${doc.getNumberOfPages()}`, pageW - margin, pageH - 6, { align: 'right' });
          }
        });

        y = (doc as any).lastAutoTable.finalY + 8;
      });

      doc.save(`Ranking_Hasil_Ujian_Per_Jenis_${new Date().toISOString().split('T')[0]}.pdf`);
      toast({ title: 'Ranking diunduh sebagai PDF', variant: 'success' });
    } catch (error: any) {
      console.error('Error exporting ranking PDF:', error);
      toast({ title: 'Gagal membuat PDF Ranking', description: error.message, variant: 'destructive' });
    }
  };

  const handleExportExcel = () => {
    try {
      // Filter with all query criteria but without activeTab restriction
      const allFiltered = sortSessions(sessions.filter(session => {
        if (filterJuz !== 'all' && session.juz !== parseInt(filterJuz)) return false;
        if (filterStatus !== 'all' && session.keterangan !== filterStatus) return false;
        if (filterTipeUjian !== 'all') {
          const currentTipe = (session.tipe_ujian || 'Pekanan').toLowerCase();
          const filterTipe = filterTipeUjian.toLowerCase();
          const isMatch = currentTipe === filterTipe ||
            (filterTipe.includes('marhalah') && (currentTipe.includes('marhalah') || !!session.marhalah)) ||
            (filterTipe.includes('surat') && currentTipe.includes('surat')) ||
            (filterTipe.includes('tajwid') && currentTipe.includes('tajwid'));
          if (!isMatch) return false;
        }
        
        if (filterKelas.length > 0) {
          const student = students.find(s => s.id === session.santri_id || s.nama.toLowerCase() === (session.santri_name || '').toLowerCase());
          if (!student || !filterKelas.includes(student.kelas)) return false;
        }

        if (filterGuruHalaqah !== 'all') {
          const student = students.find(s => s.id === session.santri_id);
          if (!student || (student.guruHalaqah !== filterGuruHalaqah && !isSameTeacher(student.guruHalaqah, filterGuruHalaqah))) return false;
        }

        if (filterPenguji !== 'all') {
          const student = students.find(s => s.id === session.santri_id);
          const penguji = getExaminerName(session, student);
          if (penguji !== filterPenguji && !isSameTeacher(penguji, filterPenguji)) return false;
        }

        if (filterLembaga !== 'all') {
          const student = students.find(s => s.id === session.santri_id);
          if (!student) return false;
          const studentLembaga = detectLembagaFromKelas(student.kelas || student.tingkat);
          if (studentLembaga !== filterLembaga) return false;
        }
        
        if (searchQuery) {
          const query = searchQuery.toLowerCase();
          if (!session.santri_name.toLowerCase().includes(query)) return false;
        }
        
        return true;
      }));

      if (allFiltered.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      // Create workbook
      const wb = XLSX.utils.book_new();

      // Sheet 1: Nilai Hafalan (exclude surat pilihan)
      const hafalanResults = allFiltered.filter(s => {
        const category = (s.tipe_ujian || '').toLowerCase();
        const isSuratPilihan = category === 'surat pilihan' || (category.includes('surat') && !category.includes('marhalah') && !category.includes('juz'));
        return !isSuratPilihan;
      });

      if (hafalanResults.length > 0) {
        const hafalanData = hafalanResults.map((s, index) => {
          const student = students.find(st => st.id === s.santri_id);
          const hafalanVal = getSessionHafalanScore(s);
          const tajwidVal = getSessionTajwidScore(s) !== null ? getSessionTajwidScore(s) : '-';
          return {
            'No': index + 1,
            'Tanggal': formatDate(s.locked_at || s.generated_at),
            'Nama Santri': s.santri_name,
            'Kelas': student?.kelas || '-',
            'Penguji': getExaminerName(s, student),
            'Guru Halaqah': student?.guruHalaqah || '-',
            'Jenis Ujian': s.tipe_ujian || 'Hafalan',
            'Marhalah': s.marhalah || '-',
            'Juz': `Juz ${s.juz}`,
            'Nilai Hafalan': hafalanVal,
            'Nilai Tajwid': tajwidVal,
            'Nilai Rata-rata': getSessionRataRata(s).toFixed(1),
            'Status': getSessionStatusText(s)
          };
        });
        const ws = XLSX.utils.json_to_sheet(hafalanData);
        XLSX.utils.book_append_sheet(wb, ws, 'Nilai Hafalan');
      }

      // Sheet 2: Nilai Surat Pilihan
      const suratPilihanResults = allFiltered.filter(s => {
        const category = (s.tipe_ujian || '').toLowerCase();
        return category === 'surat pilihan' || (category.includes('surat') && !category.includes('marhalah') && !category.includes('juz'));
      });

      if (suratPilihanResults.length > 0) {
        const suratData = suratPilihanResults.map((s, index) => {
          const student = students.find(st => st.id === s.santri_id);
          return {
            'No': index + 1,
            'Tanggal': formatDate(s.locked_at || s.generated_at),
            'Nama Santri': s.santri_name,
            'Kelas': student?.kelas || '-',
            'Penguji': getExaminerName(s, student),
            'Guru Halaqah': student?.guruHalaqah || '-',
            'Jenis Ujian': s.tipe_ujian || 'Surat Pilihan',
            'Surat': s.juz ? `Surat ${s.juz}` : '-',
            'Total Skor': getSessionRataRata(s),
            'Status': getSessionStatusText(s)
          };
        });
        const ws = XLSX.utils.json_to_sheet(suratData);
        XLSX.utils.book_append_sheet(wb, ws, 'Nilai Surat Pilihan');
      }

      // Sheet 3: Nilai Tajwid
      const tajwidResults = allFiltered.filter(s => s.tajwid !== undefined && s.tajwid !== null);

      if (tajwidResults.length > 0) {
        const tajwidData = tajwidResults.map((s, index) => {
          const student = students.find(st => st.id === s.santri_id);
          return {
            'No': index + 1,
            'Tanggal': formatDate(s.locked_at || s.generated_at),
            'Nama Santri': s.santri_name,
            'Kelas': student?.kelas || '-',
            'Penguji': getExaminerName(s, student),
            'Guru Halaqah': student?.guruHalaqah || '-',
            'Makhraj': s.tajwid?.makhraj !== undefined ? `${s.tajwid.makhraj} (${scoreToPredicate(s.tajwid.makhraj, 30)})` : '-',
            'Sifat': s.tajwid?.sifat !== undefined ? `${s.tajwid.sifat} (${scoreToPredicate(s.tajwid.sifat, 30)})` : '-',
            'Ghunnah': s.tajwid?.ghunnah !== undefined ? `${s.tajwid.ghunnah} (${scoreToPredicate(s.tajwid.ghunnah, 20)})` : '-',
            'Mad': s.tajwid?.mad !== undefined ? `${s.tajwid.mad} (${scoreToPredicate(s.tajwid.mad, 20)})` : '-',
            'Total Tajwid': s.tajwid?.total || 0,
            'Status': getSessionStatusText(s)
          };
        });
        const ws = XLSX.utils.json_to_sheet(tajwidData);
        XLSX.utils.book_append_sheet(wb, ws, 'Nilai Tajwid');
      }

      const filename = `Laporan_Hasil_Ujian_Tahfidz_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);
      toast({ title: 'Laporan diekspor ke Excel', description: filename, variant: 'success' });
    } catch (error: any) {
      console.error('Error exporting Excel:', error);
      toast({ title: 'Gagal mengekspor Excel', description: error.message, variant: 'destructive' });
    }
  };

  const handleExportPDF = () => {
    try {
      const allFiltered = sortSessions(filteredSessions);

      if (allFiltered.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      let currentY = margin;

      // Title header
      doc.setFontSize(16);
      doc.setTextColor(47, 85, 151); // Navy blue
      doc.setFont('helvetica', 'bold');
      doc.text('LAPORAN HASIL UJIAN TAHFIDZ AL-QUR\'AN', pageWidth / 2, currentY, { align: 'center' });

      currentY += 8;
      doc.setFontSize(12);
      doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT TAUHID', pageWidth / 2, currentY, { align: 'center' });

      currentY += 6;
      doc.setFontSize(9);
      doc.setTextColor(100, 100, 100);
      doc.setFont('helvetica', 'normal');
      const currentDateStr = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).replace('Minggu', 'Ahad');
      const tipeLabel = filterTipeUjian !== 'all' ? filterTipeUjian : (allFiltered[0]?.tipe_ujian || 'Semua Jenis Ujian');
      doc.text(`Tanggal Cetak: ${currentDateStr} | Jenis Ujian: ${tipeLabel.toUpperCase()}`, pageWidth / 2, currentY, { align: 'center' });

      currentY += 10;

      // Table mapping based on tab
      let headers: string[] = [];
      let bodyData: any[][] = [];

      if (activeTab !== 'tajwid') {
        headers = ['No', 'Tanggal', 'Nama Santri', 'Kelas', 'Penguji', 'Guru Halaqah', 'Juz', 'Hafalan', 'Tajwid', 'Rata-rata', 'Status'];
        bodyData = allFiltered.map((s, index) => {
          const student = students.find(st => st.id === s.santri_id);
          const hafalanVal = getSessionHafalanScore(s);
          const tajwidVal = getSessionTajwidScore(s) !== null ? getSessionTajwidScore(s) : '-';
          return [
            index + 1,
            formatDate(s.locked_at || s.generated_at),
            s.santri_name,
            student?.kelas || '-',
            getExaminerName(s, student),
            student?.guruHalaqah || '-',
            `Juz ${s.juz}`,
            hafalanVal,
            tajwidVal,
            formatScore(getSessionRataRata(s)),
            getSessionStatusText(s)
          ];
        });
      } else {
        headers = ['No', 'Tanggal', 'Nama Santri', 'Kelas', 'Penguji', 'Makhraj', 'Sifat', 'Ghunnah', 'Mad', 'Total', 'Status'];
        bodyData = allFiltered.map((s, index) => {
          const student = students.find(st => st.id === s.santri_id);
          return [
            index + 1,
            formatDate(s.locked_at || s.generated_at),
            s.santri_name,
            student?.kelas || '-',
            getExaminerName(s, student),
            s.tajwid?.makhraj !== undefined ? `${s.tajwid.makhraj} (${scoreToPredicate(s.tajwid.makhraj, 30)})` : '-',
            s.tajwid?.sifat !== undefined ? `${s.tajwid.sifat} (${scoreToPredicate(s.tajwid.sifat, 30)})` : '-',
            s.tajwid?.ghunnah !== undefined ? `${s.tajwid.ghunnah} (${scoreToPredicate(s.tajwid.ghunnah, 20)})` : '-',
            s.tajwid?.mad !== undefined ? `${s.tajwid.mad} (${scoreToPredicate(s.tajwid.mad, 20)})` : '-',
            s.tajwid?.total || 0,
            getSessionStatusText(s)
          ];
        });
      }

      // Generate table using autotable
      (doc as any).autoTable({
        head: [headers],
        body: bodyData,
        startY: currentY,
        styles: {
          fontSize: 8,
          cellPadding: 3,
        },
        headStyles: {
          fillColor: activeTab === 'tajwid' ? [34, 197, 94] : [47, 85, 151],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          halign: 'center'
        },
        columnStyles: {
          2: { halign: 'left' }
        }
      });

      const filename = `Laporan_Hasil_Ujian_Tahfidz_${activeTab}_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      toast({ title: 'Laporan PDF di-download', description: filename, variant: 'success' });
    } catch (error: any) {
      console.error('Error exporting PDF:', error);
      toast({ title: 'Gagal mengekspor PDF', description: error.message, variant: 'destructive' });
    }
  };

  const handleExportSinglePDF = (s: SesiUjian) => {
    try {
      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 15;
      let y = 16;

      // ─── 1. KOP SURAT / HEADER ───────────────────────────────────────────
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(15);
      doc.setTextColor(30, 58, 138); // Deep Navy
      doc.text('LEMBAR HASIL UJIAN TAHFIDZ AL-QUR\'AN', pageWidth / 2, y, { align: 'center' });

      y += 6;
      doc.setFontSize(10.5);
      doc.setTextColor(51, 65, 85); // Slate 700
      doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, y, { align: 'center' });

      y += 5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139); // Slate 500
      doc.text('Pangkalpinang, Kepulauan Bangka Belitung', pageWidth / 2, y, { align: 'center' });

      y += 4;
      // Decorative Double Lines
      doc.setDrawColor(30, 58, 138);
      doc.setLineWidth(0.8);
      doc.line(margin, y, pageWidth - margin, y);

      doc.setDrawColor(201, 168, 76); // Gold Accent
      doc.setLineWidth(0.4);
      doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);

      y += 6;

      // ─── 2. INFORMASI SANTRI & PELAKSANAAN UJIAN ─────────────────────────
      const student = students.find(st => st.id === s.santri_id);
      const studentKelas = student?.kelas || '-';
      const studentTingkat = student?.tingkat || detectLembagaFromKelas(student?.kelas);
      const pengujiName = getExaminerName(s, student);
      const guruHalaqahName = student?.guruHalaqah || '-';
      const dateFormatted = formatDate(s.locked_at || s.generated_at);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 58, 138);
      doc.text('I. INFORMASI SANTRI & UJIAN', margin, y);

      const infoRows = [
        [
          { content: 'Nama Santri', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${s.santri_name}`, styles: { fontStyle: 'bold' as const, textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'Juz / Materi', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  Juz ${s.juz}${s.marhalah ? ` (${s.marhalah})` : ''}`, styles: { fontStyle: 'bold' as const, textColor: [15, 23, 42] as [number, number, number] } }
        ],
        [
          { content: 'Kelas / Jenjang', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${studentKelas} (${studentTingkat})`, styles: { textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'Paket Soal', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  Paket ${s.paket || 1}`, styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ],
        [
          { content: 'Guru Halaqah', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${guruHalaqahName}`, styles: { textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'Jenis Ujian', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${s.tipe_ujian || 'Hafalan'}`, styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ],
        [
          { content: 'Penguji', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${pengujiName}`, styles: { textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'Waktu Ujian', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${dateFormatted}`, styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ],
        [
          { content: 'Durasi Ujian', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${s.durasi_detik ? Math.floor(s.durasi_detik / 60).toString().padStart(2, '0') + ':' + (s.durasi_detik % 60).toString().padStart(2, '0') : (s.progress_timer ? Math.floor(s.progress_timer / 60).toString().padStart(2, '0') + ':' + (s.progress_timer % 60).toString().padStart(2, '0') : '-')}`, styles: { textColor: [15, 23, 42] as [number, number, number] } },
          { content: '', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: '', styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ]
      ];

      (doc as any).autoTable({
        body: infoRows,
        startY: y + 2,
        theme: 'plain',
        styles: {
          fontSize: 8.5,
          cellPadding: 1.6,
          lineColor: [226, 232, 240],
          lineWidth: 0
        },
        columnStyles: {
          0: { cellWidth: 28 },
          1: { cellWidth: 62 },
          2: { cellWidth: 26 },
          3: { cellWidth: 64 }
        },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 5;

      // ─── 3. HASIL PENILAIAN & KELULUSAN ───────────────────────────────────
      const hafalanVal = getSessionHafalanScore(s);
      const tajwidVal = getSessionTajwidScore(s);
      const avgScore = getSessionRataRata(s);
      const predikatLabel = getPredikatLabel(avgScore, s.tipe_ujian);
      const isLulus = avgScore >= 75;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(30, 58, 138);
      doc.text('II. HASIL PENILAIAN & KELULUSAN', margin, y);

      const scoreHeaders = ['Nilai Hafalan', 'Nilai Tajwid', 'Nilai Akhir', 'Predikat', 'Status Kelulusan'];
      const scoreRows = [
        [
          `${hafalanVal}`,
          tajwidVal !== null ? `${tajwidVal}` : '-',
          `${formatScore(avgScore)}`,
          predikatLabel,
          isLulus ? 'LULUS' : 'REMIDI'
        ]
      ];

      (doc as any).autoTable({
        head: [scoreHeaders],
        body: scoreRows,
        startY: y + 2,
        theme: 'grid',
        headStyles: {
          fillColor: [30, 58, 138],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          fontSize: 8.5,
          cellPadding: 2.5
        },
        bodyStyles: {
          halign: 'center',
          fontSize: 9.5,
          fontStyle: 'bold',
          cellPadding: 3,
          textColor: [15, 23, 42]
        },
        columnStyles: {
          4: {
            textColor: isLulus ? [22, 163, 74] : [220, 38, 38],
            fillColor: isLulus ? [240, 253, 244] : [254, 242, 242]
          }
        },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 5;

      // ─── 4. RINCIAN SOAL UJIAN (JIKA ADA) ────────────────────────────────
      if (s.soal && Array.isArray(s.soal) && s.soal.length > 0) {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 58, 138);
        doc.text('III. RINCIAN SOAL HAFALAN', margin, y);

        const soalHeaders = ['No', 'Tipe Soal', 'Referensi / Materi', 'Catatan Kesalahan', 'Skor'];
        const soalRows = s.soal.map((q, idx) => {
          const tipe = q.tipe || 'Sambung Ayat';
          const info = q.info || q.pertanyaan || q.jawaban_ref || '-';
          
          let kesalahanStr = '-';
          if (q.kr !== undefined || q.ks !== undefined || q.kb !== undefined) {
            kesalahanStr = `KR: ${q.kr || 0}  |  KS: ${q.ks || 0}  |  KB: ${q.kb || 0}`;
          }

          const skorStr = `${q.skor !== undefined && q.skor !== null ? q.skor : '-'} / ${q.maxScore || 20}`;
          return [idx + 1, tipe, info, kesalahanStr, skorStr];
        });

        (doc as any).autoTable({
          head: [soalHeaders],
          body: soalRows,
          startY: y + 2,
          theme: 'grid',
          headStyles: {
            fillColor: [51, 65, 85],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 8,
            cellPadding: 2
          },
          bodyStyles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { halign: 'center', cellWidth: 10 },
            1: { cellWidth: 38 },
            2: { cellWidth: 72 },
            3: { halign: 'center', cellWidth: 38 },
            4: { halign: 'center', cellWidth: 22, fontStyle: 'bold' }
          },
          margin: { left: margin, right: margin }
        });

        y = (doc as any).lastAutoTable.finalY + 5;
      }

      // ─── 5. PENILAIAN TAJWID (JIKA ADA) ──────────────────────────────────
      if (s.tajwid || s.nilai_tajwid !== undefined) {
        // Check if remaining space is tight for Tajwid table + signatures
        if (y > pageHeight - 95) {
          doc.addPage();
          y = 15;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.5);
        doc.setTextColor(30, 58, 138);
        const tajwidSectionNum = (s.soal && s.soal.length > 0) ? 'IV' : 'III';
        doc.text(`${tajwidSectionNum}. RINCIAN PENILAIAN TAJWID`, margin, y);

        const tajwidHeaders = ['Aspek Penilaian Tajwid', 'Bobot Maksimal', 'Skor Diperoleh', 'Predikat'];
        let tajwidRows: any[] = [];

        const weights: Record<string, number> = {
          'Sangat Baik': 12.5,
          'Baik': 10,
          'Cukup': 7.5,
          'Kurang': 5
        };

        if (s.tajwid?.assessments && Object.keys(s.tajwid.assessments).length > 0) {
          const isNewClusterFormat = 'ghunnah' in s.tajwid.assessments || 'waqaf' in s.tajwid.assessments || !('idghom' in s.tajwid.assessments);
          if (isNewClusterFormat) {
            tajwidRows = TAJWID_CLUSTERS.map(cluster => {
              const pred = (s.tajwid?.assessments?.[cluster.id] || 'Sangat Baik') as 'Sangat Baik' | 'Baik' | 'Cukup' | 'Kurang';
              const skor = cluster.scores[pred] ?? cluster.maxScore;
              return [cluster.label, `${cluster.maxScore}`, `${skor}`, pred];
            });
          } else {
            const catList = [
              { id: 'makhraj', label: 'Makharijul Huruf' },
              { id: 'sifat', label: 'Sifatul Huruf' },
              { id: 'mad', label: 'Hukum Mad (Panjang & Pendek)' },
              { id: 'idghom', label: 'Hukum Idghom' },
              { id: 'izhar', label: 'Hukum Izhar' },
              { id: 'ikhfa', label: 'Hukum Ikhfa' },
              { id: 'iqlab', label: 'Hukum Iqlab' },
              { id: 'qolqolah', label: 'Hukum Qolqolah' },
            ];

            tajwidRows = catList.map(cat => {
              const pred = s.tajwid?.assessments?.[cat.id] || 'Sangat Baik';
              const skor = weights[pred] !== undefined ? weights[pred] : 12.5;
              return [cat.label, '12.5', `${skor}`, pred];
            });
          }
        } else if (s.tajwid && (s.tajwid.makhraj !== undefined || s.tajwid.sifat !== undefined || s.tajwid.ghunnah !== undefined || s.tajwid.mad !== undefined)) {
          tajwidRows = [
            ['Makharijul Huruf', '30', s.tajwid.makhraj !== undefined && s.tajwid.makhraj !== null ? `${s.tajwid.makhraj}` : '-', scoreToPredicate(s.tajwid.makhraj, 30)],
            ['Sifatul Huruf', '30', s.tajwid.sifat !== undefined && s.tajwid.sifat !== null ? `${s.tajwid.sifat}` : '-', scoreToPredicate(s.tajwid.sifat, 30)],
            ['Hukum Ghunnah', '20', s.tajwid.ghunnah !== undefined && s.tajwid.ghunnah !== null ? `${s.tajwid.ghunnah}` : '-', scoreToPredicate(s.tajwid.ghunnah, 20)],
            ['Hukum Mad', '20', s.tajwid.mad !== undefined && s.tajwid.mad !== null ? `${s.tajwid.mad}` : '-', scoreToPredicate(s.tajwid.mad, 20)],
          ];
        }

        const totalTajwidVal = s.tajwid?.total !== undefined ? s.tajwid.total : (s.nilai_tajwid !== undefined ? s.nilai_tajwid : 0);

        tajwidRows.push([
          { content: 'Total Skor Penilaian Tajwid', styles: { fontStyle: 'bold' as const, fillColor: [241, 245, 249] as [number, number, number] } },
          { content: '100', styles: { fontStyle: 'bold' as const, halign: 'center' as const, fillColor: [241, 245, 249] as [number, number, number] } },
          { content: `${totalTajwidVal}`, styles: { fontStyle: 'bold' as const, halign: 'center' as const, textColor: [30, 58, 138] as [number, number, number], fillColor: [241, 245, 249] as [number, number, number] } },
          { content: scoreToPredicate(totalTajwidVal, 100), styles: { fontStyle: 'bold' as const, halign: 'center' as const, fillColor: [241, 245, 249] as [number, number, number] } }
        ]);

        (doc as any).autoTable({
          head: [tajwidHeaders],
          body: tajwidRows,
          startY: y + 2,
          theme: 'grid',
          headStyles: {
            fillColor: [16, 185, 129], // Emerald green
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            halign: 'center',
            fontSize: 8,
            cellPadding: 2
          },
          bodyStyles: {
            fontSize: 8,
            cellPadding: 2
          },
          columnStyles: {
            0: { cellWidth: 80 },
            1: { halign: 'center', cellWidth: 32 },
            2: { halign: 'center', cellWidth: 34 },
            3: { halign: 'center', cellWidth: 34 }
          },
          margin: { left: margin, right: margin }
        });

        y = (doc as any).lastAutoTable.finalY + 5;
      }

      // ─── 6. CATATAN PENGUJI ──────────────────────────────────────────────
      if (s.catatan) {
        if (y > pageHeight - 55) {
          doc.addPage();
          y = 15;
        }

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8.5);
        doc.setTextColor(30, 58, 138);
        doc.text('Catatan Penguji:', margin, y);
        y += 3.5;

        const boxWidth = pageWidth - (margin * 2);
        const splitNotes = doc.splitTextToSize(`"${s.catatan}"`, boxWidth - 6);
        const boxHeight = (splitNotes.length * 4) + 6;

        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(margin, y, boxWidth, boxHeight, 2, 2, 'FD');

        doc.setFont('helvetica', 'italic');
        doc.setFontSize(8);
        doc.setTextColor(51, 65, 85);
        doc.text(splitNotes, margin + 3, y + 4.5);

        y += boxHeight + 6;
      } else {
        y += 2;
      }

      // ─── 7. PENGESAHAN & TANDA TANGAN ────────────────────────────────────
      if (y > pageHeight - 45) {
        doc.addPage();
        y = 20;
      }

      const sigY = Math.max(y + 2, pageHeight - 42);
      const currentDateStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8.5);
      doc.setTextColor(71, 85, 105);

      // Titimangsa
      doc.text(`Pangkalpinang, ${currentDateStr}`, pageWidth - margin - 30, sigY - 6, { align: 'center' });

      // Left: Guru Halaqah
      doc.text('Mengetahui,', margin + 30, sigY, { align: 'center' });
      doc.text('Guru Halaqah', margin + 30, sigY + 4, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`( ${guruHalaqahName !== '-' ? guruHalaqahName : '...................................................'} )`, margin + 30, sigY + 15, { align: 'center' });

      // Right: Penguji
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text('Penguji Ujian Tahfizh,', pageWidth - margin - 30, sigY + 2, { align: 'center' });

      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`( ${pengujiName} )`, pageWidth - margin - 30, sigY + 15, { align: 'center' });

      // ─── SAVE PDF ────────────────────────────────────────────────────────
      const filename = `Hasil_Ujian_${s.santri_name.replace(/\s+/g, '_')}_Juz_${s.juz}.pdf`;
      doc.save(filename);
      toast({ title: 'Hasil Ujian berhasil di-download', description: filename });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Gagal mencetak lembar hasil', description: e.message, variant: 'destructive' });
    }
  };

  const getFullLembagaName = (lembagaCodeOrKelas?: string) => {
    const code = detectLembagaFromKelas(lembagaCodeOrKelas);
    if (code === 'MTA') return 'Manzhumah Takhoshush Al-Qur\'an At-Tauhid (MTA At-Tauhid)';
    if (code === 'SDITA') return 'SD Islam Tahfizh Al-Qur\'an At-Tauhid (SDITA At-Tauhid)';
    if (code === 'SMPITA') return 'SMP Islam Tahfizh Al-Qur\'an At-Tauhid (SMPITA At-Tauhid)';
    if (code === 'SMAITA') return 'SMA Islam Tahfizh Al-Qur\'an At-Tauhid (SMAITA At-Tauhid)';
    return 'Pondok Pesantren Islamic Centre At-Tauhid';
  };

  // ─── EKSPOR EXCEL REKAP TERGABUNG (1 Baris per Santri, Multi-Juz) ─────────
  const handleExportExcelCombined = () => {
    try {
      const studentMap: Record<string, {
        student: Student | undefined;
        santri_name: string;
        kelas: string;
        lembaga: string;
        guruHalaqah: string;
        sessions: SesiUjian[];
        latestDate: string;
      }> = {};

      filteredSessions.forEach(s => {
        const key = (s.santri_id || s.santri_name || 'unknown').trim().toLowerCase();
        if (!studentMap[key]) {
          const st = students.find(item => item.id === s.santri_id || item.nama.toLowerCase() === (s.santri_name || '').toLowerCase());
          studentMap[key] = {
            student: st,
            santri_name: s.santri_name,
            kelas: st?.kelas || '-',
            lembaga: st?.tingkat || detectLembagaFromKelas(st?.kelas),
            guruHalaqah: st?.guruHalaqah || '-',
            sessions: [],
            latestDate: s.locked_at || s.generated_at || ''
          };
        }
        studentMap[key].sessions.push(s);
      });

      // ── Urutan lembaga resmi ──────────────────────────────────────────────
      const lembagaOrder: Record<string, number> = { MTA: 0, SDITA: 1, SMPITA: 2, SMAITA: 3 };
      const getLembagaRank = (l: string) => lembagaOrder[l] ?? 99;
      const getKelasRank = (k: string) => { const m = k.match(/(\d+)/); return m ? parseInt(m[1]) : 0; };

      // Sort: Lembaga → Guru Halaqah → Kelas (angka) → Huruf kelas → Nama Santri
      const studentList = Object.values(studentMap).sort((a, b) => {
        const la = getLembagaRank(a.lembaga), lb = getLembagaRank(b.lembaga);
        if (la !== lb) return la - lb;
        const gc = a.guruHalaqah.localeCompare(b.guruHalaqah);
        if (gc !== 0) return gc;
        const ka = getKelasRank(a.kelas), kb = getKelasRank(b.kelas);
        if (ka !== kb) return ka - kb;
        const cc = a.kelas.localeCompare(b.kelas);
        if (cc !== 0) return cc;
        return a.santri_name.localeCompare(b.santri_name);
      });
      if (studentList.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      const wb = XLSX.utils.book_new();

      // ── Helper: hitung baris data santri ─────────────────────────────────
      const buildStudentRow = (item: typeof studentList[0], no: number, includeGroupCols: boolean) => {
        const sorted = [...item.sessions].sort((a, b) => (Number(a.juz) || 0) - (Number(b.juz) || 0));
        const total = sorted.length;
        const totalScore = sorted.reduce((sum, s) => sum + getSessionRataRata(s), 0);
        const avg = total > 0 ? parseFloat((totalScore / total).toFixed(1)) : 0;
        const lulusCount = sorted.filter(s => getSessionRataRata(s) >= 75).length;
        const remidiCount = total - lulusCount;
        const juzDetailList = sorted.map(s => {
          const avgSesi = getSessionRataRata(s).toFixed(1);
          const status = getSessionRataRata(s) >= 75 ? 'Lulus' : 'Remidi';
          return `Juz ${s.juz} (${avgSesi} - ${status})`;
        }).join('; ');
        if (includeGroupCols) {
          return {
            'No': no,
            'Nama Santri': item.santri_name,
            'Kelas': item.kelas,
            'Lembaga': item.lembaga,
            'Guru Halaqah': item.guruHalaqah,
            'Total Juz Diuji': total,
            'Daftar Juz & Nilai': juzDetailList,
            'Juz Lulus': lulusCount,
            'Juz Belum Lulus': remidiCount,
            'Rata-rata Gabungan': avg,
            'Predikat': scoreToPredicate(avg, 100),
            'Status Akhir': remidiCount === 0 && total > 0 ? 'Lulus Keseluruhan' : (lulusCount > 0 ? 'Sebagian Lulus' : 'Belum Lulus')
          };
        }
        return {
          'No': no,
          'Nama Santri': item.santri_name,
          'Kelas': item.kelas,
          'Guru Halaqah': item.guruHalaqah,
          'Total Juz': total,
          'Daftar Juz & Nilai': juzDetailList,
          'Juz Lulus': lulusCount,
          'Juz Belum Lulus': remidiCount,
          'Rata-rata': avg,
          'Predikat': scoreToPredicate(avg, 100),
          'Status': remidiCount === 0 && total > 0 ? 'Lulus Keseluruhan' : (lulusCount > 0 ? 'Sebagian Lulus' : 'Belum Lulus')
        };
      };

      // ── Sheet 1: Rekap Semua (dengan baris grup pemisah) ─────────────────
      const allRows: Record<string, any>[] = [];
      let prevLembaga = '', prevGuru = '', prevKelas = '', noCounter = 0;
      const EMPTY_ALL = { 'No': '', 'Nama Santri': '', 'Kelas': '', 'Lembaga': '', 'Guru Halaqah': '', 'Total Juz Diuji': '', 'Daftar Juz & Nilai': '', 'Juz Lulus': '', 'Juz Belum Lulus': '', 'Rata-rata Gabungan': '', 'Predikat': '', 'Status Akhir': '' };

      studentList.forEach(item => {
        if (item.lembaga !== prevLembaga) {
          if (prevLembaga !== '') allRows.push({ ...EMPTY_ALL });
          allRows.push({ ...EMPTY_ALL, 'Nama Santri': `=== LEMBAGA: ${item.lembaga} ===` });
          prevLembaga = item.lembaga;
          prevGuru = '';
          prevKelas = '';
          noCounter = 0;
        }
        if (item.guruHalaqah !== prevGuru) {
          allRows.push({ ...EMPTY_ALL, 'Nama Santri': `  >> Guru Halaqah: ${item.guruHalaqah}` });
          prevGuru = item.guruHalaqah;
          prevKelas = '';
        }
        if (item.kelas !== prevKelas) {
          allRows.push({ ...EMPTY_ALL, 'Nama Santri': `     -- Kelas ${item.kelas}` });
          prevKelas = item.kelas;
        }
        noCounter++;
        allRows.push(buildStudentRow(item, noCounter, true));
      });

      const wsAll = XLSX.utils.json_to_sheet(allRows);
      XLSX.utils.book_append_sheet(wb, wsAll, 'Rekap Semua');

      // ── Sheet per Lembaga ─────────────────────────────────────────────────
      const lembagaGroups: Record<string, typeof studentList> = {};
      studentList.forEach(item => {
        const lb = item.lembaga || 'Lainnya';
        if (!lembagaGroups[lb]) lembagaGroups[lb] = [];
        lembagaGroups[lb].push(item);
      });

      Object.entries(lembagaGroups).forEach(([lbName, lbStudents]) => {
        const lbRows: Record<string, any>[] = [];
        const EMPTY_LB = { 'No': '', 'Nama Santri': '', 'Kelas': '', 'Guru Halaqah': '', 'Total Juz': '', 'Daftar Juz & Nilai': '', 'Juz Lulus': '', 'Juz Belum Lulus': '', 'Rata-rata': '', 'Predikat': '', 'Status': '' };
        let pg = '', pk = '', nc = 0;
        lbStudents.forEach(item => {
          if (item.guruHalaqah !== pg) {
            if (pg !== '') lbRows.push({ ...EMPTY_LB });
            lbRows.push({ ...EMPTY_LB, 'Nama Santri': `>> Guru Halaqah: ${item.guruHalaqah}` });
            pg = item.guruHalaqah;
            pk = '';
          }
          if (item.kelas !== pk) {
            lbRows.push({ ...EMPTY_LB, 'Nama Santri': `  -- Kelas ${item.kelas}` });
            pk = item.kelas;
          }
          nc++;
          lbRows.push(buildStudentRow(item, nc, false));
        });
        const wsLb = XLSX.utils.json_to_sheet(lbRows);
        XLSX.utils.book_append_sheet(wb, wsLb, lbName.substring(0, 31));
      });

      const filename = `Rekap_Tergabung_Ujian_Tahfidz_${new Date().toISOString().split('T')[0]}.xlsx`;
      XLSX.writeFile(wb, filename);
      toast({ title: 'Laporan Rekap Tergabung berhasil diekspor ke Excel', description: filename });
    } catch (error: any) {
      console.error('Error exporting Excel combined:', error);
      toast({ title: 'Gagal mengekspor Excel', description: error.message, variant: 'destructive' });
    }
  };

  // ─── EKSPOR PDF REKAP TERGABUNG (Landscape Multi-Juz Santri) ──────────────
  const handleExportPDFCombined = () => {
    try {
      const studentMap: Record<string, {
        student: Student | undefined;
        santri_name: string;
        kelas: string;
        lembaga: string;
        guruHalaqah: string;
        sessions: SesiUjian[];
      }> = {};

      filteredSessions.forEach(s => {
        const key = (s.santri_id || s.santri_name || 'unknown').trim().toLowerCase();
        if (!studentMap[key]) {
          const st = students.find(item => item.id === s.santri_id || item.nama.toLowerCase() === (s.santri_name || '').toLowerCase());
          studentMap[key] = {
            student: st,
            santri_name: s.santri_name,
            kelas: st?.kelas || '-',
            lembaga: st?.tingkat || detectLembagaFromKelas(st?.kelas),
            guruHalaqah: st?.guruHalaqah || '-',
            sessions: []
          };
        }
        studentMap[key].sessions.push(s);
      });

      // ── Urutan lembaga resmi ──────────────────────────────────────────────
      const lembagaOrderPDF: Record<string, number> = { MTA: 0, SDITA: 1, SMPITA: 2, SMAITA: 3 };
      const getLembagaRankPDF = (l: string) => lembagaOrderPDF[l] ?? 99;
      const getKelasRankPDF = (k: string) => { const m = k.match(/(\d+)/); return m ? parseInt(m[1]) : 0; };

      // Sort: Lembaga → Guru Halaqah → Kelas → Nama Santri
      const studentList = Object.values(studentMap).sort((a, b) => {
        const la = getLembagaRankPDF(a.lembaga), lb = getLembagaRankPDF(b.lembaga);
        if (la !== lb) return la - lb;
        const gc = a.guruHalaqah.localeCompare(b.guruHalaqah);
        if (gc !== 0) return gc;
        const ka = getKelasRankPDF(a.kelas), kb = getKelasRankPDF(b.kelas);
        if (ka !== kb) return ka - kb;
        const cc = a.kelas.localeCompare(b.kelas);
        if (cc !== 0) return cc;
        return a.santri_name.localeCompare(b.santri_name);
      });

      if (studentList.length === 0) {
        toast({ title: 'Tidak ada data untuk diekspor', variant: 'destructive' });
        return;
      }

      const doc = new jsPDF('landscape', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const margin = 15;
      let currentY = margin;

      // Title header
      doc.setFontSize(15);
      doc.setTextColor(30, 58, 138); // Deep Navy
      doc.setFont('helvetica', 'bold');
      doc.text('REKAPITULASI TERPADU HASIL UJIAN TAHFIDZ AL-QUR\'AN', pageWidth / 2, currentY, { align: 'center' });

      currentY += 6;
      doc.setFontSize(11);
      doc.setTextColor(51, 65, 85);
      doc.text('PONDOK PESANTREN ISLAMIC CENTRE AT-TAUHID', pageWidth / 2, currentY, { align: 'center' });

      currentY += 5;
      doc.setFontSize(8.5);
      doc.setTextColor(100, 116, 139);
      doc.setFont('helvetica', 'normal');
      const currentDateStr = new Date().toLocaleDateString('id-ID', {
        weekday: 'long',
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      }).replace('Minggu', 'Ahad');
      doc.text(`Tanggal Cetak: ${currentDateStr} | Urutan: Lembaga → Guru Halaqah → Kelas`, pageWidth / 2, currentY, { align: 'center' });

      currentY += 8;

      // ── Bangun body data dengan baris header grup (colSpan full-width) ──────
      // Gunakan cell object dengan colSpan=11 agar teks grup span seluruh lebar
      // Hindari Unicode: ▶ ┣ ┗ tidak terbaca di font Helvetica jsPDF
      const NUM_COLS = 11;

      const headers = ['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Juz Diuji', 'Rincian Capaian Juz & Nilai', 'Juz Lulus', 'Rata-rata', 'Predikat', 'Status'];
      const bodyData: any[][] = [];

      let prevLembagaPDF = '', prevGuruPDF = '', prevKelasPDF = '', noCounterPDF = 0;

      // Helper: buat baris header grup dengan colSpan penuh
      const makeGroupRow = (label: string, fillColor: number[], textColor: number[], fontSize: number): any[] => {
        return [
          {
            content: label,
            colSpan: NUM_COLS,
            styles: {
              fillColor,
              textColor,
              fontStyle: 'bold' as const,
              fontSize,
              halign: 'left' as const,
              cellPadding: { top: 2.5, bottom: 2.5, left: 4, right: 4 },
            }
          }
        ];
      };

      studentList.forEach(item => {
        if (item.lembaga !== prevLembagaPDF) {
          // Header LEMBAGA — navy bold
          bodyData.push(makeGroupRow(
            `[ LEMBAGA: ${item.lembaga} ]`,
            [30, 58, 138], [255, 255, 255], 8.5
          ));
          prevLembagaPDF = item.lembaga;
          prevGuruPDF = '';
          prevKelasPDF = '';
          noCounterPDF = 0;
        }
        if (item.guruHalaqah !== prevGuruPDF) {
          // Header GURU — biru muda
          bodyData.push(makeGroupRow(
            `  >> Guru Halaqah: ${item.guruHalaqah}`,
            [219, 234, 254], [30, 64, 175], 7.5
          ));
          prevGuruPDF = item.guruHalaqah;
          prevKelasPDF = '';
        }
        if (item.kelas !== prevKelasPDF) {
          // Header KELAS — abu sangat muda
          bodyData.push(makeGroupRow(
            `      -- Kelas ${item.kelas}`,
            [241, 245, 249], [71, 85, 105], 7
          ));
          prevKelasPDF = item.kelas;
        }

        const sorted = [...item.sessions].sort((a, b) => (Number(a.juz) || 0) - (Number(b.juz) || 0));
        const total = sorted.length;
        const totalScore = sorted.reduce((sum, s) => sum + getSessionRataRata(s), 0);
        const avg = total > 0 ? parseFloat((totalScore / total).toFixed(1)) : 0;
        const lulusCount = sorted.filter(s => getSessionRataRata(s) >= 75).length;
        const remidiCount = total - lulusCount;
        const juzListStr = sorted.map(s => `Juz ${s.juz}`).join(', ');
        const detailScores = sorted.map(s => `Juz ${s.juz}: ${formatScore(getSessionRataRata(s))}${getSessionRataRata(s) < 75 ? ' (R)' : ''}`).join(' | ');
        noCounterPDF++;
        bodyData.push([
          noCounterPDF,
          item.santri_name,
          item.kelas,
          item.lembaga,
          item.guruHalaqah,
          juzListStr,
          detailScores,
          `${lulusCount}/${total}`,
          formatScore(avg),
          scoreToPredicate(avg, 100),
          remidiCount === 0 && total > 0 ? 'Lulus' : (lulusCount > 0 ? 'Sebagian' : 'Remidi')
        ]);
      });

      (doc as any).autoTable({
        head: [headers],
        body: bodyData,
        startY: currentY,
        styles: {
          fontSize: 7.5,
          cellPadding: 2,
        },
        headStyles: {
          fillColor: [30, 58, 138],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center'
        },
        bodyStyles: {
          halign: 'center'
        },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { halign: 'left', cellWidth: 38 },
          4: { halign: 'left', cellWidth: 30 },
          6: { halign: 'left', cellWidth: 52 }
        },
        didParseCell: (data: any) => {
          // Warnai status Lulus / Remidi di kolom terakhir data santri
          if (data.section === 'body' && data.column.index === 10 && data.row.cells[0]?.raw !== undefined) {
            const statusVal = String(data.cell.raw || '');
            if (statusVal === 'Lulus') {
              data.cell.styles.textColor = [22, 163, 74];
              data.cell.styles.fontStyle = 'bold';
            } else if (statusVal === 'Remidi') {
              data.cell.styles.textColor = [220, 38, 38];
              data.cell.styles.fontStyle = 'bold';
            }
          }
        }
      });

      const filename = `Rekap_Terpadu_Ujian_Tahfidz_${new Date().toISOString().split('T')[0]}.pdf`;
      doc.save(filename);
      toast({ title: 'Laporan PDF Rekap Terpadu berhasil di-download', description: filename });
    } catch (error: any) {
      console.error('Error exporting combined PDF:', error);
      toast({ title: 'Gagal mengekspor PDF Rekap Terpadu', description: error.message, variant: 'destructive' });
    }
  };


  // ─── RAPOR HASIL UJIAN TERPADU MULTI-JUZ PER SANTRI (1 LEMBAR RESMI) ──────
  const handleExportCombinedStudentPDF = (target: any, explicitSessions?: SesiUjian[], explicitTypeLabel?: string) => {
    try {
      const santriId = target.santri_id || target.id;
      const santriName = target.santri_name || target.nama;

      if (!santriName) {
        toast({ title: 'Data santri tidak valid', variant: 'destructive' });
        return;
      }

      // Cari data santri dari database
      const student = students.find(st => (santriId && st.id === santriId) || (st.nama && st.nama.toLowerCase() === santriName.toLowerCase())) || target.student;
      
      // Ambil sesi ujian santri berdasarkan target, explicit sessions, atau filter aktif
      let rawStudentSessions: SesiUjian[] = [];
      if (explicitSessions && explicitSessions.length > 0) {
        rawStudentSessions = [...explicitSessions];
      } else if (target.sessions && Array.isArray(target.sessions) && target.sessions.length > 0) {
        rawStudentSessions = [...target.sessions];
      } else {
        rawStudentSessions = sessions.filter(s => {
          const isMatch = (santriId && s.santri_id === santriId) || (s.santri_name && s.santri_name.toLowerCase() === santriName.toLowerCase());
          if (!isMatch) return false;
          if (filterTipeUjian !== 'all') {
            const currentTipe = (s.tipe_ujian || 'Pekanan').toLowerCase();
            const fullLabel = s.marhalah ? `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})`.toLowerCase() : currentTipe;
            const fTipe = filterTipeUjian.toLowerCase();
            return fullLabel === fTipe || currentTipe === fTipe || (fTipe.includes('marhalah') && (currentTipe.includes('marhalah') || !!s.marhalah));
          }
          return true;
        });
      }

      const studentSessions = rawStudentSessions.sort((a, b) => {
        const jA = Number(a.juz) || 0;
        const jB = Number(b.juz) || 0;
        if (jA !== jB) return jA - jB;
        return new Date(a.locked_at || a.generated_at).getTime() - new Date(b.locked_at || b.generated_at).getTime();
      });

      if (studentSessions.length === 0) {
        toast({ title: 'Riwayat ujian tidak ditemukan', description: 'Tidak ada riwayat ujian untuk santri ini pada filter yang dipilih.', variant: 'destructive' });
        return;
      }

      // Tentukan label jenis ujian untuk judul rapor
      let reportSubtitle = '';
      if (explicitTypeLabel) {
        reportSubtitle = explicitTypeLabel.toUpperCase();
      } else {
        const distinctTypes = Array.from(new Set(studentSessions.map(s => s.marhalah ? `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})` : (s.tipe_ujian || 'Ujian'))));
        if (distinctTypes.length === 1) {
          reportSubtitle = distinctTypes[0].toUpperCase();
        } else if (filterTipeUjian !== 'all') {
          reportSubtitle = filterTipeUjian.toUpperCase();
        }
      }

      const doc = new jsPDF('portrait', 'mm', 'a4');
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const margin = 14;
      let y = 13;

      const studentKelas = student?.kelas || target.kelas || '-';
      const studentTingkat = student?.tingkat || target.tingkat || detectLembagaFromKelas(studentKelas);
      const lembagaFull = getFullLembagaName(studentKelas || studentTingkat);
      const guruHalaqahName = student?.guruHalaqah || target.guruHalaqah || '-';

      // ─── 1. KOP SURAT / HEADER ───────────────────────────────────────────
      const subUpper = (reportSubtitle || '').toUpperCase();
      const isSemesterType = subUpper.includes('PTS') || subUpper.includes('PAS') || subUpper.includes('SEMESTER');

      let mainHeaderTitle = 'LEMBAR HASIL UJIAN TAHFIDZ AL-QUR\'AN';
      if (isSemesterType) {
        mainHeaderTitle = 'RAPOR HASIL UJIAN TAHFIDZ AL-QUR\'AN';
      } else if (subUpper.includes('PEKANAN')) {
        mainHeaderTitle = 'LEMBAR HASIL UJIAN PEKANAN TAHFIDZ';
      } else if (subUpper.includes('MARHALAH')) {
        mainHeaderTitle = 'LEMBAR HASIL UJIAN MARHALAH TAHFIDZ';
      } else if (subUpper.includes('KENAIKAN')) {
        mainHeaderTitle = 'LEMBAR HASIL UJIAN KENAIKAN JUZ TAHFIDZ';
      }

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(13);
      doc.setTextColor(30, 58, 138); // Deep Navy
      doc.text(mainHeaderTitle, pageWidth / 2, y, { align: 'center' });

      if (reportSubtitle) {
        y += 4.5;
        doc.setFontSize(9.5);
        doc.setTextColor(180, 83, 9); // Warm Gold/Amber
        doc.text(reportSubtitle, pageWidth / 2, y, { align: 'center' });
      }

      y += 5;
      doc.setFontSize(10);
      doc.setTextColor(51, 65, 85);
      doc.text(lembagaFull.toUpperCase(), pageWidth / 2, y, { align: 'center' });

      y += 4.5;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text('Pondok Pesantren Islamic Centre At-Tauhid • Pangkalpinang, Bangka Belitung', pageWidth / 2, y, { align: 'center' });

      y += 3.5;
      // Decorative Double Lines
      doc.setDrawColor(30, 58, 138);
      doc.setLineWidth(0.8);
      doc.line(margin, y, pageWidth - margin, y);

      doc.setDrawColor(201, 168, 76); // Gold Accent
      doc.setLineWidth(0.4);
      doc.line(margin, y + 1.2, pageWidth - margin, y + 1.2);

      y += 5.5;

      // ─── 2. INFORMASI SANTRI ─────────────────────────────────────────────
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('I. IDENTITAS SANTRI', margin, y);

      const infoRows = [
        [
          { content: 'Nama Santri', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${santriName}`, styles: { fontStyle: 'bold' as const, textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'Guru Halaqah', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${guruHalaqahName}`, styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ],
        [
          { content: 'Kelas / Lembaga', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${studentKelas} (${studentTingkat})`, styles: { textColor: [15, 23, 42] as [number, number, number] } },
          { content: 'NIS / NISN', styles: { fontStyle: 'bold' as const, textColor: [71, 85, 105] as [number, number, number] } },
          { content: `:  ${student?.nisn || '-'}`, styles: { textColor: [15, 23, 42] as [number, number, number] } }
        ]
      ];

      (doc as any).autoTable({
        body: infoRows,
        startY: y + 2,
        theme: 'plain',
        styles: {
          fontSize: 8.5,
          cellPadding: { top: 1.2, bottom: 1.2, left: 2, right: 2 }
        },
        columnStyles: {
          0: { cellWidth: 28 },
          1: { cellWidth: 62 },
          2: { cellWidth: 28 },
          3: { cellWidth: 64 }
        },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 4;

      // ─── 3. RINGKASAN CAPAIAN (CARDS) ────────────────────────────────────
      const totalUjian = studentSessions.length;
      const totalScore = studentSessions.reduce((sum, s) => sum + getSessionRataRata(s), 0);
      const overallAvg = totalUjian > 0 ? parseFloat((totalScore / totalUjian).toFixed(2)) : 0;
      const lulusCount = studentSessions.filter(s => getSessionRataRata(s) >= 75).length;
      const isOverallPass = overallAvg >= 75;
      const isAllPass = lulusCount === totalUjian && totalUjian > 0;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('II. REKAPITULASI CAPAIAN UJIAN TAHFIDZ', margin, y);

      y += 2.5;
      const cardWidth = (pageWidth - (margin * 2) - 9) / 4;
      const cards = [
        { label: 'TOTAL JUZ DIUJI', val: `${totalUjian} Juz`, color: [30, 58, 138] },
        { label: 'STATUS KELULUSAN', val: `${lulusCount}/${totalUjian} Lulus`, color: isOverallPass ? [16, 185, 129] : [239, 68, 68] },
        { label: 'RATA-RATA GABUNGAN', val: formatScore(overallAvg), color: [30, 58, 138] },
        { label: 'PREDIKAT AKHIR', val: scoreToPredicate(overallAvg, 100), color: [201, 168, 76] }
      ];

      cards.forEach((c, idx) => {
        const cx = margin + (idx * (cardWidth + 3));
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(cx, y, cardWidth, 14, 2, 2, 'FD');

        doc.setFont('helvetica', 'normal');
        doc.setFontSize(6.5);
        doc.setTextColor(100, 116, 139);
        doc.text(c.label, cx + (cardWidth / 2), y + 4.5, { align: 'center' });

        doc.setFont('helvetica', 'bold');
        doc.setFontSize(10.5);
        doc.setTextColor(c.color[0], c.color[1], c.color[2]);
        doc.text(c.val, cx + (cardWidth / 2), y + 10.5, { align: 'center' });
      });

      y += 18;

      // ─── 4. TABEL DETAIL SEMUA SESI UJIAN (MULTI-JUZ) ────────────────────
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9);
      doc.setTextColor(30, 58, 138);
      doc.text('III. RINCIAN NILAI SETIAP JUZ', margin, y);

      const tableHeaders = ['No', 'Tanggal', 'Materi / Surat & Juz', 'Jenis Ujian', 'Hafalan', 'Tajwid', 'Nilai Akhir', 'Predikat', 'Penguji', 'Status'];
      const tableRows = studentSessions.map((s, idx) => {
        const hafalanVal = getSessionHafalanScore(s);
        const tajwidVal = getSessionTajwidScore(s) !== null ? getSessionTajwidScore(s) : '-';
        const avgScore = getSessionRataRata(s);
        const isPass = avgScore >= 75;

        // Tentukan Nama Materi (Surat / Juz)
        let materiText = s.materi_display || (Array.isArray(s.surah_names) && s.surah_names.length > 0 ? s.surah_names.join(', ') : '');
        if (!materiText) {
          if (Array.isArray(s.soal) && s.soal.length > 0 && s.soal[0].nama_surah) {
            materiText = `QS. ${s.soal[0].nama_surah}`;
          } else {
            materiText = `Juz ${s.juz}`;
          }
        }

        // Tentukan Jenis Ujian (PAS 1, PAS 2, PAT, PTS, Marhalah, Tasmi', Pekanan, dll)
        const rawTipe = (s.tipe_ujian || '').toLowerCase();
        const isBacaFull = s.isBacaFull || (Array.isArray(s.soal) && s.soal.length === 1 && s.soal[0].tipe === 'Baca Full');
        const isHafalanBaru = rawTipe.includes('baru') || rawTipe.includes('ziyadah') || isBacaFull;
        const isHafalanLama = rawTipe.includes('lama') || rawTipe.includes('murojaah');

        let jenisUjianText = s.marhalah 
          ? (s.marhalah.toLowerCase().includes('marhalah') ? s.marhalah : `Marhalah ${s.marhalah}`)
          : (s.tipe_ujian || 'Pekanan');

        // Hanya terapkan label Pekanan jika tipe ujiannya memang Ujian Pekanan
        if (rawTipe.includes('pekanan') || (!s.marhalah && !s.tipe_ujian)) {
          if (isHafalanBaru) {
            jenisUjianText = 'Hafalan Baru';
          } else if (isHafalanLama) {
            jenisUjianText = 'Hafalan Lama';
          } else {
            jenisUjianText = 'Hafalan Lama';
          }
        }

        return [
          idx + 1,
          formatDate(s.locked_at || s.generated_at),
          materiText,
          jenisUjianText,
          hafalanVal,
          tajwidVal,
          { content: formatScore(avgScore), styles: { fontStyle: 'bold' as const, textColor: isPass ? [16, 185, 129] : [239, 68, 68] } },
          scoreToPredicate(avgScore, 100),
          getExaminerName(s, student),
          { content: isPass ? 'LULUS' : 'REMIDI', styles: { fontStyle: 'bold' as const, textColor: isPass ? [16, 185, 129] : [239, 68, 68] } }
        ];
      });

      // Status kelulusan untuk baris akumulatif
      let overallStatusLabel = 'LULUS';
      let overallStatusColor = [16, 185, 129] as [number, number, number];
      if (!isOverallPass) {
        overallStatusLabel = 'REMIDI';
        overallStatusColor = [239, 68, 68];
      } else if (!isAllPass) {
        overallStatusLabel = `LULUS (${lulusCount}/${totalUjian})`;
        overallStatusColor = [16, 185, 129];
      }

      // Add summary row at the end
      tableRows.push([
        { content: 'RATA-RATA AKUMULATIF KESELURUHAN', colSpan: 6, styles: { fontStyle: 'bold' as const, halign: 'right' as const, fillColor: [241, 245, 249] as [number, number, number] } },
        { content: formatScore(overallAvg), styles: { fontStyle: 'bold' as const, halign: 'center' as const, textColor: [30, 58, 138] as [number, number, number], fillColor: [241, 245, 249] as [number, number, number] } },
        { content: scoreToPredicate(overallAvg, 100), styles: { fontStyle: 'bold' as const, halign: 'center' as const, fillColor: [241, 245, 249] as [number, number, number] } },
        { content: '-', styles: { halign: 'center' as const, fillColor: [241, 245, 249] as [number, number, number] } },
        { content: overallStatusLabel, styles: { fontStyle: 'bold' as const, halign: 'center' as const, textColor: overallStatusColor, fillColor: [241, 245, 249] as [number, number, number] } }
      ] as any);

      (doc as any).autoTable({
        head: [tableHeaders],
        body: tableRows,
        startY: y + 2,
        theme: 'grid',
        headStyles: {
          fillColor: [30, 58, 138],
          textColor: [255, 255, 255],
          fontStyle: 'bold',
          halign: 'center',
          fontSize: 8,
          cellPadding: 2.2
        },
        bodyStyles: {
          fontSize: 7.8,
          cellPadding: 2.2,
          halign: 'center'
        },
        columnStyles: {
          0: { cellWidth: 8 },
          1: { cellWidth: 24 },
          2: { cellWidth: 28, fontStyle: 'bold' },
          3: { cellWidth: 24 },
          4: { cellWidth: 12 },
          5: { cellWidth: 12 },
          6: { cellWidth: 16 },
          7: { cellWidth: 14 },
          8: { cellWidth: 24, halign: 'left' },
          9: { cellWidth: 18 }
        },
        margin: { left: margin, right: margin }
      });

      y = (doc as any).lastAutoTable.finalY + 6;

      // ─── 5. KRITERIA & PREDIKAT KELULUSAN (MODERN BADGE BOXES) ───────────
      if (y > pageHeight - 55) {
        doc.addPage();
        y = 15;
      }

      const kriteriaBoxWidth = pageWidth - (margin * 2);
      const kriteriaBoxHeight = 15.5;
      
      // Outer subtle card
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.setLineWidth(0.3);
      doc.roundedRect(margin, y, kriteriaBoxWidth, kriteriaBoxHeight, 2, 2, 'FD');

      // Title
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(7);
      doc.setTextColor(30, 58, 138);
      doc.text('KRITERIA & PREDIKAT KELULUSAN TAHFIDZ:', margin + 4, y + 4.2);

      // 4 Modern Badges
      const badgeWidth = (kriteriaBoxWidth - 8 - 9) / 4; // 4 badges with 3mm gap
      const badgeY = y + 5.5;
      const badgeHeight = 8.5;

      const predikatBadges = [
        {
          code: 'A • MUMTAZ',
          range: 'Nilai 91 - 96 (Sangat Baik)',
          bg: [236, 253, 245], // emerald-50
          border: [167, 243, 208], // emerald-200
          text: [5, 150, 105] // emerald-600
        },
        {
          code: 'B • JAYYID JIDDAN',
          range: 'Nilai 86 - 90 (Baik)',
          bg: [239, 246, 255], // blue-50
          border: [191, 219, 254], // blue-200
          text: [37, 99, 235] // blue-600
        },
        {
          code: 'C • JAYYID',
          range: 'Nilai 75 - 85 (Cukup)',
          bg: [254, 243, 199], // amber-50
          border: [253, 230, 138], // amber-200
          text: [180, 83, 9] // amber-700
        },
        {
          code: 'REMIDI',
          range: 'Nilai < 75 (Perlu Mengulang)',
          bg: [254, 242, 242], // red-50
          border: [254, 202, 202], // red-200
          text: [220, 38, 38] // red-600
        }
      ];

      predikatBadges.forEach((b, bIdx) => {
        const bx = margin + 4 + (bIdx * (badgeWidth + 3));
        
        doc.setFillColor(b.bg[0], b.bg[1], b.bg[2]);
        doc.setDrawColor(b.border[0], b.border[1], b.border[2]);
        doc.setLineWidth(0.3);
        doc.roundedRect(bx, badgeY, badgeWidth, badgeHeight, 1.5, 1.5, 'FD');

        // Predicate Code
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(6.8);
        doc.setTextColor(b.text[0], b.text[1], b.text[2]);
        doc.text(b.code, bx + (badgeWidth / 2), badgeY + 3.2, { align: 'center' });

        // Score Range
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(5.8);
        doc.setTextColor(71, 85, 105);
        doc.text(b.range, bx + (badgeWidth / 2), badgeY + 6.6, { align: 'center' });
      });

      y += kriteriaBoxHeight + 5;

      // ─── 6. PENGESAHAN & TANDA TANGAN ────────────────────────────────────
      if (y > pageHeight - 45) {
        doc.addPage();
        y = 15;
      }

      const sigY = Math.max(y + 2, pageHeight - 38);
      const currentDateStr = new Date().toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(8);
      doc.setTextColor(71, 85, 105);

      // Titimangsa
      doc.text(`Pangkalpinang, ${currentDateStr}`, pageWidth - margin - 25, sigY - 6, { align: 'center' });

      // Left: Guru Halaqah
      doc.text('Guru Halaqah Pembimbing,', margin + 25, sigY, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text(`( ${guruHalaqahName !== '-' ? guruHalaqahName : '...................................................'} )`, margin + 25, sigY + 14, { align: 'center' });

      // Center: Penguji Tahfizh
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text('Koordinator / Penguji Tahfizh,', pageWidth / 2, sigY, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('( ................................................... )', pageWidth / 2, sigY + 14, { align: 'center' });

      // Right: Kepala Lembaga
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(71, 85, 105);
      doc.text('Mengetahui,\nKepala Lembaga', pageWidth - margin - 25, sigY - 1, { align: 'center' });
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 23, 42);
      doc.text('( ................................................... )', pageWidth - margin - 25, sigY + 14, { align: 'center' });

      // ─── SAVE PDF ────────────────────────────────────────────────────────
      const cleanName = santriName.replace(/\s+/g, '_');
      const prefix = isSemesterType ? 'Rapor_Tahfidz' : 'Hasil_Ujian';
      const filename = reportSubtitle 
        ? `${prefix}_${cleanName}_${reportSubtitle.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`
        : `${prefix}_${cleanName}_Tergabung.pdf`;
      doc.save(filename);
      toast({ title: `${isSemesterType ? 'Rapor Tahfidz' : 'Lembar Hasil Ujian'} berhasil di-download`, description: filename });
    } catch (e: any) {
      console.error(e);
      toast({ title: 'Gagal mencetak rapor gabungan', description: e.message, variant: 'destructive' });
    }
  };



  // Single card delete handler (Admin & Super Admin)
  const handleDeleteGroup = async (group: any) => {
    if (!isAdmin) {
      toast({ title: 'Hanya Admin & Super Admin yang dapat menghapus data ujian', variant: 'destructive' });
      return;
    }

    const okHapus = await confirm({
      title: `Hapus Hasil Ujian ${group.santri_name}?`,
      description: `Sesi Ujian: ${group.sessions.length} data. Tanggal: ${formatShortDate(group.dateKey)}. Data ujian ini akan dihapus secara permanen.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });

    if (!okHapus) return;

    try {
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
      await Promise.all(
        group.sessions.map((s: SesiUjian) =>
          fetch(`${API_BASE}/api/sesi-ujian/${s.id}`, { method: 'DELETE' })
        )
      );
      setSessions(prev => prev.filter(s => !group.sessions.some((gs: SesiUjian) => gs.id === s.id)));
      toast({ title: `Hasil Ujian ${group.santri_name} berhasil dihapus` });
    } catch (err: any) {
      console.error('Error deleting group:', err);
      toast({ title: 'Gagal menghapus data', description: err.message, variant: 'destructive' });
    }
  };

  // Bulk delete selected groups
  const handleDeleteSelectedGroups = async () => {
    const selectedKeys = Object.keys(selectedSantri).filter(k => selectedSantri[k]);
    if (selectedKeys.length === 0) return;

    const okHapusTerpilih = await confirm({
      title: `Hapus ${selectedKeys.length} kartu hasil ujian terpilih?`,
      description: 'Data yang dihapus tidak dapat dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });

    if (!okHapusTerpilih) return;

    try {
      const allSessionsToDelete: string[] = [];
      groupedList.forEach(group => {
        if (selectedSantri[group.groupKey]) {
          group.sessions.forEach(s => allSessionsToDelete.push(s.id));
        }
      });

      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
      await Promise.all(
        allSessionsToDelete.map(id =>
          fetch(`${API_BASE}/api/sesi-ujian/${id}`, { method: 'DELETE' })
        )
      );
      setSessions(prev => prev.filter(s => !allSessionsToDelete.includes(s.id)));
      setSelectedSantri({});
      toast({ title: `${selectedKeys.length} kartu hasil ujian berhasil dihapus` });
    } catch (err: any) {
      console.error('Error bulk deleting groups:', err);
      toast({ title: 'Gagal menghapus data terpilih', description: err.message, variant: 'destructive' });
    }
  };

  // Bulk delete (Admin only)
  const handleBulkDelete = async (sessionIds: string[]) => {
    if (!isAdmin) {
      toast({ title: 'Hanya admin yang dapat menghapus hasil ujian', variant: 'destructive' });
      return;
    }

    const okHapusMassal = await confirm({
      title: `Hapus ${sessionIds.length} Hasil Ujian?`,
      description: 'Data yang dihapus tidak dapat dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });

    if (!okHapusMassal) return;

    try {
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
      await Promise.all(
        sessionIds.map(id =>
          fetch(`${API_BASE}/api/sesi-ujian/${id}`, { method: 'DELETE' })
        )
      );
      setSessions(prev => prev.filter(s => !sessionIds.includes(s.id)));
      toast({ title: `${sessionIds.length} hasil ujian berhasil dihapus` });
    } catch (error) {
      console.error('Error bulk deleting sessions:', error);
      toast({ title: 'Gagal menghapus hasil ujian', description: 'Silakan coba lagi.', variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div style={{ 
        minHeight: 'calc(100vh - 56px)', 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center',
        background: C.bg 
      }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ 
            width: 48, 
            height: 48, 
            border: `4px solid ${C.gold}33`, 
            borderTop: `4px solid ${C.gold}`, 
            borderRadius: '50%', 
            animation: 'spin 1s linear infinite',
            margin: '0 auto 16px'
          }} />
          <p style={{ color: C.muted, fontSize: 14 }}>Memuat data hasil ujian...</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>
        {`
          @keyframes spin {
            to { transform: rotate(360deg); }
          }
          @keyframes fadeIn {
            from { opacity: 0; transform: translateY(10px); }
            to { opacity: 1; transform: translateY(0); }
          }
        `}
      </style>
      
      <div className="-m-4 md:-m-6" style={{ 
        minHeight: 'calc(100vh - 56px)', 
        background: C.bg, 
        padding: '24px',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
      }}>
        {/* Compact Topbar Header Card */}
        <div style={{ 
          background: C.card,
          borderRadius: 16,
          padding: '14px 20px',
          marginBottom: 20,
          border: `1px solid ${C.cardB}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 16,
          boxShadow: isDarkMode ? '0 4px 20px rgba(0, 0, 0, 0.25)' : '0 4px 20px rgba(15, 23, 42, 0.06)'
        }}>
          {/* Left: Title & Subtitle */}
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <h1 style={{ 
              margin: 0, 
              fontSize: 18, 
              fontWeight: 700, 
              color: C.text,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}>
              📊 Hasil Ujian Tahfizh
            </h1>
            <span style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
              History & Rekap Nilai Ujian Santri
            </span>
          </div>

          {/* Middle: Compact Stats Pills (results.html style) */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <div style={{
              background: isDarkMode ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
              border: `1px solid ${C.cardB}`,
              borderRadius: 8,
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{stats.total}</span>
              <span style={{ fontSize: 9, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Ujian</span>
            </div>
            
            <div style={{
              background: isDarkMode ? 'rgba(34, 197, 94, 0.08)' : 'rgba(34, 197, 94, 0.12)',
              border: '1px solid rgba(34, 197, 94, 0.2)',
              borderRadius: 8,
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#22c55e' }}>{stats.lulus}</span>
              <span style={{ fontSize: 9, fontWeight: 600, color: 'rgba(34, 197, 94, 0.7)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Lulus</span>
            </div>

            <div style={{
              background: isDarkMode ? 'rgba(239, 68, 68, 0.08)' : 'rgba(239, 68, 68, 0.12)',
              border: '1px solid rgba(239, 68, 68, 0.2)',
              borderRadius: 8,
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#ef4444' }}>{stats.tidakLulus}</span>
              <span style={{ fontSize: 9, fontWeight: 600, color: 'rgba(239, 68, 68, 0.7)', textTransform: 'uppercase', letterSpacing: 0.5 }}>Gagal</span>
            </div>

            <div style={{
              background: isDarkMode ? 'rgba(255, 255, 255, 0.03)' : 'rgba(0, 0, 0, 0.02)',
              border: `1px solid ${C.cardB}`,
              borderRadius: 8,
              padding: '6px 12px',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: C.gold }}>{stats.rataRata.toFixed(1)}</span>
              <span style={{ fontSize: 9, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Rerata</span>
            </div>
          </div>

          {/* Right: Compact Action Buttons */}
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>


            {isAdmin && (
              <>
                <button
                  onClick={handleRestoreCancelledSessions}
                  title="Pulihkan sesi ujian yang pernah dinilai namun tersembunyi/dibatalkan"
                  style={{
                    background: isDarkMode ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)',
                    border: `1px solid ${isDarkMode ? 'rgba(16, 185, 129, 0.3)' : 'rgba(16, 185, 129, 0.2)'}`,
                    borderRadius: 8,
                    padding: '8px 14px',
                    color: isDarkMode ? '#34D399' : '#059669',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s',
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(16, 185, 129, 0.25)' : 'rgba(16, 185, 129, 0.18)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(16, 185, 129, 0.15)' : 'rgba(16, 185, 129, 0.1)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  🔄 Pulihkan Sesi
                </button>
                <button
                  onClick={() => navigate('/arsip-ujian')}
                  style={{
                    background: isDarkMode ? 'rgba(239, 68, 68, 0.15)' : 'rgba(220, 38, 38, 0.1)',
                    border: `1px solid ${isDarkMode ? 'rgba(239, 68, 68, 0.3)' : 'rgba(220, 38, 38, 0.2)'}`,
                    borderRadius: 8,
                    padding: '8px 16px',
                    color: isDarkMode ? '#F87171' : '#DC2626',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(239, 68, 68, 0.25)' : 'rgba(220, 38, 38, 0.18)';
                    e.currentTarget.style.transform = 'translateY(-1px)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(239, 68, 68, 0.15)' : 'rgba(220, 38, 38, 0.1)';
                    e.currentTarget.style.transform = 'translateY(0)';
                  }}
                >
                  🗄️ Arsip
                </button>
              </>
            )}
            
            {/* Unified Export Dropdown */}
            <div style={{ position: 'relative', display: 'inline-block' }}>
              <button
                onClick={() => setShowExportDropdown(!showExportDropdown)}
                style={{
                  background: isDarkMode ? 'rgba(99, 102, 241, 0.15)' : 'rgba(79, 70, 229, 0.1)',
                  border: `1px solid ${isDarkMode ? 'rgba(99, 102, 241, 0.3)' : 'rgba(79, 70, 229, 0.2)'}`,
                  borderRadius: 8,
                  padding: '8px 16px',
                  color: isDarkMode ? '#818CF8' : '#4F46E5',
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6
                }}
                onMouseEnter={(e) => {
                  e.currentTarget.style.background = isDarkMode ? 'rgba(99, 102, 241, 0.25)' : 'rgba(79, 70, 229, 0.18)';
                  e.currentTarget.style.transform = 'translateY(-1px)';
                }}
                onMouseLeave={(e) => {
                  e.currentTarget.style.background = isDarkMode ? 'rgba(99, 102, 241, 0.15)' : 'rgba(79, 70, 229, 0.1)';
                  e.currentTarget.style.transform = 'translateY(0)';
                }}
              >
                📥 Ekspor <span style={{ fontSize: 9, transition: 'transform 0.2s', display: 'inline-block', transform: showExportDropdown ? 'rotate(180deg)' : 'none' }}>▼</span>
              </button>

              {showExportDropdown && (
                <>
                  <div 
                    onClick={() => setShowExportDropdown(false)}
                    style={{
                      position: 'fixed',
                      top: 0,
                      left: 0,
                      right: 0,
                      bottom: 0,
                      zIndex: 999
                    }}
                  />
                  <div style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    right: 0,
                    background: C.card,
                    border: `1px solid ${C.cardB}`,
                    borderRadius: 8,
                    padding: 4,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 2,
                    minWidth: 180,
                    boxShadow: isDarkMode ? '0 8px 24px rgba(0,0,0,0.4)' : '0 8px 24px rgba(0,0,0,0.08)',
                    zIndex: 1000,
                    animation: 'fadeIn 0.15s ease-out'
                  }}>
                    <div style={{ padding: '4px 8px', fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Rekap Tergabung (Multi-Juz)
                    </div>
                    <button
                      onClick={() => {
                        handleExportExcelCombined();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)';
                        e.currentTarget.style.color = '#22c55e';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      📊 Excel: Rekap Tergabung (Per Santri)
                    </button>
                    <button
                      onClick={() => {
                        handleExportPDFCombined();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(99, 102, 241, 0.15)';
                        e.currentTarget.style.color = '#6366f1';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      📄 PDF: Rekap Tergabung (Multi-Juz)
                    </button>

                    <div style={{ height: 1, background: C.cardB, margin: '4px 0' }} />

                    <div style={{ padding: '4px 8px', fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Rincian Lengkap (Per Sesi)
                    </div>
                    <button
                      onClick={() => {
                        handleExportExcel();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(34, 197, 94, 0.15)';
                        e.currentTarget.style.color = '#22c55e';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      📊 Excel: Rincian Lengkap (Per Sesi)
                    </button>
                    <button
                      onClick={() => {
                        handleExportPDF();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(99, 102, 241, 0.15)';
                        e.currentTarget.style.color = '#6366f1';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      📄 PDF: Rincian Lengkap (Per Sesi)
                    </button>

                    <div style={{ height: 1, background: C.cardB, margin: '4px 0' }} />

                    <div style={{ padding: '4px 8px', fontSize: 10, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                      Ranking Nilai Akhir
                    </div>
                    <button
                      onClick={() => {
                        handleExportRankingExcel();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(234, 179, 8, 0.15)';
                        e.currentTarget.style.color = '#eab308';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      🏆 Excel: Ranking per Jenis Ujian
                    </button>
                    <button
                      onClick={() => {
                        handleExportRankingPDF();
                        setShowExportDropdown(false);
                      }}
                      style={{
                        background: 'transparent',
                        border: 'none',
                        borderRadius: 6,
                        padding: '8px 12px',
                        color: C.text,
                        fontSize: 12,
                        fontWeight: 500,
                        cursor: 'pointer',
                        textAlign: 'left',
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        transition: 'all 0.15s'
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.background = 'rgba(234, 179, 8, 0.15)';
                        e.currentTarget.style.color = '#eab308';
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.background = 'transparent';
                        e.currentTarget.style.color = C.text;
                      }}
                    >
                      🏆 PDF: Ranking per Jenis Ujian
                    </button>
                  </div>
                </>
              )}
            </div>

            {/* Theme Toggle Button */}
            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              title={isDarkMode ? 'Mode Terang' : 'Mode Gelap'}
              style={{
                background: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                border: `1px solid ${C.cardB}`,
                borderRadius: 8,
                padding: '8px 12px',
                color: C.text,
                fontSize: 14,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 0.2s',
                height: 37
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              {isDarkMode ? '☀️' : '🌙'}
            </button>

            <button
              onClick={() => navigate('/bank-soal')}
              style={{
                background: isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)',
                border: `1px solid ${C.cardB}`,
                borderRadius: 8,
                padding: '8px 16px',
                color: C.text,
                fontSize: 13,
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'all 0.2s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.15)' : 'rgba(0,0,0,0.1)';
                e.currentTarget.style.transform = 'translateY(-1px)';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = isDarkMode ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.05)';
                e.currentTarget.style.transform = 'translateY(0)';
              }}
            >
              ← Bank Soal
            </button>
          </div>
        </div>

        {/* Tab Selector */}
        <div style={{
          display: 'flex',
          gap: 12,
          marginBottom: 20,
          background: C.card,
          padding: 8,
          borderRadius: 12,
          border: `1px solid ${C.cardB}`,
          width: 'fit-content'
        }}>
          <button
            onClick={() => {
              setActiveTab('hafalan');
              setCurrentPage(1);
            }}
            style={{
              background: activeTab === 'hafalan' ? `linear-gradient(135deg, ${C.primary} 0%, ${C.secondary} 100%)` : 'transparent',
              color: activeTab === 'hafalan' ? '#fff' : C.muted,
              border: 'none',
              borderRadius: 8,
              padding: '10px 20px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
              boxShadow: activeTab === 'hafalan' ? `0 4px 12px ${C.primary}33` : 'none'
            }}
          >
            📖 Ujian Hafalan
          </button>
          <button
            onClick={() => {
              setActiveTab('surat-pilihan');
              setCurrentPage(1);
            }}
            style={{
              background: activeTab === 'surat-pilihan' ? `linear-gradient(135deg, ${C.primary} 0%, ${C.secondary} 100%)` : 'transparent',
              color: activeTab === 'surat-pilihan' ? '#fff' : C.muted,
              border: 'none',
              borderRadius: 8,
              padding: '10px 20px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
              boxShadow: activeTab === 'surat-pilihan' ? `0 4px 12px ${C.primary}33` : 'none'
            }}
          >
            📝 Surat Pilihan
          </button>
          <button
            onClick={() => {
              setActiveTab('tajwid');
              setCurrentPage(1);
            }}
            style={{
              background: activeTab === 'tajwid' ? `linear-gradient(135deg, ${C.primary} 0%, ${C.secondary} 100%)` : 'transparent',
              color: activeTab === 'tajwid' ? '#fff' : C.muted,
              border: 'none',
              borderRadius: 8,
              padding: '10px 20px',
              fontSize: 14,
              fontWeight: 600,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
              boxShadow: activeTab === 'tajwid' ? `0 4px 12px ${C.primary}33` : 'none'
            }}
          >
            🛡️ Praktik Tajwid
          </button>
        </div>

        {/* Filters */}
        <div style={{ 
          background: C.card, 
          borderRadius: 12, 
          padding: 20, 
          marginBottom: 24,
          border: `1px solid ${C.cardB}`
        }}>
          {/* Base Filter Row */}
          <div style={{ 
            display: 'grid', 
            gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', 
            gap: 16 
          }}>
            <div>
              <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                🔍 Cari Santri
              </label>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Nama santri..."
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: C.bg,
                  border: `1px solid ${C.dim}`,
                  borderRadius: 8,
                  color: C.text,
                  fontSize: 14,
                  outline: 'none'
                }}
              />
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                📝 Jenis Ujian
              </label>
              <select
                value={filterTipeUjian}
                onChange={(e) => setFilterTipeUjian(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: C.bg,
                  border: `1px solid ${filterTipeUjian !== 'all' ? C.gold : C.dim}`,
                  borderRadius: 8,
                  color: filterTipeUjian !== 'all' ? C.gold : C.text,
                  fontWeight: filterTipeUjian !== 'all' ? 700 : 500,
                  fontSize: 14,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="all">Semua Jenis Ujian</option>
                {uniqueTipeUjian.map(tipe => (
                  <option key={tipe} value={tipe}>{tipe}</option>
                ))}
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                📅 Waktu Ujian
              </label>
              <select
                value={filterWaktu}
                onChange={(e) => setFilterWaktu(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: C.bg,
                  border: `1px solid ${C.dim}`,
                  borderRadius: 8,
                  color: C.text,
                  fontSize: 14,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="all">Semua Waktu</option>
                <option value="hari_ini">Hari Ini</option>
                <option value="pekan_ini">Pekan Ini</option>
                <option value="bulan_ini">Bulan Ini</option>
              </select>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                🔄 Urutan Data
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{
                  width: '100%',
                  padding: '10px 12px',
                  background: C.bg,
                  border: `1px solid ${C.dim}`,
                  borderRadius: 8,
                  color: C.text,
                  fontSize: 14,
                  outline: 'none',
                  cursor: 'pointer'
                }}
              >
                <option value="date_desc">Tanggal (Terbaru)</option>
                <option value="date_asc">Tanggal (Terlama)</option>
                <option value="nilai_desc">Nilai Akhir (Tertinggi)</option>
                <option value="student">Nama Santri (A-Z)</option>
                <option value="guru">Guru Halaqah (A-Z)</option>
                <option value="class">Urutan Kelas (1-12)</option>
              </select>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
              <button
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                style={{
                  background: showAdvancedFilters ? `${C.gold}22` : 'transparent',
                  border: `1px solid ${showAdvancedFilters ? C.gold : C.dim}`,
                  borderRadius: 8,
                  padding: '10px 16px',
                  color: showAdvancedFilters ? C.gold : C.text,
                  fontSize: 13,
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'all 0.2s',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  height: 42
                }}
                onMouseEnter={(e) => {
                  if (!showAdvancedFilters) {
                    e.currentTarget.style.borderColor = C.gold;
                    e.currentTarget.style.color = C.gold;
                  }
                }}
                onMouseLeave={(e) => {
                  if (!showAdvancedFilters) {
                    e.currentTarget.style.borderColor = C.dim;
                    e.currentTarget.style.color = C.text;
                  }
                }}
              >
                ⚙️ {showAdvancedFilters ? 'Sembunyikan' : 'Filter Lanjutan'} <span style={{ fontSize: 10, transition: 'transform 0.2s', display: 'inline-block', transform: showAdvancedFilters ? 'rotate(180deg)' : 'none' }}>▼</span>
              </button>
            </div>
          </div>

          {/* Advanced Filters Panel (Expandable) */}
          {showAdvancedFilters && (
            <div style={{ 
              marginTop: 16,
              paddingTop: 16,
              borderTop: `1px solid ${C.cardB}`,
              display: 'grid', 
              gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', 
              gap: 16,
              animation: 'fadeIn 0.2s ease-out'
            }}>

              {/* 1. Filter Lembaga (Prioritas Pertama) */}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                  🏫 Filter Lembaga
                </label>
                <select
                  value={filterLembaga}
                  onChange={(e) => {
                    const newLembaga = e.target.value;
                    setFilterLembaga(newLembaga);
                    if (newLembaga !== 'all') {
                      setFilterKelas(prev => prev.filter(k => {
                        const detected = detectLembagaFromKelas(k);
                        if (detected === newLembaga) return true;
                        const matchingStudent = students.find(s => s.kelas === k);
                        return matchingStudent && getStudentLembaga(matchingStudent) === newLembaga;
                      }));
                    }
                  }}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: C.bg,
                    border: `1px solid ${filterLembaga !== 'all' ? C.gold : C.dim}`,
                    borderRadius: 8,
                    color: filterLembaga !== 'all' ? C.gold : C.text,
                    fontWeight: filterLembaga !== 'all' ? 700 : 500,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">Semua Lembaga</option>
                  <option value="SDITA">SDITA</option>
                  <option value="SMPITA">SMPITA</option>
                  <option value="SMAITA">SMAITA</option>
                  <option value="MTA">MTA</option>
                </select>
              </div>

              {/* 2. Filter Kelas (Otomatis Menyesuaikan Lembaga yang Dipilih) */}
              <div style={{ position: 'relative' }} ref={kelasDropdownRef}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 }}>
                  <label style={{ fontSize: 12, color: C.muted, fontWeight: 600 }}>
                    🎓 Filter Kelas {filterLembaga !== 'all' ? `(${filterLembaga})` : ''}
                  </label>
                  {filterKelas.length > 0 && (
                    <span 
                      onClick={(e) => {
                        e.stopPropagation();
                        setFilterKelas([]);
                      }}
                      style={{ 
                        fontSize: 11, 
                        color: C.gold, 
                        cursor: 'pointer', 
                        fontWeight: 600,
                        textDecoration: 'underline'
                      }}
                      title="Reset filter kelas"
                    >
                      Reset ({filterKelas.length})
                    </span>
                  )}
                </div>

                <div
                  onClick={() => setShowKelasDropdown(!showKelasDropdown)}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    background: C.bg,
                    border: `1px solid ${showKelasDropdown ? C.gold : (filterKelas.length > 0 ? C.gold : C.dim)}`,
                    borderRadius: 8,
                    color: C.text,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    minHeight: 42,
                    boxSizing: 'border-box',
                    transition: 'border-color 0.2s'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden', whiteSpace: 'nowrap', textOverflow: 'ellipsis' }}>
                    {filterKelas.length === 0 ? (
                      <span style={{ color: C.muted }}>
                        {filterLembaga !== 'all' ? `Semua Kelas ${filterLembaga}` : 'Semua Kelas'}
                      </span>
                    ) : filterKelas.length === 1 ? (
                      <span style={{ fontWeight: 600, color: C.text }}>Kelas {filterKelas[0]}</span>
                    ) : (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, overflow: 'hidden' }}>
                        <span style={{ 
                          background: `${C.gold}25`, 
                          color: C.gold, 
                          padding: '2px 8px', 
                          borderRadius: 12, 
                          fontSize: 12, 
                          fontWeight: 700,
                          flexShrink: 0
                        }}>
                          {filterKelas.length} Kelas
                        </span>
                        <span style={{ fontSize: 13, color: C.text, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {filterKelas.slice(0, 2).join(', ')}{filterKelas.length > 2 ? '...' : ''}
                        </span>
                      </div>
                    )}
                  </div>
                  <span style={{ fontSize: 10, color: C.muted, marginLeft: 8, transform: showKelasDropdown ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', flexShrink: 0 }}>
                    ▼
                  </span>
                </div>

                {showKelasDropdown && (
                  <div
                    style={{
                      position: 'absolute',
                      top: '100%',
                      left: 0,
                      right: 0,
                      marginTop: 4,
                      background: isDarkMode ? '#1E293B' : '#FFFFFF',
                      border: `1px solid ${C.cardB}`,
                      borderRadius: 10,
                      boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.25), 0 8px 10px -6px rgba(0, 0, 0, 0.2)',
                      zIndex: 60,
                      padding: '10px',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 8,
                      animation: 'fadeIn 0.15s ease-out'
                    }}
                  >
                    {/* Search inside classes */}
                    <div style={{ position: 'relative' }}>
                      <input
                        type="text"
                        placeholder="Cari kelas..."
                        value={kelasSearchQuery}
                        onChange={(e) => setKelasSearchQuery(e.target.value)}
                        onClick={(e) => e.stopPropagation()}
                        style={{
                          width: '100%',
                          padding: '6px 10px',
                          background: C.bg,
                          border: `1px solid ${C.dim}`,
                          borderRadius: 6,
                          color: C.text,
                          fontSize: 12,
                          outline: 'none',
                          boxSizing: 'border-box'
                        }}
                      />
                    </div>

                    {/* Quick action bar */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6, borderBottom: `1px solid ${C.cardB}`, paddingBottom: 6 }}>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFilterKelas([...uniqueKelas]);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: C.gold,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: '2px 4px'
                        }}
                      >
                        ✓ Pilih Semua ({uniqueKelas.length})
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setFilterKelas([]);
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: C.muted,
                          fontSize: 11,
                          fontWeight: 600,
                          cursor: 'pointer',
                          padding: '2px 4px'
                        }}
                      >
                        ✕ Kosongkan
                      </button>
                    </div>

                    {/* Class List */}
                    <div style={{ maxHeight: 180, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 2 }}>
                      {uniqueKelas
                        .filter(k => k.toLowerCase().includes(kelasSearchQuery.toLowerCase()))
                        .map(kelas => {
                          const isSelected = filterKelas.includes(kelas);
                          return (
                            <div
                              key={kelas}
                              onClick={(e) => {
                                e.stopPropagation();
                                setFilterKelas(prev =>
                                  prev.includes(kelas) ? prev.filter(k => k !== kelas) : [...prev, kelas]
                                );
                              }}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                gap: 8,
                                padding: '6px 8px',
                                borderRadius: 6,
                                cursor: 'pointer',
                                background: isSelected ? (isDarkMode ? '#334155' : '#F1F5F9') : 'transparent',
                                transition: 'background 0.15s'
                              }}
                              onMouseEnter={(e) => {
                                if (!isSelected) e.currentTarget.style.background = isDarkMode ? '#33415555' : '#F8FAFC';
                              }}
                              onMouseLeave={(e) => {
                                if (!isSelected) e.currentTarget.style.background = 'transparent';
                              }}
                            >
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => {}}
                                style={{ cursor: 'pointer', accentColor: C.gold }}
                              />
                              <span style={{ fontSize: 13, color: isSelected ? (isDarkMode ? '#FFFFFF' : '#0F172A') : C.text, fontWeight: isSelected ? 600 : 400 }}>
                                {kelas}
                              </span>
                            </div>
                          );
                        })}
                      {uniqueKelas.filter(k => k.toLowerCase().includes(kelasSearchQuery.toLowerCase())).length === 0 && (
                        <div style={{ padding: '8px', textAlign: 'center', color: C.muted, fontSize: 12 }}>
                          Kelas tidak ditemukan
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Filter Juz */}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                  📖 Filter Juz
                </label>
                <select
                  value={filterJuz}
                  onChange={(e) => setFilterJuz(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: C.bg,
                    border: `1px solid ${filterJuz !== 'all' ? C.gold : C.dim}`,
                    borderRadius: 8,
                    color: filterJuz !== 'all' ? C.gold : C.text,
                    fontWeight: filterJuz !== 'all' ? 700 : 500,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">Semua Juz</option>
                  {Array.from({ length: 30 }, (_, i) => i + 1).map(juz => (
                    <option key={juz} value={juz}>Juz {juz}</option>
                  ))}
                </select>
              </div>

              {/* 4. Filter Guru Tahfizh */}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                  🕌 Filter Guru Tahfizh {filterLembaga !== 'all' ? `(${filterLembaga})` : ''}
                </label>
                <select
                  value={filterGuruHalaqah}
                  onChange={(e) => setFilterGuruHalaqah(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: C.bg,
                    border: `1px solid ${filterGuruHalaqah !== 'all' ? C.gold : C.dim}`,
                    borderRadius: 8,
                    color: filterGuruHalaqah !== 'all' ? C.gold : C.text,
                    fontWeight: filterGuruHalaqah !== 'all' ? 700 : 500,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">Semua Guru Tahfizh</option>
                  {uniqueGuruHalaqah.map(guru => (
                    <option key={guru} value={guru}>{guru}</option>
                  ))}
                </select>
              </div>

              {/* 5. Filter Penguji */}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                  🛡️ Filter Penguji
                </label>
                <select
                  value={filterPenguji}
                  onChange={(e) => setFilterPenguji(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: C.bg,
                    border: `1px solid ${filterPenguji !== 'all' ? C.gold : C.dim}`,
                    borderRadius: 8,
                    color: filterPenguji !== 'all' ? C.gold : C.text,
                    fontWeight: filterPenguji !== 'all' ? 700 : 500,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">Semua Penguji</option>
                  {uniquePenguji.map(penguji => (
                    <option key={penguji} value={penguji}>{penguji}</option>
                  ))}
                </select>
              </div>

              {/* 6. Filter Status */}
              <div>
                <label style={{ display: 'block', fontSize: 12, color: C.muted, marginBottom: 6, fontWeight: 600 }}>
                  📊 Filter Status
                </label>
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value)}
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    background: C.bg,
                    border: `1px solid ${filterStatus !== 'all' ? C.gold : C.dim}`,
                    borderRadius: 8,
                    color: filterStatus !== 'all' ? C.gold : C.text,
                    fontWeight: filterStatus !== 'all' ? 700 : 500,
                    fontSize: 14,
                    outline: 'none',
                    cursor: 'pointer'
                  }}
                >
                  <option value="all">Semua Status</option>
                  <option value="lulus">Lulus</option>
                  <option value="tidak_lulus">Tidak Lulus</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Results Table */}
        <div style={{ 
          background: C.card, 
          borderRadius: 12, 
          overflow: 'hidden',
          border: `1px solid ${C.cardB}`,
          animation: 'fadeIn 0.3s ease-out'
        }}>
          <div style={{ 
            padding: '16px 20px', 
            borderBottom: `1px solid ${C.cardB}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 12
          }}>
            <h2 style={{ margin: 0, fontSize: 18, fontWeight: 600, color: C.text }}>
              📋 Daftar Hasil Ujian ({activeTab === 'hafalan' ? groupedList.length : filteredSessions.length})
            </h2>
          </div>

          {activeTab === 'hafalan' ? (
            // ─── HAFALAN CARD VIEW (Grouped by Santri) ───
            <div style={{ padding: '20px 16px' }}>
              {groupedList.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '40px 20px', color: C.muted, fontSize: 14 }}>
                  Tidak ada data hasil ujian hafalan
                </div>
              ) : (
                <>
                  <div style={{ 
                    display: 'grid', 
                    gridTemplateColumns: 'repeat(auto-fit, minmax(min(100%, 360px), 1fr))', 
                    gap: 16,
                    alignItems: 'start'
                  }}>
                    {paginatedGroupedList.map((group) => {
                      const sortedSessions = [...group.sessions].sort((a, b) => a.juz - b.juz);
                      const latestSession = [...group.sessions].sort((a, b) => 
                        new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime()
                      )[0] || ({ locked_at: '', generated_at: '', examiner_name: '', tipe_ujian: 'Pekanan' } as SesiUjian);

                      return (
                        <div 
                          key={group.groupKey}
                          style={{
                            background: C.card,
                            border: `1px solid ${C.cardB}`,
                            borderRadius: 14,
                            padding: '14px 16px',
                            transition: 'all 0.2s ease',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 12,
                            boxShadow: isDarkMode ? '0 4px 20px rgba(0, 0, 0, 0.2)' : '0 4px 20px rgba(15, 23, 42, 0.05)',
                            position: 'relative'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-2px)';
                            e.currentTarget.style.borderColor = `${C.gold}60`;
                            e.currentTarget.style.boxShadow = isDarkMode ? '0 6px 24px rgba(0, 0, 0, 0.3)' : '0 6px 24px rgba(15, 23, 42, 0.08)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'none';
                            e.currentTarget.style.borderColor = C.cardB;
                            e.currentTarget.style.boxShadow = isDarkMode ? '0 4px 20px rgba(0, 0, 0, 0.2)' : '0 4px 20px rgba(15, 23, 42, 0.05)';
                          }}
                        >
                          {/* ── CARD HEADER: Santri info on left, Score & Predicate pill on right ── */}
                          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
                            {/* Left: Avatar + Identity */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 }}>
                              {/* Checkbox (Admin Only) */}
                              {isAdmin && (
                                <input 
                                  type="checkbox"
                                  checked={!!selectedSantri[group.groupKey]}
                                  onChange={(e) => {
                                    e.stopPropagation();
                                    setSelectedSantri(prev => ({
                                      ...prev,
                                      [group.groupKey]: !prev[group.groupKey]
                                    }));
                                  }}
                                  style={{
                                    width: 16,
                                    height: 16,
                                    cursor: 'pointer',
                                    accentColor: C.gold,
                                    borderRadius: 4,
                                    flexShrink: 0
                                  }}
                                />
                              )}

                              {/* Avatar */}
                              <div style={{
                                width: 40,
                                height: 40,
                                borderRadius: 10,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                fontWeight: 700,
                                fontSize: 16,
                                color: '#fff',
                                flexShrink: 0,
                                background: getAvatarStyle(group.santri_name || 'Santri').bg,
                                boxShadow: '0 2px 8px rgba(0,0,0,0.15)'
                              }}>
                                {(group.santri_name || 'Santri').trim().charAt(0).toUpperCase()}
                              </div>

                              {/* Identity */}
                              <div style={{ minWidth: 0, flex: 1 }}>
                                <h3 
                                  onClick={() => {
                                    setSelectedStudentGroup(group);
                                    setModalExamTypeFilter(filterTipeUjian !== 'all' ? filterTipeUjian : 'all');
                                    setShowStudentDetailModal(true);
                                  }}
                                  title={group.santri_name}
                                  style={{ 
                                    margin: 0, 
                                    fontSize: 14, 
                                    fontWeight: 700, 
                                    color: C.text, 
                                    overflow: 'hidden', 
                                    textOverflow: 'ellipsis', 
                                    whiteSpace: 'nowrap',
                                    cursor: 'pointer',
                                    lineHeight: 1.3
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.color = C.gold;
                                    e.currentTarget.style.textDecoration = 'underline';
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.color = C.text;
                                    e.currentTarget.style.textDecoration = 'none';
                                  }}
                                >
                                  {group.santri_name}
                                </h3>
                                <div style={{ fontSize: 11, color: C.muted, marginTop: 3, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                  <span style={{ 
                                    background: isDarkMode ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.04)', 
                                    padding: '1px 7px', 
                                    borderRadius: 6, 
                                    fontSize: 10,
                                    fontWeight: 700,
                                    color: isDarkMode ? '#e2e8f0' : '#334155',
                                    border: `1px solid ${C.cardB}`
                                  }}>
                                    {group.student?.kelas || '-'}
                                  </span>
                                  <span style={{ color: C.dim }}>•</span>
                                  <span>{formatShortDate(latestSession.locked_at || latestSession.generated_at)}</span>
                                  {(() => {
                                    const jenis = group.sessions.length > 0 ? jenisUjianLabel(group.sessions[0]) : '';
                                    const rk = jenis ? getRankOf(santriKeyOf(group), jenis) : undefined;
                                    if (!rk) return null;
                                    return (
                                      <>
                                        <span style={{ color: C.dim }}>•</span>
                                        <span
                                          title={`Peringkat ${rk.rank} dari ${rk.total} santri se-kelas pada ${jenis}`}
                                          style={{
                                            background: rk.rank <= 3 ? `${C.gold}22` : 'transparent',
                                            border: `1px solid ${rk.rank <= 3 ? `${C.gold}66` : C.cardB}`,
                                            color: rk.rank <= 3 ? C.gold : C.muted,
                                            padding: '1px 7px',
                                            borderRadius: 6,
                                            fontSize: 10,
                                            fontWeight: 800
                                          }}
                                        >
                                          🏅 #{rk.rank} / {rk.total}
                                        </span>
                                      </>
                                    );
                                  })()}
                                </div>
                              </div>
                            </div>

                            {/* Right: Clean Score & Predicate Badge */}
                            <div style={{
                              display: 'flex',
                              flexDirection: 'column',
                              alignItems: 'flex-end',
                              flexShrink: 0
                            }}>
                              <div style={{ display: 'flex', alignItems: 'baseline', gap: 4 }}>
                                <span style={{ fontSize: 9, color: C.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                                  NILAI AKHIR
                                </span>
                                <span style={{
                                  ...getAverageScoreStyle(group.rataRataKeseluruhan),
                                  fontSize: 16,
                                  fontWeight: 800,
                                  padding: '2px 8px',
                                  borderRadius: 6,
                                  lineHeight: 1.2
                                }}>
                                  {formatScore(group.rataRataKeseluruhan)}
                                </span>
                              </div>
                              <div style={{
                                ...getPredikatStyle(getPredikatLabel(group.rataRataKeseluruhan, latestSession.tipe_ujian)),
                                padding: '2px 6px',
                                borderRadius: 4,
                                fontSize: 9,
                                fontWeight: 700,
                                letterSpacing: '0.02em',
                                marginTop: 4,
                                textAlign: 'center',
                                whiteSpace: 'nowrap'
                              }}>
                                {getPredikatLabel(group.rataRataKeseluruhan, latestSession.tipe_ujian)}
                              </div>
                            </div>
                          </div>

                          {/* ── JUZ SCORES PILLS ── */}
                          <div style={{
                            background: isDarkMode ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.02)',
                            borderRadius: 10,
                            padding: '8px 10px',
                            border: `1px solid ${isDarkMode ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.03)'}`,
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 6,
                            alignItems: 'center'
                          }}>
                            <span style={{ fontSize: 9, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginRight: 2 }}>
                              Juz Diuji:
                            </span>
                            {sortedSessions.map((session) => {
                              const grad = checkSessionGraduation(session, group.student);
                              const isRemidi = !grad.isPass;
                              const scoreVal = getSessionRataRata(session);

                              return (
                                <button
                                  key={session.id}
                                  onClick={() => openDetailModal(session)}
                                  title={`Klik untuk lihat rincian ujian Juz ${session.juz}${!grad.isPass ? ` (Tidak Lulus: ${grad.reason})` : ' (Lulus)'}`}
                                  style={{
                                    background: isRemidi
                                      ? (isDarkMode ? 'rgba(239, 68, 68, 0.18)' : 'rgba(239, 68, 68, 0.12)')
                                      : (isDarkMode ? 'rgba(255, 255, 255, 0.05)' : '#FFFFFF'),
                                    border: `1px solid ${isRemidi
                                      ? (isDarkMode ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.3)')
                                      : (isDarkMode ? 'rgba(255, 255, 255, 0.1)' : C.cardB)}`,
                                    borderRadius: 6,
                                    padding: '3px 7px',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 5,
                                    cursor: 'pointer',
                                    transition: 'all 0.15s ease',
                                    outline: 'none'
                                  }}
                                  onMouseEnter={(e) => {
                                    e.currentTarget.style.transform = 'translateY(-1px)';
                                    e.currentTarget.style.borderColor = isRemidi ? '#ef4444' : C.gold;
                                  }}
                                  onMouseLeave={(e) => {
                                    e.currentTarget.style.transform = 'none';
                                    e.currentTarget.style.borderColor = isRemidi
                                      ? (isDarkMode ? 'rgba(239, 68, 68, 0.4)' : 'rgba(239, 68, 68, 0.3)')
                                      : (isDarkMode ? 'rgba(255, 255, 255, 0.1)' : C.cardB);
                                  }}
                                >
                                  <span style={{ 
                                    fontSize: 10, 
                                    fontWeight: 700, 
                                    color: isRemidi ? (isDarkMode ? '#fca5a5' : '#b91c1c') : C.muted 
                                  }}>
                                    Juz {session.juz}
                                  </span>
                                  <span style={{ 
                                    fontSize: 11, 
                                    fontWeight: 800, 
                                    color: isRemidi ? (isDarkMode ? '#f87171' : '#b91c1c') : (isDarkMode ? '#38bdf8' : '#0284c7')
                                  }}>
                                    {formatScore(scoreVal)}
                                  </span>
                                  {isRemidi && <span style={{ fontSize: 9, color: '#ef4444', fontWeight: 'bold' }}>✕</span>}
                                </button>
                              );
                            })}
                          </div>

                          {/* ── REMIDI ALERT BAR (If any Juz < 75) ── */}
                          {(() => {
                            const remidiList = sortedSessions.filter(s => getSessionRataRata(s) < 75);
                            if (remidiList.length === 0) return null;
                            return (
                              <div style={{
                                background: isDarkMode ? 'rgba(239, 68, 68, 0.12)' : 'rgba(239, 68, 68, 0.06)',
                                border: `1px solid ${isDarkMode ? 'rgba(239, 68, 68, 0.25)' : 'rgba(239, 68, 68, 0.15)'}`,
                                borderRadius: 6,
                                padding: '4px 8px',
                                fontSize: 10,
                                color: isDarkMode ? '#fca5a5' : '#dc2626',
                                fontWeight: 600,
                                display: 'flex',
                                alignItems: 'center',
                                gap: 5
                              }}>
                                <span>⚠️ <strong>Remidi:</strong> {remidiList.map(s => `Juz ${s.juz} (${formatScore(getSessionRataRata(s))})`).join(', ')}</span>
                              </div>
                            );
                          })()}

                          {/* ── CARD FOOTER: Meta Info & Action Toolbar ── */}
                          <div style={{ 
                            borderTop: `1px solid ${C.cardB}`, 
                            paddingTop: 10,
                            marginTop: 2,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 8
                          }}>
                            {/* Meta Info Row: Penguji & Guru Halaqah */}
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: 8,
                              fontSize: 11
                            }}>
                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 1 }}>
                                  PENGUJI
                                </div>
                                <div 
                                  style={{ color: C.text, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                  title={getExaminerName(latestSession, group.student)}
                                >
                                  🎓 {getExaminerName(latestSession, group.student)}
                                </div>
                              </div>

                              <div style={{ minWidth: 0 }}>
                                <div style={{ fontSize: 9, color: C.muted, fontWeight: 700, textTransform: 'uppercase', letterSpacing: 0.3, marginBottom: 1 }}>
                                  GURU TAHFIZH
                                </div>
                                <div 
                                  style={{ color: C.text, fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                                  title={group.student?.guruHalaqah || '-'}
                                >
                                  🕌 {group.student?.guruHalaqah || '-'}
                                </div>
                              </div>
                            </div>

                            {/* Bottom Row: Exam Type Badge + Action Buttons */}
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              flexWrap: 'wrap',
                              paddingTop: 4
                            }}>
                              {/* Exam Type Badge */}
                              <div>
                                {(() => {
                                  const tipe = latestSession.tipe_ujian || 'Pekanan';
                                  const marhalahName = latestSession.marhalah;
                                  const tipeLower = tipe.toLowerCase();
                                  
                                  let cfg: { bg: string; color: string; icon: string };
                                  if (tipeLower.includes('marhalah') || marhalahName) {
                                    cfg = { bg: isDarkMode ? 'rgba(99,102,241,0.18)' : 'rgba(99,102,241,0.12)', color: isDarkMode ? '#a5b4fc' : '#4f46e5', icon: '📚' };
                                  } else if (tipeLower.includes('kenaikan')) {
                                    cfg = { bg: isDarkMode ? 'rgba(234,179,8,0.18)' : 'rgba(234,179,8,0.12)',  color: isDarkMode ? '#fde047' : '#b45309', icon: '⬆️' };
                                  } else if (tipeLower.includes('surat')) {
                                    cfg = { bg: isDarkMode ? 'rgba(139,92,246,0.18)' : 'rgba(139,92,246,0.12)', color: isDarkMode ? '#c4b5fd' : '#7c3aed', icon: '📜' };
                                  } else if (tipeLower.includes('tajwid')) {
                                    cfg = { bg: isDarkMode ? 'rgba(236,72,153,0.18)' : 'rgba(236,72,153,0.12)', color: isDarkMode ? '#f9a8d4' : '#be185d', icon: '🔤' };
                                  } else if (tipeLower.includes('pts') || tipeLower.includes('pas')) {
                                    cfg = { bg: isDarkMode ? 'rgba(14,165,233,0.18)' : 'rgba(14,165,233,0.12)', color: isDarkMode ? '#7dd3fc' : '#0284c7', icon: '📖' };
                                  } else if (tipeLower.includes('akhir')) {
                                    cfg = { bg: isDarkMode ? 'rgba(239,68,68,0.18)' : 'rgba(239,68,68,0.12)', color: isDarkMode ? '#fca5a5' : '#dc2626', icon: '🏆' };
                                  } else {
                                    cfg = { bg: isDarkMode ? 'rgba(59,130,246,0.18)' : 'rgba(59,130,246,0.12)', color: isDarkMode ? '#93c5fd' : '#2563eb', icon: '📅' };
                                  }
                                  
                                  const displayLabel = marhalahName ? `${tipe} (${marhalahName})` : tipe;
                                  return (
                                    <span style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      background: cfg.bg,
                                      color: cfg.color,
                                      border: `1px solid ${cfg.color}44`,
                                      borderRadius: 6,
                                      padding: '3px 8px',
                                      fontSize: 10,
                                      fontWeight: 700,
                                      whiteSpace: 'nowrap',
                                      letterSpacing: 0.2
                                    }}>
                                      {cfg.icon} {displayLabel}
                                    </span>
                                  );
                                })()}
                              </div>

                              {/* Action Buttons: Rapor, Sertifikat, Delete */}
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginLeft: 'auto' }}>
                                {/* Cetak PDF Button (Rapor PTS/PAS vs Lembar Hasil Ujian) */}
                                {(() => {
                                  const rawTipeUjian = (latestSession.tipe_ujian || '').toLowerCase();
                                  const isPtsPas = rawTipeUjian.includes('pas') || rawTipeUjian.includes('pts') || rawTipeUjian.includes('semester');
                                  const btnLabel = isPtsPas ? 'Rapor' : 'Hasil Ujian';
                                  const btnTitle = isPtsPas ? 'Cetak Rapor PTS/PAS (PDF)' : 'Cetak Lembar Hasil Ujian (PDF)';

                                  return (
                                    <button
                                      title={btnTitle}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        const cardTypeLabel = latestSession.marhalah ? `${latestSession.tipe_ujian || 'Ujian Marhalah'} (${latestSession.marhalah})` : (latestSession.tipe_ujian || 'Ujian');
                                        handleExportCombinedStudentPDF(group, group.sessions, cardTypeLabel);
                                      }}
                                      style={{
                                        background: isDarkMode ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.08)',
                                        border: `1px solid ${isDarkMode ? 'rgba(99, 102, 241, 0.35)' : 'rgba(99, 102, 241, 0.25)'}`,
                                        color: isDarkMode ? '#a5b4fc' : '#4f46e5',
                                        borderRadius: 6,
                                        padding: '4px 9px',
                                        height: 28,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        cursor: 'pointer',
                                        fontSize: 11,
                                        fontWeight: 600,
                                        transition: 'all 0.15s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.background = '#4f46e5';
                                        e.currentTarget.style.color = '#FFFFFF';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = isDarkMode ? 'rgba(99, 102, 241, 0.15)' : 'rgba(99, 102, 241, 0.08)';
                                        e.currentTarget.style.color = isDarkMode ? '#a5b4fc' : '#4f46e5';
                                      }}
                                    >
                                      📄 {btnLabel}
                                    </button>
                                  );
                                })()}

                                {/* Download Sertifikat Button (Hanya jika ada sesi ujian resmi non-pekanan yang Lulus) */}
                                {(() => {
                                  const eligibleSessions = sortedSessions.filter(s => isCertificateEligible(s));
                                  if (eligibleSessions.length === 0) return null;

                                  return (
                                    <button
                                      title={`Download Sertifikat (${eligibleSessions.length} Juz Lulus)`}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDownloadGroupCertificate(group, e);
                                      }}
                                      style={{
                                        background: isDarkMode ? 'rgba(201, 168, 76, 0.18)' : 'rgba(201, 168, 76, 0.1)',
                                        border: `1px solid ${C.gold}60`,
                                        color: C.gold,
                                        borderRadius: 6,
                                        padding: '4px 9px',
                                        height: 28,
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        cursor: 'pointer',
                                        fontSize: 11,
                                        fontWeight: 600,
                                        transition: 'all 0.15s ease'
                                      }}
                                      onMouseEnter={(e) => {
                                        e.currentTarget.style.background = C.gold;
                                        e.currentTarget.style.color = '#000000';
                                      }}
                                      onMouseLeave={(e) => {
                                        e.currentTarget.style.background = isDarkMode ? 'rgba(201, 168, 76, 0.18)' : 'rgba(201, 168, 76, 0.1)';
                                        e.currentTarget.style.color = C.gold;
                                      }}
                                    >
                                      🏅 Sertifikat
                                    </button>
                                  );
                                })()}

                                {/* Single Card Delete Button (Admin / Super Admin) */}
                                {isAdmin && (
                                  <button
                                    title="Hapus data hasil ujian ini"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteGroup(group);
                                    }}
                                    style={{
                                      background: isDarkMode ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)',
                                      border: `1px solid ${isDarkMode ? 'rgba(239, 68, 68, 0.35)' : 'rgba(239, 68, 68, 0.25)'}`,
                                      color: '#EF4444',
                                      borderRadius: 6,
                                      width: 28,
                                      height: 28,
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      cursor: 'pointer',
                                      fontSize: 12,
                                      transition: 'all 0.15s ease'
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = '#DC2626';
                                      e.currentTarget.style.color = '#FFFFFF';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = isDarkMode ? 'rgba(239, 68, 68, 0.15)' : 'rgba(239, 68, 68, 0.08)';
                                      e.currentTarget.style.color = '#EF4444';
                                    }}
                                  >
                                    🗑️
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  {renderPagination()}
                </>
              )}
            </div>
          ) : (
            // ─── SURAT PILIHAN & TAJWID TABLE VIEW ───
            <>
              <div style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ background: C.bg }}>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>No</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Santri</th>
                      {activeTab !== 'tajwid' ? (
                        <>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Juz</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Paket</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Skor</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Nilai Akhir</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Tajwid</th>
                        </>
                      ) : (
                        <>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Makhraj (25)</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Sifat (20)</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Mad (20)</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Ghunnah (25)</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Waqaf (10)</th>
                          <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Total Tajwid</th>
                        </>
                      )}
                      <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Status</th>
                      <th style={{ padding: '12px 16px', textAlign: 'left', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Tanggal</th>
                      <th style={{ padding: '12px 16px', textAlign: 'center', fontSize: 12, fontWeight: 600, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5 }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSessions.length === 0 ? (
                      <tr>
                        <td colSpan={activeTab === 'tajwid' ? 11 : 10} style={{ padding: '40px 20px', textAlign: 'center', color: C.muted, fontSize: 14 }}>
                          Tidak ada data hasil ujian {activeTab === 'tajwid' ? 'tajwid' : 'surat pilihan'}
                        </td>
                      </tr>
                    ) : (
                      paginatedSessions.map((session, index) => {
                        const student = students.find(s => s.id === session.santri_id);
                        const globalIndex = startIndex + index + 1;
                        return (
                          <tr 
                            key={session.id}
                            style={{ 
                              borderBottom: `1px solid ${C.cardB}`,
                              transition: 'background 0.2s',
                              cursor: 'pointer'
                            }}
                            onClick={() => openDetailModal(session)}
                            onMouseEnter={(e) => e.currentTarget.style.background = C.bg}
                            onMouseLeave={(e) => e.currentTarget.style.background = 'transparent'}
                          >
                            <td style={{ padding: '14px 16px', fontSize: 14, color: C.muted }}>{globalIndex}</td>
                            <td style={{ padding: '14px 16px' }}>
                              <div style={{ fontSize: 14, fontWeight: 600, color: C.text, marginBottom: 2 }}>
                                {session.santri_name}
                              </div>
                              <div style={{ fontSize: 12, color: C.muted }}>
                                {student ? `${student.kelas} • ${student.tingkat}${student.guruHalaqah ? ` • Guru: ${student.guruHalaqah}` : ''} • ` : ''}{session.tipe_ujian || 'Ujian'}
                              </div>
                            </td>
                            {activeTab !== 'tajwid' ? (
                              <>
                                <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                  <span style={{ 
                                    background: `${C.gold}22`, 
                                    color: C.gold, 
                                    padding: '4px 12px', 
                                    borderRadius: 6, 
                                    fontSize: 13, 
                                    fontWeight: 600 
                                  }}>
                                    {session.materi_display || (session.surah_names && session.surah_names.length > 0 ? session.surah_names.join(', ') : `Juz ${session.juz}`)}
                                  </span>
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  Paket {session.paket || 1}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {getSessionHafalanScore(session)}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                                  <span style={{ 
                                    fontSize: 16, 
                                    fontWeight: 700, 
                                    color: getSessionRataRata(session) >= 75 ? C.ok : C.err 
                                  }}>
                                    {formatScore(getSessionRataRata(session))}
                                  </span>
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.total || 0}
                                </td>
                              </>
                            ) : (
                              <>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.assessments?.makhraj || (session.tajwid?.makhraj !== undefined ? `${session.tajwid.makhraj}` : '-')}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.assessments?.sifat || (session.tajwid?.sifat !== undefined ? `${session.tajwid.sifat}` : '-')}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.assessments?.mad || (session.tajwid?.mad !== undefined ? `${session.tajwid.mad}` : '-')}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.assessments?.ghunnah || session.tajwid?.assessments?.ikhfa || session.tajwid?.assessments?.idghom || session.tajwid?.assessments?.izhar || (session.tajwid?.ghunnah !== undefined ? `${session.tajwid.ghunnah}` : '-')}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.text, fontWeight: 600 }}>
                                  {session.tajwid?.assessments?.waqaf || '-'}
                                </td>
                                <td style={{ padding: '14px 16px', textAlign: 'center', fontSize: 14, color: C.primary, fontWeight: 700 }}>
                                  {session.tajwid?.total !== undefined ? session.tajwid.total : (session.nilai_tajwid || 0)}
                                </td>
                              </>
                            )}
                            <td style={{ padding: '14px 16px', textAlign: 'center' }}>
                              <span style={{ 
                                background: `${getKeteranganColor(session)}22`, 
                                color: getKeteranganColor(session), 
                                padding: '6px 12px', 
                                borderRadius: 6, 
                                fontSize: 12, 
                                fontWeight: 600,
                                display: 'inline-block'
                              }}>
                                {getKeteranganBadge(session)}
                              </span>
                            </td>
                            <td style={{ padding: '14px 16px', fontSize: 13, color: C.muted }}>
                              <div>{formatDate(session.locked_at)}</div>
                              <div style={{ fontSize: 11, color: C.gold, marginTop: 2, display: 'flex', alignItems: 'center', gap: 4 }}>
                                🎓 {getExaminerName(session, student)}
                              </div>
                            </td>
                            <td style={{ padding: '14px 16px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                                {isCertificateEligible(session) && (
                                  <button
                                    title="Download Sertifikat"
                                    onClick={(e) => handleDownloadSessionCertificate(session, student, e)}
                                    style={{
                                      background: isDarkMode ? 'rgba(201, 168, 76, 0.15)' : 'rgba(201, 168, 76, 0.1)',
                                      border: `1px solid ${C.gold}60`,
                                      color: C.gold,
                                      borderRadius: 6,
                                      padding: '6px 10px',
                                      fontSize: 11,
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      transition: 'all 0.2s',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: 4
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = C.gold;
                                      e.currentTarget.style.color = '#000000';
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = isDarkMode ? 'rgba(201, 168, 76, 0.15)' : 'rgba(201, 168, 76, 0.1)';
                                      e.currentTarget.style.color = C.gold;
                                    }}
                                  >
                                    🏅 Sertifikat
                                  </button>
                                )}
                                {isAdmin && (
                                  <button
                                    onClick={(e) => handleDeleteSession(session.id, session.santri_name, e)}
                                    style={{
                                      background: `${C.err}15`,
                                      border: `1px solid ${C.err}40`,
                                      borderRadius: 6,
                                      padding: '6px 10px',
                                      color: C.err,
                                      fontSize: 12,
                                      fontWeight: 600,
                                      cursor: 'pointer',
                                      transition: 'all 0.2s',
                                    }}
                                    onMouseEnter={(e) => {
                                      e.currentTarget.style.background = `${C.err}30`;
                                      e.currentTarget.style.borderColor = C.err;
                                    }}
                                    onMouseLeave={(e) => {
                                      e.currentTarget.style.background = `${C.err}15`;
                                      e.currentTarget.style.borderColor = `${C.err}40`;
                                    }}
                                  >
                                    🗑️
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {renderPagination()}
            </>
          )}
        </div>

        {/* Student Detail Modal */}
        {showStudentDetailModal && selectedStudentGroup && (
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9990,
              padding: 20,
              animation: 'fadeIn 0.2s ease-out'
            }}
            onClick={() => {
              setShowStudentDetailModal(false);
              setSelectedStudentGroup(null);
            }}
          >
            <div 
              style={{
                background: C.card,
                borderRadius: 16,
                maxWidth: 700,
                width: '100%',
                maxHeight: '85vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                border: `1px solid ${C.cardB}`,
                boxShadow: isDarkMode ? '0 20px 60px rgba(0,0,0,0.6)' : '0 20px 60px rgba(15, 23, 42, 0.12)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              {(() => {
                const allStudentSessions = sessions.filter(s => 
                  (selectedStudentGroup.santri_id && s.santri_id === selectedStudentGroup.santri_id) ||
                  (s.santri_name && s.santri_name.toLowerCase() === selectedStudentGroup.santri_name.toLowerCase())
                );

                const studentAvailableTypes = Array.from(
                  new Set(
                    allStudentSessions.map(s => {
                      if (s.marhalah) return `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})`;
                      return s.tipe_ujian || 'Pekanan';
                    })
                  )
                ).filter(Boolean);

                const displaySessions = modalExamTypeFilter === 'all'
                  ? allStudentSessions
                  : allStudentSessions.filter(s => {
                      const fullLabel = s.marhalah ? `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})` : (s.tipe_ujian || 'Pekanan');
                      return fullLabel.toLowerCase() === modalExamTypeFilter.toLowerCase() || (s.tipe_ujian || '').toLowerCase() === modalExamTypeFilter.toLowerCase();
                    });

                const totalUjianDisplay = displaySessions.length;
                const totalScoreDisplay = displaySessions.reduce((sum, s) => sum + getSessionRataRata(s), 0);
                const avgDisplay = totalUjianDisplay > 0 ? (totalScoreDisplay / totalUjianDisplay).toFixed(1) : '0';

                return (
                  <>
                    <div style={{
                      padding: '20px 24px',
                      borderBottom: `1px solid ${C.cardB}`,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      background: `linear-gradient(135deg, ${C.primary}15 0%, ${C.secondary}15 100%)`
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{
                          width: 40,
                          height: 40,
                          borderRadius: 10,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          fontWeight: 700,
                          fontSize: 16,
                          color: '#fff',
                          background: getAvatarStyle(selectedStudentGroup.santri_name || 'Santri').bg
                        }}>
                          {(selectedStudentGroup.santri_name || 'Santri').trim().charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: C.text }}>
                            {selectedStudentGroup.santri_name}
                          </h2>
                          <div style={{ fontSize: 12, color: C.muted, marginTop: 4 }}>
                            Kelas {selectedStudentGroup.student?.kelas || '-'} • Total Ujian: {totalUjianDisplay} • Rata-rata: {avgDisplay}
                            {modalExamTypeFilter !== 'all' && (
                              <span style={{ marginLeft: 6, color: C.gold, fontWeight: 600 }}>({modalExamTypeFilter})</span>
                            )}
                            {(() => {
                              const distinct = Array.from(new Set(displaySessions.map(s => jenisUjianLabel(s))));
                              const jenis = modalExamTypeFilter !== 'all'
                                ? modalExamTypeFilter
                                : (distinct.length === 1 ? distinct[0] : '');
                              const rk = jenis ? getRankOf(santriKeyOf(selectedStudentGroup), jenis) : undefined;
                              if (!rk) return null;
                              return (
                                <span
                                  title={`Peringkat ${rk.rank} dari ${rk.total} santri se-kelas pada ${jenis}`}
                                  style={{
                                    marginLeft: 6,
                                    padding: '1px 8px',
                                    borderRadius: 6,
                                    background: `${C.gold}22`,
                                    border: `1px solid ${C.gold}66`,
                                    color: C.gold,
                                    fontWeight: 800,
                                    fontSize: 11
                                  }}
                                >
                                  🏅 Peringkat {rk.rank} / {rk.total} di {selectedStudentGroup.student?.kelas || '-'}
                                </span>
                              );
                            })()}
                          </div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <button
                          onClick={() => handleExportCombinedStudentPDF(selectedStudentGroup, displaySessions, modalExamTypeFilter === 'all' ? undefined : modalExamTypeFilter)}
                          style={{
                            background: 'linear-gradient(135deg, #4f46e5 0%, #6366f1 100%)',
                            border: 'none',
                            color: '#fff',
                            borderRadius: 8,
                            padding: '7px 14px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            fontSize: 12,
                            fontWeight: 600,
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(79, 70, 229, 0.3)',
                            transition: 'all 0.15s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.transform = 'translateY(-1px)';
                            e.currentTarget.style.boxShadow = '0 4px 12px rgba(79, 70, 229, 0.4)';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.transform = 'none';
                            e.currentTarget.style.boxShadow = '0 2px 6px rgba(79, 70, 229, 0.3)';
                          }}
                        >
                          {(() => {
                            const isFilterPtsPas = modalExamTypeFilter !== 'all' && (modalExamTypeFilter.toLowerCase().includes('pas') || modalExamTypeFilter.toLowerCase().includes('pts') || modalExamTypeFilter.toLowerCase().includes('semester'));
                            const btnDocText = isFilterPtsPas ? `Rapor (${modalExamTypeFilter})` : (modalExamTypeFilter !== 'all' ? `Hasil Ujian (${modalExamTypeFilter})` : 'Hasil Ujian Terpadu');
                            return `📄 Cetak ${btnDocText} (PDF)`;
                          })()}
                        </button>
                        {(() => {
                          const passedEligible = displaySessions.filter(s => isCertificateEligible(s));
                          if (passedEligible.length === 0) return null;

                          return (
                            <button
                              onClick={() => handleDownloadGroupCertificate({ ...selectedStudentGroup, sessions: passedEligible })}
                              style={{
                                background: 'linear-gradient(135deg, #d97706 0%, #b45309 100%)',
                                border: 'none',
                                color: '#fff',
                                borderRadius: 8,
                                padding: '7px 14px',
                                display: 'flex',
                                alignItems: 'center',
                                gap: 6,
                                fontSize: 12,
                                fontWeight: 600,
                                cursor: 'pointer',
                                boxShadow: '0 2px 6px rgba(217, 119, 6, 0.3)',
                                transition: 'all 0.15s'
                              }}
                              onMouseEnter={(e) => {
                                e.currentTarget.style.transform = 'translateY(-1px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(217, 119, 6, 0.4)';
                              }}
                              onMouseLeave={(e) => {
                                e.currentTarget.style.transform = 'none';
                                e.currentTarget.style.boxShadow = '0 2px 6px rgba(217, 119, 6, 0.3)';
                              }}
                            >
                              🏅 Cetak Sertifikat ({passedEligible.length} Juz)
                            </button>
                          );
                        })()}
                        <button
                          onClick={() => {
                            setShowStudentDetailModal(false);
                            setSelectedStudentGroup(null);
                          }}
                          style={{
                            background: 'transparent',
                            border: `1px solid ${C.dim}`,
                            color: C.muted,
                            borderRadius: 8,
                            width: 32,
                            height: 32,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            cursor: 'pointer',
                            fontSize: 18,
                            transition: 'all 0.2s'
                          }}
                          onMouseEnter={(e) => {
                            e.currentTarget.style.background = C.err;
                            e.currentTarget.style.borderColor = C.err;
                            e.currentTarget.style.color = '#fff';
                          }}
                          onMouseLeave={(e) => {
                            e.currentTarget.style.background = 'transparent';
                            e.currentTarget.style.borderColor = C.dim;
                            e.currentTarget.style.color = C.muted;
                          }}
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {/* Modal Body */}
                    <div style={{ flex: 1, overflowY: 'auto', padding: 20 }}>
                      {/* 📝 Filter Jenis Ujian Selector Bar */}
                      {studentAvailableTypes.length > 1 && (
                        <div style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8,
                          flexWrap: 'wrap',
                          marginBottom: 18,
                          padding: '10px 14px',
                          background: isDarkMode ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.02)',
                          borderRadius: 10,
                          border: `1px solid ${C.cardB}`
                        }}>
                          <span style={{ fontSize: 11, fontWeight: 700, color: C.muted, textTransform: 'uppercase', letterSpacing: 0.5, marginRight: 4 }}>
                            📝 Pilih Nilai yang Dilaporkan:
                          </span>
                          <button
                            onClick={() => setModalExamTypeFilter('all')}
                            style={{
                              background: modalExamTypeFilter === 'all' ? `linear-gradient(135deg, ${C.primary} 0%, ${C.secondary} 100%)` : 'transparent',
                              border: `1px solid ${modalExamTypeFilter === 'all' ? C.primary : C.cardB}`,
                              color: modalExamTypeFilter === 'all' ? '#fff' : C.text,
                              borderRadius: 20,
                              padding: '5px 14px',
                              fontSize: 11,
                              fontWeight: 700,
                              cursor: 'pointer',
                              transition: 'all 0.15s',
                              boxShadow: modalExamTypeFilter === 'all' ? `0 2px 8px ${C.primary}40` : 'none'
                            }}
                          >
                            ⭐ Semua Jenis ({allStudentSessions.length} Sesi)
                          </button>
                          {studentAvailableTypes.map(tName => {
                            const count = allStudentSessions.filter(s => {
                              const full = s.marhalah ? `${s.tipe_ujian || 'Ujian Marhalah'} (${s.marhalah})` : (s.tipe_ujian || 'Pekanan');
                              return full.toLowerCase() === tName.toLowerCase() || (s.tipe_ujian || '').toLowerCase() === tName.toLowerCase();
                            }).length;
                            const isActive = modalExamTypeFilter.toLowerCase() === tName.toLowerCase();
                            return (
                              <button
                                key={tName}
                                onClick={() => setModalExamTypeFilter(tName)}
                                style={{
                                  background: isActive ? C.gold : 'transparent',
                                  border: `1px solid ${isActive ? C.gold : C.cardB}`,
                                  color: isActive ? '#000' : C.text,
                                  borderRadius: 20,
                                  padding: '5px 14px',
                                  fontSize: 11,
                                  fontWeight: 700,
                                  cursor: 'pointer',
                                  transition: 'all 0.15s',
                                  boxShadow: isActive ? '0 2px 8px rgba(201, 168, 76, 0.4)' : 'none'
                                }}
                              >
                                {tName} ({count} Juz)
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* 🕌 Peta Capaian 30 Juz Grid untuk Guru/Ustadz */}
                      <div style={{
                        background: C.card,
                        border: `1px solid ${C.cardB}`,
                        borderRadius: 12,
                        padding: 16,
                        marginBottom: 20
                      }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ fontSize: 20 }}>🕌</span>
                            <div>
                              <h4 style={{ fontSize: 13, fontWeight: 700, color: C.text, margin: 0 }}>
                                Peta Capaian 30 Juz Al-Qur'an {modalExamTypeFilter !== 'all' ? `(${modalExamTypeFilter})` : ''}
                              </h4>
                              <p style={{ fontSize: 10, color: C.muted, margin: 0 }}>Klik kotak juz untuk melihat detail penilaian</p>
                            </div>
                          </div>
                          <div style={{ display: 'flex', gap: 8, fontSize: 10 }}>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: C.ok, fontWeight: 600 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: C.ok }}></span> Lulus (≥75)
                            </span>
                            <span style={{ display: 'flex', alignItems: 'center', gap: 4, color: C.err, fontWeight: 600 }}>
                              <span style={{ width: 8, height: 8, borderRadius: '50%', background: C.err }}></span> Remidi (&lt;75)
                            </span>
                          </div>
                        </div>

                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(10, 1fr)', gap: 6 }}>
                          {Array.from({ length: 30 }, (_, i) => i + 1).map((juzNum) => {
                            const juzSessions = displaySessions
                              .filter(s => Number(s.juz) === juzNum)
                              .sort((a, b) => new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime());

                            const sessionCount = juzSessions.length;
                            const latestSession = juzSessions[0];
                            
                            const avgScore = latestSession ? getSessionRataRata(latestSession) : null;
                            const isPass = avgScore !== null && avgScore >= 75;
                            const isRemidi = avgScore !== null && avgScore < 75;

                            let bg = `${C.bg}`;
                            let border = `1px solid ${C.cardB}`;
                            let color = C.muted;
                            let scoreText = null;

                            if (isPass) {
                              bg = `${C.ok}15`;
                              border = `1px solid ${C.ok}50`;
                              color = C.ok;
                              scoreText = formatScore(avgScore!);
                            } else if (isRemidi) {
                              bg = `${C.err}15`;
                              border = `1px solid ${C.err}50`;
                              color = C.err;
                              scoreText = `${formatScore(avgScore!)} ✕`;
                            }

                            return (
                              <button
                                key={juzNum}
                                onClick={() => {
                                  if (latestSession) {
                                    openDetailModal(latestSession);
                                  }
                                }}
                                style={{
                                  position: 'relative',
                                  background: bg,
                                  border: border,
                                  borderRadius: 8,
                                  padding: '6px 2px',
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: latestSession ? 'pointer' : 'default',
                                  opacity: latestSession ? 1 : 0.6,
                                  transition: 'all 0.2s',
                                  fontFamily: 'inherit'
                                }}
                                title={latestSession ? `Juz ${juzNum}: Rata-rata ${formatScore(avgScore!)} (${sessionCount}x ujian)` : `Juz ${juzNum}: Belum diujikan`}
                              >
                                {sessionCount > 1 && (
                                  <span style={{
                                    position: 'absolute',
                                    top: -4,
                                    right: -4,
                                    background: C.gold,
                                    color: '#fff',
                                    fontSize: 8,
                                    fontWeight: 800,
                                    padding: '1px 4px',
                                    borderRadius: 10
                                  }}>
                                    {sessionCount}x
                                  </span>
                                )}
                                <span style={{ fontSize: 10, fontWeight: 700, color: latestSession ? C.text : C.muted }}>Juz {juzNum}</span>
                                {scoreText && (
                                  <span style={{ fontSize: 9, fontWeight: 800, color: color, marginTop: 2 }}>{scoreText}</span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <h3 style={{ fontSize: 14, fontWeight: 600, color: C.gold, marginBottom: 12, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                        📜 Riwayat Ujian {modalExamTypeFilter !== 'all' ? `— ${modalExamTypeFilter}` : ''} ({displaySessions.length})
                      </h3>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                        {[...displaySessions].sort((a, b) => 
                          new Date(b.locked_at || b.generated_at).getTime() - new Date(a.locked_at || a.generated_at).getTime()
                        ).map((session) => (
                    <div
                      key={session.id}
                      onClick={() => {
                        openDetailModal(session);
                      }}
                      style={{
                        background: C.bg,
                        border: `1px solid ${C.cardB}`,
                        borderRadius: 10,
                        padding: '14px 18px',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        cursor: 'pointer',
                        transition: 'all 0.2s',
                        gap: 12
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.borderColor = C.gold;
                        e.currentTarget.style.background = `${C.cardB}50`;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.borderColor = C.cardB;
                        e.currentTarget.style.background = C.bg;
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, minWidth: 0 }}>
                        <span style={{ 
                          background: `${C.gold}22`, 
                          color: C.gold, 
                          padding: '3px 8px', 
                          borderRadius: 6, 
                          fontSize: 11, 
                          fontWeight: 600 
                        }}>
                          Juz {session.juz}
                        </span>
                        <span style={{ 
                          background: `${C.primary}15`, 
                          color: C.primary, 
                          padding: '3px 8px', 
                          borderRadius: 6, 
                          fontSize: 11, 
                          fontWeight: 600 
                        }}>
                          {session.tipe_ujian || 'Pekanan'}
                        </span>
                        <span style={{ fontSize: 11, color: C.muted, whiteSpace: 'nowrap' }}>
                          Paket {session.paket || 1}
                        </span>
                        <span style={{ fontSize: 11, color: C.muted, whiteSpace: 'nowrap' }}>
                          {formatShortDate(session.locked_at || session.generated_at)}
                        </span>
                        <span style={{ fontSize: 11, color: C.gold, fontWeight: 500, display: 'flex', alignItems: 'center', gap: 4, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          🎓 {getExaminerName(session, selectedStudentGroup?.student)}
                        </span>
                      </div>
                      
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
                        <div style={{ textAlign: 'right' }}>
                          <div style={{ 
                            fontSize: 16, 
                            fontWeight: 700, 
                            color: getSessionRataRata(session) >= 75 ? C.ok : C.err 
                          }}>
                            {formatScore(getSessionRataRata(session))}
                          </div>
                          <div style={{ fontSize: 9, color: C.muted }}>Tajwid: {session.tajwid?.total || 0}</div>
                        </div>
                        <span style={{ 
                          background: `${getKeteranganColor(session)}22`, 
                          color: getKeteranganColor(session), 
                          padding: '4px 8px', 
                          borderRadius: 6, 
                          fontSize: 10, 
                          fontWeight: 600,
                          whiteSpace: 'nowrap'
                        }}>
                          {getKeteranganBadge(session)}
                        </span>
                        {isCertificateEligible(session) && (
                          <button
                            title="Download Sertifikat untuk sesi ujian ini"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDownloadSessionCertificate(session, selectedStudentGroup?.student);
                            }}
                            style={{
                              background: isDarkMode ? 'rgba(201, 168, 76, 0.15)' : 'rgba(201, 168, 76, 0.1)',
                              border: `1px solid ${C.gold}60`,
                              color: C.gold,
                              borderRadius: 6,
                              padding: '5px 9px',
                              fontSize: 11,
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              transition: 'all 0.15s'
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = C.gold;
                              e.currentTarget.style.color = '#000000';
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = isDarkMode ? 'rgba(201, 168, 76, 0.15)' : 'rgba(201, 168, 76, 0.1)';
                              e.currentTarget.style.color = C.gold;
                            }}
                          >
                            🏅 Sertifikat
                          </button>
                        )}
                        {isAdmin && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteSession(session.id, session.santri_name, e);
                              setShowStudentDetailModal(false);
                              setSelectedStudentGroup(null);
                            }}
                            style={{
                              background: `${C.err}15`,
                              border: `1px solid ${C.err}40`,
                              borderRadius: 6,
                              padding: '5px 8px',
                              color: C.err,
                              fontSize: 10,
                              fontWeight: 600,
                              cursor: 'pointer',
                              transition: 'all 0.2s',
                            }}
                            onMouseEnter={(e) => {
                              e.currentTarget.style.background = `${C.err}30`;
                              e.currentTarget.style.borderColor = C.err;
                            }}
                            onMouseLeave={(e) => {
                              e.currentTarget.style.background = `${C.err}15`;
                              e.currentTarget.style.borderColor = `${C.err}40`;
                            }}
                          >
                            🗑️
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          );
        })()}
      </div>
    </div>
  )}

        {/* Detail Modal */}
        {showDetailModal && selectedSession && (
          <div 
            style={{
              position: 'fixed',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              background: 'rgba(0,0,0,0.7)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              zIndex: 9999,
              padding: 20,
              animation: 'fadeIn 0.2s ease-out'
            }}
            onClick={closeDetailModal}
          >
            <div 
              style={{
                background: C.card,
                borderRadius: 16,
                maxWidth: 800,
                width: '100%',
                maxHeight: '90vh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                border: `1px solid ${C.cardB}`,
                boxShadow: isDarkMode ? '0 20px 60px rgba(0,0,0,0.5)' : '0 20px 60px rgba(15, 23, 42, 0.1)'
              }}
              onClick={(e) => e.stopPropagation()}
            >
              {/* Modal Header */}
              <div style={{
                padding: '20px 24px',
                borderBottom: `1px solid ${C.cardB}`,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                background: `linear-gradient(135deg, ${C.primary}15 0%, ${C.secondary}15 100%)`
              }}>
                <div>
                  <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700, color: C.text }}>
                    Detail Ujian - {selectedSession.santri_name}
                  </h2>
                  <div style={{ fontSize: 13, color: C.muted, marginTop: 6 }}>
                    {selectedSession.materi_display ? `${selectedSession.materi_display} (Juz ${selectedSession.juz})` : `Juz ${selectedSession.juz}`} • {selectedSession.tipe_ujian || 'Pekanan'} • Paket {selectedSession.paket || 1} • {formatDate(selectedSession.locked_at)} • 🎓 Penguji: {getExaminerName(selectedSession, students.find(s => s.id === selectedSession.santri_id || s.nama === selectedSession.santri_name))}
                  </div>
                  {/* Marhalah Edit Row — shows for Ujian Marhalah when marhalah is missing, or always for admin */}
                  {((selectedSession.tipe_ujian || '').toLowerCase().includes('marhalah')) && isAdmin && (
                    <div style={{ marginTop: 8, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: 11, color: C.muted, fontWeight: 600 }}>📚 Marhalah:</span>
                      {editingMarhalah ? (
                        <>
                          <select
                            value={pendingMarhalah}
                            onChange={(e) => setPendingMarhalah(e.target.value)}
                            style={{
                              background: C.bg,
                              border: `1px solid ${C.gold}`,
                              borderRadius: 6,
                              color: C.text,
                              fontSize: 12,
                              padding: '3px 8px',
                              outline: 'none',
                              cursor: 'pointer'
                            }}
                          >
                            <option value="">-- Pilih Marhalah --</option>
                            {['Marhalah I','Marhalah II','Marhalah III','Marhalah IV','Marhalah V','Marhalah VI'].map(m => (
                              <option key={m} value={m}>{m}</option>
                            ))}
                          </select>
                          <button
                            onClick={handleSaveMarhalah}
                            disabled={!pendingMarhalah}
                            style={{
                              background: C.ok,
                              border: 'none',
                              borderRadius: 6,
                              color: '#fff',
                              fontSize: 11,
                              fontWeight: 700,
                              padding: '3px 10px',
                              cursor: pendingMarhalah ? 'pointer' : 'not-allowed',
                              opacity: pendingMarhalah ? 1 : 0.5
                            }}
                          >Simpan</button>
                          <button
                            onClick={() => setEditingMarhalah(false)}
                            style={{
                              background: 'transparent',
                              border: `1px solid ${C.dim}`,
                              borderRadius: 6,
                              color: C.muted,
                              fontSize: 11,
                              padding: '3px 8px',
                              cursor: 'pointer'
                            }}
                          >Batal</button>
                        </>
                      ) : (
                        <>
                          <span style={{
                            background: selectedSession.marhalah ? `${C.primary}20` : `${C.warn}20`,
                            color: selectedSession.marhalah ? C.primary : C.warn,
                            border: `1px solid ${selectedSession.marhalah ? C.primary : C.warn}55`,
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            padding: '2px 8px'
                          }}>
                            {selectedSession.marhalah || '⚠️ Belum diisi'}
                          </span>
                          <button
                            onClick={() => { setPendingMarhalah(selectedSession.marhalah || ''); setEditingMarhalah(true); }}
                            style={{
                              background: 'transparent',
                              border: `1px solid ${C.gold}60`,
                              borderRadius: 6,
                              color: C.gold,
                              fontSize: 10,
                              fontWeight: 600,
                              padding: '2px 8px',
                              cursor: 'pointer'
                            }}
                          >✏️ Edit</button>
                        </>
                      )}
                    </div>
                  )}
                </div>

                <button
                  onClick={closeDetailModal}
                  style={{
                    background: 'transparent',
                    border: `1px solid ${C.dim}`,
                    color: C.muted,
                    borderRadius: 8,
                    width: 32,
                    height: 32,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    fontSize: 18,
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = C.err;
                    e.currentTarget.style.borderColor = C.err;
                    e.currentTarget.style.color = '#fff';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = 'transparent';
                    e.currentTarget.style.borderColor = C.dim;
                    e.currentTarget.style.color = C.muted;
                  }}
                >
                  ✕
                </button>
              </div>

              {/* Modal Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: 24 }}>
                {/* Summary Stats (Standar LPTQ - IC At-Tauhid) */}
                {(() => {
                  const student = students.find(s => s.id === selectedSession.santri_id || s.nama.toLowerCase() === (selectedSession.santri_name || '').toLowerCase());
                  const grad = checkSessionGraduation(selectedSession, student);
                  const isPass = grad.isPass;

                  return (
                    <>
                      <div style={{ 
                        display: 'grid', 
                        gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', 
                        gap: 12,
                        marginBottom: 16
                      }}>
                        <div style={{ background: C.bg, borderRadius: 10, padding: 16, textAlign: 'center' }}>
                          <div style={{ fontSize: 24, fontWeight: 700, color: grad.isMta ? (grad.hafalan >= grad.kkmHafalan ? C.gold : C.err) : C.gold }}>
                            {formatScore(grad.hafalan)}
                          </div>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', marginTop: 4 }}>
                            {grad.isMta ? `Hafalan (KKM ${grad.kkmHafalan})` : 'Hafalan'}
                          </div>
                        </div>
                        <div style={{ background: C.bg, borderRadius: 10, padding: 16, textAlign: 'center' }}>
                          <div style={{ 
                            fontSize: 24, 
                            fontWeight: 700, 
                            color: grad.tajwid === null ? C.muted : (grad.isMta ? (grad.tajwid >= grad.kkmTajwid ? C.primary : C.err) : C.primary)
                          }}>
                            {grad.tajwid !== null ? formatScore(grad.tajwid) : '-'}
                          </div>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', marginTop: 4 }}>
                            {grad.isMta ? `Tajwid (Min ${grad.kkmTajwid})` : 'Tajwid'}
                          </div>
                        </div>
                        <div style={{ background: C.bg, borderRadius: 10, padding: 16, textAlign: 'center' }}>
                          <div style={{ 
                            fontSize: 24, 
                            fontWeight: 700, 
                            color: grad.scoreAkhir >= grad.kkmAkhir ? C.ok : C.err 
                          }}>
                            {formatScore(grad.scoreAkhir)}
                          </div>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', marginTop: 4 }}>
                            Nilai Akhir (KKM {grad.kkmAkhir})
                          </div>
                        </div>
                        <div style={{ background: C.bg, borderRadius: 10, padding: 16, textAlign: 'center' }}>
                          <div style={{ 
                            fontSize: 16, 
                            fontWeight: 700, 
                            color: isPass ? C.ok : C.err,
                            marginTop: 4
                          }}>
                            {isPass ? '✅ Lulus' : '❌ Tidak Lulus'}
                          </div>
                          <div style={{ fontSize: 11, color: C.muted, textTransform: 'uppercase', marginTop: 4 }}>
                            {grad.isMta ? 'Status (3 Pilar MTA)' : 'Status Kelulusan'}
                          </div>
                        </div>
                      </div>

                      {/* Info Alert jika Tidak Lulus */}
                      {!isPass && grad.reason && (
                        <div style={{
                          background: `${C.err}15`,
                          border: `1px solid ${C.err}40`,
                          borderRadius: 8,
                          padding: '10px 14px',
                          fontSize: 12,
                          color: C.err,
                          marginBottom: 20,
                          display: 'flex',
                          alignItems: 'center',
                          gap: 8
                        }}>
                          <span>⚠️</span>
                          <span><strong>Evaluasi Kelulusan:</strong> {grad.reason}. Sesuai kebijakan lembaga, santri wajib mengulang ujian secara penuh.</span>
                        </div>
                      )}
                    </>
                  );
                })()}

                {/* Tajwid Breakdown */}
                {selectedSession.tajwid && (
                  <div style={{ marginBottom: 24 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, color: C.gold, marginBottom: 12 }}>
                      📊 Penilaian Tajwid
                    </h3>
                    {selectedSession.tajwid.assessments && Object.keys(selectedSession.tajwid.assessments).length > 0 ? (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 10 }}>
                        {Object.entries(selectedSession.tajwid.assessments).map(([catKey, catVal]) => {
                          const clusterInfo = TAJWID_CLUSTERS.find(c => c.id === catKey);
                          const label = clusterInfo ? `${clusterInfo.label} (${clusterInfo.maxScore})` : catKey;
                          return (
                            <div key={catKey} style={{ background: C.bg, borderRadius: 8, padding: 12, textAlign: 'center' }}>
                              <div style={{ fontSize: 14, fontWeight: 700, color: C.ok }}>{catVal}</div>
                              <div style={{ fontSize: 11, color: C.muted, textTransform: 'capitalize', marginTop: 2 }}>{label}</div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(100px, 1fr))', gap: 10 }}>
                        {selectedSession.tajwid.makhraj !== undefined && (
                          <div style={{ background: C.bg, borderRadius: 8, padding: 12, textAlign: 'center' }}>
                            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{selectedSession.tajwid.makhraj}</div>
                            <div style={{ fontSize: 10, color: C.muted }}>Makhraj</div>
                          </div>
                        )}
                        {selectedSession.tajwid.sifat !== undefined && (
                          <div style={{ background: C.bg, borderRadius: 8, padding: 12, textAlign: 'center' }}>
                            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{selectedSession.tajwid.sifat}</div>
                            <div style={{ fontSize: 10, color: C.muted }}>Sifat</div>
                          </div>
                        )}
                        {selectedSession.tajwid.ghunnah !== undefined && (
                          <div style={{ background: C.bg, borderRadius: 8, padding: 12, textAlign: 'center' }}>
                            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{selectedSession.tajwid.ghunnah}</div>
                            <div style={{ fontSize: 10, color: C.muted }}>Ghunnah</div>
                          </div>
                        )}
                        {selectedSession.tajwid.mad !== undefined && (
                          <div style={{ background: C.bg, borderRadius: 8, padding: 12, textAlign: 'center' }}>
                            <div style={{ fontSize: 18, fontWeight: 700, color: C.text }}>{selectedSession.tajwid.mad}</div>
                            <div style={{ fontSize: 10, color: C.muted }}>Mad</div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Soal List */}
                <div>
                  <h3 style={{ fontSize: 14, fontWeight: 600, color: C.gold, marginBottom: 12 }}>
                    📝 Daftar Soal ({selectedSession.soal?.length || 0})
                  </h3>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {(selectedSession.soal || []).map((soal, idx) => (
                      <div 
                        key={idx}
                        style={{
                          background: C.bg,
                          border: `1px solid ${C.cardB}`,
                          borderRadius: 10,
                          padding: 16
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 10, flexWrap: 'wrap', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <span style={{ 
                              background: C.card, 
                              color: C.gold, 
                              width: 28, 
                              height: 28, 
                              borderRadius: '50%', 
                              display: 'flex', 
                              alignItems: 'center', 
                              justifyContent: 'center',
                              fontSize: 12,
                              fontWeight: 700
                            }}>
                              {idx + 1}
                            </span>
                            <span style={{ 
                              fontSize: 11, 
                              fontWeight: 600, 
                              color: C.primary,
                              background: `${C.primary}20`,
                              padding: '4px 10px',
                              borderRadius: 6
                            }}>
                              {soal.tipe}
                            </span>
                            <span style={{ fontSize: 11, color: C.muted }}>
                              {soal.level}
                            </span>
                          </div>
                          {soal.skor !== undefined && soal.skor !== null && (
                            <span style={{ 
                              fontSize: 16, 
                              fontWeight: 700, 
                              color: soal.skor >= 86 ? C.ok : C.err 
                            }}>
                              {soal.skor}
                            </span>
                          )}
                        </div>
                        
                        <div style={{ fontSize: 13, color: C.text, marginBottom: 8 }}>
                          <strong style={{ color: C.muted }}>Pertanyaan:</strong> {soal.pertanyaan}
                        </div>
                        
                        {soal.tampil && (
                          <div style={{ 
                            fontFamily: "'Amiri', serif", 
                            direction: 'rtl', 
                            textAlign: 'right', 
                            fontSize: 18, 
                            lineHeight: 1.8, 
                            color: C.gold,
                            background: C.card,
                            padding: 12,
                            borderRadius: 8,
                            marginBottom: 8
                          }}>
                            {soal.tampil}
                          </div>
                        )}
                        
                        {soal.jawaban_ref && (
                          <div style={{ fontSize: 12, color: C.muted }}>
                            <strong>Jawaban:</strong> {soal.jawaban_info || soal.jawaban_ref}
                          </div>
                        )}
                        
                        {/* Kesalahan Tajwid */}
                        {(soal.kr || soal.ks || soal.kb) && (
                          <div style={{ 
                            marginTop: 10, 
                            padding: 10, 
                            background: C.card, 
                            borderRadius: 6,
                            fontSize: 11
                          }}>
                            <strong style={{ color: C.warn }}>Kesalahan:</strong>
                            {soal.kr > 0 && <span style={{ marginLeft: 8, color: C.err }}>KR: {soal.kr}</span>}
                            {soal.ks > 0 && <span style={{ marginLeft: 8, color: C.warn }}>KS: {soal.ks}</span>}
                            {soal.kb > 0 && <span style={{ marginLeft: 8, color: C.muted }}>KB: {soal.kb}</span>}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Catatan */}
                {selectedSession.catatan && (
                  <div style={{ marginTop: 24 }}>
                    <h3 style={{ fontSize: 14, fontWeight: 600, color: C.gold, marginBottom: 12 }}>
                      📌 Catatan Penguji
                    </h3>
                    <div style={{ 
                      background: C.bg, 
                      border: `1px solid ${C.cardB}`, 
                      borderRadius: 10, 
                      padding: 16,
                      fontSize: 13,
                      color: C.text,
                      lineHeight: 1.6
                    }}>
                      {selectedSession.catatan}
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div style={{
                padding: '16px 24px',
                borderTop: `1px solid ${C.cardB}`,
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 12
              }}>
                <button
                  onClick={() => {
                    const otherSessions = sessions.filter(s => s.santri_id === selectedSession.santri_id && s.id !== selectedSession.id);
                    if (otherSessions.length > 0) {
                      toast({ title: `Total ujian ${selectedSession.santri_name}: ${otherSessions.length + 1}`, description: 'Termasuk sesi yang sedang dibuka.' });
                    } else {
                      toast({ title: `Ini satu-satunya ujian dari ${selectedSession.santri_name}` });
                    }
                  }}
                  style={{
                    background: `${C.gold}20`,
                    border: `1px solid ${C.gold}`,
                    color: C.gold,
                    borderRadius: 8,
                    padding: '8px 16px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  📋 Lihat Semua Ujian Santri Ini
                </button>
                {isAdmin && (
                  <button
                    onClick={() => {
                      if (selectedSession) {
                        handleDeleteSession(selectedSession.id, selectedSession.santri_name);
                        closeDetailModal();
                      }
                    }}
                    style={{
                      background: 'rgba(239, 68, 68, 0.15)',
                      border: '1px solid rgba(239, 68, 68, 0.35)',
                      color: '#EF4444',
                      borderRadius: 8,
                      padding: '8px 16px',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s'
                    }}
                  >
                    🗑️ Hapus Ujian Ini
                  </button>
                )}
                {isCertificateEligible(selectedSession) && (
                  <button
                    onClick={() => handleDownloadSessionCertificate(selectedSession)}
                    style={{
                      background: isDarkMode ? 'rgba(201, 168, 76, 0.2)' : 'rgba(201, 168, 76, 0.12)',
                      border: `1px solid ${isDarkMode ? 'rgba(201, 168, 76, 0.4)' : 'rgba(201, 168, 76, 0.3)'}`,
                      color: C.gold,
                      borderRadius: 8,
                      padding: '8px 16px',
                      fontSize: 13,
                      fontWeight: 600,
                      cursor: 'pointer',
                      transition: 'all 0.2s',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 6
                    }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.background = C.gold;
                      e.currentTarget.style.color = '#000000';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.background = isDarkMode ? 'rgba(201, 168, 76, 0.2)' : 'rgba(201, 168, 76, 0.12)';
                      e.currentTarget.style.color = C.gold;
                    }}
                  >
                    🏅 Download Sertifikat (PDF)
                  </button>
                )}
                <button
                  onClick={() => handleExportSinglePDF(selectedSession)}
                  style={{
                    background: isDarkMode ? 'rgba(34, 197, 94, 0.2)' : 'rgba(22, 163, 74, 0.12)',
                    border: `1px solid ${isDarkMode ? 'rgba(34, 197, 94, 0.4)' : 'rgba(22, 163, 74, 0.25)'}`,
                    color: isDarkMode ? '#4ADE80' : '#16A34A',
                    borderRadius: 8,
                    padding: '8px 16px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(34, 197, 94, 0.3)' : 'rgba(22, 163, 74, 0.2)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isDarkMode ? 'rgba(34, 197, 94, 0.2)' : 'rgba(22, 163, 74, 0.12)';
                  }}
                >
                  🖨️ Cetak Hasil (PDF)
                </button>
                <button
                  onClick={closeDetailModal}
                  style={{
                    background: C.primary,
                    border: 'none',
                    color: '#fff',
                    borderRadius: 8,
                    padding: '8px 20px',
                    fontSize: 13,
                    fontWeight: 600,
                    cursor: 'pointer',
                    transition: 'all 0.2s'
                  }}
                >
                  Tutup
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Floating Bulk Delete Action Bar */}
        {isAdmin && (() => {
          const selectedCount = Object.keys(selectedSantri).filter(k => selectedSantri[k]).length;
          if (selectedCount === 0) return null;
          return (
            <div style={{
              position: 'fixed',
              bottom: 24,
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 9999,
              background: '#131D30',
              border: '2px solid #EF4444',
              borderRadius: 14,
              padding: '12px 24px',
              boxShadow: '0 8px 32px rgba(0, 0, 0, 0.6)',
              display: 'flex',
              alignItems: 'center',
              gap: 16,
              animation: 'fadeIn 0.2s ease-out'
            }}>
              <span style={{ fontSize: 14, fontWeight: 700, color: '#F0EAD6' }}>
                📌 {selectedCount} kartu terpilih
              </span>
              <button
                onClick={handleDeleteSelectedGroups}
                style={{
                  background: '#DC2626',
                  color: '#FFFFFF',
                  border: 'none',
                  borderRadius: 8,
                  padding: '8px 16px',
                  fontWeight: 700,
                  fontSize: 13,
                  cursor: 'pointer',
                  boxShadow: '0 2px 8px rgba(220, 38, 38, 0.4)'
                }}
              >
                🗑️ Hapus Terpilih ({selectedCount})
              </button>
              <button
                onClick={() => setSelectedSantri({})}
                style={{
                  background: 'transparent',
                  color: '#8AA1C7',
                  border: '1px solid #3A4D6A',
                  borderRadius: 8,
                  padding: '8px 12px',
                  fontSize: 13,
                  cursor: 'pointer'
                }}
              >
                Batal
              </button>
            </div>
          );
        })()}
      </div>
    </>
  );
};

const HasilUjianPage: React.FC = () => {
  const { role, roles, institution } = useAuth();
  const { canAccess, loading: permLoading } = useMenuPermissions();
  const navigate = useNavigate();

  const isAllowed = permLoading
    ? true
    : canAccess('/hasil-ujian', [role || '', ...(roles || [])], institution || '');

  if (!permLoading && !isAllowed) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 p-6">
        <div className="max-w-md w-full bg-white dark:bg-slate-900 rounded-3xl shadow-xl border border-slate-200 dark:border-slate-800 p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-2xl bg-red-100 dark:bg-red-900/30 flex items-center justify-center mx-auto text-3xl">
            🔒
          </div>
          <h2 className="text-xl font-black text-slate-800 dark:text-white">Akses Ditutup</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Halaman Hasil Ujian belum dibuka untuk unit Anda saat ini.
            Hubungi Admin jika ada pertanyaan.
          </p>
          <button
            onClick={() => navigate('/')}
            className="mt-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-xl transition-colors"
          >
            ← Kembali ke Beranda
          </button>
        </div>
      </div>
    );
  }

  return <HasilUjianContent />;
};

export default HasilUjianPage;
