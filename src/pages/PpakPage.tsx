import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useConfirm, usePrompt } from '@/components/layout';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { isSameTeacher } from '@/hooks/useStudentData';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';
import { uploadAudioToSupabase } from '@/lib/supabase-storage';
import { listUserProfiles } from '@/services/userProfileService';
import {
  savePpakPeserta,
  saveBatchPpakPeserta,
  deletePpakPeserta,
  savePpakPlacement,
  saveBatchPpakPlacement,
  saveBatchPpakKehadiran,
  savePpakAbsensiLog,
  deletePpakAbsensiLog,
  clearAllPpakAbsensiLogs,
  savePpakHalaqahGroup,
  saveBatchPpakHalaqahGroups,
  saveBatchPpakNilai,
  saveBatchPpakKelulusan,
  savePpakSettings,
  fetchAllPpakDataFromFirestore,
  autoSeedOrMigrateToFirestore
} from '@/services/ppakFirebaseService';
import { 
  Home, 
  BookOpen, 
  FileText, 
  Users, 
  CheckCircle, 
  Calendar, 
  Award, 
  Lock, 
  Search, 
  Plus, 
  TrendingUp, 
  Download, 
  Printer, 
  ArrowRight,
  User,
  Heart,
  ChevronRight,
  ShieldAlert,
  Save,
  Trash2,
  Edit,
  Phone,
  Zap,
  Copy,
  Share2,
  Link2
} from 'lucide-react';

// Google Sheets API Web App URL (Fallback / Migration Source)
const API_URL = "https://script.google.com/macros/s/AKfycbxXmZx_iCXKnGmukNAICli-0BBS6K3DyZaDkKs8XNlJE6oT4lDWUG1cKL354zK-zEKEFQ/exec";

interface Peserta {
  id: string;
  nama: string;
  wa: string;
  anak: string;
  jenjang: string;
  status: string;
  gender: string;
  tglLahir: string;
  alamat: string;
  pekerjaan: string;
  kemampuan: string;
  komitmen: boolean;
  kelas?: string;
  halaqah?: string;
  guru?: string;
  audioUrl?: string;
}

interface Placement {
  id: string;
  nama?: string;
  nilai: number;
  marhalah: string;
  penguji: string;
  tanggal: string;
  audioUrl?: string;
}

interface Kehadiran {
  id: string;
  nama: string;
  hadir: number;
  izin: number;
  alfa: number;
}

interface AbsensiLog {
  id: string;
  tanggal: string;
  sesi: string;
  guru: string;
  halaqah: string;
  waktu: string;
  detail: Record<string, 'hadir' | 'izin' | 'alfa'>;
}

interface Nilai {
  id: string;
  nama: string;
  marhalah: string;
  uts: number;
  uas: number;
}

interface Kelulusan {
  id: string;
  nama: string;
  marhalah: string;
  lulus: boolean | string;
  syahadah: string;
}

interface HalaqahGroup {
  id: string;
  nama: string;
  marhalah: string;
  gurus: string[];
  pesertaIds: string[];
}

export const DEFAULT_PPAK_GROUPS: HalaqahGroup[] = [
  {
    id: "grp-ppak-01",
    nama: "Halaqah PPAK001-01",
    marhalah: "At-Ta'sis",
    gurus: ["Annur Rahmah", "Dila Astriani Sari, S.Pd."],
    pesertaIds: ["PPAK-2026-062", "PPAK-2026-065", "PPAK-2026-080", "PPAK-2026-084", "PPAK-2026-072", "PPAK-2026-006", "PPAK-2026-007"]
  },
  {
    id: "grp-ppak-02",
    nama: "Halaqah PPAK001-02",
    marhalah: "At-Tahsin",
    gurus: ["Shelamita Apriza", "Dasni Faza Nurlisya"],
    pesertaIds: ["PPAK-2026-004", "PPAK-2026-010", "PPAK-2026-012", "PPAK-2026-018", "PPAK-2026-019", "PPAK-2026-032"]
  },
  {
    id: "grp-ppak-03",
    nama: "Halaqah PPAK001-03",
    marhalah: "At-Tahsin",
    gurus: ["Hasna", "Naysha"],
    pesertaIds: ["PPAK-2026-034", "PPAK-2026-036", "PPAK-2026-038", "PPAK-2026-042", "PPAK-2026-045", "PPAK-2026-047", "PPAK-2026-049"]
  },
  {
    id: "grp-ppak-04",
    nama: "Halaqah PPAK001-04",
    marhalah: "At-Tahsin",
    gurus: ["Annisa Novia", "Desi Sandra, A.Md."],
    pesertaIds: ["PPAK-2026-041", "PPAK-2026-053", "PPAK-2026-054", "PPAK-2026-057", "PPAK-2026-059", "PPAK-2026-060", "PPAK-2026-061", "PPAK-2026-031"]
  },
  {
    id: "grp-ppak-05",
    nama: "Halaqah PPAK001-05",
    marhalah: "At-Tahsin",
    gurus: ["Tatik", "Muzalifah"],
    pesertaIds: ["PPAK-2026-063", "PPAK-2026-067", "PPAK-2026-070", "PPAK-2026-073", "PPAK-2026-078", "PPAK-2026-081", "PPAK-2026-083", "PPAK-2026-087"]
  },
  {
    id: "grp-ppak-06",
    nama: "Halaqah PPAK001-06",
    marhalah: "At-Tahsin",
    gurus: ["Nurhayati Hasibuan, S.E.", "Nur Azizah"],
    pesertaIds: ["PPAK-2026-002", "PPAK-2026-005", "PPAK-2026-008", "PPAK-2026-015", "PPAK-2026-020", "PPAK-2026-021", "PPAK-2026-023", "PPAK-2026-024"]
  },
  {
    id: "grp-ppak-07",
    nama: "Halaqah PPAK001-07",
    marhalah: "At-Tahsin",
    gurus: ["Rahma Kemala Putri", "Kirana Ramadhanty"],
    pesertaIds: ["PPAK-2026-027", "PPAK-2026-028", "PPAK-2026-037", "PPAK-2026-029", "PPAK-2026-039", "PPAK-2026-048", "PPAK-2026-051", "PPAK-2026-026"]
  },
  {
    id: "grp-ppak-08",
    nama: "Halaqah PPAK001-08",
    marhalah: "At-Tahsin",
    gurus: ["Elisa Refia", "Rahayu"],
    pesertaIds: ["PPAK-2026-055", "PPAK-2026-064", "PPAK-2026-071", "PPAK-2026-074", "PPAK-2026-075", "PPAK-2026-082"]
  },
  {
    id: "grp-ppak-09",
    nama: "Halaqah PPAK001-09",
    marhalah: "At-Tahsin",
    gurus: ["Alim Aswari", "Muhammad Nazori", "Mahmudin"],
    pesertaIds: ["PPAK-2026-030", "PPAK-2026-079", "PPAK-2026-068", "PPAK-2026-025", "PPAK-2026-009", "PPAK-2026-013", "PPAK-2026-066", "PPAK-2026-077"]
  },
  {
    id: "grp-ppak-10",
    nama: "Halaqah PPAK001-10",
    marhalah: "At-Tahsin",
    gurus: ["Nur Kholis", "Wahito", "Basrial"],
    pesertaIds: ["PPAK-2026-003", "PPAK-2026-011", "PPAK-2026-014", "PPAK-2026-016", "PPAK-2026-022", "PPAK-2026-017", "PPAK-2026-033", "PPAK-2026-035"]
  },
  {
    id: "grp-ppak-11",
    nama: "Halaqah PPAK001-11",
    marhalah: "At-Tahsin",
    gurus: ["Tamrin", "Sugeng Purnomo", "Romadhona"],
    pesertaIds: ["PPAK-2026-044", "PPAK-2026-050", "PPAK-2026-076", "PPAK-2026-046", "PPAK-2026-086", "PPAK-2026-040", "PPAK-2026-043", "PPAK-2026-085"]
  }
];

const DUMMY_PESERTA: Peserta[] = [
  { id: "PPAK-2026-001", nama: "Ahmad Fauzi", wa: "081234567890", anak: "Zaky Fauzi", jenjang: "SD", status: "Aktif", gender: "L", tglLahir: "Jakarta, 12-05-1990", alamat: "Jl. Mawar No. 12, Jakarta", pekerjaan: "Karyawan Swasta", kemampuan: "Pernah mengikuti Tahsin", komitmen: true },
  { id: "PPAK-2026-002", nama: "Fatimah Azzahra", wa: "089876543210", anak: "Sofia Azzahra", jenjang: "TK", status: "Grup WA", gender: "P", tglLahir: "Bandung, 22-09-1993", alamat: "Jl. Melati No. 5, Bandung", pekerjaan: "Ibu Rumah Tangga", kemampuan: "Masih Iqra'", komitmen: true },
  { id: "PPAK-2026-003", nama: "Budi Santoso", wa: "085678901234", anak: "Rian Santoso", jenjang: "SMP", status: "Terverifikasi", gender: "L", tglLahir: "Surabaya, 05-02-1988", alamat: "Jl. Dahlia No. 40, Surabaya", pekerjaan: "Wiraswasta", kemampuan: "Sudah membaca Al-Qur'an", komitmen: true },
  { id: "PPAK-2026-004", nama: "Dewi Lestari", wa: "082189076543", anak: "Aulia Lestari", jenjang: "SMA", status: "Pending", gender: "P", tglLahir: "Yogyakarta, 18-11-1995", alamat: "Jl. Anggrek No. 8, Yogyakarta", pekerjaan: "Guru", kemampuan: "Belum bisa membaca", komitmen: true }
];

const DUMMY_PLACEMENT: Placement[] = [
  { id: "PPAK-2026-001", nilai: 85, marhalah: "At-Tartil", penguji: "Ustadz Husein", tanggal: "2026-07-10" },
  { id: "PPAK-2026-002", nilai: 60, marhalah: "At-Tahsin", penguji: "Ustadzah Aisyah", tanggal: "2026-07-11" },
  { id: "PPAK-2026-003", nilai: 55, marhalah: "At-Ta'sis", penguji: "Ustadz Husein", tanggal: "2026-07-10" }
];

const DUMMY_KEHADIRAN: Kehadiran[] = [
  { id: "PPAK-2026-001", nama: "Ahmad Fauzi", hadir: 8, izin: 1, alfa: 0 },
  { id: "PPAK-2026-002", nama: "Fatimah Azzahra", hadir: 7, izin: 0, alfa: 2 },
  { id: "PPAK-2026-003", nama: "Budi Santoso", hadir: 9, izin: 0, alfa: 0 }
];

const DUMMY_NILAI: Nilai[] = [
  { id: "PPAK-2026-001", nama: "Ahmad Fauzi", marhalah: "At-Tartil", uts: 80, uas: 85 },
  { id: "PPAK-2026-002", nama: "Fatimah Azzahra", marhalah: "At-Tahsin", uts: 70, uas: 65 },
  { id: "PPAK-2026-003", nama: "Budi Santoso", marhalah: "At-Ta'sis", uts: 75, uas: 80 }
];

const DUMMY_KELULUSAN: Kelulusan[] = [
  { id: "PPAK-2026-001", nama: "Ahmad Fauzi", marhalah: "At-Tartil", lulus: "Lulus", syahadah: "SYAHADAH/PPAK-2026/001" },
  { id: "PPAK-2026-003", nama: "Budi Santoso", marhalah: "At-Ta'sis", lulus: "Lulus", syahadah: "SYAHADAH/PPAK-2026/002" }
];

// Helper to sanitize phone numbers for WhatsApp wa.me links
const formatWaNumber = (phoneStr?: string): string => {
  if (!phoneStr) return '6285268680049';
  let cleaned = phoneStr.replace(/\D/g, '');
  if (cleaned.startsWith('0')) {
    cleaned = '62' + cleaned.slice(1);
  } else if (cleaned.startsWith('8')) {
    cleaned = '62' + cleaned;
  }
  return cleaned.length >= 8 ? cleaned : '6285268680049';
};

// Helper to convert Google Drive links to direct HTML5 audio CDN streams
const formatAudioUrl = (url?: string): string => {
  if (!url) return '';
  if (url.includes('drive.google.com') || url.includes('googleusercontent.com')) {
    const match = url.match(/id=([a-zA-Z0-9_-]+)/) || url.match(/\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://lh3.googleusercontent.com/d/${match[1]}`;
    }
  }
  return url;
};

// Helper for fuzzy gender matching (handles Laki-laki, Ikhwan, L, Perempuan, Akhwat, P)
const matchesGender = (pGender?: string, targetFilter?: string): boolean => {
  if (!targetFilter) return true;
  const g = (pGender || '').toLowerCase().trim();
  const f = targetFilter.toLowerCase().trim();
  if (f.includes('perempuan') || f.includes('akhwat') || f === 'p') {
    return g.includes('perempuan') || g.includes('akhwat') || g === 'p';
  }
  if (f.includes('laki') || f.includes('ikhwan') || f === 'l') {
    return g.includes('laki') || g.includes('ikhwan') || g === 'l';
  }
  return g === f;
};

// Helper for robust participant ID matching (e.g., PPAK-2026-007 vs PPAK-2026-7 vs 007)
const isSameParticipantId = (id1?: string, id2?: string): boolean => {
  if (!id1 || !id2) return false;
  const s1 = id1.trim().toUpperCase();
  const s2 = id2.trim().toUpperCase();
  if (s1 === s2) return true;

  const clean1 = s1.replace(/[^A-Z0-9]/g, '');
  const clean2 = s2.replace(/[^A-Z0-9]/g, '');
  if (clean1 === clean2) return true;

  // Extract trailing digits after last non-digit (e.g., "PPAK-2026-007" -> "007")
  const match1 = s1.match(/\d+$/);
  const match2 = s2.match(/\d+$/);
  if (match1 && match2) {
    const n1 = parseInt(match1[0], 10);
    const n2 = parseInt(match2[0], 10);
    if (!isNaN(n1) && !isNaN(n2) && n1 === n2) return true;
  }

  return false;
};

const PpakPage = () => {
  const { role, displayName } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const prompt = usePrompt();
  const { authorizedStaffList: initialStaffList } = useAuthorizedStaff() || {};
  const [rtdbStaffUsers, setRtdbStaffUsers] = useState<any[]>([]);

  // OPTIMIZED: Users - one-time fetch (staff list jarang berubah)
  useEffect(() => {
    listUserProfiles().then((users) => {
      const staffArr = users
        .map((u) => {
          const name = String(u.displayName || u.nama || u.name || '').trim();
          const email = String(u.email || '').toLowerCase().trim();
          const roleStr = String(u.role || '').toLowerCase();
          const pos = u.position || '';
          if (name && !email.endsWith('@ortu.icentre.id') && roleStr !== 'ortu') {
            return { id: u.uid, name, email, position: pos || 'Staff', gender: u.gender || 'Ikhwan' };
          }
          return null;
        })
        .filter(Boolean) as any[];
      setRtdbStaffUsers(staffArr);
    });
  }, []);

  // Combined staff list from both authorizedStaff and RTDB users, deduplicated by email
  const rawStaffList = useMemo(() => {
    const emailMap = new Map<string, any>();
    
    // 1. Initial list from authorizedStaff
    (initialStaffList || []).forEach(st => {
      const email = (st.email || '').toLowerCase().trim();
      if (email) {
        emailMap.set(email, st);
      } else if (st.name) {
        emailMap.set(st.name.toLowerCase().trim(), st);
      }
    });

    // 2. Override with latest profile names from RTDB users
    rtdbStaffUsers.forEach(st => {
      const email = (st.email || '').toLowerCase().trim();
      if (email && emailMap.has(email)) {
        const existing = emailMap.get(email);
        emailMap.set(email, {
          ...existing,
          name: st.name || existing.name,
          position: existing.position || st.position
        });
      } else if (email) {
        emailMap.set(email, st);
      }
    });

    return Array.from(emailMap.values()).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  }, [initialStaffList, rtdbStaffUsers]);

  const guruTahfizhList = useMemo(() => {
    if (!Array.isArray(rawStaffList)) return [];
    return rawStaffList.filter(st => {
      const pos = (st.position || '').toLowerCase().trim();
      const role = (st.role || '').toLowerCase().trim();
      return (
        pos.includes('tahfizh') || pos.includes('tahfidz') || pos.includes('halaqah') ||
        role.includes('tahfidz') || role.includes('tahfizh') || role.includes('halaqah') ||
        punyaPenugasanHalaqah(st)
      );
    });
  }, [rawStaffList]);
  
  // Navigation State
  const [currentTab, setCurrentTab] = useState<'landing' | 'register' | 'portal' | 'admin' | 'guruAbsen'>(() => {
    const params = new URLSearchParams(window.location.search);
    const tab = (params.get('tab') || '').toLowerCase();
    const audio = params.get('audio') === 'true' || params.get('action') === 'audio' || params.get('mode') === 'audio';
    if (tab === 'register' || tab === 'portal' || tab === 'admin' || tab === 'guruabsen') {
      if (tab === 'guruabsen') return 'guruAbsen';
      return tab as any;
    }
    if (tab === 'absen' || tab === 'guru' || tab === 'presensi' || tab === 'halaqah') return 'guruAbsen';
    if (audio) return 'register';
    return 'landing';
  });
  const [adminSubTab, setAdminSubTab] = useState<'peserta' | 'placement' | 'halaqah' | 'kehadiran' | 'nilai' | 'kelulusan' | 'pengaturan'>('peserta');
  
  // Group-Based Halaqah Management State
  const [halaqahGroups, setHalaqahGroups] = useState<HalaqahGroup[]>(() => {
    const saved = localStorage.getItem("ppak_halaqah_groups");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          // Automatic migration for grp-ppak-04: Replace 'Kania' with 'Desi Sandra, A.Md.'
          const cleaned = parsed.map((grp: HalaqahGroup) => {
            if (grp.id === 'grp-ppak-04') {
              const gurus = (grp.gurus || []).map(g => g === 'Kania' ? 'Desi Sandra, A.Md.' : g);
              if (!gurus.includes('Desi Sandra, A.Md.')) gurus.push('Desi Sandra, A.Md.');
              return { ...grp, gurus: gurus.filter(g => g !== 'Kania') };
            }
            return grp;
          });
          localStorage.setItem("ppak_halaqah_groups", JSON.stringify(cleaned));
          return cleaned;
        }
      } catch (e) {}
    }
    localStorage.setItem("ppak_halaqah_groups", JSON.stringify(DEFAULT_PPAK_GROUPS));
    return DEFAULT_PPAK_GROUPS;
  });
  const [showHalaqahModal, setShowHalaqahModal] = useState(false);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [groupNama, setGroupNama] = useState('');
  const [groupMarhalah, setGroupMarhalah] = useState('At-Tahsin');
  const [groupSelectedGurus, setGroupSelectedGurus] = useState<string[]>([]);
  const [groupSelectedPesertaIds, setGroupSelectedPesertaIds] = useState<string[]>([]);
  const [groupSearchQuery, setGroupSearchQuery] = useState('');
  const [hideAssignedInModal, setHideAssignedInModal] = useState(true);
  const [modalFilterGender, setModalFilterGender] = useState('');
  const [modalFilterKemampuan, setModalFilterKemampuan] = useState('');
  const [modalGuruSearch, setModalGuruSearch] = useState('');
  const [modalGuruSource, setModalGuruSource] = useState<'all' | 'tahfizh'>('all');
  
  // Admin Filter States (Spreadsheet-Style Multi-Criteria Filters)
  const [filterKemampuan, setFilterKemampuan] = useState('');
  const [filterJenjang, setFilterJenjang] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterMarhalah, setFilterMarhalah] = useState('');
  const [filterHalaqahStatus, setFilterHalaqahStatus] = useState('');
  
  // Registration Settings State (Managed by Admin)
  const [settings, setSettings] = useState(() => {
    const saved = localStorage.getItem("ppak_settings");
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        suratTest: "QS. Al-Fatihah & QS. Ad-Dhuha",
        ...parsed
      };
    }
    return {
      status: "buka",
      startDate: "2026-07-22T08:00",
      endDate: "2026-07-30T20:00",
      waGroupUrl: "https://chat.whatsapp.com/IHaVab76nfO8MCaZ8iq5Ir",
      kuota: 100,
      suratTest: "QS. Al-Fatihah & QS. Ad-Dhuha",
      angkatan: "001"
    };
  });
  
  // Auth State
  const [isAdminAuthenticated, setIsAdminAuthenticated] = useState(false);
  const [showPasscodeModal, setShowPasscodeModal] = useState(false);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [passcodeError, setPasscodeError] = useState(false);

  // Database State
  const [pesertaList, setPesertaList] = useState<Peserta[]>([]);
  const [placementList, setPlacementList] = useState<Placement[]>([]);
  const [kehadiranList, setKehadiranList] = useState<Kehadiran[]>([]);
  const [absensiLogs, setAbsensiLogs] = useState<AbsensiLog[]>(() => {
    const saved = localStorage.getItem("ppak_absensi_logs");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      } catch (e) {}
    }
    return [];
  });
  const [selectedLogDetail, setSelectedLogDetail] = useState<AbsensiLog | null>(null);
  const [nilaiList, setNilaiList] = useState<Nilai[]>([]);
  const [kelulusanList, setKelulusanList] = useState<Kelulusan[]>([]);
  const [loadingSheets, setLoadingSheets] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    nama: '',
    gender: 'Laki-laki',
    tglLahir: '',
    wa: '',
    pekerjaan: '',
    alamat: '',
    anak: '',
    jenjang: '',
    kelas: '',
    halaqah: '',
    guru: '',
    kemampuan: 'Belum bisa membaca',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [showPedomanModal, setShowPedomanModal] = useState(false);
  const [registeredId, setRegisteredId] = useState('');

  // Portal State
  const [portalSearchId, setPortalSearchId] = useState('');
  const [searchResult, setSearchResult] = useState<{
    peserta: Peserta;
    placement: Placement;
    kehadiran: Kehadiran;
    nilai: Nilai;
    kelulusan?: Kelulusan;
  } | null>(null);
  const [searchError, setSearchError] = useState(false);

  // Admin spreadsheet search
  const [adminSearchQuery, setAdminSearchQuery] = useState('');

  // Guru Absen State
  const [guruAbsenTanggal, setGuruAbsenTanggal] = useState(() => new Date().toISOString().split('T')[0]);
  const [guruAbsenSesi, setGuruAbsenSesi] = useState('Pagi');
  const [guruAbsenDrafts, setGuruAbsenDrafts] = useState<Record<string, Record<string, 'hadir' | 'izin' | 'alfa' | 'none'>>>({});
  const [selectedGuruPerGroup, setSelectedGuruPerGroup] = useState<Record<string, string>>({});
  const [isSavingAbsen, setIsSavingAbsen] = useState(false);
  const [guruAbsenShowAll, setGuruAbsenShowAll] = useState(false);
  const [guruHalaqahShowAll, setGuruHalaqahShowAll] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [isUploadingAudio, setIsUploadingAudio] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [mediaRecorder, setMediaRecorder] = useState<MediaRecorder | null>(null);

  // Quick Audio Upload State (For Already Registered Participants)
  const [showQuickAudioModal, setShowQuickAudioModal] = useState(false);
  const [quickAudioId, setQuickAudioId] = useState('');
  const [quickAudioUrl, setQuickAudioUrl] = useState('');

  // Extract unique kemampuan options dynamically from pesertaList
  const kemampuanOptions = useMemo(() => {
    const set = new Set<string>();
    if (Array.isArray(pesertaList)) {
      pesertaList.forEach(p => {
        if (p.kemampuan && p.kemampuan.trim()) {
          set.add(p.kemampuan.trim());
        }
      });
    }
    return Array.from(set);
  }, [pesertaList]);

  // Multi-Criteria Filter Engine
  const filteredPesertaList = useMemo(() => {
    if (!Array.isArray(pesertaList)) return [];
    return pesertaList.filter(p => {
      // 1. Text Search Query
      const q = (adminSearchQuery || '').toLowerCase().trim();
      if (q) {
        const matchText = (p.nama || '').toLowerCase().includes(q) ||
                          (p.id || '').toLowerCase().includes(q) ||
                          (p.wa || '').includes(q) ||
                          (p.anak || '').toLowerCase().includes(q) ||
                          (p.guru || '').toLowerCase().includes(q) ||
                          (p.halaqah || '').toLowerCase().includes(q);
        if (!matchText) return false;
      }

      // 2. Filter Kemampuan
      if (filterKemampuan) {
        const kem = (p.kemampuan || '').toLowerCase().trim();
        if (kem !== filterKemampuan.toLowerCase().trim()) return false;
      }

      // 3. Filter Jenjang
      if (filterJenjang && (p.jenjang || '').toLowerCase().trim() !== filterJenjang.toLowerCase().trim()) {
        return false;
      }

      // 4. Filter Gender
      if (filterGender && !matchesGender(p.gender, filterGender)) {
        return false;
      }

      // 5. Filter Marhalah
      if (filterMarhalah) {
        const pl = Array.isArray(placementList) ? placementList.find(item => item.id === p.id) : undefined;
        const marhalahVal = pl ? pl.marhalah : 'Belum Test';
        if (filterMarhalah === 'Belum Test') {
          if (pl && pl.marhalah && pl.marhalah !== 'Belum Test') return false;
        } else if (marhalahVal.toLowerCase().trim() !== filterMarhalah.toLowerCase().trim()) {
          return false;
        }
      }

      // 6. Filter Status Halaqah
      if (filterHalaqahStatus) {
        const assignedGroup = halaqahGroups.find(grp => (grp.pesertaIds || []).includes(p.id));
        const hasHalaqah = !!assignedGroup || (p.halaqah && p.halaqah !== '-');
        if (filterHalaqahStatus === 'belum' && hasHalaqah) return false;
        if (filterHalaqahStatus === 'sudah' && !hasHalaqah) return false;
      }

      return true;
    });
  }, [pesertaList, placementList, halaqahGroups, adminSearchQuery, filterKemampuan, filterJenjang, filterGender, filterMarhalah, filterHalaqahStatus]);

  const resetAdminFilters = () => {
    setAdminSearchQuery('');
    setFilterKemampuan('');
    setFilterJenjang('');
    setFilterGender('');
    setFilterMarhalah('');
    setFilterHalaqahStatus('');
  };

  useEffect(() => {
    let interval: any;
    if (isRecording) {
      interval = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [isRecording]);

  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeTypes = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/aac', 'audio/ogg', 'audio/webm'];
      let selectedMime = '';
      for (const t of mimeTypes) {
        if (MediaRecorder.isTypeSupported(t)) {
          selectedMime = t;
          break;
        }
      }
      const options = selectedMime ? { mimeType: selectedMime } : undefined;
      const recorder = new MediaRecorder(stream, options);
      const chunks: Blob[] = [];
      
      recorder.ondataavailable = e => {
        if (e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        const finalMime = recorder.mimeType || selectedMime || 'audio/webm';
        const blob = new Blob(chunks, { type: finalMime });
        setIsUploadingAudio(true);
        toast({ title: '⏫ Mengunggah audio...', description: 'Mohon tunggu, rekaman sedang dikirim ke server.' });
        try {
          const cloudUrl = await uploadAudioToSupabase(blob, `rec_${Date.now()}`);
          setAudioUrl(cloudUrl);
          toast({ title: '✓ Rekaman Siap', description: 'Audio berhasil diunggah ke Firebase Storage.' });
        } catch (err) {
          console.error('Firebase Storage upload error:', err);
          toast({
            title: 'Gagal Unggah Audio',
            description: 'Koneksi bermasalah. Coba rekam ulang atau upload file.',
            variant: 'destructive'
          });
        } finally {
          setIsUploadingAudio(false);
        }
      };
      
      recorder.start();
      setMediaRecorder(recorder);
      setIsRecording(true);
      setRecordingTime(0);
    } catch (err) {
      toast({
        title: 'Izin Mikrofon Ditolak',
        description: 'Silakan beri izin mikrofon di browser Anda atau gunakan opsi Upload File Audio.',
        variant: 'destructive'
      });
    }
  };

  const stopRecording = () => {
    if (mediaRecorder && isRecording) {
      mediaRecorder.stop();
      mediaRecorder.stream.getTracks().forEach(track => track.stop());
      setIsRecording(false);
    }
  };

  const handleAudioFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 15 * 1024 * 1024) {
      toast({
        title: 'File Terlalu Besar',
        description: 'Maksimal ukuran file audio adalah 15 MB.',
        variant: 'destructive'
      });
      return;
    }
    setIsUploadingAudio(true);
    toast({ title: '⏫ Mengunggah file audio...', description: 'Mohon tunggu sebentar.' });
    try {
      const cloudUrl = await uploadAudioToSupabase(file, `file_${Date.now()}`);
      setAudioUrl(cloudUrl);
      toast({ title: '✓ Audio Berhasil Diunggah', description: 'File audio siap dikirimkan.' });
    } catch (err) {
      console.error('Firebase Storage file upload error:', err);
      toast({
        title: 'Gagal Unggah File',
        description: 'Gagal mengunggah ke server. Periksa koneksi dan coba lagi.',
        variant: 'destructive'
      });
    } finally {
      setIsUploadingAudio(false);
    }
  };

  const handlePortalAudioSave = (newAudio: string) => {
    if (!searchResult) return;
    const id = searchResult.peserta.id;
    saveAudioToStore(id, newAudio);
    
    const updatedPes = pesertaList.map(p => p.id === id ? { ...p, audioUrl: newAudio } : p);
    setPesertaList(updatedPes);
    
    const updatedPl = placementList.map(pl => pl.id === id ? { ...pl, audioUrl: newAudio } : pl);
    setPlacementList(updatedPl);
    
    setSearchResult({
      ...searchResult,
      peserta: { ...searchResult.peserta, audioUrl: newAudio },
      placement: { ...searchResult.placement, audioUrl: newAudio }
    });

    // Sync to Cloud Firestore
    const targetPeserta = pesertaList.find(p => p.id === id);
    if (targetPeserta) {
      savePpakPeserta({ ...targetPeserta, audioUrl: newAudio }).catch(e => console.warn("Firestore save audio error:", e));
    }
    const targetPlacement = placementList.find(pl => pl.id === id);
    if (targetPlacement) {
      savePpakPlacement({ ...targetPlacement, audioUrl: newAudio }).catch(e => console.warn("Firestore save placement audio error:", e));
    }

    // Async sync URL ke Google Sheets (Backup)
    fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "saveAudio", id, audioUrl: newAudio })
    }).catch(e => console.warn("Async online audio sync failed:", e));

    toast({
      title: '✓ Rekaman Audio Berhasil Terkirim!',
      description: 'Rekaman audio Anda telah tersimpan di Cloud Storage dan tersinkron ke Database iCentre!',
    });
  };

  const copyAudioDirectLink = () => {
    const directUrl = `${window.location.origin}/ppak?audio=true`;
    navigator.clipboard.writeText(directUrl);
    toast({
      title: "📋 Link Direct Audio Berhasil Disalin!",
      description: `Link: ${directUrl} telah tersimpan di clipboard. Bagikan ke peserta untuk rekam suara langsung.`,
    });
  };

  const handleOpenNewGroupModal = () => {
    const rawAngkatan = settings.angkatan || "001";
    const batchCode = rawAngkatan.toString().replace(/\D/g, '').padStart(3, '0') || "001";
    const groupNum = String(halaqahGroups.length + 1).padStart(2, '0');

    setEditingGroupId(null);
    setGroupNama(`Halaqah PPAK${batchCode}-${groupNum}`);
    setGroupMarhalah('At-Tahsin');
    setGroupSelectedGurus([]);
    setGroupSelectedPesertaIds([]);
    setModalFilterGender(filterGender || '');
    setModalFilterKemampuan(filterKemampuan || '');
    setShowHalaqahModal(true);
  };

  const handleOpenEditGroupModal = (group: HalaqahGroup) => {
    setEditingGroupId(group.id);
    setGroupNama(group.nama);
    setGroupMarhalah(group.marhalah);
    setGroupSelectedGurus(group.gurus || []);
    setGroupSelectedPesertaIds(group.pesertaIds || []);
    setModalFilterGender(filterGender || '');
    setModalFilterKemampuan(filterKemampuan || '');
    setShowHalaqahModal(true);
  };

  const handleDeleteHalaqahGroup = (groupId: string) => {
    const group = halaqahGroups.find(g => g.id === groupId);
    if (!group) return;

    const updatedPeserta = pesertaList.map(p => {
      if (group.pesertaIds.includes(p.id)) {
        return { ...p, guru: '-', halaqah: '-' };
      }
      return p;
    });
    setPesertaList(updatedPeserta);

    const updated = halaqahGroups.filter(g => g.id !== groupId);
    setHalaqahGroups(updated);
    localStorage.setItem("ppak_halaqah_groups", JSON.stringify(updated));

    // Sync to Firestore
    saveBatchPpakHalaqahGroups(updated).catch(e => console.warn("Firestore delete group error:", e));
    saveBatchPpakPeserta(updatedPeserta).catch(e => console.warn("Firestore update peserta group error:", e));

    toast({
      title: 'Kelompok Dihapus',
      description: `Kelompok ${group.nama} berhasil dihapus dari Database iCentre.`,
    });
  };

  const handleQuickRemovePesertaFromGroup = (groupId: string, pId: string) => {
    const targetGroup = halaqahGroups.find(g => g.id === groupId);
    if (!targetGroup) return;

    const updatedGroups = halaqahGroups.map(g => {
      if (g.id === groupId) {
        return {
          ...g,
          pesertaIds: (g.pesertaIds || []).filter(id => id !== pId)
        };
      }
      return g;
    });

    setHalaqahGroups(updatedGroups);
    localStorage.setItem("ppak_halaqah_groups", JSON.stringify(updatedGroups));

    // Sync local pesertaList
    const remainingGroups = updatedGroups.filter(g => (g.pesertaIds || []).includes(pId));
    const newHalaqahName = remainingGroups.length > 0 ? remainingGroups.map(g => g.nama).join(", ") : '-';
    const newGuruName = remainingGroups.length > 0 ? remainingGroups.flatMap(g => g.gurus || []).join(", ") : '-';

    const updatedPeserta = pesertaList.map(p => {
      if (p.id === pId) {
        return { ...p, halaqah: newHalaqahName, guru: newGuruName };
      }
      return p;
    });
    setPesertaList(updatedPeserta);
    localStorage.setItem("ppak_peserta", JSON.stringify(updatedPeserta));

    // Sync to Firestore
    saveBatchPpakHalaqahGroups(updatedGroups).catch(e => console.warn("Firestore quick remove group error:", e));
    const targetP = updatedPeserta.find(p => p.id === pId);
    if (targetP) {
      savePpakPeserta(targetP).catch(e => console.warn("Firestore update single peserta error:", e));
    }

    const pes = pesertaList.find(p => p.id === pId);
    toast({
      title: 'Peserta Dikeluarkan',
      description: `${pes?.nama || pId} berhasil dikeluarkan dari ${targetGroup.nama}.`,
    });
  };

  const handleSaveHalaqahGroup = () => {
    if (!groupNama.trim()) {
      toast({
        title: 'Nama Kelompok Wajib Diisi',
        description: 'Masukkan nama kelompok halaqah (misal: Halaqah PPAK-IC-1).',
        variant: 'destructive'
      });
      return;
    }
    if (groupSelectedGurus.length === 0) {
      toast({
        title: 'Pilih Minimal 1 Guru Tahfizh',
        description: 'Centang pengajar yang ditugaskan mengampu kelompok ini.',
        variant: 'destructive'
      });
      return;
    }

    const guruString = groupSelectedGurus.join(", ");
    const groupId = editingGroupId || 'HALAQAH_' + Date.now();

    const newGroup: HalaqahGroup = {
      id: groupId,
      nama: groupNama.trim(),
      marhalah: groupMarhalah,
      gurus: groupSelectedGurus,
      pesertaIds: groupSelectedPesertaIds
    };

    let updatedGroups: HalaqahGroup[];
    if (editingGroupId) {
      updatedGroups = halaqahGroups.map(g => g.id === editingGroupId ? newGroup : g);
    } else {
      updatedGroups = [...halaqahGroups, newGroup];
    }
    setHalaqahGroups(updatedGroups);
    localStorage.setItem("ppak_halaqah_groups", JSON.stringify(updatedGroups));

    // Update local pesertaList so halaqah and guru properties reflect immediately
    const updatedPeserta = pesertaList.map(p => {
      if (groupSelectedPesertaIds.includes(p.id)) {
        return { ...p, guru: guruString, halaqah: groupNama.trim() };
      }
      // If editing group and student was removed from this group
      if (editingGroupId) {
        const prevGroup = halaqahGroups.find(g => g.id === editingGroupId);
        if (prevGroup && prevGroup.pesertaIds.includes(p.id) && !groupSelectedPesertaIds.includes(p.id)) {
          return { ...p, guru: '-', halaqah: '-' };
        }
      }
      return p;
    });
    setPesertaList(updatedPeserta);
    localStorage.setItem("ppak_peserta", JSON.stringify(updatedPeserta));

    // Sync to Cloud Firestore
    saveBatchPpakHalaqahGroups(updatedGroups).catch(e => console.warn("Firestore save halaqahGroups error:", e));
    saveBatchPpakPeserta(updatedPeserta).catch(e => console.warn("Firestore save peserta groups error:", e));

    // Background backup sync ke sheets jika perlu
    try {
      fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "saveHalaqahGroups",
          groups: updatedGroups,
          passcode: "admin123"
        })
      }).catch(e => console.warn("Backup sync halaqahGroups:", e));
    } catch (err) {
      console.warn("Cloud save halaqahGroups error:", err);
    }

    toast({
      title: '✓ Kelompok Halaqah Berhasil Disimpan!',
      description: `Kelompok ${groupNama} (${groupSelectedGurus.length} Guru, ${groupSelectedPesertaIds.length} Santri) tersimpan di Cloud Database!`,
    });

    setShowHalaqahModal(false);
  };

  // Direct Audio Modal Trigger via URL params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const isAudioDirect = 
      params.get('rekam') === 'true' || 
      params.get('quickAudio') === 'true' || 
      params.get('kirimAudio') === 'true' ||
      params.get('audio') === 'true' || 
      params.get('action') === 'audio' || 
      params.get('mode') === 'audio';

    const id = params.get('id');

    if (isAudioDirect) {
      setShowQuickAudioModal(true);
    }

    if (id && currentTab === 'portal') {
      setPortalSearchId(id);
    }
  }, [currentTab]);

  const handleSaveQuickAudio = async () => {
    const searchStr = quickAudioId.trim();
    if (!searchStr) {
      toast({
        title: 'ID / Nama Kosong',
        description: 'Silakan masukkan ID Registrasi, Nama, atau No. WA Anda terlebih dahulu.',
        variant: 'destructive',
      });
      return;
    }
    const finalAudio = quickAudioUrl || audioUrl;
    if (!finalAudio) {
      toast({
        title: 'Belum Ada Audio',
        description: 'Silakan rekam suara atau unggah file audio tilawah Anda terlebih dahulu.',
        variant: 'destructive',
      });
      return;
    }

    // Jika finalAudio masih base64 (belum di-upload), upload ke Firebase Storage dulu
    let cloudAudioUrl = finalAudio;
    if (finalAudio.startsWith('data:')) {
      setIsUploadingAudio(true);
      toast({ title: '⏫ Mengunggah audio ke server...', description: 'Mohon tunggu sebentar.' });
      try {
        const res = await fetch(finalAudio);
        const blob = await res.blob();
        cloudAudioUrl = await uploadAudioToSupabase(blob, `quick_${Date.now()}`);
      } catch (err) {
        console.error('Quick audio Firebase Storage upload error:', err);
        toast({
          title: 'Gagal Unggah Audio',
          description: 'Gagal mengunggah ke server. Periksa koneksi dan coba lagi.',
          variant: 'destructive',
        });
        setIsUploadingAudio(false);
        return;
      } finally {
        setIsUploadingAudio(false);
      }
    }

    const target = pesertaList.find(p => 
      p.id.toUpperCase() === searchStr.toUpperCase() ||
      p.nama.toLowerCase().includes(searchStr.toLowerCase()) ||
      p.wa.includes(searchStr)
    );

    const targetId = target ? target.id : searchStr.toUpperCase().trim();

    saveAudioToStore(targetId, cloudAudioUrl);
    if (target) {
      setPesertaList(prev => prev.map(p => p.id === targetId ? { ...p, audioUrl: cloudAudioUrl } : p));
      setPlacementList(prev => prev.map(pl => pl.id === targetId ? { ...pl, audioUrl: cloudAudioUrl } : pl));
    }

    // Sync to Cloud Firestore
    const targetP = pesertaList.find(p => p.id === targetId);
    if (targetP) {
      savePpakPeserta({ ...targetP, audioUrl: cloudAudioUrl }).catch(e => console.warn("Firestore quick audio save error:", e));
    }
    const targetPl = placementList.find(pl => pl.id === targetId);
    if (targetPl) {
      savePpakPlacement({ ...targetPl, audioUrl: cloudAudioUrl }).catch(e => console.warn("Firestore quick audio save placement error:", e));
    }

    // Async sync ke Google Sheets (Backup)
    fetch(API_URL, {
      method: "POST",
      body: JSON.stringify({ action: "saveAudio", id: targetId, audioUrl: cloudAudioUrl })
    }).catch(e => console.warn("Async online audio sync failed:", e));

    toast({
      title: '✓ Audio Rekaman Berhasil Terkirim!',
      description: target
        ? `Rekaman untuk ${target.nama} (${target.id}) tersimpan di Cloud Storage dan tersinkron ke Database iCentre!`
        : `Audio untuk "${searchStr}" berhasil dikirimkan ke Dashboard Admin PPAK!`,
    });

    setShowQuickAudioModal(false);
    setQuickAudioId('');
    setQuickAudioUrl('');
    setAudioUrl('');
  };

  // Safe LocalStorage SetItem Helper (Prevents QuotaExceededError Crashes)
  const safeSetItem = (key: string, value: string) => {
    try {
      localStorage.setItem(key, value);
    } catch (err) {
      console.warn(`[LocalStorage] Failed to save key "${key}":`, err);
    }
  };

  // Audio Persistence Helpers
  const getAudioFromStore = (id: string): string | undefined => {
    try {
      const store = JSON.parse(localStorage.getItem('ppak_audio_store') || '{}');
      return store[id] || undefined;
    } catch {
      return undefined;
    }
  };

  const saveAudioToStore = (id: string, audioDataUrl: string) => {
    try {
      const store = JSON.parse(localStorage.getItem('ppak_audio_store') || '{}');
      store[id] = audioDataUrl;
      safeSetItem('ppak_audio_store', JSON.stringify(store));
    } catch (e) {
      console.warn('Audio store storage quota warning:', e);
    }
  };

  const handleAdminUploadAudioForPeserta = async (id: string, file: File) => {
    if (file.size > 15 * 1024 * 1024) {
      toast({
        title: 'File Terlalu Besar',
        description: 'Maksimal ukuran file audio adalah 15 MB.',
        variant: 'destructive',
      });
      return;
    }
    toast({ title: '⏫ Mengunggah audio...', description: `Mengupload audio untuk peserta ${id}...` });
    try {
      const cloudUrl = await uploadAudioToSupabase(file, `admin_${id}_${Date.now()}`);
      saveAudioToStore(id, cloudUrl);
      setPesertaList(prev => prev.map(p => p.id === id ? { ...p, audioUrl: cloudUrl } : p));
      setPlacementList(prev => prev.map(pl => pl.id === id ? { ...pl, audioUrl: cloudUrl } : pl));

      // Sync to Cloud Firestore
      const targetP = pesertaList.find(p => p.id === id);
      if (targetP) {
        savePpakPeserta({ ...targetP, audioUrl: cloudUrl }).catch(e => console.warn("Firestore admin audio save error:", e));
      }
      const targetPl = placementList.find(pl => pl.id === id);
      if (targetPl) {
        savePpakPlacement({ ...targetPl, audioUrl: cloudUrl }).catch(e => console.warn("Firestore admin placement audio error:", e));
      }

      // Sync URL ke Google Sheets (Backup)
      fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({ action: "saveAudio", id, audioUrl: cloudUrl })
      }).catch(e => console.warn("Sheets sync audio error:", e));

      toast({
        title: '✓ Audio Rekaman Berhasil Terpasang!',
        description: `Audio tilawah untuk peserta ${id} berhasil diunggah ke Cloud Storage dan tersimpan di Database iCentre!`,
      });
    } catch (err) {
      console.error('Admin audio upload error:', err);
      toast({
        title: 'Gagal Unggah Audio',
        description: 'Gagal mengunggah ke Cloud Storage. Periksa koneksi dan coba lagi.',
        variant: 'destructive',
      });
    }
  };

  // Countdown Timer State
  const [timeLeft, setTimeLeft] = useState({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    const deadline = new Date(settings.endDate).getTime();
    
    const calculateTimeLeft = () => {
      const now = new Date().getTime();
      const distance = deadline - now;
      if (distance < 0) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
      } else {
        setTimeLeft({
          days: Math.floor(distance / (1000 * 60 * 60 * 24)),
          hours: Math.floor((distance % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60)),
          minutes: Math.floor((distance % (1000 * 60 % (1000 * 60 * 60 * 24))) / (1000 * 60)),
          seconds: Math.floor((distance % (1000 * 60)) / 1000)
        });
      }
    };
    
    calculateTimeLeft(); // initial call
    const interval = setInterval(calculateTimeLeft, 1000);
    return () => clearInterval(interval);
  }, [settings.endDate]);

  // Auto auth check
  const isSystemAdmin = role === 'admin' || role === 'super_admin' || role === 'superadmin';

  // Derived groups from pesertaList if no explicit halaqahGroups created yet
  const derivedHalaqahGroups = useMemo(() => {
    if (halaqahGroups.length > 0) return halaqahGroups;
    
    const groupMap: Record<string, { nama: string; gurus: string[]; pesertaIds: string[]; marhalah: string }> = {};
    
    pesertaList.forEach(p => {
      const guruName = (p.guru && p.guru !== '-') ? p.guru.trim() : '';
      const halaqahName = (p.halaqah && p.halaqah !== '-') ? p.halaqah.trim() : '';
      
      if (guruName || halaqahName) {
        const key = halaqahName || `Halaqah ${guruName}`;
        if (!groupMap[key]) {
          groupMap[key] = {
            nama: key,
            gurus: guruName ? [guruName] : [],
            pesertaIds: [],
            marhalah: p.jenjang || 'At-Tahsin'
          };
        }
        if (guruName && !groupMap[key].gurus.includes(guruName)) {
          groupMap[key].gurus.push(guruName);
        }
        groupMap[key].pesertaIds.push(p.id);
      }
    });

    return Object.entries(groupMap).map(([key, data], idx) => ({
      id: `derived-${idx}-${key.replace(/\s+/g, '-')}`,
      nama: data.nama,
      marhalah: data.marhalah,
      gurus: data.gurus,
      pesertaIds: data.pesertaIds
    }));
  }, [halaqahGroups, pesertaList]);

  const allAvailableGroups = useMemo(() => {
    return halaqahGroups.length > 0 ? halaqahGroups : derivedHalaqahGroups;
  }, [halaqahGroups, derivedHalaqahGroups]);

  // Check if current user is a Tahfizh teacher in staff list
  const isGuruTahfizh = useMemo(() => {
    if (isSystemAdmin) return true;
    if (!displayName) return false;
    return guruTahfizhList.some(g => isSameTeacher(g.name, displayName));
  }, [displayName, guruTahfizhList, isSystemAdmin]);

  // Kelompok halaqah yang diampu oleh guru yang sedang login
  const guruHalaqahGroups = useMemo(() => {
    if (!displayName) return [];
    const namaGuru = displayName.toLowerCase().trim();
    return allAvailableGroups.filter(grp =>
      (grp.gurus || []).some(g => {
        if (!g) return false;
        if (isSameTeacher(g, displayName)) return true;
        const gName = g.toLowerCase().trim();
        return gName === namaGuru || gName.includes(namaGuru) || namaGuru.includes(gName);
      })
    );
  }, [displayName, allAvailableGroups]);

  const isGuruHalaqah = guruHalaqahGroups.length > 0 || isGuruTahfizh;

  const groupsForHalaqahTab = useMemo(() => {
    if (isSystemAdmin) {
      return guruHalaqahShowAll ? halaqahGroups : (guruHalaqahGroups.length > 0 ? guruHalaqahGroups : halaqahGroups);
    }
    // Guru biasa: hanya tampilkan halaqah miliknya saja
    return guruHalaqahGroups;
  }, [isSystemAdmin, guruHalaqahShowAll, halaqahGroups, guruHalaqahGroups]);

  // Kumpulan ID peserta dari kelompok halaqah yang diampu guru ini
  const guruPesertaIds = useMemo(() => {
    if (isSystemAdmin) return null; // null = tampilkan semua
    const ids = new Set<string>();
    guruHalaqahGroups.forEach(grp => {
      (grp.pesertaIds || []).forEach(pid => { if (pid) ids.add(pid); });
    });
    return ids;
  }, [isSystemAdmin, guruHalaqahGroups]);

  const allPpakTeachers = useMemo(() => {
    const teacherSet = new Set<string>();
    halaqahGroups.forEach(g => {
      (g.gurus || []).forEach(name => {
        if (name && name.trim()) teacherSet.add(name.trim());
      });
    });
    return Array.from(teacherSet);
  }, [halaqahGroups]);

  const teacherAttendanceSummary = useMemo(() => {
    const todayStr = new Date().toISOString().split('T')[0];
    return allPpakTeachers.map(teacherName => {
      const assignedGroups = halaqahGroups.filter(g => (g.gurus || []).some(gName => isSameTeacher(gName, teacherName)));
      const assignedGroupNames = assignedGroups.map(g => g.nama.trim().toLowerCase());

      // Sesi yang HANYA diabsen langsung oleh guru ini (sesuai jadwal bertugasnya)
      const directLogs = absensiLogs.filter(l => 
        isSameTeacher(l.guru, teacherName) || 
        (l.guru && l.guru.toLowerCase().includes(teacherName.toLowerCase())) ||
        (teacherName && teacherName.toLowerCase().includes(l.guru.toLowerCase()))
      );

      // Sesi yang diabsen untuk kelompok halaqah yang diampu oleh guru ini
      const groupLogs = absensiLogs.filter(l => 
        l.halaqah && assignedGroupNames.includes(l.halaqah.trim().toLowerCase())
      );

      const todayLogs = directLogs.filter(l => l.tanggal === todayStr);
      const lastDirectLog = directLogs[0];

      // Sesi yang diajar oleh rekan pengajar (co-teacher) di kelompok yang sama (saat guru ini off/bergilir)
      const coTeacherLogs = groupLogs.filter(l => !isSameTeacher(l.guru, teacherName));
      const coTeacherTodayLogs = coTeacherLogs.filter(l => l.tanggal === todayStr);

      const isCoTeacherTaughtToday = coTeacherTodayLogs.length > 0;
      const coTeacherWhoTaught = (coTeacherTodayLogs[0] || coTeacherLogs[0])?.guru;
      const coTeacherLog = coTeacherTodayLogs[0] || coTeacherLogs[0];

      return {
        name: teacherName,
        assignedGroupsCount: assignedGroups.length,
        assignedGroupNames: assignedGroups.map(g => g.nama).join(', ') || 'Belum Ada Kelompok',
        totalSessionsTaught: directLogs.length,
        totalGroupSessions: groupLogs.length,
        todaySessionsTaught: todayLogs.length,
        lastTaught: lastDirectLog ? `${lastDirectLog.tanggal} (Sesi ${lastDirectLog.sesi})` : 'Belum Ada Sesi',
        isTaughtToday: todayLogs.length > 0,
        isCoTeacherTaughtToday,
        hasGroupSessions: groupLogs.length > 0,
        coTeacherWhoTaught,
        latestLog: lastDirectLog,
        coTeacherLog
      };
    });
  }, [allPpakTeachers, halaqahGroups, absensiLogs]);

  // Load Database from Cloud Firestore or auto-migrate from Sheets / fallback
  const syncData = async () => {
    setLoadingSheets(true);
    try {
      // 1. Ambil data dari Cloud Firestore iCentre
      const fbData = await fetchAllPpakDataFromFirestore();

      // 2. Ambil data dari Google Sheets backup secara paralel
      let sheetsKehadiranMap: Record<string, { hadir: number; izin: number; alfa: number }> = {};
      try {
        const sheetsRes = await fetch(API_URL);
        const sheetsData = await sheetsRes.json();
        if (sheetsData.kehadiran && Array.isArray(sheetsData.kehadiran)) {
          sheetsData.kehadiran.forEach((k: any) => {
            const kId = k.noPeserta || k.id;
            if (kId) {
              sheetsKehadiranMap[kId] = {
                hadir: parseInt(k.hadir) || 0,
                izin: parseInt(k.izin) || 0,
                alfa: parseInt(k.alfa) || 0,
              };
            }
          });
        }
      } catch (sheetsErr) {
        console.warn("[PPAK] Sheets backup fetch skipped:", sheetsErr);
      }

      if (fbData.peserta && fbData.peserta.length > 0) {
        // Data ditemukan di Firestore
        const restoredPeserta = fbData.peserta.map(p => ({
          ...p,
          audioUrl: p.audioUrl || getAudioFromStore(p.id)
        }));
        setPesertaList(restoredPeserta);
        safeSetItem("ppak_peserta", JSON.stringify(restoredPeserta.map(({ audioUrl, ...rest }) => rest)));

        if (fbData.placement && fbData.placement.length > 0) {
          const restoredPlacement = fbData.placement.map(pl => ({
            ...pl,
            audioUrl: pl.audioUrl || getAudioFromStore(pl.id)
          }));
          setPlacementList(restoredPlacement);
          safeSetItem("ppak_placement", JSON.stringify(restoredPlacement));
        }

        const groups = (fbData.halaqahGroups && fbData.halaqahGroups.length > 0) ? fbData.halaqahGroups : halaqahGroups;
        if (fbData.halaqahGroups && fbData.halaqahGroups.length > 0) {
          setHalaqahGroups(fbData.halaqahGroups);
          safeSetItem("ppak_halaqah_groups", JSON.stringify(fbData.halaqahGroups));
        }

        let logs = (fbData.absensiLogs && fbData.absensiLogs.length > 0) ? [...fbData.absensiLogs] : [...absensiLogs];

        // Pemulihan Otomatis: Jika ada kelompok yang santrinya sudah memiliki presensi di Sheets / data lama tapi log sesinya belum terdaftar
        groups.forEach(grp => {
          const hasExistingLog = logs.some(l => l.halaqah === grp.nama);
          if (!hasExistingLog) {
            const memberDetails: Record<string, 'hadir' | 'izin' | 'alfa'> = {};
            let hasAnyAttendance = false;
            grp.pesertaIds.forEach(pId => {
              const fromSheets = sheetsKehadiranMap[pId];
              if (fromSheets) {
                if (fromSheets.hadir > 0) { memberDetails[pId] = 'hadir'; hasAnyAttendance = true; }
                else if (fromSheets.izin > 0) { memberDetails[pId] = 'izin'; hasAnyAttendance = true; }
                else if (fromSheets.alfa > 0) { memberDetails[pId] = 'alfa'; hasAnyAttendance = true; }
              }
            });

            if (hasAnyAttendance) {
              // Khusus Group 02, pengajar yang bertugas pada 15 Agustus adalah Desi Maulina, S.Kom.
              const teacherName = grp.id === 'grp-ppak-02' ? 'Desi Maulina, S.Kom.' : (grp.gurus?.[0] || 'Pengajar PPAK');
              const recoveredLog: AbsensiLog = {
                id: `log-recovered-${grp.id}-${Date.now()}`,
                tanggal: '2026-08-15',
                sesi: 'Pagi',
                guru: teacherName,
                halaqah: grp.nama,
                waktu: '06:00',
                detail: memberDetails
              };
              logs.push(recoveredLog);
              savePpakAbsensiLog(recoveredLog).catch(e => console.warn("Auto-save recovered log error:", e));
            }
          }
        });

        // Koreksi otomatis jika log Group 02 sebelumnya sempat terdaftar atas nama Shelamita Apriza
        logs = logs.map(l => {
          if (l.halaqah === 'Halaqah PPAK001-02' && (l.guru === 'Shelamita Apriza' || l.guru === 'Dasni Faza Nurlisya')) {
            const corrected = { ...l, guru: 'Desi Maulina, S.Kom.' };
            savePpakAbsensiLog(corrected).catch(e => console.warn("Firestore update corrected log error:", e));
            return corrected;
          }
          return l;
        });

        setAbsensiLogs(logs);
        safeSetItem("ppak_absensi_logs", JSON.stringify(logs));

        // Reconcile kehadiranList with absensiLogs & Sheets
        const uniqueSessionsMap: Record<string, AbsensiLog> = {};
        logs.forEach(l => {
          const key = `${l.halaqah}_${l.tanggal}_${l.sesi}`;
          if (!uniqueSessionsMap[key]) {
            uniqueSessionsMap[key] = l;
          }
        });

        const logKehadiranMap: Record<string, { hadir: number; izin: number; alfa: number }> = {};
        Object.values(uniqueSessionsMap).forEach(l => {
          if (l.detail) {
            Object.entries(l.detail).forEach(([pId, status]) => {
              if (!logKehadiranMap[pId]) logKehadiranMap[pId] = { hadir: 0, izin: 0, alfa: 0 };
              if (status === 'hadir') logKehadiranMap[pId].hadir += 1;
              else if (status === 'izin') logKehadiranMap[pId].izin += 1;
              else if (status === 'alfa') logKehadiranMap[pId].alfa += 1;
            });
          }
        });

        const baseKehadiran = (fbData.kehadiran && fbData.kehadiran.length > 0) ? fbData.kehadiran : restoredPeserta.map(p => ({ id: p.id, nama: p.nama, hadir: 0, izin: 0, alfa: 0 }));

        const reconciledKehadiran = baseKehadiran.map(k => {
          const fromLogs = logKehadiranMap[k.id];
          const fromSheets = sheetsKehadiranMap[k.id];
          return {
            ...k,
            hadir: Math.max(k.hadir || 0, fromLogs?.hadir || 0, fromSheets?.hadir || 0),
            izin: Math.max(k.izin || 0, fromLogs?.izin || 0, fromSheets?.izin || 0),
            alfa: Math.max(k.alfa || 0, fromLogs?.alfa || 0, fromSheets?.alfa || 0),
          };
        });

        setKehadiranList(reconciledKehadiran);
        safeSetItem("ppak_kehadiran", JSON.stringify(reconciledKehadiran));
        saveBatchPpakKehadiran(reconciledKehadiran).catch(e => console.warn("Firestore sync kehadiran error:", e));

        if (fbData.nilai && fbData.nilai.length > 0) {
          setNilaiList(fbData.nilai);
          localStorage.setItem("ppak_nilai", JSON.stringify(fbData.nilai));
        }

        if (fbData.kelulusan && fbData.kelulusan.length > 0) {
          setKelulusanList(fbData.kelulusan);
          localStorage.setItem("ppak_kelulusan", JSON.stringify(fbData.kelulusan));
        }

        if (fbData.settings) {
          setSettings(prev => {
            const updated = { ...prev, ...fbData.settings };
            localStorage.setItem("ppak_settings", JSON.stringify(updated));
            return updated;
          });
        }
      } else {
        // 2. Firestore masih kosong (migrasi awal): Ambil dari Google Sheets & seed ke Firestore
        console.log("[PPAK] Firestore masih kosong, menarik data awal dari Sheets untuk auto-migrasi...");
        try {
          const response = await fetch(API_URL);
          const data = await response.json();
          
          let currentPesertaList = pesertaList;

          if (data.peserta) {
            currentPesertaList = data.peserta.map((p: any) => {
              const pId = p.noPeserta || p.id || p.ID || p.NoPeserta;
              const halaqahVal = p.halaqah || p.Halaqah || p["Kelompok Halaqah"] || p.kelompokHalaqah || p.kelompok || p.namaKelompok || p["Kelompok"] || "-";
              const guruVal = p.guru || p.Guru || p["Guru Tahfizh"] || p.guruTahfizh || p["Pengajar Tahfizh"] || p.pengajar || p.pengajarTahfizh || p["Guru"] || "-";

              return {
                id: pId,
                nama: p.nama || p.Nama || "",
                wa: String(p.wa || p.WA || p.noWa || ""),
                anak: p.namaAnak || p.anak || p.Anak || "",
                jenjang: p.jenjang || p.Jenjang || "-",
                status: p.status || p.Status || "Pending",
                gender: p.gender || p.Gender || "Laki-laki",
                tglLahir: p.tempatTanggalLahir || p.tglLahir || p.TglLahir || "-",
                alamat: p.alamat || p.Alamat || "-",
                pekerjaan: p.pekerjaan || p.Pekerjaan || "-",
                kemampuan: p.kemampuan || p.Kemampuan || "-",
                komitmen: true,
                kelas: p.kelas || p.Kelas || "-",
                halaqah: halaqahVal,
                guru: guruVal,
                audioUrl: p.audioUrl || p.audio || getAudioFromStore(pId)
              };
            });
            setPesertaList(currentPesertaList);
            safeSetItem("ppak_peserta", JSON.stringify(currentPesertaList.map(({ audioUrl, ...rest }) => rest)));
          }
          
          let mappedPlacement: Placement[] = [];
          if (data["placement test"] || data.placement) {
            const list = data["placement test"] || data.placement;
            mappedPlacement = list.map((pl: any) => {
              const plId = pl.noPeserta || pl.id;
              return {
                id: plId,
                nilai: parseInt(pl.nilai) || 0,
                marhalah: pl.marhalah,
                penguji: pl.penguji,
                tanggal: pl.tanggal ? pl.tanggal.split("T")[0] : "",
                audioUrl: pl.audioUrl || pl.audio || getAudioFromStore(plId)
              };
            });
            setPlacementList(mappedPlacement);
            safeSetItem("ppak_placement", JSON.stringify(mappedPlacement));
          }

          let mappedKehadiran: Kehadiran[] = [];
          if (data.kehadiran || currentPesertaList.length > 0) {
            const rawKehadiran = data.kehadiran || [];
            const serverKehadiranMap: Record<string, { hadir: number; izin: number; alfa: number }> = {};
            rawKehadiran.forEach((k: any) => {
              const kId = k.noPeserta || k.id;
              if (kId) {
                serverKehadiranMap[kId] = {
                  hadir: parseInt(k.hadir) || 0,
                  izin: parseInt(k.izin) || 0,
                  alfa: parseInt(k.alfa) || 0
                };
              }
            });

            mappedKehadiran = currentPesertaList.map((p: any) => {
              const existing = serverKehadiranMap[p.id];
              return {
                id: p.id,
                nama: p.nama,
                hadir: existing ? existing.hadir : 0,
                izin: existing ? existing.izin : 0,
                alfa: existing ? existing.alfa : 0
              };
            });
            setKehadiranList(mappedKehadiran);
            safeSetItem("ppak_kehadiran", JSON.stringify(mappedKehadiran));
          }

          let mappedNilai: Nilai[] = [];
          if (data.nilai) {
            mappedNilai = data.nilai.map((n: any) => ({
              id: n.noPeserta || n.id,
              nama: n.nama,
              marhalah: n.marhalah,
              uts: parseInt(n.uts) || 0,
              uas: parseInt(n.uas) || 0
            }));
            setNilaiList(mappedNilai);
            localStorage.setItem("ppak_nilai", JSON.stringify(mappedNilai));
          }

          let mappedKelulusan: Kelulusan[] = [];
          if (data.kelulusan) {
            mappedKelulusan = data.kelulusan.map((kl: any) => ({
              id: kl.noPeserta || kl.id,
              nama: kl.nama,
              marhalah: kl.marhalah,
              lulus: kl.lulus,
              syahadah: kl.nomorSyahadah || kl.syahadah
            }));
            setKelulusanList(mappedKelulusan);
            localStorage.setItem("ppak_kelulusan", JSON.stringify(mappedKelulusan));
          }

          let grps = halaqahGroups;
          if (data.halaqahGroups || data.groups) {
            grps = data.halaqahGroups || data.groups;
            if (Array.isArray(grps) && grps.length > 0) {
              setHalaqahGroups(grps);
              localStorage.setItem("ppak_halaqah_groups", JSON.stringify(grps));
            }
          }

          let updatedSettings = settings;
          if (data.pengaturan) {
            const setObj: any = {};
            data.pengaturan.forEach((item: any) => {
              if (item.key && item.value) setObj[item.key] = item.value;
            });
            if (Object.keys(setObj).length > 0) {
              updatedSettings = { ...settings, ...setObj };
              setSettings(updatedSettings);
              localStorage.setItem("ppak_settings", JSON.stringify(updatedSettings));
            }
          }

          // Auto-migrate ke Firestore
          await autoSeedOrMigrateToFirestore({
            peserta: currentPesertaList,
            placement: mappedPlacement,
            kehadiran: mappedKehadiran,
            halaqahGroups: grps,
            nilai: mappedNilai,
            kelulusan: mappedKelulusan,
            settings: updatedSettings
          });
        } catch (fetchErr) {
          console.warn("[PPAK] Sheets fetch failed during initial migration, using offline fallback:", fetchErr);
          loadOfflineData();
        }
      }
    } catch (err) {
      console.warn("Gagal sinkronisasi data dari Firestore, menggunakan cadangan lokal:", err);
      loadOfflineData();
    } finally {
      setLoadingSheets(false);
    }
  };

  const loadOfflineData = () => {
    // Restore audioUrl from ppak_audio_store since it's stripped before saving to localStorage
    const rawPeserta: Peserta[] = JSON.parse(localStorage.getItem("ppak_peserta") || 'null') || DUMMY_PESERTA;
    const restoredPeserta = rawPeserta.map(p => ({
      ...p,
      audioUrl: p.audioUrl || getAudioFromStore(p.id)
    }));
    setPesertaList(restoredPeserta);

    const rawPlacement: Placement[] = JSON.parse(localStorage.getItem("ppak_placement") || 'null') || DUMMY_PLACEMENT;
    const restoredPlacement = rawPlacement.map(pl => ({
      ...pl,
      audioUrl: pl.audioUrl || getAudioFromStore(pl.id)
    }));
    setPlacementList(restoredPlacement);

    const rawKehadiran: Kehadiran[] = JSON.parse(localStorage.getItem("ppak_kehadiran") || 'null') || DUMMY_KEHADIRAN;
    const kehMap: Record<string, Kehadiran> = {};
    if (Array.isArray(rawKehadiran)) {
      rawKehadiran.forEach(k => { if (k.id) kehMap[k.id] = k; });
    }
    const mergedKehadiran = restoredPeserta.map(p => {
      const k = kehMap[p.id];
      return {
        id: p.id,
        nama: p.nama,
        hadir: k ? k.hadir : 0,
        izin: k ? k.izin : 0,
        alfa: k ? k.alfa : 0
      };
    });
    setKehadiranList(mergedKehadiran.length > 0 ? mergedKehadiran : DUMMY_KEHADIRAN);
    
    const rawAbsensiLogs: AbsensiLog[] = JSON.parse(localStorage.getItem("ppak_absensi_logs") || 'null') || [];
    if (rawAbsensiLogs.length > 0) {
      setAbsensiLogs(rawAbsensiLogs);
    }

    const rawHalaqah: HalaqahGroup[] = JSON.parse(localStorage.getItem("ppak_halaqah_groups") || 'null') || [];
    if (rawHalaqah.length > 0) {
      setHalaqahGroups(rawHalaqah);
    }

    setNilaiList(JSON.parse(localStorage.getItem("ppak_nilai") || 'null') || DUMMY_NILAI);
    setKelulusanList(JSON.parse(localStorage.getItem("ppak_kelulusan") || 'null') || DUMMY_KELULUSAN);
  };

  useEffect(() => {
    loadOfflineData();
    syncData();
  }, []);

  // Sync to localstorage safely without bloating with heavy base64 audio
  useEffect(() => {
    if (pesertaList.length > 0) {
      const cleanPeserta = pesertaList.map(({ audioUrl, ...rest }) => rest);
      safeSetItem("ppak_peserta", JSON.stringify(cleanPeserta));
    }
  }, [pesertaList]);

  useEffect(() => {
    if (placementList.length > 0) {
      const cleanPlacement = placementList.map(({ audioUrl, ...rest }) => rest);
      safeSetItem("ppak_placement", JSON.stringify(cleanPlacement));
    }
  }, [placementList]);

  useEffect(() => {
    if (kehadiranList.length > 0) safeSetItem("ppak_kehadiran", JSON.stringify(kehadiranList));
  }, [kehadiranList]);

  useEffect(() => {
    if (nilaiList.length > 0) safeSetItem("ppak_nilai", JSON.stringify(nilaiList));
  }, [nilaiList]);

  useEffect(() => {
    if (kelulusanList.length > 0) safeSetItem("ppak_kelulusan", JSON.stringify(kelulusanList));
  }, [kelulusanList]);

  // Tab navigation with admin gate
  const switchTab = (tabName: 'landing' | 'register' | 'portal' | 'admin' | 'guruAbsen') => {
    if (tabName === 'admin') {
      if (isSystemAdmin || isAdminAuthenticated) {
        setCurrentTab('admin');
      } else {
        setShowPasscodeModal(true);
      }
    } else {
      setCurrentTab(tabName);
    }
  };

  const handleAdminPasscodeVerification = () => {
    if (passcodeInput === 'admin123') {
      setIsAdminAuthenticated(true);
      setShowPasscodeModal(false);
      setPasscodeError(false);
      setPasscodeInput('');
      setCurrentTab('admin');
      toast({
        title: 'Akses Terverifikasi',
        description: 'Selamat datang di Dashboard Admin PPAK.',
      });
    } else {
      setPasscodeError(true);
    }
  };

  // Submit pendaftaran
  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.nama.trim() || !formData.anak.trim() || !formData.wa.trim() || !formData.tglLahir.trim() || !formData.alamat.trim()) {
      toast({
        title: 'Formulir Belum Lengkap',
        description: 'Mohon isi Nama Orang Tua, Nama Anak, Tempat/Tgl Lahir, No WhatsApp, dan Alamat lengkap terlebih dahulu.',
        variant: 'destructive'
      });
      return;
    }

    setIsSubmitting(true);
    let finalId = '';

    try {
      // 1. Generate new PPAK ID
      const nextNumber = pesertaList.length + 1;
      const paddedNum = String(nextNumber).padStart(3, '0');
      finalId = `PPAK-2026-${paddedNum}`;

      const newPeserta: Peserta = {
        id: finalId,
        ...formData,
        audioUrl: audioUrl || undefined,
        komitmen: true,
        status: "Pending"
      };

      const initialPlacement: Placement = {
        id: finalId,
        nilai: 0,
        marhalah: "-",
        penguji: "-",
        tanggal: new Date().toISOString().split('T')[0],
        audioUrl: audioUrl || undefined
      };

      const newKehItem: Kehadiran = {
        id: finalId,
        nama: formData.nama,
        hadir: 0,
        izin: 0,
        alfa: 0
      };

      // 2. Simpan langsung ke Cloud Firestore iCentre
      await savePpakPeserta(newPeserta);
      await savePpakPlacement(initialPlacement);
      await saveBatchPpakKehadiran([...kehadiranList, newKehItem]);

      // Update state lokal
      setPesertaList(prev => [...prev, newPeserta]);
      setPlacementList(prev => [...prev, initialPlacement]);
      setKehadiranList(prev => [...prev, newKehItem]);

      if (audioUrl) {
        saveAudioToStore(finalId, audioUrl);
      }

      // Background backup sync ke Google Sheets (jika endpoint tersedia)
      fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "register",
          ...formData,
          id: finalId,
          audioUrl: audioUrl || ""
        })
      }).catch(err => console.warn("Background Sheets sync backup error:", err));

    } catch (err) {
      console.warn("Gagal menyimpan pendaftaran ke Firestore:", err);
      // Fallback offline ID generation
      const nextNumber = pesertaList.length + 1;
      const paddedNum = String(nextNumber).padStart(3, '0');
      finalId = `PPAK-2026-${paddedNum}`;

      const newPeserta: Peserta = {
        id: finalId,
        ...formData,
        audioUrl: audioUrl || undefined,
        komitmen: true,
        status: "Pending"
      };

      setPesertaList(prev => [...prev, newPeserta]);
      setPlacementList(prev => [...prev, {
        id: finalId,
        nilai: 0,
        marhalah: "-",
        penguji: "-",
        tanggal: new Date().toISOString().split('T')[0],
        audioUrl: audioUrl || undefined
      }]);
    }

    setRegisteredId(finalId);
    setShowSuccessModal(true);
    setIsSubmitting(false);

    // Reset Form
    setFormData({
      nama: '',
      gender: 'Laki-laki',
      tglLahir: '',
      wa: '',
      pekerjaan: '',
      alamat: '',
      anak: '',
      jenjang: '',
      kelas: '',
      halaqah: '',
      guru: '',
      kemampuan: 'Belum bisa membaca',
    });
    setAudioUrl('');

    // Refresh background
    syncData();
  };

  // Portal ID Search
  const handlePortalSearch = () => {
    const searchId = portalSearchId.trim().toUpperCase();
    if (!searchId) {
      toast({
        title: 'ID Kosong',
        description: 'Silakan masukkan ID Peserta terlebih dahulu.',
        variant: 'destructive'
      });
      return;
    }

    const pes = pesertaList.find(p => isSameParticipantId(p.id, searchId));
    if (!pes) {
      setSearchResult(null);
      setSearchError(true);
      return;
    }

    setSearchError(false);
    const placement = placementList.find(pl => isSameParticipantId(pl.id, pes.id)) || { id: pes.id, nilai: 0, marhalah: "-", penguji: "-", tanggal: "-" };
    const kehadiran = kehadiranList.find(k => isSameParticipantId(k.id, pes.id)) || { id: pes.id, nama: pes.nama, hadir: 0, izin: 0, alfa: 0 };
    const nilai = nilaiList.find(n => isSameParticipantId(n.id, pes.id)) || { id: pes.id, nama: pes.nama, marhalah: "-", uts: 0, uas: 0 };
    const kelulusan = kelulusanList.find(k => isSameParticipantId(k.id, pes.id) && k.lulus === "Lulus");

    setSearchResult({
      peserta: pes,
      placement,
      kehadiran,
      nilai,
      kelulusan
    });
  };

  // Admin Actions
  const updatePesertaStatus = async (id: string, newStatus: string) => {
    const pesIdx = pesertaList.findIndex(p => p.id === id);
    if (pesIdx > -1) {
      const updatedList = [...pesertaList];
      updatedList[pesIdx] = { ...updatedList[pesIdx], status: newStatus };
      setPesertaList(updatedList);
      localStorage.setItem("ppak_peserta", JSON.stringify(updatedList));
      
      const pes = updatedList[pesIdx];
      let marhalah = "-";

      // Auto propagate placement & kehadiran
      if (newStatus === "Terverifikasi") {
        const exists = placementList.some(pl => pl.id === id);
        if (!exists) {
          const newPlItem = {
            id: id,
            nilai: 0,
            marhalah: "-",
            penguji: "-",
            tanggal: new Date().toISOString().split('T')[0]
          };
          const updatedPlacement = [...placementList, newPlItem];
          setPlacementList(updatedPlacement);
          localStorage.setItem("ppak_placement", JSON.stringify(updatedPlacement));
          savePpakPlacement(newPlItem).catch(e => console.warn("Firestore save placement error:", e));
        }
      }

      if (newStatus === "Aktif") {
        const inKeh = kehadiranList.some(k => k.id === id);
        if (!inKeh) {
          const updatedKeh = [...kehadiranList, { id: id, nama: pes.nama, hadir: 0, izin: 0, alfa: 0 }];
          setKehadiranList(updatedKeh);
          localStorage.setItem("ppak_kehadiran", JSON.stringify(updatedKeh));
          saveBatchPpakKehadiran(updatedKeh).catch(e => console.warn("Firestore save kehadiran error:", e));
        }

        const inNil = nilaiList.some(n => n.id === id);
        if (!inNil) {
          const plItem = placementList.find(pl => pl.id === id);
          marhalah = plItem ? plItem.marhalah : "At-Ta'sis";
          const updatedNilai = [...nilaiList, { id: id, nama: pes.nama, marhalah, uts: 0, uas: 0 }];
          setNilaiList(updatedNilai);
          localStorage.setItem("ppak_nilai", JSON.stringify(updatedNilai));
          saveBatchPpakNilai(updatedNilai).catch(e => console.warn("Firestore save nilai error:", e));
        }
      }

      // Sync to Cloud Firestore
      savePpakPeserta(pes).catch(e => console.warn("Firestore status update error:", e));

      toast({
        title: 'Status Diperbarui',
        description: `Peserta ${id} diubah menjadi ${newStatus} di Database iCentre.`,
      });

      // Background sync to sheets backup
      try {
        const plItem = placementList.find(pl => pl.id === id);
        marhalah = plItem ? plItem.marhalah : "-";
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "updateStatus",
            passcode: "admin123",
            id: id,
            nama: pes.nama,
            status: newStatus,
            marhalah: marhalah
          })
        }).catch(err => console.warn("Backup sync status:", err));
      } catch (err) {
        console.warn("Gagal sinkron status ke server:", err);
      }
    }
  };

  const savePlacementScore = async (id: string, nilai: number, marhalah: string, penguji: string, tanggal: string) => {
    const idx = placementList.findIndex(pl => pl.id === id);
    let updated = [...placementList];
    const pesIdx = pesertaList.findIndex(p => p.id === id);
    const pes = pesIdx > -1 ? pesertaList[pesIdx] : null;

    const placementObj: Placement = {
      id,
      nilai,
      marhalah,
      penguji,
      tanggal,
      audioUrl: (idx > -1 ? updated[idx].audioUrl : undefined) || pes?.audioUrl
    };

    if (idx > -1) {
      updated[idx] = placementObj;
    } else {
      updated.push(placementObj);
    }
    setPlacementList(updated);

    // Save placement to Firestore
    savePpakPlacement(placementObj).catch(e => console.warn("Firestore placement save error:", e));

    // Lokalkan aktivasi status untuk respons cepat
    let autoActivate = false;
    if (pes && (pes.status === "Terverifikasi" || pes.status === "Pending") && marhalah !== "Belum Test" && marhalah !== "-") {
      const updatedPeserta = [...pesertaList];
      updatedPeserta[pesIdx].status = "Aktif";
      setPesertaList(updatedPeserta);
      autoActivate = true;
      savePpakPeserta(updatedPeserta[pesIdx]).catch(e => console.warn("Firestore auto-activate error:", e));

      const inKeh = kehadiranList.some(k => k.id === id);
      if (!inKeh) {
        const updatedKeh = [...kehadiranList, { id: id, nama: pesertaList[pesIdx].nama, hadir: 0, izin: 0, alfa: 0 }];
        setKehadiranList(updatedKeh);
        saveBatchPpakKehadiran(updatedKeh).catch(e => console.warn("Firestore add kehadiran error:", e));
      }
      const inNil = nilaiList.some(n => n.id === id);
      if (!inNil) {
        const updatedNil = [...nilaiList, { id: id, nama: pesertaList[pesIdx].nama, marhalah: marhalah, uts: 0, uas: 0 }];
        setNilaiList(updatedNil);
        saveBatchPpakNilai(updatedNil).catch(e => console.warn("Firestore add nilai error:", e));
      }
    }

    toast({
      title: 'Hasil Tes Disimpan',
      description: `Nilai penempatan untuk ${id} berhasil diperbarui di Cloud Database!`,
    });

    try {
      fetch(API_URL, {
        method: "POST",
        body: JSON.stringify({
          action: "savePlacement",
          passcode: "admin123",
          id,
          nilai,
          marhalah,
          penguji,
          tanggal
        })
      }).catch(err => console.warn("Backup sync placement:", err));
    } catch (err) {
      console.warn("Gagal sinkron penempatan ke server:", err);
    }
  };

  const handleQuickPresensi = async (id: string, tipe: 'hadir' | 'izin' | 'alfa') => {
    const idx = kehadiranList.findIndex(k => k.id === id);
    if (idx > -1) {
      const updated = [...kehadiranList];
      updated[idx][tipe] += 1;
      setKehadiranList(updated);

      // Save to Cloud Firestore
      saveBatchPpakKehadiran(updated).catch(e => console.warn("Firestore save presensi error:", e));

      try {
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "savePresensi",
            passcode: "admin123",
            id,
            hadir: updated[idx].hadir,
            izin: updated[idx].izin,
            alfa: updated[idx].alfa
          })
        }).catch(e => console.warn("Backup sync presensi:", e));
      } catch (err) {
        console.warn("Gagal sinkron presensi ke server:", err);
      }
    }
  };

  const handleSavePresensiManual = async (id: string, hadir: number, izin: number, alfa: number) => {
    const idx = kehadiranList.findIndex(k => k.id === id);
    if (idx > -1) {
      const updated = [...kehadiranList];
      updated[idx].hadir = hadir;
      updated[idx].izin = izin;
      updated[idx].alfa = alfa;
      setKehadiranList(updated);

      // Save to Cloud Firestore
      saveBatchPpakKehadiran(updated).catch(e => console.warn("Firestore save presensi manual error:", e));

      toast({
        title: 'Presensi Disimpan',
        description: 'Rekap kehadiran berhasil disimpan di Database iCentre!',
      });

      try {
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "savePresensi",
            passcode: "admin123",
            id,
            hadir,
            izin,
            alfa
          })
        }).catch(e => console.warn("Backup sync presensi manual:", e));
      } catch (err) {
        console.warn("Gagal sinkron presensi ke server:", err);
      }
    }
  };

  const handleSaveScores = async (id: string, uts: number, uas: number) => {
    const idx = nilaiList.findIndex(n => n.id === id);
    if (idx > -1) {
      const updated = [...nilaiList];
      updated[idx].uts = uts;
      updated[idx].uas = uas;
      setNilaiList(updated);

      const avg = Math.round((uts + uas) / 2);
      
      // Evaluasi syarat kelulusan
      const keh = kehadiranList.find(k => k.id === id);
      let persentaseKehadiran = 100;
      if (keh) {
        const total = keh.hadir + keh.izin + keh.alfa;
        persentaseKehadiran = total === 0 ? 100 : (keh.hadir / total) * 100;
      }

      const kelulusanLulus = (avg >= 70 && persentaseKehadiran >= 80);
      const kelIdx = kelulusanList.findIndex(k => k.id === id);
      let finalSyahadah = "-";

      const updatedKel = [...kelulusanList];
      if (kelulusanLulus) {
        if (kelIdx === -1) {
          const numLulus = kelulusanList.length + 1;
          const padNum = String(numLulus).padStart(3, '0');
          finalSyahadah = `SYAHADAH/PPAK-2026/${padNum}`;
          updatedKel.push({
            id: id,
            nama: updated[idx].nama,
            marhalah: updated[idx].marhalah,
            lulus: "Lulus",
            syahadah: finalSyahadah
          });
        } else {
          updatedKel[kelIdx].lulus = "Lulus";
          if (updatedKel[kelIdx].syahadah === "-") {
            const numLulus = kelulusanList.length;
            const padNum = String(numLulus).padStart(3, '0');
            updatedKel[kelIdx].syahadah = `SYAHADAH/PPAK-2026/${padNum}`;
          }
          finalSyahadah = updatedKel[kelIdx].syahadah;
        }
      } else {
        if (kelIdx > -1) {
          updatedKel[kelIdx].lulus = "Tidak Lulus";
          updatedKel[kelIdx].syahadah = "-";
        }
      }

      setKelulusanList(updatedKel);

      // Save to Cloud Firestore
      saveBatchPpakNilai(updated).catch(e => console.warn("Firestore save nilai error:", e));
      saveBatchPpakKelulusan(updatedKel).catch(e => console.warn("Firestore save kelulusan error:", e));

      toast({
        title: 'Nilai Disimpan',
        description: 'Nilai UTS/UAS dan kelulusan otomatis tersinkron ke Database iCentre.',
      });

      try {
        fetch(API_URL, {
          method: "POST",
          body: JSON.stringify({
            action: "saveScores",
            passcode: "admin123",
            id: id,
            nama: updated[idx].nama,
            marhalah: updated[idx].marhalah,
            uts: uts,
            uas: uas,
            lulus: kelulusanLulus,
            syahadah: finalSyahadah
          })
        }).catch(e => console.warn("Backup sync scores:", e));
      } catch (err) {
        console.warn("Gagal sinkron nilai ke server:", err);
      }
    }
  };

  const handlePrintSyahadah = (id: string, nama: string, marhalah: string, syahadah: string) => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    printWindow.document.write(`
      <html>
        <head>
          <title>Syahadah PPAK - ${nama}</title>
          <style>
            @import url('https://fonts.googleapis.com/css2?family=Amiri:wght@400;700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap');
            body {
              font-family: 'Plus Jakarta Sans', sans-serif;
              background-color: #f7f9f6;
              margin: 0;
              padding: 2rem;
              display: flex;
              justify-content: center;
              align-items: center;
              min-height: 100vh;
            }
            .certificate {
              width: 842px;
              height: 595px;
              background-color: #fff;
              border: 15px double #0D5C3A;
              padding: 2.5rem 3rem;
              box-sizing: border-box;
              position: relative;
              text-align: center;
              box-shadow: 0 4px 20px rgba(0,0,0,0.1);
            }
            .certificate::before {
              content: "";
              position: absolute;
              top: 10px; left: 10px; right: 10px; bottom: 10px;
              border: 2px solid #D4AF37;
              pointer-events: none;
            }
            .header-arabic {
              font-family: 'Amiri', serif;
              font-size: 2rem;
              color: #0D5C3A;
              margin-bottom: 0.2rem;
              font-weight: 700;
            }
            .title {
              font-size: 1.8rem;
              font-weight: 700;
              color: #063C25;
              letter-spacing: 1px;
              margin-bottom: 0.25rem;
            }
            .subtitle {
              font-size: 0.85rem;
              color: #D4AF37;
              font-weight: 600;
              text-transform: uppercase;
              letter-spacing: 2px;
              margin-bottom: 1.2rem;
            }
            .statement {
              font-size: 1rem;
              color: #5C6E64;
              margin-bottom: 0.5rem;
            }
            .name {
              font-size: 1.8rem;
              font-weight: 700;
              color: #0D5C3A;
              border-bottom: 2px solid #E0E7E2;
              display: inline-block;
              padding-bottom: 5px;
              margin-bottom: 0.5rem;
            }
            .marhalah {
              font-weight: bold;
              color: #063C25;
            }
            .syahadah-num {
              font-family: monospace;
              font-size: 0.85rem;
              color: #777;
              margin-top: 0.8rem;
            }
            .signatures {
              display: flex;
              justify-content: space-around;
              margin-top: 1.5rem;
            }
            .signature-box {
              text-align: center;
              width: 250px;
            }
            .signature-line {
              border-top: 1px solid #1C2E24;
              margin-top: 3.5rem;
              padding-top: 5px;
              font-size: 0.85rem;
              font-weight: bold;
              color: #1C2E24;
            }
            .signature-title {
              font-size: 0.75rem;
              color: #5C6E64;
            }
            @media print {
              body { background: none; padding: 0; }
              .certificate { box-shadow: none; }
            }
          </style>
        </head>
        <body>
          <div class="certificate">
            <div class="header-arabic">شَهَادَةُ تَقْدِيْرٍ</div>
            <div class="title">SYAHADAH KELULUSAN</div>
            <div class="subtitle">PPAK - Ponpes IC At Tauhid Bangka Belitung</div>
            
            <div class="statement">Dengan memuji Allah, menyatakan bahwa peserta di bawah ini:</div>
            <div class="name">${nama}</div>
            <div class="statement">
              Dinyatakan <strong>LULUS</strong> dengan hasil sangat baik pada tingkat pembelajaran:<br>
              <span class="marhalah" style="font-size:1.3rem;">Marhalah ${marhalah}</span>
            </div>

            <div class="syahadah-num">No. Syahadah: ${syahadah} / ID: ${id}</div>

            <div class="signatures">
              <div class="signature-box">
                <div class="signature-line">Ustadz Penguji PPAK</div>
                <div class="signature-title">Ponpes IC At Tauhid Bangka Belitung</div>
              </div>
              <div class="signature-box">
                <div class="signature-line">Mudhir Ponpes IC At Tauhid</div>
                <div class="signature-title">Bangka Belitung</div>
              </div>
            </div>
          </div>
          <script>
            window.onload = function() { window.print(); }
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  // Hapus seluruh absensi satu sesi
  const handleDeleteGuruAbsenSession = async (groupId: string) => {
    const group = allAvailableGroups.find(g => g.id === groupId);
    if (!group) return;

    const activeTeacher = selectedGuruPerGroup[groupId] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
    const sessionKey = `${groupId}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;

    const savedLog = absensiLogs.find(l => 
      l.tanggal === guruAbsenTanggal && 
      l.sesi === guruAbsenSesi && 
      l.halaqah === group.nama && 
      (l.guru === activeTeacher || isSameTeacher(l.guru, activeTeacher))
    ) || absensiLogs.find(l => 
      l.tanggal === guruAbsenTanggal && 
      l.sesi === guruAbsenSesi && 
      l.halaqah === group.nama
    );

    if (!savedLog) {
      setGuruAbsenDrafts(prev => {
        const next = { ...prev };
        delete next[sessionKey];
        return next;
      });
      toast({ title: 'Form telah dikosongkan' });
      return;
    }

    const okHapusSesi = await confirm({
      title: 'Hapus catatan absensi sesi ini?',
      description: `Sesi ${guruAbsenSesi} (${guruAbsenTanggal}) oleh ${activeTeacher} untuk kelompok ${group.nama} akan dihapus.`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapusSesi) {
      return;
    }

    setIsSavingAbsen(true);

    // Hapus log dari state lokal & Cloud Firestore
    const updatedLogs = absensiLogs.filter(l => l.id !== savedLog.id);
    setAbsensiLogs(updatedLogs);
    safeSetItem("ppak_absensi_logs", JSON.stringify(updatedLogs));

    try {
      await deletePpakAbsensiLog(savedLog.id);
    } catch (e) {
      console.warn("Firestore delete log error:", e);
    }

    // Kurangi rekap kehadiran santri
    const oldDetail = savedLog.detail || {};
    const newKehadiranList = kehadiranList.map(k => {
      const prevStatus = oldDetail[k.id];
      if (!prevStatus) return k;
      return {
        ...k,
        hadir: prevStatus === 'hadir' ? Math.max(0, k.hadir - 1) : k.hadir,
        izin: prevStatus === 'izin' ? Math.max(0, k.izin - 1) : k.izin,
        alfa: prevStatus === 'alfa' ? Math.max(0, k.alfa - 1) : k.alfa,
      };
    });
    setKehadiranList(newKehadiranList);
    safeSetItem("ppak_kehadiran", JSON.stringify(newKehadiranList));

    try {
      await saveBatchPpakKehadiran(newKehadiranList);
    } catch (e) {
      console.warn("Firestore save kehadiran batch error:", e);
    }

    // Bersihkan draft sesi ini
    setGuruAbsenDrafts(prev => {
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });

    toast({
      title: '✓ Absensi Sesi Ini Berhasil Dihapus',
      description: `Data absensi sesi ${guruAbsenSesi} (${guruAbsenTanggal}) telah dihapus dari database.`,
    });
    setIsSavingAbsen(false);
  };

  // Simpan absensi sesi dari guru halaqah
  const handleSaveGuruAbsen = async (groupId: string) => {
    setIsSavingAbsen(true);
    const group = allAvailableGroups.find(g => g.id === groupId);
    if (!group) { setIsSavingAbsen(false); return; }

    const activeTeacher = selectedGuruPerGroup[groupId] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
    const sessionKey = `${groupId}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;
    const activeDraft = guruAbsenDrafts[sessionKey] || {};

    const savedLog = absensiLogs.find(l => 
      l.tanggal === guruAbsenTanggal && 
      l.sesi === guruAbsenSesi && 
      l.halaqah === group.nama && 
      (l.guru === activeTeacher || isSameTeacher(l.guru, activeTeacher))
    ) || absensiLogs.find(l => 
      l.tanggal === guruAbsenTanggal && 
      l.sesi === guruAbsenSesi && 
      l.halaqah === group.nama
    );

    const oldDetail = savedLog?.detail || {};
    const newLogDetail: Record<string, 'hadir' | 'izin' | 'alfa'> = {};

    // Hitung status baru santri berdasarkan draft atau savedLog
    group.pesertaIds.forEach(pId => {
      const raw = activeDraft[pId] !== undefined ? activeDraft[pId] : oldDetail[pId];
      if (raw && raw !== 'none') {
        newLogDetail[pId] = raw as 'hadir' | 'izin' | 'alfa';
      }
    });

    // Jika SEMUA santri dikosongkan (status 'none' atau tidak ada yang ditandai)
    if (Object.keys(newLogDetail).length === 0) {
      if (savedLog) {
        // Hapus log sesi dari local & Firestore
        const updatedLogs = absensiLogs.filter(l => l.id !== savedLog.id);
        setAbsensiLogs(updatedLogs);
        safeSetItem("ppak_absensi_logs", JSON.stringify(updatedLogs));
        try {
          await deletePpakAbsensiLog(savedLog.id);
        } catch (e) {
          console.warn("Firestore delete log error:", e);
        }

        // Kurangi hitungan kehadiran yang sebelumnya tercatat di savedLog
        const newKehadiranList = kehadiranList.map(k => {
          const prevStatus = oldDetail[k.id];
          if (!prevStatus) return k;
          return {
            ...k,
            hadir: prevStatus === 'hadir' ? Math.max(0, k.hadir - 1) : k.hadir,
            izin: prevStatus === 'izin' ? Math.max(0, k.izin - 1) : k.izin,
            alfa: prevStatus === 'alfa' ? Math.max(0, k.alfa - 1) : k.alfa,
          };
        });
        setKehadiranList(newKehadiranList);
        safeSetItem("ppak_kehadiran", JSON.stringify(newKehadiranList));

        try {
          await saveBatchPpakKehadiran(newKehadiranList);
        } catch (e) {
          console.warn("Firestore save kehadiran batch error:", e);
        }

        // Bersihkan draft
        setGuruAbsenDrafts(prev => {
          const next = { ...prev };
          delete next[sessionKey];
          return next;
        });

        toast({
          title: '✓ Absensi Sesi Ini Dikosongkan & Dihapus',
          description: `Seluruh status absensi untuk ${group.nama} (${guruAbsenTanggal} - Sesi ${guruAbsenSesi}) telah dihapus dari database.`,
        });
        setIsSavingAbsen(false);
        return;
      } else {
        toast({
          title: 'Form Absensi Masih Kosong',
          description: `Silakan tandai status kehadiran santri terlebih dahulu untuk pengajar ${activeTeacher}.`,
          variant: 'destructive'
        });
        setIsSavingAbsen(false);
        return;
      }
    }

    // Update kehadiran berdasarkan perbedaan status lama vs baru
    const newKehadiranList = [...kehadiranList];
    group.pesertaIds.forEach(pId => {
      const oldStatus = oldDetail[pId];
      const newStatus = newLogDetail[pId];

      if (oldStatus === newStatus) return; // Tidak ada perubahan

      const idx = newKehadiranList.findIndex(k => k.id === pId);
      if (idx > -1) {
        const k = { ...newKehadiranList[idx] };
        // Kurangi status lama jika ada
        if (oldStatus === 'hadir') k.hadir = Math.max(0, k.hadir - 1);
        else if (oldStatus === 'izin') k.izin = Math.max(0, k.izin - 1);
        else if (oldStatus === 'alfa') k.alfa = Math.max(0, k.alfa - 1);

        // Tambah status baru jika ada
        if (newStatus === 'hadir') k.hadir += 1;
        else if (newStatus === 'izin') k.izin += 1;
        else if (newStatus === 'alfa') k.alfa += 1;

        newKehadiranList[idx] = k;
      } else if (newStatus) {
        const pes = pesertaList.find(p => p.id === pId);
        newKehadiranList.push({
          id: pId,
          nama: pes?.nama || pId,
          hadir: newStatus === 'hadir' ? 1 : 0,
          izin: newStatus === 'izin' ? 1 : 0,
          alfa: newStatus === 'alfa' ? 1 : 0,
        } as any);
      }
    });

    setKehadiranList(newKehadiranList);
    safeSetItem("ppak_kehadiran", JSON.stringify(newKehadiranList));

    // Record session log in local state & localStorage
    const newLog: AbsensiLog = {
      id: savedLog ? savedLog.id : `log-${Date.now()}`,
      tanggal: guruAbsenTanggal,
      sesi: guruAbsenSesi,
      guru: activeTeacher,
      halaqah: group.nama,
      waktu: new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }),
      detail: { ...newLogDetail }
    };
    const updatedLogs = [newLog, ...absensiLogs.filter(l => l.id !== newLog.id)];
    setAbsensiLogs(updatedLogs);
    safeSetItem("ppak_absensi_logs", JSON.stringify(updatedLogs));

    // Simpan log absensi & kehadiran ke Cloud Firestore
    try {
      await savePpakAbsensiLog(newLog);
      await saveBatchPpakKehadiran(newKehadiranList);
    } catch (fsErr) {
      console.warn("Firestore save error:", fsErr);
    }

    // Background sync ke Google Sheets (backup)
    try {
      group.pesertaIds.forEach(pId => {
        const k = newKehadiranList.find(item => item.id === pId);
        if (k) {
          fetch(API_URL, {
            method: "POST",
            body: JSON.stringify({
              action: "savePresensi",
              passcode: "admin123",
              id: k.id,
              hadir: k.hadir,
              izin: k.izin,
              alfa: k.alfa,
              tanggal: guruAbsenTanggal,
              sesi: guruAbsenSesi,
              guru: activeTeacher,
              halaqah: group.nama,
            })
          }).catch(e => console.warn("Backup sync presensi sesi:", e));
        }
      });
    } catch (err) {
      console.warn("Gagal sinkron absensi ke server:", err);
    }

    toast({
      title: '✓ Absensi Berhasil Disimpan!',
      description: `Absensi sesi ${guruAbsenSesi} (${guruAbsenTanggal}) oleh ${activeTeacher} untuk ${group.nama} tersimpan di Database iCentre.`,
    });

    // Clear draft untuk sesi ini karena sudah tersimpan
    setGuruAbsenDrafts(prev => {
      const next = { ...prev };
      delete next[sessionKey];
      return next;
    });
    setIsSavingAbsen(false);
  };

  const handleCopyAbsenLink = () => {
    const origin = window.location.origin;
    const url = `${origin}/ppak?tab=absen`;
    const message = `*PRESENSI HALAQAH PPAK - IC AT-TAUHID*\n\nKepada Seluruh Asatidzah / Pengajar Halaqah PPAK,\nSilakan mengisi presensi kehadiran santriwati/peserta halaqah melalui tautan resmi berikut:\n👉 ${url}\n\n_Pilih kelompok halaqah Anda, sesuaikan tanggal & sesi, lalu klik Simpan Absensi._\nJazakumullah Khairan.`;
    
    if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(() => {
        toast({
          title: '✓ Link Absen Disalin!',
          description: `Tautan (${url}) berhasil disalin ke clipboard. Siap dibagikan ke pengajar.`,
        });
      }).catch(() => {
        void prompt({
          title: 'Salin link absensi pengajar',
          description: 'Browser memblokir clipboard otomatis. Salin tautan di bawah secara manual.',
          label: 'Link absensi',
          defaultValue: url,
        });
      });
    } else {
      void prompt({
        title: 'Salin link absensi pengajar',
        description: 'Browser memblokir clipboard otomatis. Salin tautan di bawah secara manual.',
        label: 'Link absensi',
        defaultValue: url,
      });
    }
  };

  const handleExportCSV = (sheetName: string) => {
    let csvContent = "data:text/csv;charset=utf-8,";
    
    if (sheetName === "peserta") {
      csvContent += "No. Peserta,Nama Lengkap,Gender,WhatsApp,Nama Anak,Jenjang Anak,Status\n";
      pesertaList.forEach(p => {
        csvContent += `"${p.id}","${p.nama}","${p.gender}","${p.wa}","${p.anak}","${p.jenjang}","${p.status}"\n`;
      });
    } else if (sheetName === "placement") {
      csvContent += "No. Peserta,Nama Lengkap,Nilai Tes,Marhalah,Penguji,Tanggal Tes\n";
      placementList.forEach(pl => {
        const pes = pesertaList.find(p => p.id === pl.id);
        const nama = pes ? pes.nama : "-";
        csvContent += `"${pl.id}","${nama}",${pl.nilai},"${pl.marhalah}","${pl.penguji}","${pl.tanggal}"\n`;
      });
    } else if (sheetName === "kehadiran") {
      csvContent += "No. Peserta,Nama Lengkap,Kelompok Halaqah,Guru Pengajar,Hadir,Izin,Alfa,Total Pertemuan,Persentase Kehadiran\n";
      kehadiranList.forEach(k => {
        const pes = pesertaList.find(p => isSameParticipantId(p.id, k.id));
        const group = halaqahGroups.find(g => (g.pesertaIds || []).includes(k.id)) || halaqahGroups.find(g => (g.pesertaIds || []).includes(pes?.id || ''));
        const grpNama = group ? group.nama : (pes?.halaqah || '-');
        const grpGuru = group ? (group.gurus || []).join(' & ') : (pes?.guru || '-');
        const total = k.hadir + k.izin + k.alfa;
        const persentase = total === 0 ? 100 : Math.round((k.hadir / total) * 100);
        csvContent += `"${k.id}","${k.nama}","${grpNama}","${grpGuru}",${k.hadir},${k.izin},${k.alfa},${total},"${persentase}%"\n`;
      });
    } else if (sheetName === "nilai") {
      csvContent += "No. Peserta,Nama Lengkap,Marhalah,UTS,UAS,Rata-rata\n";
      nilaiList.forEach(n => {
        const avg = Math.round((n.uts + n.uas) / 2);
        csvContent += `"${n.id}","${n.nama}","${n.marhalah}",${n.uts},${n.uas},${avg}\n`;
      });
    } else if (sheetName === "kelulusan") {
      csvContent += "No. Peserta,Nama Lengkap,Marhalah,Kelulusan,Nomor Syahadah\n";
      kelulusanList.forEach(k => {
        csvContent += `"${k.id}","${k.nama}","${k.marhalah}","${k.lulus}","${k.syahadah}"\n`;
      });
    } else if (sheetName === "halaqah") {
      csvContent += "No,Kelompok Halaqah,Guru Pengajar,ID Peserta,Nama Orang Tua\n";
      let counter = 1;
      halaqahGroups.forEach(grp => {
        const guruStr = (grp.gurus || []).join(' & ');
        if (grp.pesertaIds && grp.pesertaIds.length > 0) {
          grp.pesertaIds.forEach(pId => {
            const pes = pesertaList.find(p => isSameParticipantId(p.id, pId));
            csvContent += `${counter},"${grp.nama}","${guruStr}","${pes ? pes.id : pId}","${pes ? pes.nama : '-'}"\n`;
            counter++;
          });
        } else {
          csvContent += `${counter},"${grp.nama}","${guruStr}","-","-"\n`;
          counter++;
        }
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `ppak_spreadsheet_${sheetName}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleExportSingleHalaqahGroupCSV = (grp: HalaqahGroup) => {
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "No,Kelompok Halaqah,Guru Pengajar,ID Peserta,Nama Orang Tua\n";

    grp.pesertaIds.forEach((pId, idx) => {
      const pes = pesertaList.find(p => isSameParticipantId(p.id, pId));
      csvContent += `${idx + 1},"${grp.nama}","${(grp.gurus || []).join(' & ')}","${pes ? pes.id : pId}","${pes ? pes.nama : '-'}"\n`;
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `${grp.nama.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleDownloadHalaqahPDF = async (selectedGroup?: HalaqahGroup) => {
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const groupsToExport = selectedGroup ? [selectedGroup] : halaqahGroups;
      const fileName = selectedGroup 
        ? `Daftar_Halaqah_${selectedGroup.nama.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`
        : `Daftar_Kelompok_Halaqah_PPAK_${new Date().toISOString().split('T')[0]}.pdf`;

      // Header Banner
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 118, 110);
      doc.text("DAFTAR KELOMPOK HALAQAH PPAK", 105, 14, { align: "center" });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text("Pendidikan Pembinaan Al-Qur'an (PPAK) - Ponpes IC At Tauhid Bangka Belitung", 105, 19, { align: "center" });
      doc.text(`Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 105, 23.5, { align: "center" });

      doc.setDrawColor(13, 148, 136);
      doc.setLineWidth(0.6);
      doc.line(14, 26, 196, 26);

      let currentY = 31;
      let globalCounter = 1;

      groupsToExport.forEach((grp) => {
        const guruStr = (grp.gurus || []).join(' & ') || 'Belum Ada Guru';
        
        // Group Header Card Banner (Multi-line auto wrapping for long teacher lists)
        const leftText = `Kelompok: ${grp.nama} (Marhalah: ${grp.marhalah || 'At-Tahsin'})`;
        const guruFullText = `Guru: ${guruStr}`;
        
        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'normal');
        const guruLines = doc.splitTextToSize(guruFullText, 82);
        const bannerHeight = Math.max(9, guruLines.length * 4.2 + 2);

        if (currentY + bannerHeight > 270) {
          doc.addPage();
          currentY = 18;
        }

        doc.setFillColor(240, 253, 250);
        doc.setDrawColor(204, 251, 241);
        doc.roundedRect(14, currentY, 182, bannerHeight, 1.5, 1.5, 'FD');

        doc.setFontSize(9.5);
        doc.setFont('helvetica', 'bold');
        doc.setTextColor(15, 118, 110);
        doc.text(leftText, 17, currentY + 5.5, { maxWidth: 95 });

        doc.setFontSize(8.5);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(guruLines, 113, currentY + 5.2);

        currentY += bannerHeight + 2;

        const tableBody: (string | number)[][] = [];
        if (grp.pesertaIds && grp.pesertaIds.length > 0) {
          grp.pesertaIds.forEach(pId => {
            const pes = pesertaList.find(p => isSameParticipantId(p.id, pId));
            tableBody.push([
              globalCounter++,
              grp.nama,
              guruStr,
              pes ? pes.id : pId,
              pes ? pes.nama : '-'
            ]);
          });
        } else {
          tableBody.push([globalCounter++, grp.nama, guruStr, "-", "-"]);
        }

        autoTable(doc, {
          startY: currentY,
          head: [['No', 'Kelompok Halaqah', 'Guru Pengajar', 'ID Peserta', 'Nama Orang Tua']],
          body: tableBody,
          theme: 'grid',
          headStyles: {
            fillColor: [15, 118, 110],
            textColor: [255, 255, 255],
            fontStyle: 'bold',
            fontSize: 8.5,
            halign: 'center'
          },
          bodyStyles: {
            fontSize: 8,
            textColor: [30, 41, 59]
          },
          columnStyles: {
            0: { cellWidth: 12, halign: 'center' },
            1: { cellWidth: 42 },
            2: { cellWidth: 50 },
            3: { cellWidth: 38 },
            4: { cellWidth: 40 }
          },
          margin: { left: 14, right: 14 }
        });

        currentY = (doc as any).lastAutoTable.finalY + 8;
      });

      // Directly save PDF file download to disk
      doc.save(fileName);

      toast({
        title: '📥 PDF Berhasil Diunduh!',
        description: `File ${fileName} telah langsung diunduh ke folder Downloads HP/Komputer Anda.`,
      });
    } catch (err) {
      console.error("PDF generation error:", err);
      toast({
        title: 'Gagal Download PDF',
        description: 'Terjadi kesalahan saat membuat file PDF.',
        variant: 'destructive'
      });
    }
  };

  const handleDownloadKehadiranPDF = async (selectedGroup?: HalaqahGroup) => {
    try {
      const { default: jsPDF } = await import('jspdf');
      const { default: autoTable } = await import('jspdf-autotable');

      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: 'a4'
      });

      const fileName = selectedGroup 
        ? `Rekap_Kehadiran_${selectedGroup.nama.replace(/[^a-zA-Z0-9_-]/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`
        : `Rekap_Kehadiran_Santri_PPAK_${new Date().toISOString().split('T')[0]}.pdf`;

      const titleText = selectedGroup
        ? `REKAPITULASI KEHADIRAN: ${selectedGroup.nama.toUpperCase()}`
        : "REKAPITULASI KEHADIRAN SANTRI PPAK";

      // Header Banner
      doc.setFontSize(15);
      doc.setFont('helvetica', 'bold');
      doc.setTextColor(15, 118, 110);
      doc.text(titleText, 148, 14, { align: "center" });

      doc.setFontSize(9);
      doc.setFont('helvetica', 'normal');
      doc.setTextColor(100, 116, 139);
      doc.text("Program Pembinaan Al-Qur'an Keluarga (PPAK) - Ponpes IC At Tauhid Bangka Belitung", 148, 19, { align: "center" });
      doc.text(`Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`, 148, 23.5, { align: "center" });

      doc.setDrawColor(13, 148, 136);
      doc.setLineWidth(0.6);
      doc.line(14, 26, 283, 26);

      const targetKehadiran = selectedGroup
        ? kehadiranList.filter(k => (selectedGroup.pesertaIds || []).includes(k.id))
        : kehadiranList;

      const tableBody = targetKehadiran.map((k, idx) => {
        const pes = pesertaList.find(p => isSameParticipantId(p.id, k.id));
        const group = selectedGroup || halaqahGroups.find(g => (g.pesertaIds || []).includes(k.id)) || halaqahGroups.find(g => (g.pesertaIds || []).includes(pes?.id || ''));
        const grpNama = group ? group.nama : (pes?.halaqah || '-');
        const grpGuru = group ? (group.gurus || []).join(' & ') : (pes?.guru || '-');
        const total = k.hadir + k.izin + k.alfa;
        const persentase = total === 0 ? '100%' : `${Math.round((k.hadir / total) * 100)}%`;

        return [
          idx + 1,
          k.id,
          k.nama,
          grpNama,
          grpGuru,
          k.hadir,
          k.izin,
          k.alfa,
          `${total} Sesi`,
          persentase
        ];
      });

      autoTable(doc, {
        startY: 30,
        head: [['No', 'ID Peserta', 'Nama Santri / Peserta', 'Kelompok Halaqah', 'Guru Pengajar', 'Hadir', 'Izin', 'Alfa', 'Total', 'Persentase']],
        body: tableBody,
        theme: 'grid',
        headStyles: {
          fillColor: [15, 118, 110],
          textColor: 255,
          fontStyle: 'bold',
          fontSize: 8.5,
          halign: 'center'
        },
        styles: {
          fontSize: 8,
          cellPadding: 2.5,
          textColor: [30, 41, 59]
        },
        columnStyles: {
          0: { cellWidth: 10, halign: 'center' },
          1: { cellWidth: 32 },
          2: { cellWidth: 45 },
          3: { cellWidth: 42 },
          4: { cellWidth: 50 },
          5: { cellWidth: 16, halign: 'center' },
          6: { cellWidth: 16, halign: 'center' },
          7: { cellWidth: 16, halign: 'center' },
          8: { cellWidth: 20, halign: 'center' },
          9: { cellWidth: 22, halign: 'center' }
        },
        margin: { left: 14, right: 14 }
      });

      doc.save(fileName);

      toast({
        title: '📥 PDF Kehadiran Berhasil Diunduh!',
        description: `File ${fileName} telah tersimpan di HP/Komputer Anda.`,
      });
    } catch (err) {
      console.error("PDF Kehadiran Error:", err);
      toast({
        title: 'Gagal Download PDF',
        description: 'Terjadi kesalahan saat membuat file PDF kehadiran.',
        variant: 'destructive'
      });
    }
  };

  // Stats calculation
  const totalPeserta = pesertaList.length;
  const pendingCount = pesertaList.filter(p => p.status === "Pending").length;
  const verifiedCount = pesertaList.filter(p => p.status === "Terverifikasi").length;
  const activeCount = pesertaList.filter(p => p.status === "Aktif").length;

  return (
    <div className="mx-auto max-w-6xl pb-20">
      
      {/* --- HEADER --- */}
      <div className="flex flex-col md:flex-row items-center justify-between border-b pb-6 mb-8 gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-emerald-600 to-teal-700 flex items-center justify-center text-white font-serif text-3xl font-bold shadow-lg shadow-primary/20 select-none">
            ق
          </div>
          <div>
            <div className="flex items-center gap-2 mb-1">
              <a
                href="/home"
                className="inline-flex items-center gap-1 text-[10px] font-bold text-muted-foreground hover:text-primary/80 dark:hover:text-primary transition-colors"
              >
                <Home size={11} /> Beranda iCentre
              </a>
              <span className="text-muted-foreground">›</span>
              <span className="text-[10px] font-bold text-muted-foreground">PPAK</span>
            </div>
            <h1 className="text-3xl font-extrabold text-foreground dark:text-white tracking-tight flex items-center gap-2">
              PPAK <span className="text-sm bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-medium px-2 py-0.5 rounded-full border border-primary/30 dark:border-primary/30">Wali Santri</span>
            </h1>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground mt-1">Program Pembinaan Al-Qur'an Keluarga • Ponpes IC At Tauhid Babel</p>
          </div>
        </div>

        {/* --- NAV TABS --- */}
        <div className="flex bg-muted dark:bg-muted/50 p-1.5 rounded-2xl border dark:border-border flex-wrap gap-1">
          <button 
            onClick={() => switchTab('landing')} 
            className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold transition-all rounded-xl ${currentTab === 'landing' ? 'bg-white dark:bg-muted shadow-sm text-primary dark:text-primary' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-white'}`}
          >
            <Home size={16} /> Beranda
          </button>
          <button 
            onClick={() => switchTab('register')} 
            className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold transition-all rounded-xl ${currentTab === 'register' ? 'bg-white dark:bg-muted shadow-sm text-primary dark:text-primary' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-white'}`}
          >
            <Plus size={16} /> Formulir Daftar
          </button>
          <button 
            onClick={() => switchTab('portal')} 
            className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold transition-all rounded-xl ${currentTab === 'portal' ? 'bg-white dark:bg-muted shadow-sm text-primary dark:text-primary' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-white'}`}
          >
            <Search size={16} /> Portal Peserta
          </button>
          {isSystemAdmin && (
            <button 
              onClick={() => switchTab('admin')} 
              className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold transition-all rounded-xl ${currentTab === 'admin' ? 'bg-white dark:bg-muted shadow-sm text-primary dark:text-primary' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-white'}`}
            >
              <Users size={16} /> Dashboard Admin
            </button>
          )}
          {(isGuruHalaqah || isSystemAdmin || isGuruTahfizh || true) && (
            <button 
              onClick={() => switchTab('guruAbsen')} 
              className={`flex items-center gap-2 px-4 py-2 text-xs md:text-sm font-bold transition-all rounded-xl ${currentTab === 'guruAbsen' ? 'bg-white dark:bg-muted shadow-sm text-primary dark:text-primary' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-white'}`}
            >
              <CheckCircle size={16} /> Absen Halaqah
            </button>
          )}
        </div>
      </div>

      {/* --- 1. BERANDA VIEW --- */}
      {currentTab === 'landing' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          <div className="md:col-span-2 space-y-6">
            <div className="bg-gradient-to-br from-emerald-800 to-emerald-950 text-white rounded-3xl p-6 md:p-8 shadow-xl relative overflow-hidden border border-primary/30">
              <div className="absolute -right-10 -bottom-10 w-40 h-40 bg-primary/10 rounded-full blur-2xl" />
              <h2 className="text-2xl md:text-3xl font-extrabold tracking-tight">Menumbuhkan Kecintaan Al-Qur'an dalam Keluarga</h2>
              <p className="mt-4 text-emerald-100/90 text-sm md:text-base leading-relaxed">
                Program Pembinaan Al-Qur'an Keluarga (PPAK) di bawah naungan Pondok Pesantren Islamic Centre At Tauhid Bangka Belitung adalah wadah sinergi belajar membaca Al-Qur'an secara tartil, tajwid, dan terpadu bagi orang tua dan anak.
              </p>

              {/* TIMER */}
              <div className="mt-6 bg-emerald-900/50 border border-primary/50 rounded-2xl p-4 max-w-sm">
                <p className="text-xs font-bold text-emerald-200 mb-2 uppercase tracking-wider">Batas Akhir Pendaftaran</p>
                <div className="flex gap-2 text-center">
                  <div className="flex-1 bg-emerald-950/80 rounded-xl p-2">
                    <div className="text-2xl font-black text-white">{timeLeft.days}</div>
                    <div className="text-[10px] text-primary font-medium">HARI</div>
                  </div>
                  <div className="flex-1 bg-emerald-950/80 rounded-xl p-2">
                    <div className="text-2xl font-black text-white">{timeLeft.hours}</div>
                    <div className="text-[10px] text-primary font-medium">JAM</div>
                  </div>
                  <div className="flex-1 bg-emerald-950/80 rounded-xl p-2">
                    <div className="text-2xl font-black text-white">{timeLeft.minutes}</div>
                    <div className="text-[10px] text-primary font-medium">MENIT</div>
                  </div>
                  <div className="flex-1 bg-emerald-950/80 rounded-xl p-2">
                    <div className="text-2xl font-black text-white">{timeLeft.seconds}</div>
                    <div className="text-[10px] text-primary font-medium">DETIK</div>
                  </div>
                </div>
              </div>
              <button 
                onClick={() => switchTab('register')} 
                className="mt-6 flex items-center gap-2 bg-warning hover:bg-warning/90 text-warning-foreground font-extrabold px-6 py-3 rounded-2xl transition-all shadow-lg shadow-warning/20 active:scale-95"
              >
                Daftar Program Sekarang <ArrowRight size={18} />
              </button>
            </div>

            <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 space-y-6">
              <h3 className="text-xl font-extrabold text-foreground dark:text-white">Alur Pembelajaran &amp; Administrasi</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                {[
                  { num: '1', title: 'Daftar Online', desc: 'Isi formulir pendaftaran digital di tab Formulir.' },
                  { num: '2', title: 'Placement Test', desc: 'Tes penempatan kemampuan membaca Al-Qur\'an.' },
                  { num: '3', title: 'Bagi Marhalah', desc: 'Ditentukan marhalah kelas belajar bimbingan.' },
                  { num: '4', title: 'Belajar & Syahadah', desc: 'Evaluasi berkala untuk kelulusan program.' }
                ].map((step, idx) => (
                  <div key={idx} className="bg-muted/50 dark:bg-muted/30 border dark:border-border p-4 rounded-2xl flex flex-col justify-between">
                    <span className="w-8 h-8 rounded-full bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-black flex items-center justify-center text-sm mb-3 border dark:border-primary/30">{step.num}</span>
                    <div>
                      <h4 className="font-extrabold text-foreground dark:text-white text-sm">{step.title}</h4>
                      <p className="text-muted-foreground dark:text-muted-foreground text-xs mt-1 leading-relaxed">{step.desc}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xl font-extrabold text-foreground dark:text-white">Standar Penempatan Kelas PPAK</h3>
              </div>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">
                Penempatan kelas belajar ditentukan secara objektif melalui <strong>Placement Test</strong> tatap muka (talaqqi & musyafahah) berdasarkan aspek kelancaran, makhraj, tajwid, adab, dan kepercayaan diri. Kami tidak menempatkan kelas berdasarkan pengakuan mandiri peserta.
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2">
                {[
                  { name: "At-Ta'sis (Fondasi)", score: "0 - 59", desc: "Mengenal huruf & tajwid dasar" },
                  { name: "At-Tahsin", score: "60 - 74", desc: "Membaca lancar, perbaikan makhraj" },
                  { name: "At-Tartil", score: "75 - 89", desc: "Tajwid konsisten, bacaan tartil" },
                  { name: "Al-Itqan", score: "90 - 100", desc: "Sangat baik, siap menjadi pengajar" }
                ].map((m, idx) => (
                  <div key={idx} className="bg-muted/50 dark:bg-muted/35 border dark:border-border p-3 rounded-2xl text-center">
                    <span className="block text-xs font-black text-foreground dark:text-foreground">{m.name}</span>
                    <span className="inline-block text-[10px] bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-extrabold px-2 py-0.5 rounded-full mt-1.5">{m.score}</span>
                    <span className="block text-[9px] text-muted-foreground dark:text-muted-foreground font-bold mt-1.5 leading-tight">{m.desc}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Sidebar Commitments */}
          <div className="space-y-6">
            <div className="bg-warning/5 dark:bg-warning/5 border border-warning/20 rounded-3xl p-6 space-y-4">
              <div className="flex items-center gap-2 text-amber-800 dark:text-warning font-extrabold">
                <Heart size={20} />
                <h3>Mari Bertumbuh Bersama Al-Qur'an</h3>
              </div>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">
                Program ini dirancang agar setiap peserta dapat belajar dengan nyaman, bertahap, dan sesuai kemampuan. Oleh karena itu, kami mengajak seluruh peserta untuk berkomitmen:
              </p>
              <ul className="space-y-3 text-xs text-muted-foreground dark:text-muted-foreground">
                <li className="flex gap-2">
                  <span className="text-primary dark:text-primary font-bold">✓</span>
                  <span>Istiqamah menghadiri pembelajaran minimal 80% dari seluruh pertemuan agar proses belajar berlangsung optimal dan memenuhi syarat memperoleh Syahadah Kelulusan.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary dark:text-primary font-bold">✓</span>
                  <span>Saling memberi kabar apabila berhalangan hadir, sehingga guru dan admin dapat mendampingi proses belajar dengan lebih baik.</span>
                </li>
                <li className="flex gap-2">
                  <span className="text-primary dark:text-primary font-bold">✓</span>
                  <span>Belajar sesuai kemampuan melalui penempatan kelas berdasarkan hasil Test penempatan, sehingga materi yang dipelajari lebih efektif dan mudah dipahami.</span>
                </li>
              </ul>
            </div>

            <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 text-center space-y-4">
              <div className="text-3xl">👥</div>
              <h4 className="font-extrabold text-foreground dark:text-white text-sm">Sudah Terdaftar?</h4>
              <p className="text-muted-foreground dark:text-muted-foreground text-xs leading-relaxed">
                Bergabunglah langsung ke Group WhatsApp resmi PPAK atau pantau status verifikasi dan nilai di portal laporan.
              </p>
              <a 
                href={settings.waGroupUrl || "https://chat.whatsapp.com/IHaVab76nfO8MCaZ8iq5Ir"} 
                target="_blank" 
                rel="noreferrer"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-2.5 rounded-xl transition-all text-xs active:scale-95 flex items-center justify-center gap-2 shadow-sm"
              >
                💬 Join Group WhatsApp PPAK
              </a>
              <button 
                onClick={() => switchTab('portal')} 
                className="w-full bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-foreground dark:text-white font-extrabold py-2.5 rounded-xl transition-all text-xs active:scale-95"
              >
                Buka Portal Laporan ➔
              </button>
              <button 
                onClick={() => setShowQuickAudioModal(true)}
                className="w-full bg-warning hover:bg-warning/90 text-warning-foreground font-extrabold py-2.5 rounded-xl transition-all text-xs active:scale-95 flex items-center justify-center gap-2"
              >
                🎙️ Kirim Audio Placement Test
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- 2. REGISTRATION VIEW --- */}
      {currentTab === 'register' && (
        <div className="max-w-3xl mx-auto bg-white dark:bg-card border dark:border-border rounded-3xl shadow-xl overflow-hidden">
          <div className="bg-gradient-to-r from-emerald-700 to-teal-800 px-6 py-8 text-white relative overflow-hidden">
            <div className="relative z-10">
              <h2 className="text-2xl font-extrabold">Formulir Pendaftaran PPAK 2026</h2>
              <p className="text-sm text-emerald-100 mt-2">Daftarkan diri Anda untuk mengikuti program pembinaan Al-Qur'an secara intensif dan gratis.</p>
              
              {/* TIMER */}
              <div className="mt-6 bg-emerald-900/40 border border-primary/30 rounded-2xl p-4 max-w-sm backdrop-blur-sm">
                <p className="text-xs font-bold text-emerald-200 mb-2 uppercase tracking-wider flex items-center gap-2">
                  <Calendar size={14} /> Batas Pendaftaran: 30 Juli 2026, 20.00 WIB
                </p>
                <div className="flex gap-2 text-center">
                  <div className="flex-1 bg-black/20 rounded-xl p-2">
                    <div className="text-xl font-black text-white">{timeLeft.days}</div>
                    <div className="text-[10px] text-emerald-200 font-medium">HARI</div>
                  </div>
                  <div className="flex-1 bg-black/20 rounded-xl p-2">
                    <div className="text-xl font-black text-white">{timeLeft.hours}</div>
                    <div className="text-[10px] text-emerald-200 font-medium">JAM</div>
                  </div>
                  <div className="flex-1 bg-black/20 rounded-xl p-2">
                    <div className="text-xl font-black text-white">{timeLeft.minutes}</div>
                    <div className="text-[10px] text-emerald-200 font-medium">MENIT</div>
                  </div>
                  <div className="flex-1 bg-black/20 rounded-xl p-2">
                    <div className="text-xl font-black text-white">{timeLeft.seconds}</div>
                    <div className="text-[10px] text-emerald-200 font-medium">DETIK</div>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="absolute -right-20 top-0 w-64 h-full bg-white/5 skew-x-12" />
          </div>

          {settings.status === 'tutup' ? (
            <div className="p-12 text-center space-y-4 flex flex-col items-center">
              <div className="w-20 h-20 bg-destructive/10 dark:bg-destructive/10 text-destructive dark:text-red-300 rounded-full flex items-center justify-center mb-2 shadow-inner border border-destructive/30 dark:border-destructive">
                <Lock size={36} />
              </div>
              <h3 className="text-2xl font-extrabold text-foreground dark:text-white">Pendaftaran Ditutup</h3>
              <p className="text-muted-foreground dark:text-muted-foreground max-w-md mx-auto leading-relaxed">
                Pendaftaran Program Pembinaan Al-Qur'an Keluarga (PPAK) saat ini sedang ditutup oleh Admin.
              </p>
            </div>
          ) : settings.status === 'kuota_penuh' || (settings.kuota > 0 && pesertaList.length >= settings.kuota) ? (
            <div className="p-12 text-center space-y-4 flex flex-col items-center">
              <div className="w-20 h-20 bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning rounded-full flex items-center justify-center mb-2 shadow-inner border border-warning/30 dark:border-warning">
                <Lock size={36} />
              </div>
              <h3 className="text-2xl font-extrabold text-foreground dark:text-white">Kuota Pendaftaran Penuh</h3>
              <p className="text-muted-foreground dark:text-muted-foreground max-w-md mx-auto leading-relaxed">
                Kuota maksimal pendaftaran ({settings.kuota} peserta) telah terpenuhi. Silakan hubungi admin atau tunggu gelombang berikutnya.
              </p>
            </div>
          ) : new Date().getTime() < new Date(settings.startDate).getTime() ? (
            <div className="p-12 text-center space-y-4 flex flex-col items-center">
              <div className="w-20 h-20 bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary rounded-full flex items-center justify-center mb-2 shadow-inner border border-primary/30 dark:border-primary">
                <Lock size={36} />
              </div>
              <h3 className="text-2xl font-extrabold text-foreground dark:text-white">Pendaftaran Belum Dibuka</h3>
              <p className="text-muted-foreground dark:text-muted-foreground max-w-md mx-auto leading-relaxed">
                Pendaftaran Program Pembinaan Al-Qur'an Keluarga (PPAK) akan dibuka pada:<br/>
                <span className="inline-block mt-3 px-4 py-2 bg-muted dark:bg-muted rounded-xl font-bold text-foreground dark:text-foreground">
                  {new Date(settings.startDate).toLocaleString('id-ID', { dateStyle: 'full', timeStyle: 'short' })} WIB
                </span>
              </p>
            </div>
          ) : (
          <form onSubmit={handleRegisterSubmit} className="p-6 md:p-8 space-y-6">
            {/* SECTION A: DATA ORANG TUA */}
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-primary dark:text-primary border-b pb-2 flex items-center gap-2">
                <User size={16} /> A. Data Orang Tua / Peserta
              </h3>
              
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Nama Lengkap Orang Tua <span className="text-destructive dark:text-red-300">*</span></label>
                  <input 
                    type="text" 
                    required 
                    value={formData.nama} 
                    onChange={e => setFormData({...formData, nama: e.target.value})}
                    placeholder="Contoh: Ahmad Fauzi"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>
                
                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Jenis Kelamin <span className="text-destructive dark:text-red-300">*</span></label>
                  <div className="flex gap-4 p-2 bg-muted/50 dark:bg-background border dark:border-border rounded-xl">
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                      <input 
                        type="radio" 
                        name="gender" 
                        value="Laki-laki" 
                        checked={formData.gender === 'Laki-laki'}
                        onChange={e => setFormData({...formData, gender: e.target.value})}
                      /> Laki-laki
                    </label>
                    <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                      <input 
                        type="radio" 
                        name="gender" 
                        value="Perempuan"
                        checked={formData.gender === 'Perempuan'}
                        onChange={e => setFormData({...formData, gender: e.target.value})}
                      /> Perempuan
                    </label>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Tempat, Tanggal Lahir <span className="text-destructive dark:text-red-300">*</span></label>
                  <input 
                    type="text" 
                    required 
                    value={formData.tglLahir}
                    onChange={e => setFormData({...formData, tglLahir: e.target.value})}
                    placeholder="Contoh: Jakarta, 12 Mei 1990"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Nomor WhatsApp Aktif <span className="text-destructive dark:text-red-300">*</span></label>
                  <input 
                    type="tel" 
                    required 
                    value={formData.wa}
                    onChange={e => setFormData({...formData, wa: e.target.value})}
                    placeholder="Contoh: 081234567890"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Pekerjaan <span className="text-muted-foreground font-normal">(Opsional)</span></label>
                  <input 
                    type="text" 
                    value={formData.pekerjaan}
                    onChange={e => setFormData({...formData, pekerjaan: e.target.value})}
                    placeholder="Contoh: Wiraswasta"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Alamat Lengkap Rumah <span className="text-destructive dark:text-red-300">*</span></label>
                  <textarea 
                    required 
                    value={formData.alamat}
                    onChange={e => setFormData({...formData, alamat: e.target.value})}
                    placeholder="Tuliskan alamat tinggal lengkap saat ini..."
                    rows={3}
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* SECTION B: DATA SANTRI (ANAK) */}
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-primary dark:text-primary border-b pb-2 flex items-center gap-2">
                <Users size={16} /> B. Data Santri / Anak
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1 sm:col-span-2">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Nama Anak <span className="text-destructive dark:text-red-300">*</span></label>
                  <input 
                    type="text" 
                    required 
                    value={formData.anak}
                    onChange={e => setFormData({...formData, anak: e.target.value})}
                    placeholder="Contoh: Zaky Fauzi"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Jenjang Pendidikan Anak <span className="text-destructive dark:text-red-300">*</span></label>
                  <select 
                    required 
                    value={formData.jenjang}
                    onChange={e => setFormData({...formData, jenjang: e.target.value})}
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  >
                    <option value="" disabled>Pilih Jenjang</option>
                    <option value="TK">TK</option>
                    <option value="SD">SD</option>
                    <option value="SMP">SMP</option>
                    <option value="SMA">SMA</option>
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Kelas Anak <span className="text-destructive dark:text-red-300">*</span></label>
                  <input 
                    type="text" 
                    required 
                    value={formData.kelas}
                    onChange={e => setFormData({...formData, kelas: e.target.value})}
                    placeholder="Contoh: Kelas 4 atau TKB"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Halaqah Anak saat ini <span className="text-muted-foreground font-normal">(Jika ada)</span></label>
                  <input 
                    type="text" 
                    value={formData.halaqah}
                    onChange={e => setFormData({...formData, halaqah: e.target.value})}
                    placeholder="Contoh: Halaqah Abu Bakar"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-foreground dark:text-foreground">Nama Guru Tahfizh Anak <span className="text-muted-foreground font-normal">(Jika ada)</span></label>
                  <input 
                    type="text" 
                    value={formData.guru}
                    onChange={e => setFormData({...formData, guru: e.target.value})}
                    placeholder="Contoh: Ustadz Husein"
                    className="w-full text-sm border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary focus:border-primary"
                  />
                </div>
              </div>
            </div>

            {/* SECTION C: KEMAMPUAN MEMBACA */}
            <div className="space-y-4">
              <h3 className="text-sm font-extrabold text-primary dark:text-primary border-b pb-2 flex items-center gap-2">
                <BookOpen size={16} /> C. Kemampuan Membaca Al-Qur'an Orang Tua
              </h3>

              <div className="space-y-2">
                <label className="text-xs font-bold text-foreground dark:text-foreground">Pilih salah satu tingkat kemampuan saat ini: <span className="text-destructive dark:text-red-300">*</span></label>
                <div className="grid grid-cols-1 gap-2 bg-muted/50 dark:bg-background p-4 border dark:border-border rounded-2xl">
                  {[
                    "Belum bisa membaca",
                    "Masih Iqra'",
                    "Sudah membaca Al-Qur'an (lancar/terbata-bata)",
                    "Pernah mengikuti Tahsin sebelumnya",
                    "Pernah belajar Tajwid secara formal"
                  ].map((level, idx) => (
                    <label key={idx} className="flex items-center gap-3 text-sm cursor-pointer select-none p-1 rounded hover:bg-muted dark:hover:bg-card/50">
                      <input 
                        type="radio" 
                        name="quran-level" 
                        value={level} 
                        checked={formData.kemampuan === level}
                        onChange={e => setFormData({...formData, kemampuan: e.target.value})}
                      />
                      <span>{level}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>

            {/* SECTION D: REKAMAN AUDIO PLACEMENT TEST */}
            <div id="section-audio-placement" className="space-y-4 scroll-mt-24 border-2 border-primary/40 p-4 md:p-6 rounded-3xl bg-primary/10 dark:bg-primary/10 shadow-md">
              
              {/* Banner untuk Peserta yang Sudah Mendaftar */}
              <div className="bg-warning/10 dark:bg-warning/10 border border-warning/30 dark:border-warning p-4 rounded-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-sm">
                <div className="space-y-0.5">
                  <span className="text-xs font-black text-amber-800 dark:text-warning flex items-center gap-1">
                    👤 Sudah mendaftar sebelumnya?
                  </span>
                  <p className="text-[11px] text-amber-800/90 dark:text-warning">
                    Anda <strong>tidak perlu mengisi ulang data formulir di atas</strong>. Cukup klik tombol di sebelah kanan untuk langsung mengirimkan audio rekaman.
                  </p>
                </div>
                <button 
                  type="button" 
                  onClick={() => setShowQuickAudioModal(true)} 
                  className="bg-warning hover:bg-warning/90 text-warning-foreground font-extrabold px-4 py-2 rounded-xl text-xs whitespace-nowrap transition-all shadow active:scale-95 flex items-center gap-1.5"
                >
                  🎙️ Kirim Audio Saja ➔
                </button>
              </div>

              <h3 className="text-sm font-extrabold text-primary dark:text-primary border-b pb-2 flex items-center justify-between gap-2 pt-2">
                <span className="flex items-center gap-2">🎙️ D. Rekaman Audio Placement Test (Tilawah Al-Qur'an)</span>
                <span className="text-[10px] bg-primary text-primary-foreground font-extrabold px-2.5 py-0.5 rounded-full uppercase tracking-wider">Langsung Rekam</span>
              </h3>

              <div className="bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 p-4 rounded-2xl space-y-3">
                <p className="text-xs text-foreground dark:text-foreground leading-relaxed">
                  <strong>Instruksi Placement Test Audio:</strong> Silakan rekam suara atau unggah file audio tilawah Anda membaca surat pilihan (misal: <strong>{settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}</strong>) berdurasi 1–3 menit. Rekaman ini digunakan Ustadz/Ustadzah penguji untuk menentukan Marhalah kelas yang tepat.
                </p>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {/* Opsi A: Rekam Langsung */}
                  <div className="bg-white dark:bg-card border dark:border-border p-4 rounded-xl text-center space-y-3 shadow-sm">
                    <span className="text-xs font-extrabold text-foreground dark:text-foreground block">🎙️ Opsi A: Rekam Langsung</span>
                    {isRecording ? (
                      <div className="space-y-2">
                        <div className="inline-flex items-center gap-2 bg-destructive/10 text-destructive dark:text-red-300 dark:bg-destructive/10 font-bold px-3 py-1.5 rounded-full text-xs animate-pulse">
                          🔴 Merekam... {Math.floor(recordingTime / 60)}:{(recordingTime % 60).toString().padStart(2, '0')}
                        </div>
                        <button 
                          type="button" 
                          onClick={stopRecording}
                          className="w-full bg-destructive hover:bg-destructive/90 text-white font-bold py-2 rounded-xl text-xs transition-all"
                        >
                          ⏹️ Hentikan Rekaman
                        </button>
                      </div>
                    ) : (
                      <button 
                        type="button" 
                        onClick={startRecording}
                        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-2.5 rounded-xl text-xs transition-all flex items-center justify-center gap-2 active:scale-95"
                      >
                        🔴 Mulai Rekam Bacaan
                      </button>
                    )}
                  </div>

                  {/* Opsi B: Upload File */}
                  <div className="bg-white dark:bg-card border dark:border-border p-4 rounded-xl text-center space-y-3 shadow-sm">
                    <span className="text-xs font-extrabold text-foreground dark:text-foreground block">📁 Opsi B: Unggah File Audio</span>
                    <input 
                      type="file" 
                      accept="audio/*"
                      onChange={handleAudioFileUpload}
                      className="w-full text-xs text-muted-foreground file:mr-2 file:py-2 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-bold file:bg-primary/10 file:text-primary dark:file:bg-primary/10 dark:file:text-primary cursor-pointer"
                    />
                    <span className="text-[10px] text-muted-foreground block">Format: MP3, M4A, WAV, WEBM (Maks 15 MB)</span>
                  </div>
                </div>

                {audioUrl && (
                  <div className="bg-white dark:bg-card border border-primary/40 p-4 rounded-xl space-y-3 mt-2 shadow-sm">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-extrabold text-primary dark:text-primary block">✓ Hasil Rekaman Audio Siap Terlampir:</span>
                      <button 
                        type="button" 
                        onClick={() => setAudioUrl('')} 
                        className="text-[10px] text-destructive dark:text-red-300 font-bold hover:underline"
                      >
                        🗑️ Hapus &amp; Rekam Ulang
                      </button>
                    </div>
                    <audio controls src={formatAudioUrl(audioUrl)} className="w-full h-10" />
                    <div className="bg-primary/10 dark:bg-primary/10 p-3 rounded-xl border border-primary/30 dark:border-primary/40 space-y-3">
                      <div className="space-y-1">
                        <p className="text-xs font-bold text-primary dark:text-primary">
                          💡 Klik Salah Satu Tombol di Bawah untuk Mengirim:
                        </p>
                        <ul className="list-disc pl-4 text-[11px] text-muted-foreground dark:text-muted-foreground space-y-1">
                          <li><strong>Otomatis lewat Formulir:</strong> Klik tombol hijau <strong>"💾 Simpan &amp; Lampirkan"</strong> di bawah ini, lalu klik <strong>"Kirim Pendaftaran"</strong>.</li>
                          <li><strong>Alternatif Lewat WhatsApp:</strong> Klik tombol <strong>"💬 Kirim via WA Admin"</strong> jika ingin mengirim pesan suara ke WA.</li>
                        </ul>
                      </div>

                      {/* Tombol Simpan / Kirim Rekaman */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                        <button 
                          type="button" 
                          onClick={() => {
                            toast({
                              title: '✓ Audio Rekaman Berhasil Terlampir!',
                              description: 'Silakan scroll ke bawah dan tekan "Kirim Pendaftaran" untuk menyelesaikan.',
                            });
                            const submitBtn = document.getElementById('btn-submit-registration');
                            if (submitBtn) {
                              submitBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
                              submitBtn.classList.add('ring-4', 'ring-primary', 'animate-bounce');
                              setTimeout(() => submitBtn.classList.remove('ring-4', 'ring-primary', 'animate-bounce'), 2000);
                            }
                          }}
                          className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-3 px-4 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center justify-center gap-2"
                        >
                          💾 SIMPAN &amp; LAMPIRKAN REKAMAN
                        </button>

                        <a 
                          href={`https://wa.me/6285268680049?text=${encodeURIComponent(
                            `Assalamu'alaikum Admin PPAK, saya sudah merekam audio placement test untuk ${formData.nama || 'Peserta'}.`
                          )}`}
                          target="_blank"
                          rel="noreferrer"
                          className="w-full bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold py-3 px-4 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center justify-center gap-2"
                        >
                          💬 KIRIM VIA WA ADMIN
                        </a>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-4">
              <button 
                id="btn-submit-registration"
                type="submit" 
                disabled={isSubmitting}
                className="w-full sm:w-auto bg-primary hover:bg-primary/90 disabled:bg-primary text-primary-foreground font-extrabold px-8 py-3 rounded-2xl transition-all shadow-lg active:scale-95 flex items-center justify-center gap-2"
              >
                {isSubmitting ? 'Memproses...' : 'Kirim Pendaftaran'}
              </button>
            </div>
          </form>
          )}
        </div>
      )}

      {/* --- 3. PORTAL PESERTA VIEW --- */}
      {currentTab === 'portal' && (
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 shadow-xl text-center space-y-4">
            <h2 className="text-2xl font-extrabold text-foreground dark:text-white">Portal Laporan &amp; Syahadah Orang Tua</h2>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground max-w-xl mx-auto leading-relaxed">
              Gunakan nomor registrasi Anda (Contoh: <code>PPAK-2026-001</code>) untuk memantau hasil placement test, presensi, evaluasi nilai ujian, dan cetak syahadah.
            </p>

            <div className="flex flex-col sm:flex-row gap-2 max-w-lg mx-auto pt-2">
              <input 
                type="text" 
                value={portalSearchId}
                onChange={e => setPortalSearchId(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handlePortalSearch()}
                placeholder="Masukkan ID Peserta (PPAK-2026-XXX)"
                className="flex-1 text-sm border dark:border-border bg-muted/50 dark:bg-background p-3 rounded-xl focus:ring-primary focus:border-primary uppercase text-center font-semibold tracking-wider"
              />
              <button 
                onClick={handlePortalSearch}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-6 py-3 rounded-xl transition-all active:scale-95 flex items-center justify-center gap-2"
              >
                Cari Laporan
              </button>
            </div>

            <div className="pt-2">
              <a 
                href={settings.waGroupUrl || "https://chat.whatsapp.com/IHaVab76nfO8MCaZ8iq5Ir"} 
                target="_blank" 
                rel="noreferrer"
                className="inline-flex items-center gap-2 bg-primary/10 text-primary hover:bg-primary/10 dark:bg-primary/10 dark:text-primary border border-primary/30 dark:border-primary/40 text-xs font-extrabold px-4 py-2 rounded-xl transition-all"
              >
                💬 Join Group WhatsApp Resmi Peserta PPAK ➔
              </a>
            </div>
          </div>

          {searchError && (
            <div className="bg-destructive/10 dark:bg-destructive/10 border border-destructive/30 dark:border-destructive/30 rounded-3xl p-6 text-center space-y-2">
              <div className="text-3xl text-destructive dark:text-red-300">❌</div>
              <h4 className="font-extrabold text-destructive dark:text-red-300 text-sm">Nomor Registrasi Tidak Ditemukan</h4>
              <p className="text-destructive/80 dark:text-red-300/80 text-xs leading-relaxed max-w-md mx-auto">
                Maaf, data untuk ID <strong>{portalSearchId.toUpperCase()}</strong> tidak ditemukan. Pastikan format ID benar dan terdaftar.
              </p>
            </div>
          )}

          {/* Results display */}
          {searchResult && (
            <div className="space-y-6">
              {/* Profile details */}
              <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center pb-4 border-b gap-2">
                  <div>
                    <span className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">No. Registrasi</span>
                    <h3 className="text-xl font-mono font-bold text-primary dark:text-primary">{searchResult.peserta.id}</h3>
                  </div>
                  <div>
                    <span className="text-[10px] uppercase font-black text-muted-foreground tracking-wider block text-right">Status Pembinaan</span>
                    <span className={`inline-block text-xs font-extrabold px-3 py-1 rounded-full ${
                      searchResult.peserta.status === 'Pending' ? 'bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning' :
                      searchResult.peserta.status === 'Terverifikasi' ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info' :
                      searchResult.peserta.status === 'Grup WA' ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info' :
                      'bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary'
                    }`}>
                      {searchResult.peserta.status}
                    </span>
                  </div>
                </div>

                  {/* DYNAMIC HALAQAH GROUP & TEACHERS CARD */}
                  {(() => {
                    const assignedGroup = halaqahGroups.find(grp =>
                      (grp.pesertaIds || []).some(pId => isSameParticipantId(pId, searchResult.peserta.id))
                    );
                    const displayHalaqah = assignedGroup ? assignedGroup.nama : (searchResult.peserta.halaqah && searchResult.peserta.halaqah !== '-' ? searchResult.peserta.halaqah : null);
                    const displayMarhalahHalaqah = assignedGroup ? assignedGroup.marhalah : (searchResult.placement.marhalah && searchResult.placement.marhalah !== '-' ? searchResult.placement.marhalah : null);
                    const displayGuru = assignedGroup ? (assignedGroup.gurus || []).join(', ') : (searchResult.peserta.guru && searchResult.peserta.guru !== '-' ? searchResult.peserta.guru : null);

                    return (
                      <div className="bg-gradient-to-br from-emerald-700 via-teal-800 to-emerald-900 text-white rounded-3xl p-5 md:p-6 shadow-lg space-y-3 relative overflow-hidden border border-primary/30">
                        <div className="flex justify-between items-start">
                          <div className="space-y-1">
                            <span className="text-[10px] font-black uppercase tracking-wider bg-white/20 text-white px-2.5 py-0.5 rounded-full inline-block">
                              🕌 Kelompok Halaqah Peserta
                            </span>
                            <h4 className="text-xl font-black">
                              {displayHalaqah ? `🕌 ${displayHalaqah}` : 'Belum Ditentukan Kelompok / Belum Diatur'}
                            </h4>
                          </div>
                          {displayMarhalahHalaqah && displayMarhalahHalaqah !== '-' && (
                            <span className="bg-warning/20 text-amber-800 dark:text-warning font-black text-xs px-3 py-1 rounded-xl shadow-sm">
                              {displayMarhalahHalaqah}
                            </span>
                          )}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-white/20">
                          <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm">
                            <span className="text-[10px] uppercase font-bold text-emerald-100 block">👥 Guru / Pengajar Tahfizh:</span>
                            <span className="text-xs font-black block mt-0.5 text-amber-200">
                              {displayGuru ? `👤 ${displayGuru}` : 'Belum Ada Guru'}
                            </span>
                          </div>
                          <div className="bg-white/10 p-3 rounded-2xl backdrop-blur-sm">
                            <span className="text-[10px] uppercase font-bold text-emerald-100 block">📊 Status Penempatan Marhalah:</span>
                            <span className="text-xs font-black block mt-0.5">
                              {searchResult.placement.marhalah && searchResult.placement.marhalah !== '-' ? searchResult.placement.marhalah : 'Menunggu Placement Test'}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })()}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="bg-muted/50 dark:bg-muted/20 border dark:border-border p-4 rounded-2xl">
                      <h4 className="font-extrabold text-sm text-foreground dark:text-white mb-3">👤 Profil Orang Tua</h4>
                      <table className="w-full text-xs space-y-1">
                        <tbody>
                          <tr><td className="w-24 py-1 text-muted-foreground font-bold">Nama:</td><td className="py-1">{searchResult.peserta.nama}</td></tr>
                          <tr><td className="w-24 py-1 text-muted-foreground font-bold">Gender:</td><td className="py-1">{searchResult.peserta.gender}</td></tr>
                          <tr><td className="w-24 py-1 text-muted-foreground font-bold">Kemampuan:</td><td className="py-1">{searchResult.peserta.kemampuan}</td></tr>
                          <tr><td className="w-24 py-1 text-muted-foreground font-bold">Lahir:</td><td className="py-1">{searchResult.peserta.tglLahir}</td></tr>
                        </tbody>
                      </table>
                    </div>

                    <div className="bg-muted/50 dark:bg-muted/20 border dark:border-border p-4 rounded-2xl">
                      <h4 className="font-extrabold text-sm text-foreground dark:text-white mb-3">👦 Profil Santri (Anak)</h4>
                      {(() => {
                        const assignedGroup = halaqahGroups.find(grp =>
                          (grp.pesertaIds || []).some(pId => isSameParticipantId(pId, searchResult.peserta.id))
                        );
                        const displayHalaqah = assignedGroup ? assignedGroup.nama : (searchResult.peserta.halaqah && searchResult.peserta.halaqah !== '-' ? searchResult.peserta.halaqah : null);
                        const displayGuru = assignedGroup ? (assignedGroup.gurus || []).join(', ') : (searchResult.peserta.guru && searchResult.peserta.guru !== '-' ? searchResult.peserta.guru : null);

                        return (
                          <table className="w-full text-xs space-y-1">
                            <tbody>
                              <tr><td className="w-24 py-1 text-muted-foreground font-bold">Nama Anak:</td><td className="py-1 font-bold">{searchResult.peserta.anak}</td></tr>
                              <tr><td className="w-24 py-1 text-muted-foreground font-bold">Jenjang/Kelas:</td><td className="py-1">{searchResult.peserta.jenjang} / {searchResult.peserta.kelas}</td></tr>
                              <tr><td className="w-24 py-1 text-muted-foreground font-bold">Halaqah:</td><td className="py-1 font-bold text-primary dark:text-primary">{displayHalaqah ? `🕌 ${displayHalaqah}` : 'Belum Diatur'}</td></tr>
                              <tr><td className="w-24 py-1 text-muted-foreground font-bold">Guru:</td><td className="py-1 font-bold text-amber-800 dark:text-warning">{displayGuru ? `👤 ${displayGuru}` : 'Belum Ada Guru'}</td></tr>
                            </tbody>
                          </table>
                        );
                      })()}
                    </div>
                  </div>

                {/* Section Audio Placement Test untuk Peserta Terdaftar */}
                <div className="bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 p-4 rounded-2xl space-y-3">
                  <h4 className="font-extrabold text-sm text-primary dark:text-primary flex items-center gap-2">
                    🎙️ Rekaman Audio Placement Test
                  </h4>

                  {searchResult.placement.audioUrl || searchResult.peserta.audioUrl ? (
                    <div className="space-y-3 bg-white dark:bg-card p-4 rounded-xl border border-primary/30 dark:border-primary shadow-sm">
                      <span className="text-xs text-primary dark:text-primary font-extrabold block">✓ Audio Rekaman Tilawah Anda Sudah Tersimpan:</span>
                      <audio controls src={formatAudioUrl(searchResult.placement.audioUrl || searchResult.peserta.audioUrl)} className="w-full h-10" />
                      
                      {/* Jika audio masih base64 (belum di Firebase Storage), tampilkan tombol kirim ulang */}
                      {(searchResult.placement.audioUrl || searchResult.peserta.audioUrl || '').startsWith('data:') ? (
                        <div className="space-y-2 pt-1 border-t border-warning/30">
                          <p className="text-[10px] text-amber-800 dark:text-warning font-bold">⚠️ Audio ini masih tersimpan lokal di HP Anda. Klik tombol di bawah agar admin bisa memutarnya:</p>
                          <button
                            type="button"
                            disabled={isUploadingAudio}
                            onClick={async () => {
                              const localAudio = searchResult.placement.audioUrl || searchResult.peserta.audioUrl || '';
                              setIsUploadingAudio(true);
                              toast({ title: '⏫ Mengirim audio ke server...', description: 'Mohon tunggu sebentar.' });
                              try {
                                const res = await fetch(localAudio);
                                const blob = await res.blob();
                                const cloudUrl = await uploadAudioToSupabase(blob, `portal_${searchResult.peserta.id}_${Date.now()}`);
                                handlePortalAudioSave(cloudUrl);
                              } catch (err) {
                                toast({ title: 'Gagal Kirim', description: 'Coba lagi atau rekam ulang.', variant: 'destructive' });
                              } finally {
                                setIsUploadingAudio(false);
                              }
                            }}
                            className="w-full bg-warning hover:bg-warning/90 disabled:opacity-60 text-warning-foreground font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all shadow active:scale-95 flex items-center justify-center gap-2"
                          >
                            {isUploadingAudio ? '⏫ Mengirim...' : '📤 Kirim Audio ke Server Admin'}
                          </button>
                        </div>
                      ) : (
                        <p className="text-[10px] text-muted-foreground">
                          Rekaman sudah tersimpan di server cloud. Admin dapat memutarnya di Dashboard. Hubungi Admin jika diperlukan:
                        </p>
                      )}
                      <a 
                        href={`https://wa.me/6285268680049?text=${encodeURIComponent(
                          `Assalamu'alaikum Admin Ustadz PPAK, saya ${searchResult.peserta.nama} (${searchResult.peserta.id}) telah menyimpan rekaman audio placement test di aplikasi PPAK.`
                        )}`}
                        target="_blank"
                        rel="noreferrer"
                        className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-2.5 px-4 rounded-xl text-xs transition-all shadow active:scale-95 flex items-center justify-center gap-2"
                      >
                        💬 Konfirmasi &amp; Kirim Audio via WA Admin
                      </a>
                    </div>
                  ) : (
                    <div className="space-y-3 bg-white dark:bg-card p-4 rounded-xl border dark:border-border">
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">
                        Anda belum mengunggah rekaman audio tilawah Al-Qur'an. Silakan rekam langsung atau unggah file audio ({settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}) di bawah ini:
                      </p>
                      
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <button 
                          type="button" 
                          disabled={isUploadingAudio}
                          onClick={isRecording ? stopRecording : startRecording}
                          className={`w-full font-bold py-2 px-3 rounded-xl text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                            isRecording ? 'bg-destructive text-white animate-pulse' : 'bg-primary text-primary-foreground hover:bg-primary/90'
                          }`}
                        >
                          {isUploadingAudio ? '⏫ Mengunggah...' : isRecording ? `⏹️ Stop (${recordingTime}s)` : '🔴 Rekam Suara Langsung'}
                        </button>

                        <label className={`w-full bg-muted/60 dark:bg-muted hover:bg-muted text-foreground dark:text-foreground font-bold py-2 px-3 rounded-xl text-xs transition-all text-center cursor-pointer block ${isUploadingAudio ? 'opacity-60 pointer-events-none' : ''}`}>
                          📁 Upload File Audio
                          <input 
                            type="file" 
                            accept="audio/*"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              if (!file) return;
                              setIsUploadingAudio(true);
                              toast({ title: '⏫ Mengunggah file audio...', description: 'Mohon tunggu sebentar.' });
                              try {
                                const cloudUrl = await uploadAudioToSupabase(file, `portal_file_${searchResult.peserta.id}_${Date.now()}`);
                                handlePortalAudioSave(cloudUrl);
                              } catch (err) {
                                toast({ title: 'Gagal Unggah', description: 'Periksa koneksi dan coba lagi.', variant: 'destructive' });
                              } finally {
                                setIsUploadingAudio(false);
                              }
                            }}
                            className="hidden"
                          />
                        </label>
                      </div>

                      {audioUrl && !searchResult.placement.audioUrl && (
                        <div className="pt-2 border-t space-y-2">
                          <audio controls src={formatAudioUrl(audioUrl)} className="w-full h-10" />
                          <button 
                            type="button"
                            disabled={isUploadingAudio}
                            onClick={() => handlePortalAudioSave(audioUrl)}
                            className="w-full bg-primary hover:bg-primary/90 disabled:opacity-60 text-primary-foreground font-extrabold py-2 rounded-xl text-xs shadow"
                          >
                            {isUploadingAudio ? '⏫ Mengirim...' : '💾 Simpan & Hubungkan Audio ke Registrasi Saya'}
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Learning Reports */}
              {searchResult.peserta.status === 'Aktif' ? (
                <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 shadow-xl space-y-6">
                  <h3 className="font-extrabold text-lg text-foreground dark:text-white pb-3 border-b flex items-center gap-2">
                    <TrendingUp size={20} className="text-primary" />
                    Laporan Perkembangan Bimbingan
                  </h3>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Academics */}
                    <div className="bg-muted/50 dark:bg-muted/20 border dark:border-border p-4 rounded-2xl">
                      <h4 className="font-extrabold text-sm text-foreground dark:text-white mb-3">📖 Hasil Evaluasi Akademik</h4>
                      <table className="w-full text-xs">
                        <tbody>
                          <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Marhalah Kelas:</td><td className="py-2.5"><span className="bg-primary text-primary-foreground font-bold px-2.5 py-0.5 rounded-full">{searchResult.placement.marhalah}</span></td></tr>
                          <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Nilai UTS:</td><td className="py-2.5">{searchResult.nilai.uts}</td></tr>
                          <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Nilai UAS:</td><td className="py-2.5">{searchResult.nilai.uas}</td></tr>
                          <tr>
                            <td className="py-2.5 font-bold text-muted-foreground">Rata-rata Ujian:</td>
                            <td className="py-2.5 font-extrabold text-foreground dark:text-white">
                              {Math.round((searchResult.nilai.uts + searchResult.nilai.uas) / 2)}
                              {Math.round((searchResult.nilai.uts + searchResult.nilai.uas) / 2) >= 70 ? (
                                <span className="text-primary ml-2">(Lulus KKM)</span>
                              ) : (
                                <span className="text-destructive dark:text-red-300 ml-2">(Di bawah KKM)</span>
                              )}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    {/* Attendance */}
                    <div className="bg-muted/50 dark:bg-muted/20 border dark:border-border p-4 rounded-2xl">
                      <h4 className="font-extrabold text-sm text-foreground dark:text-white mb-3">📅 Rekap Kehadiran Bimbingan</h4>
                      
                      {(() => {
                        const total = searchResult.kehadiran.hadir + searchResult.kehadiran.izin + searchResult.kehadiran.alfa;
                        const pct = total === 0 ? 100 : Math.round((searchResult.kehadiran.hadir / total) * 100);
                        return (
                          <table className="w-full text-xs">
                            <tbody>
                              <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Hadir:</td><td className="py-2.5">{searchResult.kehadiran.hadir} kali</td></tr>
                              <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Izin:</td><td className="py-2.5">{searchResult.kehadiran.izin} kali</td></tr>
                              <tr className="border-b"><td className="py-2.5 font-bold text-muted-foreground">Alfa:</td><td className="py-2.5">{searchResult.kehadiran.alfa} kali</td></tr>
                              <tr>
                                <td className="py-2.5 font-bold text-muted-foreground">Tingkat Presensi:</td>
                                <td className="py-2.5 font-extrabold text-foreground dark:text-white text-sm">
                                  <span style={{ color: pct >= 80 ? 'var(--emerald-600)' : 'var(--red-500)' }}>{pct}%</span>
                                  {pct >= 80 ? (
                                    <span className="text-primary font-bold ml-2">(Lulus)</span>
                                  ) : (
                                    <span className="text-destructive dark:text-red-300 font-bold ml-2">(Min. 80%)</span>
                                  )}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        );
                      })()}
                    </div>
                  </div>

                  {/* Print certificate if graduated */}
                  {searchResult.kelulusan && searchResult.kelulusan.lulus === 'Lulus' ? (
                    <div className="bg-gradient-to-r from-amber-500/10 to-emerald-500/10 border-2 border-warning rounded-2xl p-6 text-center space-y-4 mt-6">
                      <div className="text-4xl">🎓🎖️</div>
                      <h4 className="font-extrabold text-lg text-foreground dark:text-white">Selamat! Anda Dinyatakan LULUS</h4>
                      <p className="text-muted-foreground dark:text-muted-foreground text-xs max-w-md mx-auto">
                        Anda telah berhasil menyelesaikan pembelajaran di Marhalah {searchResult.placement.marhalah} dengan rekap nilai dan presensi yang sangat baik.
                      </p>
                      <div className="inline-block bg-white dark:bg-background px-4 py-2 border border-dashed border-warning rounded-lg text-amber-800 dark:text-warning font-bold font-mono text-sm shadow-sm select-all">
                        {searchResult.kelulusan.syahadah}
                      </div>
                      <div>
                        <button 
                          onClick={() => handlePrintSyahadah(searchResult.peserta.id, searchResult.peserta.nama, searchResult.placement.marhalah, searchResult.kelulusan!.syahadah)}
                          className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-6 py-3 rounded-xl transition-all shadow-md active:scale-95 flex items-center gap-2 mx-auto text-sm"
                        >
                          <Printer size={18} /> Cetak Syahadah Kelulusan Anda
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="bg-muted/50 dark:bg-muted/40 border dark:border-border rounded-2xl p-5 text-center mt-6">
                      <p className="text-muted-foreground dark:text-muted-foreground text-xs leading-relaxed max-w-lg mx-auto">
                        Evaluasi Kelulusan / Syahadah belum diterbitkan. Kelulusan dinilai dari presensi kehadiran minimal 80% dan rata-rata nilai UTS/UAS minimal 70.
                      </p>
                    </div>
                  )}
                </div>
              ) : (
                <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-8 shadow-xl text-center space-y-2">
                  <div className="text-3xl text-muted-foreground">⏱️</div>
                  <h4 className="font-extrabold text-foreground dark:text-white">Menunggu Kelas Dimulai</h4>
                  <p className="text-muted-foreground dark:text-muted-foreground text-xs max-w-md mx-auto leading-relaxed">
                    Status pendaftaran Anda saat ini adalah <strong>{searchResult.peserta.status}</strong>. Lembar evaluasi kehadiran dan nilai ujian akan aktif tampil secara real-time setelah marhalah kelas Anda diaktifkan oleh admin.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* --- 4. ADMIN DASHBOARD VIEW --- */}
      {currentTab === 'admin' && (
        <div className="space-y-6">
          
          {/* Quick Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {[
              { label: 'Total Pendaftar', val: totalPeserta, color: 'border-l-emerald-500 bg-primary/5' },
              { label: 'Pending (Verifikasi)', val: pendingCount, color: 'border-l-amber-500 bg-warning/5' },
              { label: 'Terverifikasi', val: verifiedCount, color: 'border-l-blue-500 bg-info/5' },
              { label: 'Peserta Aktif', val: activeCount, color: 'border-l-teal-500 bg-primary/5' }
            ].map((st, idx) => (
              <div key={idx} className={`bg-white dark:bg-card border border-border dark:border-border border-l-4 ${st.color} rounded-2xl p-4 shadow-sm`}>
                <span className="text-[10px] uppercase font-black text-muted-foreground tracking-wider">{st.label}</span>
                <h4 className="text-2xl font-black text-foreground dark:text-white mt-1">{st.val}</h4>
              </div>
            ))}
          </div>

          {/* Spreadsheet-like Sub Nav */}
          <div className="flex bg-muted dark:bg-muted/30 p-1 rounded-xl border dark:border-border flex-wrap gap-1">
            {[
              { id: 'peserta', label: '📋 1. Peserta' },
              { id: 'placement', label: '📝 2. Placement Test' },
              { id: 'halaqah', label: '🕌 3. Pembagian Halaqah' },
              { id: 'kehadiran', label: '📅 4. Kehadiran' },
              { id: 'nilai', label: '📊 5. Nilai' },
              { id: 'kelulusan', label: '🎓 6. Kelulusan' },
              { id: 'pengaturan', label: '⚙️ 7. Pengaturan' }
            ].map(tab => (
              <button 
                key={tab.id}
                onClick={() => setAdminSubTab(tab.id as any)}
                className={`px-4 py-2 rounded-lg text-xs md:text-sm font-bold transition-all ${adminSubTab === tab.id ? 'bg-primary text-primary-foreground shadow' : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-primary-foreground'}`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search bar & export controls */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-4 bg-white dark:bg-card p-4 border dark:border-border rounded-2xl shadow-sm">
            <div className="w-full sm:max-w-xs relative">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
              <input 
                type="text" 
                placeholder="Cari nama, ID, atau data..."
                value={adminSearchQuery}
                onChange={e => setAdminSearchQuery(e.target.value)}
                className="pl-9 pr-4 py-1.5 w-full text-xs border dark:border-border bg-muted/50 dark:bg-background rounded-xl focus:ring-primary focus:border-primary"
              />
            </div>

            <div className="flex gap-2 w-full sm:w-auto">
              <button 
                onClick={() => syncData()}
                disabled={loadingSheets}
                className="flex-1 sm:flex-none text-xs bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 font-bold px-4 py-2 rounded-xl transition-all"
              >
                {loadingSheets ? 'Sinkronisasi...' : '🔄 Sinkron Sheets'}
              </button>
              <button 
                onClick={() => handleExportCSV(adminSubTab)}
                className="flex-1 sm:flex-none text-xs bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary border border-primary/30 dark:border-primary/30 font-bold px-4 py-2 rounded-xl transition-all"
              >
                📥 Ekspor CSV
              </button>
            </div>
          </div>

          {/* SPREADSHEET-STYLE MULTI-CRITERIA FILTER PANEL */}
          <div className="bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 p-4 rounded-2xl shadow-sm space-y-3">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
              <span className="text-xs font-black uppercase text-primary dark:text-primary tracking-wider flex items-center gap-1.5">
                🎯 Filter Data Peserta (Persis Spreadsheet):
                <span className="bg-primary text-primary-foreground text-[10px] px-2 py-0.5 rounded-full font-bold">
                  {filteredPesertaList.length} / {pesertaList.length} Peserta
                </span>
              </span>
              {(adminSearchQuery || filterKemampuan || filterJenjang || filterGender || filterMarhalah || filterHalaqahStatus) && (
                <button
                  onClick={resetAdminFilters}
                  className="text-[11px] font-bold text-destructive dark:text-red-300 hover:underline flex items-center gap-1"
                >
                  🧹 Reset Semua Filter
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2.5">
              {/* Filter Kemampuan */}
              <div>
                <label className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground block mb-1">
                  📗 Kemampuan Al-Qur'an:
                </label>
                <select
                  value={filterKemampuan}
                  onChange={e => setFilterKemampuan(e.target.value)}
                  className="w-full text-xs font-bold bg-white dark:bg-card border dark:border-border p-2 rounded-xl focus:ring-primary"
                >
                  <option value="">-- Semua Kemampuan --</option>
                  {kemampuanOptions.map((opt, i) => (
                    <option key={i} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              {/* Filter Jenjang */}
              <div>
                <label className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground block mb-1">
                  🎓 Jenjang Pendidikan:
                </label>
                <select
                  value={filterJenjang}
                  onChange={e => setFilterJenjang(e.target.value)}
                  className="w-full text-xs font-bold bg-white dark:bg-card border dark:border-border p-2 rounded-xl focus:ring-primary"
                >
                  <option value="">-- Semua Jenjang --</option>
                  <option value="TK">TK</option>
                  <option value="SD">SD</option>
                  <option value="SMP">SMP</option>
                  <option value="SMA">SMA / SMK</option>
                  <option value="Dewasa">Dewasa / Umum</option>
                </select>
              </div>

              {/* Filter Gender */}
              <div>
                <label className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground block mb-1">
                  🚻 Jenis Kelamin / Gender:
                </label>
                <select
                  value={filterGender}
                  onChange={e => setFilterGender(e.target.value)}
                  className="w-full text-xs font-bold bg-white dark:bg-card border dark:border-border p-2 rounded-xl focus:ring-primary"
                >
                  <option value="">-- Semua Gender --</option>
                  <option value="Laki-laki">Laki-laki (Ikhwan)</option>
                  <option value="Perempuan">Perempuan (Akhwat)</option>
                </select>
              </div>

              {/* Filter Marhalah Placement */}
              <div>
                <label className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground block mb-1">
                  📊 Marhalah / Placement:
                </label>
                <select
                  value={filterMarhalah}
                  onChange={e => setFilterMarhalah(e.target.value)}
                  className="w-full text-xs font-bold bg-white dark:bg-card border dark:border-border p-2 rounded-xl focus:ring-primary"
                >
                  <option value="">-- Semua Marhalah --</option>
                  <option value="Belum Test">Belum Placement Test</option>
                  <option value="At-Ta'sis">At-Ta'sis (Fondasi)</option>
                  <option value="At-Tahsin">At-Tahsin</option>
                  <option value="At-Tartil">At-Tartil</option>
                  <option value="Al-Itqan">Al-Itqan</option>
                </select>
              </div>

              {/* Filter Status Halaqah */}
              <div>
                <label className="text-[10px] font-bold text-muted-foreground dark:text-muted-foreground block mb-1">
                  🕌 Status Kelompok Halaqah:
                </label>
                <select
                  value={filterHalaqahStatus}
                  onChange={e => setFilterHalaqahStatus(e.target.value)}
                  className="w-full text-xs font-bold bg-white dark:bg-card border dark:border-border p-2 rounded-xl focus:ring-primary"
                >
                  <option value="">-- Semua Status --</option>
                  <option value="belum">Belum Ada Kelompok</option>
                  <option value="sudah">Sudah Ada Kelompok</option>
                </select>
              </div>
            </div>
          </div>

          {/* Table Container */}
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl shadow-lg overflow-hidden">
            <div className="overflow-x-auto">
              
              {/* SUB TAB: PESERTA */}
              {adminSubTab === 'peserta' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                      <th className="p-4">No. Peserta</th>
                      <th className="p-4">Nama Lengkap</th>
                      <th className="p-4">Kemampuan Awal</th>
                      <th className="p-4">Audio Bacaan</th>
                      <th className="p-4">WhatsApp</th>
                      <th className="p-4">Nama Anak</th>
                      <th className="p-4">Jenjang</th>
                      <th className="p-4">Status Pendaftaran</th>
                      <th className="p-4 text-center">Aksi Verifikasi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPesertaList.map((p, idx) => (
                        <tr key={idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                          <td className="p-4 font-mono font-bold text-primary dark:text-primary">{p.id}</td>
                          <td className="p-4 font-extrabold">{p.nama}</td>
                          <td className="p-4">
                            <span className="bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-semibold px-2 py-0.5 rounded text-[11px] border border-primary/30 dark:border-primary/30">
                              {p.kemampuan || '-'}
                            </span>
                          </td>
                          <td className="p-4">
                            {p.audioUrl ? (
                              <div className="space-y-1">
                                <audio src={formatAudioUrl(p.audioUrl)} controls className="h-8 w-36" />
                                <span className="text-[9px] text-primary font-bold block">✓ Audio Rekaman</span>
                              </div>
                            ) : (
                              <a 
                                href={`https://wa.me/${formatWaNumber(p.wa)}?text=${encodeURIComponent(
                                  `Assalamu'alaikum Warahmatullahi Wabarakaatuh, Bapak/Ibu ${p.nama}.\n\nMohon dapat mengirimkan pesan suara (voice note) rekaman bacaan Al-Qur'an (${settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}) untuk proses Placement Test PPAK. Terima kasih.`
                                )}`}
                                target="_blank"
                                rel="noreferrer"
                                className="inline-flex items-center gap-1 bg-warning/10 hover:bg-warning/10 text-amber-800 dark:text-warning font-bold px-2.5 py-1 rounded-xl text-[10px] w-fit shadow-sm transition-all active:scale-95"
                              >
                                💬 Minta Audio WA
                              </a>
                            )}
                          </td>
                          <td className="p-4">
                            <a 
                              href={`https://wa.me/${formatWaNumber(p.wa)}`} 
                              target="_blank" 
                              rel="noreferrer" 
                              className="text-primary font-extrabold flex items-center gap-1 hover:underline"
                            >
                              <Phone size={12} /> {p.wa}
                            </a>
                          </td>
                          <td className="p-4">{p.anak}</td>
                          <td className="p-4"><span className="bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground font-bold px-2 py-0.5 rounded">{p.jenjang}</span></td>
                          <td className="p-4">
                            <span className={`inline-block font-bold px-2 py-0.5 rounded ${
                              p.status === 'Pending' ? 'bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning' :
                              p.status === 'Terverifikasi' ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info' :
                              p.status === 'Grup WA' ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info' :
                              'bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary'
                            }`}>
                              {p.status}
                            </span>
                          </td>
                          <td className="p-4 text-center">
                            <select 
                              value={p.status}
                              onChange={e => updatePesertaStatus(p.id, e.target.value)}
                              className="text-xs bg-muted/50 dark:bg-background border dark:border-border rounded p-1.5 focus:ring-primary font-semibold"
                            >
                              <option value="Pending">Pending</option>
                              <option value="Terverifikasi">Terverifikasi</option>
                              <option value="Grup WA">Grup WA</option>
                              <option value="Aktif">Aktif</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    }
                    {pesertaList.length === 0 && (
                      <tr><td colSpan={7} className="p-8 text-center text-muted-foreground font-bold">Tidak ada data peserta ditemukan</td></tr>
                    )}
                  </tbody>
                </table>
              )}

              {/* SUB TAB: PLACEMENT */}
              {adminSubTab === 'placement' && (
                <div className="space-y-4">
                  <div className="flex justify-between items-center pt-5 px-5 pb-3 border-b dark:border-border">
                    <h3 className="text-sm font-extrabold text-foreground dark:text-white">Input Nilai &amp; Pembagian Marhalah</h3>
                    <div className="flex gap-2">
                      <button 
                        onClick={copyAudioDirectLink}
                        className="bg-primary/10 hover:bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-extrabold px-3 py-1.5 rounded-xl text-[10px] transition-all flex items-center gap-1.5 active:scale-95 shadow-sm border-0"
                      >
                        📋 Salin Link Direct Rekam Audio
                      </button>
                      <button 
                        onClick={() => setShowPedomanModal(true)} 
                        className="bg-warning/10 hover:bg-warning/10 dark:bg-warning/10 dark:hover:bg-warning/10 text-amber-800 dark:text-warning font-extrabold px-3 py-1.5 rounded-xl text-[10px] transition-all flex items-center gap-1.5 active:scale-95 shadow-sm border-0"
                      >
                        📖 Lihat Rubrik &amp; Syarat Kompetensi
                      </button>
                    </div>
                  </div>
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                        <th className="p-4">No. Peserta</th>
                        <th className="p-4">Nama Lengkap</th>
                        <th className="p-4">Audio Bacaan</th>
                        <th className="p-4">Nilai Tes</th>
                        <th className="p-4">Rekomendasi Marhalah</th>
                        <th className="p-4">Penguji</th>
                        <th className="p-4">Tanggal Tes</th>
                        <th className="p-4 text-center">Aksi Simpan</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredPesertaList
                        .map(pes => {
                          const pl = placementList.find(p => p.id === pes.id);
                          return { 
                            id: pes.id,
                            nama: pes.nama,
                            nilai: pl ? pl.nilai : 0,
                            marhalah: pl ? pl.marhalah : 'Belum Test',
                            penguji: pl ? pl.penguji : '-',
                            tanggal: pl ? pl.tanggal : new Date().toISOString().split('T')[0],
                            audioUrl: pes.audioUrl || pl?.audioUrl
                          };
                        })
                        .map((pl, idx) => (
                          <tr key={idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                            <td className="p-4 font-mono font-bold text-primary dark:text-primary">{pl.id}</td>
                            <td className="p-4 font-extrabold">{pl.nama}</td>
                            <td className="p-4">
                              {pl.audioUrl ? (
                                <div className="space-y-1">
                                  <audio src={formatAudioUrl(pl.audioUrl)} controls className="h-8 w-44" />
                                  <span className="text-[9px] text-primary font-bold block">✓ Ready Diputar</span>
                                </div>
                              ) : (
                                <a 
                                  href={`https://wa.me/${formatWaNumber(pesertaList.find(p => p.id === pl.id)?.wa)}?text=${encodeURIComponent(
                                    `Assalamu'alaikum Warahmatullahi Wabarakaatuh, Bapak/Ibu ${pl.nama}.\n\nMohon dapat mengirimkan pesan suara (voice note) rekaman bacaan Al-Qur'an (${settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}) untuk proses Placement Test PPAK. Terima kasih.`
                                  )}`}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-1 bg-warning/10 hover:bg-warning/10 text-amber-800 dark:text-warning font-bold px-2.5 py-1 rounded-xl text-[10px] w-fit shadow-sm transition-all active:scale-95"
                                >
                                  💬 Minta Audio WA
                                </a>
                              )}
                            </td>
                            <td className="p-4">
                              <input 
                                type="number" 
                                min="0" 
                                max="100"
                                defaultValue={pl.nilai}
                                id={`val-nilai-${pl.id}`}
                                className="w-16 border dark:border-border bg-muted/50 dark:bg-background p-1.5 rounded text-center"
                              />
                            </td>
                            <td className="p-4">
                              <select 
                                defaultValue={pl.marhalah}
                                id={`val-marhalah-${pl.id}`}
                                className="text-xs bg-muted/50 dark:bg-background border dark:border-border rounded p-1.5 focus:ring-primary font-semibold"
                              >
                                <option value="Belum Test">Belum Test</option>
                                <option value="At-Ta'sis">At-Ta'sis (Fondasi)</option>
                                <option value="At-Tahsin">At-Tahsin</option>
                                <option value="At-Tartil">At-Tartil</option>
                                <option value="Al-Itqan">Al-Itqan</option>
                              </select>
                            </td>
                            <td className="p-4">
                              <input 
                                type="text" 
                                defaultValue={pl.penguji}
                                id={`val-penguji-${pl.id}`}
                                className="border dark:border-border bg-muted/50 dark:bg-background p-1.5 rounded text-xs"
                              />
                            </td>
                            <td className="p-4">
                              <input 
                                type="date" 
                                defaultValue={pl.tanggal}
                                id={`val-tanggal-${pl.id}`}
                                className="border dark:border-border bg-muted/50 dark:bg-background p-1.5 rounded text-xs"
                              />
                            </td>
                            <td className="p-4 text-center">
                              <button 
                                onClick={() => {
                                  const valNilai = parseInt((document.getElementById(`val-nilai-${pl.id}`) as HTMLInputElement).value) || 0;
                                  const valMar = (document.getElementById(`val-marhalah-${pl.id}`) as HTMLSelectElement).value;
                                  const valPenguji = (document.getElementById(`val-penguji-${pl.id}`) as HTMLInputElement).value;
                                  const valTgl = (document.getElementById(`val-tanggal-${pl.id}`) as HTMLInputElement).value;
                                  savePlacementScore(pl.id, valNilai, valMar, valPenguji, valTgl);
                                }}
                                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-3 py-1.5 rounded transition-all active:scale-95"
                              >
                                💾 Simpan
                              </button>
                            </td>
                          </tr>
                        ))
                      }
                      {pesertaList.length === 0 && (
                        <tr><td colSpan={8} className="p-8 text-center text-muted-foreground font-bold">Belum ada data pendaftaran peserta. Silakan buka formulir pendaftaran.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* SUB TAB: HALAQAH (ALUR KELOMPOK BARU) */}
              {adminSubTab === 'halaqah' && (
                <div className="space-y-6">
                  {/* Header & New Group Button */}
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center pt-5 px-5 pb-3 border-b dark:border-border gap-4">
                    <div>
                      <h3 className="text-base font-black text-foreground dark:text-white flex items-center gap-2">
                        🕌 Pembagian &amp; Pengaturan Kelompok Halaqah PPAK
                        <span className="text-[10px] bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-extrabold px-2 py-0.5 rounded-full">
                          🟢 {guruTahfizhList.length} Guru Tahfizh iCentre
                        </span>
                      </h3>
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-1">
                        Alur Praktis: <strong>Buat Kelompok ➔ Pilih Guru (Bisa Multi-Guru) ➔ Pilih Anggota Santri</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={() => handleDownloadHalaqahPDF()}
                        className="bg-emerald-800 hover:bg-emerald-900 text-white font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5"
                      >
                        📄 Download PDF Semua
                      </button>
                      <button
                        onClick={() => handleExportCSV("halaqah")}
                        className="bg-primary hover:bg-teal-800 text-primary-foreground font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5"
                      >
                        📥 Download CSV
                      </button>
                      <button
                        onClick={() => {
                          setHalaqahGroups(DEFAULT_PPAK_GROUPS);
                          localStorage.setItem("ppak_halaqah_groups", JSON.stringify(DEFAULT_PPAK_GROUPS));
                          toast({
                            title: "✓ 11 Kelompok Halaqah Berhasil Dimuat!",
                            description: "Data 11 Kelompok Halaqah PPAK dari PDF resmi berhasil dimuat ke sistem."
                          });
                        }}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5"
                        title="Muat Ulang 11 Kelompok Halaqah Resmi PPAK dari PDF"
                      >
                        🔄 Import 11 Kelompok (PDF)
                      </button>
                      <button
                        onClick={handleOpenNewGroupModal}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-4 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95 flex items-center gap-1.5"
                      >
                        ➕ Buat Kelompok Baru
                      </button>
                    </div>
                  </div>

                  {/* HALAQAH GROUP CARDS VIEW */}
                  <div className="px-5">
                    {!isSystemAdmin && guruHalaqahGroups.length > 0 && (
                      <div className="mb-4 bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 rounded-2xl p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div>
                          <span className="text-xs font-black text-primary dark:text-primary block flex items-center gap-1.5">
                            👤 Akun Pengajar PPAK ({displayName})
                          </span>
                          <p className="text-[11px] text-primary dark:text-primary mt-0.5">
                            Menampilkan khusus kelompok halaqah yang Anda ampu ({guruHalaqahGroups.map(g => g.nama).join(", ")}).
                          </p>
                        </div>
                        {isSystemAdmin && (
                          <button
                            type="button"
                            onClick={() => setGuruHalaqahShowAll(prev => !prev)}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-3 py-1.5 rounded-xl text-xs transition-all shrink-0 active:scale-95 shadow-sm cursor-pointer"
                          >
                            {guruHalaqahShowAll ? "👤 Tampilkan Kelompok Saya" : `🌐 Lihat Semua Kelompok (${halaqahGroups.length})`}
                          </button>
                        )}
                      </div>
                    )}

                    <h4 className="text-xs font-black uppercase text-muted-foreground tracking-wider mb-3">
                      Daftar Kelompok Terbentuk ({groupsForHalaqahTab.length} Kelompok):
                    </h4>

                    {/* DETEKSI PESERTA DI LEBIH DARI 1 HALAQAH */}
                    {(() => {
                      // Hitung berapa kali setiap pesertaId muncul di seluruh group
                      const idCount: Record<string, { id: string; nama: string }[]> = {};
                      halaqahGroups.forEach(grp => {
                        (grp.pesertaIds || []).forEach(pId => {
                          if (!idCount[pId]) idCount[pId] = [];
                          idCount[pId].push({ id: grp.id, nama: grp.nama });
                        });
                      });
                      const duplikasi = Object.entries(idCount).filter(([, grps]) => grps.length > 1);
                      if (duplikasi.length === 0) return null;
                      return (
                        <div className="mb-4 bg-destructive/10 dark:bg-destructive/10 border border-destructive/30 dark:border-destructive/40 rounded-2xl p-4 space-y-2">
                          <div className="flex items-center gap-2 text-destructive dark:text-red-300 font-extrabold text-xs">
                            ⚠️ {duplikasi.length} Peserta Terdaftar di Lebih dari 1 Halaqah!
                          </div>
                          <div className="space-y-2">
                            {duplikasi.map(([pId, grps]) => {
                              const pes = pesertaList.find(p => p.id === pId);
                              return (
                                <div key={pId} className="bg-white dark:bg-card border border-destructive/30 dark:border-destructive/30 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                                  <div className="flex items-center gap-2">
                                    <span className="font-mono font-bold text-destructive dark:text-red-300">{pId}</span>
                                    <span className="font-extrabold text-foreground dark:text-white">{pes?.nama || '-'}</span>
                                    <span className="text-muted-foreground">terdaftar di:</span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-2">
                                    {grps.map((g) => (
                                      <div key={g.id} className="inline-flex items-center gap-1.5 bg-destructive/10 dark:bg-destructive/10 text-destructive dark:text-red-300 font-bold px-2.5 py-1 rounded-lg text-xs">
                                        <span>{g.nama}</span>
                                        <button
                                          onClick={() => handleQuickRemovePesertaFromGroup(g.id, pId)}
                                          className="ml-1 bg-destructive/10 hover:bg-destructive/90 hover:text-white text-destructive dark:text-red-300 dark:bg-destructive/10 dark:hover:bg-destructive/20 dark:text-red-200 px-1.5 py-0.5 rounded text-[10px] transition-all font-black flex items-center gap-0.5 cursor-pointer"
                                          title={`Keluarkan ${pes?.nama || pId} dari ${g.nama}`}
                                        >
                                          ❌ Keluarkan
                                        </button>
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          <p className="text-[10px] text-destructive dark:text-red-300">
                            Klik tombol <strong>❌ Keluarkan</strong> di atas untuk mereset/mengeluarkan dari kelompok yang salah, atau klik <strong>✏️ Edit</strong> pada kartu kelompok.
                          </p>
                        </div>
                      );
                    })()}
                    {groupsForHalaqahTab.length === 0 ? (
                      <div className="bg-muted/50 dark:bg-muted/20 border border-dashed dark:border-border rounded-3xl p-8 text-center space-y-3">
                        <div className="text-3xl">🕌</div>
                        <h5 className="font-extrabold text-sm text-foreground dark:text-foreground">Belum Ada Kelompok Halaqah Dibuat</h5>
                        <p className="text-xs text-muted-foreground max-w-md mx-auto">
                          Klik tombol hijau <strong>"➕ Buat Kelompok Halaqah Baru"</strong> di atas untuk membuat kelompok, menentukan pengajar (bisa &gt;1 guru), dan memilih santri.
                        </p>
                        <button
                          onClick={handleOpenNewGroupModal}
                          className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-4 py-2 rounded-xl text-xs transition-all active:scale-95 inline-flex items-center gap-1.5"
                        >
                          ➕ Buat Kelompok Sekarang
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                        {groupsForHalaqahTab.map((grp) => (
                          <div key={grp.id} className="bg-white dark:bg-card border border-border dark:border-border rounded-2xl p-5 shadow-sm space-y-4 hover:border-primary dark:hover:border-primary transition-all">
                            <div className="flex justify-between items-start">
                              <div>
                                <span className="text-[10px] font-bold uppercase text-primary dark:text-primary bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded border border-primary/30 dark:border-primary/30">
                                  {grp.marhalah || 'At-Tahsin'}
                                </span>
                                <h4 className="text-base font-black text-foreground dark:text-white mt-1">
                                  {grp.nama}
                                </h4>
                              </div>
                              <div className="flex gap-1 items-center">
                                <button
                                  onClick={() => handleDownloadHalaqahPDF(grp)}
                                  className="text-destructive dark:text-red-300 hover:text-destructive/80 p-1.5 rounded-lg hover:bg-destructive/10 dark:hover:bg-muted transition-all text-xs font-bold flex items-center gap-1"
                                  title="Download File PDF Kelompok Ini"
                                >
                                  📄 PDF
                                </button>
                                <button
                                  onClick={() => handleExportSingleHalaqahGroupCSV(grp)}
                                  className="text-primary hover:text-primary/80 dark:text-primary p-1.5 rounded-lg hover:bg-primary/10 dark:hover:bg-muted transition-all text-xs font-bold flex items-center gap-1"
                                  title="Download Daftar Santri Kelompok Ini (CSV)"
                                >
                                  📥 CSV
                                </button>
                                <button
                                  onClick={() => handleOpenEditGroupModal(grp)}
                                  className="text-muted-foreground hover:text-primary/80 dark:hover:text-primary p-1.5 rounded-lg hover:bg-muted dark:hover:bg-muted transition-all text-xs font-bold"
                                  title="Edit Kelompok & Anggota"
                                >
                                  ✏️ Edit
                                </button>
                                <button
                                  onClick={() => handleDeleteHalaqahGroup(grp.id)}
                                  className="text-muted-foreground hover:text-destructive/80 dark:hover:text-destructive p-1.5 rounded-lg hover:bg-muted dark:hover:bg-muted transition-all text-xs font-bold"
                                  title="Hapus Kelompok"
                                >
                                  🗑️
                                </button>
                              </div>
                            </div>

                            {/* Daftar Guru (Multi-Guru) */}
                            <div className="space-y-1 bg-muted/50 dark:bg-muted/30 p-3 rounded-xl border dark:border-border">
                              <span className="text-[10px] font-black text-muted-foreground uppercase tracking-wider block">
                                👥 Guru / Pengajar Tahfizh ({grp.gurus.length}):
                              </span>
                              <div className="flex flex-wrap gap-1 pt-1">
                                {grp.gurus.map((g, gi) => (
                                  <span key={gi} className="text-xs font-bold bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning px-2 py-0.5 rounded-md">
                                    👤 {g}
                                  </span>
                                ))}
                              </div>
                            </div>

                            {/* Daftar Anggota Santri */}
                            <div className="space-y-1.5">
                              <div className="flex justify-between items-center text-xs">
                                <span className="font-bold text-muted-foreground dark:text-muted-foreground">Anggota Santri:</span>
                                <span className="font-black text-primary dark:text-primary bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded-full text-[10px]">
                                  {grp.pesertaIds.length} Santri
                                </span>
                              </div>
                              <div className="max-h-36 overflow-y-auto space-y-1 pr-1 text-xs">
                                {grp.pesertaIds.map(pId => {
                                  const p = pesertaList.find(item => item.id === pId);
                                  const isMissingName = !p;
                                  return (
                                    <div key={pId} className="flex justify-between items-center text-[11px] bg-muted/50 dark:bg-muted/20 px-2 py-1 rounded border dark:border-border hover:border-destructive/30 dark:hover:border-destructive transition-all">
                                      <div className="flex items-center gap-1.5 truncate">
                                        <span className="font-bold text-foreground dark:text-foreground truncate">{p ? p.nama : pId}</span>
                                        {isMissingName && (
                                          <span className="text-[9px] font-black text-destructive dark:text-red-300 bg-destructive/10 dark:bg-destructive/10 px-1 py-0.2 rounded shrink-0">⚠️ Tanpa Nama</span>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-1 shrink-0">
                                        <span className="text-[9px] text-muted-foreground font-mono">{pId}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleQuickRemovePesertaFromGroup(grp.id, pId)}
                                          className="text-destructive dark:text-red-300 hover:text-white hover:bg-destructive/90 dark:hover:bg-destructive/20 px-1 py-0.5 rounded text-[10px] font-black transition-all cursor-pointer"
                                          title={`Hapus / Keluarkan ${p?.nama || pId} dari ${grp.nama}`}
                                        >
                                          ❌
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                                {grp.pesertaIds.length === 0 && (
                                  <span className="text-[10px] text-muted-foreground italic">Belum ada santri dimasukkan ke kelompok ini.</span>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* RINGKASAN TABEL ANGGOTA ALL PESERTA */}
                  <div className="px-5 pt-4 border-t dark:border-border space-y-3">
                    <h4 className="text-xs font-black uppercase text-muted-foreground tracking-wider">
                      Tabel Status Kelompok Semua Peserta PPAK:
                    </h4>
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                          <th className="p-4">No. Peserta</th>
                          <th className="p-4">Nama Santri (Anak)</th>
                          <th className="p-4">Jenjang &amp; Gender</th>
                          <th className="p-4">Marhalah</th>
                          <th className="p-4">Nama Kelompok Halaqah</th>
                          <th className="p-4">Guru / Pengajar Tahfizh</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredPesertaList
                          .map((p, idx) => {
                            const pl = placementList.find(item => item.id === p.id);
                            const assignedGroup = halaqahGroups.find(grp => grp.pesertaIds.includes(p.id));
                            const displayHalaqah = assignedGroup ? assignedGroup.nama : (p.halaqah && p.halaqah !== '-' ? p.halaqah : null);
                            const displayGuru = assignedGroup ? (assignedGroup.gurus || []).join(', ') : (p.guru && p.guru !== '-' ? p.guru : null);

                            return (
                              <tr key={idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                                <td className="p-4 font-mono font-bold text-primary dark:text-primary">{p.id}</td>
                                <td className="p-4 font-extrabold">
                                  {p.nama}
                                  <span className="block text-[10px] text-muted-foreground font-normal">Anak: {p.anak}</span>
                                </td>
                                <td className="p-4">
                                  <span className="bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground font-bold px-2 py-0.5 rounded mr-1">{p.jenjang}</span>
                                  <span className="text-[10px] text-muted-foreground">{p.gender}</span>
                                </td>
                                <td className="p-4">
                                  <span className="font-bold text-primary dark:text-primary bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded border border-primary/30 dark:border-primary/30">
                                    {pl ? pl.marhalah : 'Belum Test'}
                                  </span>
                                </td>
                                <td className="p-4 font-bold text-primary dark:text-primary">
                                  {displayHalaqah ? (
                                    <span className="bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded text-primary dark:text-primary">
                                      🕌 {displayHalaqah}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground font-normal text-[11px]">Belum Diatur</span>
                                  )}
                                </td>
                                <td className="p-4 font-bold">
                                  {displayGuru ? (
                                    <span className="bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning px-2 py-0.5 rounded text-xs">
                                      👤 {displayGuru}
                                    </span>
                                  ) : (
                                    <span className="text-muted-foreground font-normal text-[11px]">Belum Ada Guru</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })
                        }
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {/* SUB TAB: KEHADIRAN */}
              {adminSubTab === 'kehadiran' && (
                <div className="space-y-6">
                  {/* CONTROL BAR DOWNLOAD KEHADIRAN */}
                  <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-white dark:bg-card p-4 border dark:border-border rounded-2xl shadow-sm">
                    <div>
                      <h3 className="font-extrabold text-sm text-foreground dark:text-white flex items-center gap-2">
                        📅 Rekapitulasi Data Kehadiran Seluruh Santri PPAK ({kehadiranList.length} Santri)
                      </h3>
                      <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-0.5">
                        Unduh rekap data kehadiran semua kelompok halaqah dalam format PDF &amp; CSV.
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button
                        onClick={handleCopyAbsenLink}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-3.5 py-2 rounded-xl text-xs transition-all active:scale-95 shadow flex items-center gap-1.5 cursor-pointer"
                        title="Salin tautan absensi pengajar untuk dibagikan ke WhatsApp"
                      >
                        <Share2 size={14} /> Bagikan Link Absen Pengajar
                      </button>
                      <button
                        onClick={() => { void handleDownloadKehadiranPDF(); }}
                        className="bg-destructive hover:bg-red-800 text-white font-extrabold px-3.5 py-2 rounded-xl text-xs transition-all active:scale-95 shadow flex items-center gap-1.5 cursor-pointer"
                      >
                        📄 Download PDF Kehadiran
                      </button>
                      <button
                        onClick={() => handleExportCSV("kehadiran")}
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-3.5 py-2 rounded-xl text-xs transition-all active:scale-95 shadow flex items-center gap-1.5 cursor-pointer"
                      >
                        📥 Download CSV Kehadiran
                      </button>
                    </div>
                  </div>

                  {/* MONITORING PRESENSI & KEAKTIFAN GURU PPAK */}
                  <div className="bg-muted/50 dark:bg-card/50 border dark:border-border rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center flex-wrap gap-2">
                      <h4 className="text-xs font-black uppercase text-amber-800 dark:text-warning tracking-wider flex items-center gap-1.5">
                        👥 Monitoring Absensi &amp; Keaktifan Mengajar Guru PPAK ({allPpakTeachers.length} Pengajar)
                      </h4>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-extrabold px-2.5 py-0.5 rounded">
                          Total {absensiLogs.length} Sesi Tersimpan
                        </span>
                        <span className="text-[10px] bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning font-extrabold px-2.5 py-0.5 rounded">
                          Hari Ini ({new Date().toISOString().split('T')[0]}): {teacherAttendanceSummary.filter(t => t.isTaughtToday).length} Guru
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                      {teacherAttendanceSummary.map((t, idx) => {
                        const hasDirect = t.totalSessionsTaught > 0;
                        const hasGroup = t.totalGroupSessions > 0;

                        return (
                          <div key={idx} className={`bg-white dark:bg-card border ${hasDirect ? 'border-primary/30 dark:border-primary ring-2 ring-primary/10' : 'dark:border-border'} rounded-xl p-3 space-y-2 text-xs shadow-sm`}>
                            <div className="flex justify-between items-start gap-1">
                              <span className="font-extrabold text-foreground dark:text-white block">{t.name}</span>
                              <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded shrink-0 ${
                                t.isTaughtToday 
                                  ? 'bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary'
                                  : hasDirect
                                    ? 'bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary'
                                    : hasGroup
                                      ? 'bg-info/10 text-info dark:bg-info/10 dark:text-info'
                                      : 'bg-muted text-muted-foreground dark:bg-muted dark:text-muted-foreground'
                              }`}>
                                {t.isTaughtToday 
                                  ? `✓ Bertugas Hari Ini` 
                                  : hasDirect
                                    ? `✓ Aktif (${t.totalSessionsTaught} Sesi)`
                                    : hasGroup
                                      ? `💤 Off (${t.coTeacherWhoTaught})`
                                      : '⏳ Belum Ada Sesi'}
                              </span>
                            </div>
                            <div className="text-[11px] space-y-1 text-muted-foreground dark:text-muted-foreground">
                              <p className="truncate" title={t.assignedGroupNames}>Kelompok: <strong className="text-foreground dark:text-foreground">{t.assignedGroupNames}</strong></p>
                              <p>
                                Total Mengajar: <strong className={hasDirect ? "text-primary dark:text-primary font-extrabold" : "text-muted-foreground dark:text-muted-foreground"}>
                                  {t.totalSessionsTaught} Sesi
                                </strong>
                              </p>
                              <p className="text-[10px]">
                                Terakhir Absen: <strong className={hasDirect ? "text-primary dark:text-primary font-bold" : ""}>{t.lastTaught}</strong>
                              </p>
                            </div>
                            {t.latestLog ? (
                              <button
                                type="button"
                                onClick={() => setSelectedLogDetail(t.latestLog)}
                                className="w-full mt-2 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-1.5 px-3 rounded-lg text-[11px] transition-all flex items-center justify-center gap-1 cursor-pointer active:scale-95 shadow-sm"
                              >
                                👁️ Lihat Santri Hadir ({Object.values(t.latestLog.detail || {}).filter(s => s === 'hadir').length} Hadir)
                              </button>
                            ) : t.coTeacherLog ? (
                              <button
                                type="button"
                                onClick={() => setSelectedLogDetail(t.coTeacherLog)}
                                className="w-full mt-2 bg-info/10 hover:bg-info/10 text-info dark:bg-info/10 dark:text-info font-bold py-1.5 px-3 rounded-lg text-[10px] transition-all flex items-center justify-center gap-1 cursor-pointer border border-info/30 dark:border-info/40 active:scale-95 shadow-sm"
                              >
                                ℹ️ Diisi Rekan ({t.coTeacherWhoTaught})
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  {/* LOG HISTORI ABSENSI GURU / PENGAJAR */}
                  <div className="bg-muted/50 dark:bg-card/50 border dark:border-border rounded-2xl p-4 space-y-3">
                    <div className="flex justify-between items-center">
                      <h4 className="text-xs font-black uppercase text-primary dark:text-primary tracking-wider flex items-center gap-1.5">
                        📋 Histori Sesi Absensi dari Pengajar ({absensiLogs.length} Sesi Tersimpan)
                      </h4>
                      {absensiLogs.length > 0 && (
                        <button
                          type="button"
                          onClick={async () => {
                            const okClear = await confirm({
                              title: 'Hapus seluruh log histori absensi?',
                              description: 'Semua sesi absensi tersimpan di perangkat ini akan dihapus.',
                              confirmLabel: 'Hapus Semua',
                              tone: 'danger',
                            });
                            if (!okClear) return;
                            const logIds = absensiLogs.map(l => l.id);
                            setAbsensiLogs([]);
                            localStorage.removeItem("ppak_absensi_logs");
                            clearAllPpakAbsensiLogs(logIds).catch(e => console.warn("Firestore clear logs error:", e));
                          }}
                          className="text-[10px] text-destructive dark:text-red-300 hover:text-destructive/80 font-bold underline cursor-pointer"
                        >
                          Clear Semua Histori
                        </button>
                      )}
                    </div>

                    {absensiLogs.length === 0 ? (
                      <div className="p-4 text-center text-xs text-muted-foreground border border-dashed dark:border-border rounded-xl">
                        Belum ada sesi absensi yang dikirimkan pengajar di perangkat ini. Begitu pengajar menekan <strong>"Simpan Absensi Sesi Ini"</strong>, rekap sesi akan otomatis muncul di sini.
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {absensiLogs.slice(0, 6).map(log => {
                          const entries = Object.entries(log.detail);
                          const countHadir = entries.filter(([, st]) => st === 'hadir').length;
                          const countIzin = entries.filter(([, st]) => st === 'izin').length;
                          const countAlfa = entries.filter(([, st]) => st === 'alfa').length;

                          return (
                            <div key={log.id} className="bg-white dark:bg-card border dark:border-border rounded-xl p-3 space-y-2 text-xs shadow-sm">
                              <div className="flex justify-between items-start gap-2">
                                <div>
                                  <span className="font-extrabold text-foreground dark:text-white block">{log.halaqah}</span>
                                  <span className="text-[10px] text-muted-foreground font-semibold">{log.tanggal} · Sesi {log.sesi} ({log.waktu})</span>
                                </div>
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary text-[10px] font-extrabold px-2 py-0.5 rounded flex items-center gap-1">
                                    👤 {log.guru}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const okHapus = await confirm({
                                        title: 'Hapus 1 histori sesi absensi ini?',
                                        description: `${log.halaqah} · ${log.tanggal} · Sesi ${log.sesi} oleh ${log.guru}.`,
                                        confirmLabel: 'Hapus',
                                        tone: 'danger',
                                      });
                                      if (!okHapus) return;
                                      const updated = absensiLogs.filter(l => l.id !== log.id);
                                      setAbsensiLogs(updated);
                                      safeSetItem("ppak_absensi_logs", JSON.stringify(updated));
                                      deletePpakAbsensiLog(log.id).catch(e => console.warn("Firestore delete log error:", e));
                                      if (selectedLogDetail?.id === log.id) setSelectedLogDetail(null);
                                      toast({
                                        title: "Histori Dihapus",
                                        description: "1 item histori sesi absensi berhasil dihapus dari Database iCentre.",
                                      });
                                    }}
                                    className="text-muted-foreground hover:text-destructive/80 dark:hover:text-destructive p-1 rounded-md transition-all cursor-pointer text-xs"
                                    title="Hapus 1 Histori Sesi Ini"
                                  >
                                    🗑️
                                  </button>
                                </div>
                              </div>
                              <div className="flex gap-2 text-[11px] font-bold">
                                <span className="text-primary dark:text-primary">✓ Hadir: {countHadir}</span>
                                <span className="text-amber-800 dark:text-warning">⚠ Izin: {countIzin}</span>
                                <span className="text-destructive dark:text-red-300">❌ Alfa: {countAlfa}</span>
                              </div>
                              <button
                                onClick={() => setSelectedLogDetail(log)}
                                className="w-full text-center text-[10px] font-bold bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-foreground dark:text-foreground py-1 rounded transition-colors"
                              >
                                👁️ Lihat Detail Rincian Santri
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* MODAL DETAIL RINCIAN LOG ABSENSI */}
                  {selectedLogDetail && (
                    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
                      <div className="bg-white dark:bg-card rounded-2xl max-w-md w-full p-5 space-y-4 shadow-2xl border dark:border-border">
                        <div className="flex justify-between items-start border-b pb-3 dark:border-border">
                          <div>
                            <h4 className="font-extrabold text-sm text-foreground dark:text-white">Rincian Absensi: {selectedLogDetail.halaqah}</h4>
                            <p className="text-xs text-muted-foreground">Tanggal: {selectedLogDetail.tanggal} · Sesi {selectedLogDetail.sesi} oleh <strong>{selectedLogDetail.guru}</strong></p>
                          </div>
                          <button onClick={() => setSelectedLogDetail(null)} className="text-muted-foreground hover:text-muted-foreground font-black text-sm cursor-pointer">✕</button>
                        </div>

                        {/* Admin Selector untuk mengganti pengajar yang bertugas di sesi ini */}
                        {isSystemAdmin && (
                          <div className="bg-muted/50 dark:bg-muted/60 p-2.5 rounded-xl border dark:border-border/60 flex items-center justify-between gap-2 text-xs">
                            <span className="font-bold text-muted-foreground dark:text-foreground shrink-0">Pengajar Bertugas:</span>
                            <select
                              value={selectedLogDetail.guru}
                              onChange={async (e) => {
                                const newGuru = e.target.value;
                                const updatedLog = { ...selectedLogDetail, guru: newGuru };
                                const updatedLogs = absensiLogs.map(l => l.id === selectedLogDetail.id ? updatedLog : l);
                                setAbsensiLogs(updatedLogs);
                                safeSetItem("ppak_absensi_logs", JSON.stringify(updatedLogs));
                                setSelectedLogDetail(updatedLog);
                                try {
                                  await savePpakAbsensiLog(updatedLog);
                                  toast({ title: 'Pengajar Berhasil Diperbarui', description: `Sesi ${selectedLogDetail.halaqah} kini dicatat atas nama ${newGuru}.` });
                                } catch (err) {
                                  console.warn("Update log teacher error:", err);
                                }
                              }}
                              className="text-xs border dark:border-slate-600 bg-white dark:bg-card px-2 py-1 rounded-lg font-bold text-primary dark:text-primary cursor-pointer"
                            >
                              {(() => {
                                const grp = halaqahGroups.find(g => g.nama === selectedLogDetail.halaqah);
                                const options = grp?.gurus && grp.gurus.length > 0 ? grp.gurus : allPpakTeachers;
                                return options.map((gName, gIdx) => (
                                  <option key={gIdx} value={gName}>👤 {gName}</option>
                                ));
                              })()}
                            </select>
                          </div>
                        )}
                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                          {Object.entries(selectedLogDetail.detail).map(([pId, status]) => {
                            const pes = pesertaList.find(p => isSameParticipantId(p.id, pId));
                            return (
                              <div key={pId} className="flex justify-between items-center p-2 rounded-lg bg-muted/50 dark:bg-muted/40 text-xs">
                                <div>
                                  <span className="font-bold text-foreground dark:text-white block">{pes?.nama || pId}</span>
                                  <span className="text-[10px] text-muted-foreground font-mono">{pId}</span>
                                </div>
                                <span className={`px-2 py-0.5 rounded text-[10px] font-extrabold uppercase ${
                                  status === 'hadir' ? 'bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary' :
                                  status === 'izin' ? 'bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning' :
                                  'bg-destructive/10 text-destructive dark:text-red-300 dark:bg-destructive/10'
                                }`}>
                                  {status}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                        <div className="pt-2 text-right">
                          <button onClick={() => setSelectedLogDetail(null)} className="bg-primary text-primary-foreground font-extrabold px-4 py-1.5 rounded-xl text-xs">Tutup</button>
                        </div>
                      </div>
                    </div>
                  )}

                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                        <th className="p-4">No. Peserta</th>
                        <th className="p-4">Nama Lengkap</th>
                        <th className="p-4 text-center">Hadir</th>
                        <th className="p-4 text-center">Izin</th>
                        <th className="p-4 text-center">Alfa</th>
                        <th className="p-4 text-center">Total</th>
                        <th className="p-4 text-center">Persentase</th>
                        <th className="p-4 text-center">Aksi Presensi</th>
                      </tr>
                    </thead>
                  <tbody>
                    {kehadiranList
                      .filter(k => !guruPesertaIds || guruPesertaIds.has(k.id))
                      .filter(k => 
                        k.nama.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        k.id.toLowerCase().includes(adminSearchQuery.toLowerCase())
                      )
                      .map((k, idx) => {
                        const total = k.hadir + k.izin + k.alfa;
                        const pct = total === 0 ? 100 : Math.round((k.hadir / total) * 100);
                        return (
                          <tr key={k.id || idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                            <td className="p-4 font-mono font-bold text-primary dark:text-primary">{k.id}</td>
                            <td className="p-4 font-extrabold">{k.nama}</td>
                            <td className="p-4 text-center">
                              <input 
                                key={`hadir_${k.id}_${k.hadir}`}
                                type="number" 
                                min="0"
                                defaultValue={k.hadir}
                                id={`val-hadir-${k.id}`}
                                className="w-14 border dark:border-border bg-muted/50 dark:bg-background p-1 rounded text-center font-bold"
                              />
                            </td>
                            <td className="p-4 text-center">
                              <input 
                                key={`izin_${k.id}_${k.izin}`}
                                type="number" 
                                min="0"
                                defaultValue={k.izin}
                                id={`val-izin-${k.id}`}
                                className="w-14 border dark:border-border bg-muted/50 dark:bg-background p-1 rounded text-center font-bold"
                              />
                            </td>
                            <td className="p-4 text-center">
                              <input 
                                key={`alfa_${k.id}_${k.alfa}`}
                                type="number" 
                                min="0"
                                defaultValue={k.alfa}
                                id={`val-alfa-${k.id}`}
                                className="w-14 border dark:border-border bg-muted/50 dark:bg-background p-1 rounded text-center font-bold"
                              />
                            </td>
                            <td className="p-4 text-center font-bold">{total} kali</td>
                            <td className="p-4 text-center font-extrabold text-sm" style={{ color: pct >= 80 ? 'var(--emerald-600)' : 'var(--red-500)' }}>{pct}%</td>
                            <td className="p-4 text-center">
                              <div className="flex gap-1 justify-center">
                                <button onClick={() => handleQuickPresensi(k.id, 'hadir')} className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-2 py-1 rounded text-[10px]">+ Hadir</button>
                                <button onClick={() => handleQuickPresensi(k.id, 'izin')} className="bg-warning hover:bg-warning/90 text-warning-foreground font-bold px-2 py-1 rounded text-[10px]">+ Izin</button>
                                <button onClick={() => handleQuickPresensi(k.id, 'alfa')} className="bg-destructive hover:bg-destructive/90 text-white font-bold px-2 py-1 rounded text-[10px]">+ Alfa</button>
                                <button 
                                  onClick={() => {
                                    const valHad = parseInt((document.getElementById(`val-hadir-${k.id}`) as HTMLInputElement).value) || 0;
                                    const valIz = parseInt((document.getElementById(`val-izin-${k.id}`) as HTMLInputElement).value) || 0;
                                    const valAlf = parseInt((document.getElementById(`val-alfa-${k.id}`) as HTMLInputElement).value) || 0;
                                    handleSavePresensiManual(k.id, valHad, valIz, valAlf);
                                  }}
                                  title="Simpan Angka Kehadiran Manual"
                                  className="bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 border dark:border-border p-1 rounded"
                                >
                                  💾
                                </button>
                                <button 
                                  onClick={() => {
                                    const elHad = document.getElementById(`val-hadir-${k.id}`) as HTMLInputElement;
                                    const elIz = document.getElementById(`val-izin-${k.id}`) as HTMLInputElement;
                                    const elAlf = document.getElementById(`val-alfa-${k.id}`) as HTMLInputElement;
                                    if (elHad) elHad.value = '0';
                                    if (elIz) elIz.value = '0';
                                    if (elAlf) elAlf.value = '0';
                                    handleSavePresensiManual(k.id, 0, 0, 0);
                                  }}
                                  title="Reset / Nolkan Presensi Peserta Ini"
                                  className="bg-muted hover:bg-destructive/10 text-muted-foreground hover:text-destructive/80 dark:bg-muted dark:hover:bg-destructive/10 dark:text-muted-foreground dark:hover:text-destructive border dark:border-border p-1 rounded transition-all text-xs"
                                >
                                  🔄
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    }
                    {kehadiranList.length === 0 && (
                      <tr><td colSpan={8} className="p-8 text-center text-muted-foreground font-bold">Belum ada peserta aktif dalam kelas. Ubah status peserta menjadi "Aktif" terlebih dahulu.</td></tr>
                    )}
                  </tbody>
                </table>
                </div>
              )}

              {/* SUB TAB: NILAI */}
              {adminSubTab === 'nilai' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                      <th className="p-4">No. Peserta</th>
                      <th className="p-4">Nama Lengkap</th>
                      <th className="p-4">Marhalah</th>
                      <th className="p-4 text-center">UTS</th>
                      <th className="p-4 text-center">UAS</th>
                      <th className="p-4 text-center">Rata-rata</th>
                      <th className="p-4 text-center">Status Akademik</th>
                      <th className="p-4 text-center">Aksi Simpan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {nilaiList
                      .filter(n => !guruPesertaIds || guruPesertaIds.has(n.id))
                      .filter(n => 
                        n.nama.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        n.id.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        n.marhalah.toLowerCase().includes(adminSearchQuery.toLowerCase())
                      )
                      .map((n, idx) => {
                        const avg = Math.round((n.uts + n.uas) / 2);
                        const lulus = avg >= 70;
                        return (
                          <tr key={idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                            <td className="p-4 font-mono font-bold text-primary dark:text-primary">{n.id}</td>
                            <td className="p-4 font-extrabold">{n.nama}</td>
                            <td className="p-4"><span className="bg-primary text-primary-foreground font-bold px-2 py-0.5 rounded">{n.marhalah}</span></td>
                            <td className="p-4 text-center">
                              <input 
                                type="number" 
                                min="0" 
                                max="100"
                                defaultValue={n.uts}
                                id={`val-uts-${n.id}`}
                                className="w-16 border dark:border-border bg-muted/50 dark:bg-background p-1.5 rounded text-center"
                              />
                            </td>
                            <td className="p-4 text-center">
                              <input 
                                type="number" 
                                min="0" 
                                max="100"
                                defaultValue={n.uas}
                                id={`val-uas-${n.id}`}
                                className="w-16 border dark:border-border bg-muted/50 dark:bg-background p-1.5 rounded text-center"
                              />
                            </td>
                            <td className="p-4 text-center font-bold text-sm">{avg}</td>
                            <td className="p-4 text-center">
                              <span className={`inline-block font-bold px-2 py-0.5 rounded ${lulus ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive dark:text-red-300'}`}>
                                {lulus ? 'Memenuhi Syarat' : 'Di Bawah KKM'}
                              </span>
                            </td>
                            <td className="p-4 text-center">
                              <button 
                                onClick={() => {
                                  const valUts = parseInt((document.getElementById(`val-uts-${n.id}`) as HTMLInputElement).value) || 0;
                                  const valUas = parseInt((document.getElementById(`val-uas-${n.id}`) as HTMLInputElement).value) || 0;
                                  handleSaveScores(n.id, valUts, valUas);
                                }}
                                className="bg-primary hover:bg-primary/90 text-primary-foreground font-bold px-3 py-1.5 rounded transition-all active:scale-95"
                              >
                                💾 Simpan &amp; Sinkron
                              </button>
                            </td>
                          </tr>
                        );
                      })
                    }
                    {nilaiList.length === 0 && (
                      <tr><td colSpan={8} className="p-8 text-center text-muted-foreground font-bold">Belum ada peserta di kelas evaluasi nilai. Ubah status peserta menjadi "Aktif" terlebih dahulu.</td></tr>
                    )}
                  </tbody>
                </table>
              )}

              {/* SUB TAB: KELULUSAN */}
              {adminSubTab === 'kelulusan' && (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-muted/50 dark:bg-muted/30 border-b dark:border-border text-muted-foreground font-bold">
                      <th className="p-4">No. Peserta</th>
                      <th className="p-4">Nama Lengkap</th>
                      <th className="p-4">Marhalah Kelulusan</th>
                      <th className="p-4 text-center">Kelulusan</th>
                      <th className="p-4">Nomor Syahadah</th>
                      <th className="p-4 text-center">Cetak Syahadah</th>
                    </tr>
                  </thead>
                  <tbody>
                    {kelulusanList
                      .filter(k => !guruPesertaIds || guruPesertaIds.has(k.id))
                      .filter(k => 
                        k.nama.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        k.id.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        k.marhalah.toLowerCase().includes(adminSearchQuery.toLowerCase()) ||
                        k.syahadah.toLowerCase().includes(adminSearchQuery.toLowerCase())
                      )
                      .map((k, idx) => (
                        <tr key={idx} className="border-b dark:border-border hover:bg-muted/50 dark:hover:bg-muted/10">
                          <td className="p-4 font-mono font-bold text-primary dark:text-primary">{k.id}</td>
                          <td className="p-4 font-extrabold">{k.nama}</td>
                          <td className="p-4"><span className="bg-primary text-primary-foreground font-bold px-2 py-0.5 rounded">{k.marhalah}</span></td>
                          <td className="p-4 text-center">
                            <span className={`inline-block font-bold px-2 py-0.5 rounded ${k.lulus === 'Lulus' ? 'bg-primary/10 text-primary' : 'bg-destructive/10 text-destructive dark:text-red-300'}`}>
                              {k.lulus}
                            </span>
                          </td>
                          <td className="p-4 font-mono font-bold text-foreground dark:text-foreground">{k.syahadah}</td>
                          <td className="p-4 text-center">
                            {k.lulus === 'Lulus' ? (
                              <button 
                                onClick={() => handlePrintSyahadah(k.id, k.nama, k.marhalah, k.syahadah)}
                                className="bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-foreground dark:text-white font-bold px-3 py-1.5 rounded transition-all active:scale-95 flex items-center gap-1.5 mx-auto"
                              >
                                <Printer size={12} /> Cetak
                              </button>
                            ) : '-'}
                          </td>
                        </tr>
                      ))
                    }
                    {kelulusanList.length === 0 && (
                      <tr><td colSpan={6} className="p-8 text-center text-muted-foreground font-bold">Belum ada peserta yang memenuhi syarat kelulusan.</td></tr>
                    )}
                  </tbody>
                </table>
              )}

              {/* SUB TAB: PENGATURAN */}
              {adminSubTab === 'pengaturan' && (
                <div className="p-6 md:p-8 space-y-6">
                  <div className="border-b pb-4 dark:border-border">
                    <h3 className="text-lg font-extrabold text-foreground dark:text-white flex items-center gap-2">
                      ⚙️ Pengaturan &amp; Kontrol Pendaftaran PPAK
                    </h3>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-1">
                      Atur status pembukaan pendaftaran, tanggal batas waktu, kuota maksimal, dan link group WhatsApp.
                    </p>
                  </div>

                  <form 
                    onSubmit={async e => {
                      e.preventDefault();
                      localStorage.setItem("ppak_settings", JSON.stringify(settings));
                      // Simpan ke Cloud Firestore iCentre
                      try {
                        await savePpakSettings(settings);
                      } catch (err) {
                        console.warn("Firestore settings sync failed:", err);
                      }
                      // Background backup ke Google Sheets
                      fetch(API_URL, {
                        method: "POST",
                        body: JSON.stringify({
                          action: "saveSettings",
                          passcode: "admin123",
                          settings: settings
                        })
                      }).catch(err => console.warn("Backup Sheets settings sync:", err));
                      toast({
                        title: 'Pengaturan Disimpan & Tersinkron!',
                        description: 'Pengaturan pendaftaran & Surat Placement Test PPAK berhasil tersimpan di Database iCentre!',
                      });
                    }}
                    className="space-y-6 max-w-2xl"
                  >
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      
                      {/* Status Pendaftaran */}
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-foreground dark:text-foreground">Status Pendaftaran</label>
                        <select 
                          value={settings.status}
                          onChange={e => setSettings({ ...settings, status: e.target.value })}
                          className="w-full text-xs font-bold border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                        >
                          <option value="buka">🟢 Buka (Formulir Aktif)</option>
                          <option value="tutup">🔴 Tutup (Formulir Terkunci)</option>
                          <option value="kuota_penuh">🟡 Kuota Penuh (Formulir Terkunci)</option>
                        </select>
                      </div>

                      {/* Tanggal Buka */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground dark:text-foreground">Tanggal Buka Pendaftaran</label>
                        <input 
                          type="datetime-local" 
                          value={settings.startDate}
                          onChange={e => setSettings({ ...settings, startDate: e.target.value })}
                          className="w-full text-xs border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                        />
                      </div>

                      {/* Tanggal Batas Akhir */}
                      <div className="space-y-1.5">
                        <label className="text-xs font-bold text-foreground dark:text-foreground">Tanggal Batas Akhir (Deadline)</label>
                        <input 
                          type="datetime-local" 
                          value={settings.endDate}
                          onChange={e => setSettings({ ...settings, endDate: e.target.value })}
                          className="w-full text-xs border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                        />
                      </div>

                      {/* Link Group WhatsApp */}
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-foreground dark:text-foreground">Link Group WhatsApp Resmi Peserta</label>
                        <input 
                          type="url" 
                          value={settings.waGroupUrl}
                          onChange={e => setSettings({ ...settings, waGroupUrl: e.target.value })}
                          placeholder="https://chat.whatsapp.com/..."
                          className="w-full text-xs font-mono border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                        />
                      </div>

                      {/* Surat Pilihan Test Placement */}
                      <div className="space-y-1.5 md:col-span-2">
                        <label className="text-xs font-bold text-foreground dark:text-foreground">
                          📖 Surat/Ayat Pilihan Placement Test (Tampil di Instruksi Peserta)
                        </label>
                        <input 
                          type="text" 
                          value={settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}
                          onChange={e => setSettings({ ...settings, suratTest: e.target.value })}
                          placeholder="Contoh: QS. Al-Fatihah & QS. Ad-Dhuha"
                          className="w-full text-xs font-semibold border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                        />
                        <p className="text-[10px] text-muted-foreground">
                          Nama surat/ayat ini akan otomatis tampil pada petunjuk formulir pendaftaran, modal kirim audio, dan template pesan WhatsApp.
                        </p>
                      </div>

                      {/* Kuota Maksimal & Angkatan */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 md:col-span-2">
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-foreground dark:text-foreground">🏷️ Nomor / Kode Angkatan PPAK Aktif</label>
                          <input 
                            type="text" 
                            value={settings.angkatan || "001"}
                            onChange={e => setSettings({ ...settings, angkatan: e.target.value })}
                            placeholder="Contoh: 001 atau 1"
                            className="w-full text-xs font-mono font-bold border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                          />
                          <p className="text-[10px] text-muted-foreground">
                            Digunakan untuk penamaan otomatis kelompok (misal: Halaqah PPAK001-01, PPAK001-02).
                          </p>
                        </div>
                        <div className="space-y-1.5">
                          <label className="text-xs font-bold text-foreground dark:text-foreground">Kuota Maksimal Peserta</label>
                          <input 
                            type="number" 
                            min="1"
                            value={settings.kuota}
                            onChange={e => setSettings({ ...settings, kuota: parseInt(e.target.value) || 0 })}
                            className="w-full text-xs border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl focus:ring-primary"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="pt-2">
                      <button 
                        type="submit"
                        className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-6 py-2.5 rounded-xl transition-all text-xs active:scale-95 shadow-md"
                      >
                        💾 Simpan Pengaturan
                      </button>
                    </div>
                  </form>
                </div>
              )}

            </div>
          </div>
        </div>
      )}

      {/* --- SUCCESS REGISTRATION MODAL --- */}
      {showSuccessModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 max-w-lg w-full text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="w-14 h-14 bg-primary/10 text-primary rounded-full flex items-center justify-center text-2xl mx-auto border dark:border-primary/30">✓</div>
            <div className="text-primary dark:text-primary font-serif text-lg font-bold">الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ</div>
            <h3 className="text-xl font-extrabold text-foreground dark:text-white">Pendaftaran Berhasil Diterima!</h3>
            <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-sm mx-auto">
              Alhamdulillāh, pendaftaran Anda telah berhasil diterima. Anda <strong>sudah tidak perlu lagi mendaftar/mengirim pesan manual ke admin</strong>. Silakan langsung bergabung ke <strong>Group WhatsApp Resmi PPAK</strong> di bawah ini untuk mendapatkan informasi verifikasi, jadwal placement test, dan pengumuman bimbingan.
            </p>

            <div className="bg-muted/50 dark:bg-background p-4 border dark:border-border rounded-2xl max-w-xs mx-auto">
              <span className="text-[10px] text-muted-foreground font-bold uppercase tracking-wider block mb-1">Nomor Registrasi Anda:</span>
              <span className="text-lg font-mono font-black text-primary dark:text-primary select-all">{registeredId}</span>
            </div>

            <div className="flex flex-col gap-2 pt-2">
              <a 
                href={settings.waGroupUrl || "https://chat.whatsapp.com/IHaVab76nfO8MCaZ8iq5Ir"}
                target="_blank"
                rel="noreferrer"
                className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold py-3.5 rounded-2xl transition-all shadow-md active:scale-95 flex items-center justify-center gap-2 text-sm"
              >
                💬 Join Group WhatsApp Peserta PPAK
              </a>
              <button 
                onClick={() => {
                  setShowSuccessModal(false);
                  setCurrentTab('landing');
                }}
                className="w-full bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-foreground dark:text-white font-bold py-2.5 rounded-2xl transition-all text-xs"
              >
                Kembali ke Beranda
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- ADMIN PASSCODE MODAL --- */}
      {showPasscodeModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 max-w-sm w-full text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="w-12 h-12 bg-destructive/10 text-destructive dark:text-red-300 rounded-full flex items-center justify-center text-xl mx-auto border dark:border-destructive">🔒</div>
            <div>
              <h3 className="text-lg font-extrabold text-foreground dark:text-white">Akses Terproteksi</h3>
              <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-1">Masukkan kata sandi admin untuk mengelola database PPAK.</p>
            </div>

            <div className="space-y-2 pt-2">
              <input 
                type="password" 
                value={passcodeInput}
                onChange={e => setPasscodeInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && handleAdminPasscodeVerification()}
                placeholder="Kata Sandi Admin (Bawaan: admin123)"
                className="w-full border dark:border-border bg-muted/50 dark:bg-background p-2.5 rounded-xl text-center focus:ring-primary focus:border-primary"
              />
              {passcodeError && (
                <span className="text-[10px] text-destructive dark:text-red-300 font-bold block mt-1">⚠️ Kata sandi salah! Silakan coba lagi.</span>
              )}
            </div>

            <div className="flex gap-2 pt-2">
              <button 
                onClick={() => {
                  setShowPasscodeModal(false);
                  setPasscodeError(false);
                  setPasscodeInput('');
                }}
                className="w-1/2 bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-foreground dark:text-white font-bold py-2.5 rounded-xl transition-all text-xs"
              >
                Batal
              </button>
              <button 
                onClick={handleAdminPasscodeVerification}
                className="w-1/2 bg-primary hover:bg-primary/90 text-primary-foreground font-bold py-2.5 rounded-xl transition-all text-xs active:scale-95"
              >
                Masuk
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- STANDAR PENEMPATAN KELAS MODAL (PEDOMAN) --- */}
      {showPedomanModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[85vh] overflow-y-auto space-y-6 shadow-2xl animate-in fade-in zoom-in-95 duration-200 scrollbar-thin scrollbar-thumb-emerald-500 text-left">
            <div className="flex justify-between items-center pb-4 border-b dark:border-border">
              <div className="flex items-center gap-2 text-primary dark:text-primary font-extrabold">
                <BookOpen size={20} />
                <h3 className="text-base font-serif text-foreground dark:text-white">Buku Pedoman &amp; Standar Penempatan Kelas PPAK</h3>
              </div>
              <button 
                onClick={() => setShowPedomanModal(false)}
                className="text-muted-foreground hover:text-muted-foreground dark:hover:text-foreground transition-all font-bold p-1 rounded-lg border-0 bg-transparent text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6 text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">
              
              {/* Bagian A */}
              <section className="space-y-2">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">A. TUJUAN PLACEMENT TEST</h4>
                <p>
                  Placement Test dilaksanakan untuk mengetahui kemampuan awal peserta sehingga pembelajaran berlangsung efektif dan sesuai dengan tingkat kompetensinya.
                </p>
                <p>
                  Penempatan kelas bertujuan agar setiap peserta memperoleh pembinaan yang sesuai dengan kebutuhannya, sehingga tidak mengalami kesulitan maupun kejenuhan dalam proses belajar.
                </p>
              </section>

              {/* Bagian B */}
              <section className="space-y-2">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">B. KETENTUAN UMUM</h4>
                <ul className="list-decimal pl-4 space-y-1">
                  <li>Seluruh peserta wajib mengikuti Placement Test sebelum mengikuti pembelajaran.</li>
                  <li><strong>Tidak ada peserta yang langsung memilih kelas atau marhalah secara mandiri.</strong> Penempatan kelas didasarkan sepenuhnya pada tes objektif.</li>
                  <li>Penempatan kelas sepenuhnya ditentukan oleh Tim Penguji PPAK berdasarkan hasil evaluasi.</li>
                  <li>Hasil Placement Test bersifat final untuk awal pembelajaran.</li>
                  <li>Peserta dapat dipindahkan ke marhalah yang lebih sesuai apabila dalam proses pembelajaran ditemukan ketidaksesuaian tingkat kemampuan.</li>
                  <li>Placement Test dilakukan secara individual melalui metode talaqqi dan musyafahah.</li>
                </ul>
              </section>

              {/* Bagian C & D */}
              <section className="space-y-3">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">C. RUBRIK PENILAIAN</h4>
                <div className="overflow-x-auto border dark:border-border rounded-2xl">
                  <table className="w-full text-left border-collapse text-[11px]">
                    <thead>
                      <tr className="bg-muted/50 dark:bg-muted/40 border-b dark:border-border font-bold text-foreground dark:text-foreground">
                        <th className="p-3">Aspek Penilaian</th>
                        <th className="p-3 text-right">Bobot</th>
                        <th className="p-3">Fokus &amp; Kriteria Penilaian</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-border">
                      <tr>
                        <td className="p-3 font-bold">Kelancaran Membaca</td>
                        <td className="p-3 text-right font-mono">20%</td>
                        <td className="p-3">Kelancaran membaca ayat, tidak banyak terhenti, dan ketepatan harakat. (4 = Sangat Lancar, 3 = Lancar, 2 = Kurang Lancar, 1 = Belum Lancar)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Makhraj Huruf</td>
                        <td className="p-3 text-right font-mono">30%</td>
                        <td className="p-3">Ketepatan makhraj seluruh huruf hijaiyah. Fokus pada huruf yang sering tertukar (خ-ح, ع-ء, ص-س, clock-d, ط-t, ذ-ز-ظ, ق-ك).</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Penerapan Tajwid</td>
                        <td className="p-3 text-right font-mono">30%</td>
                        <td className="p-3">Penerapan Nun/Mim Mati, Tanwin, Mad, Ghunnah, Qalqalah, Lam/Ra', Tafkhim, dan Tarqiq.</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Adab Membaca</td>
                        <td className="p-3 text-right font-mono">10%</td>
                        <td className="p-3">Membaca secara tartil, tidak tergesa-gesa, memperhatikan tanda waqaf, serta sikap sopan ketika membaca.</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold">Kepercayaan Diri</td>
                        <td className="p-3 text-right font-mono">10%</td>
                        <td className="p-3">Berani membaca, tidak bergantung pada penguji, dan mampu menyelesaikan bacaan mandiri.</td>
                      </tr>
                      <tr className="bg-muted/50 dark:bg-muted/30 font-bold">
                        <td className="p-3">Total Skor Maksimal</td>
                        <td className="p-3 text-right font-mono">100%</td>
                        <td className="p-3">Batas kelulusan bimbingan minimal 70.</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </section>

              {/* Bagian E */}
              <section className="space-y-3">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">D. STANDAR PENEMPATAN MARHALAH</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-muted/50 dark:bg-muted/30 border dark:border-border p-3 rounded-2xl space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-foreground dark:text-white">Marhalah At-Ta'sis (Fondasi)</span>
                      <span className="bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning font-mono font-bold px-2 py-0.5 rounded text-[10px]">0–59</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground leading-normal">
                      Belum mengenal seluruh makhraj dengan baik, terdapat kesalahan jali, tajwid belum diterapkan secara konsisten, dan membaca masih terbata-bata.
                    </p>
                  </div>

                  <div className="bg-muted/50 dark:bg-muted/30 border dark:border-border p-3 rounded-2xl space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-foreground dark:text-white">Marhalah At-Tahsin</span>
                      <span className="bg-info/10 text-info dark:bg-info/10 dark:text-info font-mono font-bold px-2 py-0.5 rounded text-[10px]">60–74</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground leading-normal">
                      Sudah lancar membaca, namun masih terdapat beberapa kesalahan makhraj dan tajwid dasar yang dikenal tetapi belum konsisten diterapkan.
                    </p>
                  </div>

                  <div className="bg-muted/50 dark:bg-muted/30 border dark:border-border p-3 rounded-2xl space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-foreground dark:text-white">Marhalah At-Tartil</span>
                      <span className="bg-info/10 text-info dark:bg-info/10 dark:text-info font-mono font-bold px-2 py-0.5 rounded text-[10px]">75–89</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground leading-normal">
                      Makhraj sudah baik, tajwid dasar sudah diterapkan, kesalahan bersifat ringan (khafiyyah), dan gaya membaca sudah cukup tartil.
                    </p>
                  </div>

                  <div className="bg-muted/50 dark:bg-muted/30 border dark:border-border p-3 rounded-2xl space-y-1.5">
                    <div className="flex justify-between items-center">
                      <span className="font-extrabold text-foreground dark:text-white">Marhalah Al-Itqan</span>
                      <span className="bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary font-mono font-bold px-2 py-0.5 rounded text-[10px]">90–100</span>
                    </div>
                    <p className="text-[10px] text-muted-foreground dark:text-muted-foreground leading-normal">
                      Bacaan sangat baik, kesalahan sangat minim (nyaris tidak ada), mampu menjadi contoh bacaan, dan siap mendampingi Al-Qur'an keluarga.
                    </p>
                  </div>
                </div>
              </section>

              {/* Syarat Minimal Kompetensi (Gate Criteria) - IMPORTANT */}
              <section className="bg-warning/5 dark:bg-warning/10 border border-warning/25 rounded-2xl p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-amber-800 dark:text-warning font-extrabold">
                  <Zap size={16} />
                  <h4 className="text-xs uppercase tracking-wider">Syarat Kompetensi Khusus (Gate Criteria)</h4>
                </div>
                <div className="space-y-2 text-[11px] text-foreground dark:text-muted-foreground leading-relaxed">
                  <p>
                    Sebagai standar mutu bimbingan Al-Qur'an PPAK, penempatan marhalah **tidak hanya didasarkan pada skor nilai rata-rata saja**, melainkan wajib memenuhi batas kompetensi khusus (gate criteria):
                  </p>
                  <ul className="list-disc pl-4 space-y-1">
                    <li>
                      <strong>Batas Bebas Kesalahan Jali (Syarat At-Tartil)</strong>: Peserta **tidak diperbolehkan** masuk ke Marhalah At-Tartil apabila masih melakukan kesalahan jali pada huruf-huruf inti (misal: tertukar antara <strong>س - ص</strong>, <strong>ت - ط</strong>, <strong>ذ - ز - ظ</strong>, <strong>ح - ه</strong>, <strong>ع - ء</strong>, <strong>ق - ك</strong>), meskipun skor akhir yang dihitung di atas 75.
                    </li>
                    <li>
                      <strong>Konsistensi Hukum Tajwid (Syarat Al-Itqan)</strong>: Peserta **tidak diperbolehkan** masuk ke Marhalah Al-Itqan apabila belum mampu menjelaskan dasar hukum tajwid dan menerapkannya secara konsisten dalam seluruh bacaan, meskipun skor akumulasinya di atas 90.
                    </li>
                  </ul>
                </div>
              </section>

              {/* Ketentuan Kesalahan */}
              <section className="space-y-2">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">E. KETENTUAN KESALAHAN BACAAN</h4>
                <ul className="list-disc pl-4 space-y-1">
                  <li>
                    <strong>Kesalahan Jali (Fatal)</strong>: Kesalahan yang mengubah struktur huruf, harakat, atau makna ayat. Jika terjadi secara berulang, otomatis menahan posisi peserta pada marhalah At-Ta'sis atau At-Tahsin.
                  </li>
                  <li>
                    <strong>Kesalahan Khafiyyah (Ringan)</strong>: Ketidaksempurnaan tebal/tipis (tafkhim/tarqiq), panjang mad kurang konsisten, atau dengung ghunnah kurang sempurna. Ini menjadi fokus pembinaan di kelas At-Tahsin dan At-Tartil.
                  </li>
                </ul>
              </section>

              {/* Materi Placement Test */}
              <section className="space-y-2">
                <h4 className="font-extrabold text-xs text-foreground dark:text-white border-l-4 border-primary pl-2">F. MATERI PLACEMENT TEST (ALUR UJI DIAGNOSTIK)</h4>
                <p>
                  Materi uji dirancang bertingkat untuk menilai kemampuan awal peserta secara cepat (5–10 menit):
                </p>
                <div className="space-y-2.5 pl-2">
                  <div className="border-l-2 border-border dark:border-border pl-3">
                    <span className="font-bold text-foreground dark:text-white block text-[11px]">Tingkat 1: Huruf &amp; Harakat Tunggal/Sambung</span>
                    <span className="block text-[10px] text-muted-foreground dark:text-muted-foreground">Membaca huruf acak dengan harakat dasar (Fathah, Kasrah, Dhommah) dan bentuk sambungnya. Jika tidak lancar, langsung ditempatkan di <strong>Marhalah At-Ta'sis</strong>.</span>
                  </div>
                  <div className="border-l-2 border-border dark:border-border pl-3">
                    <span className="font-bold text-foreground dark:text-white block text-[11px]">Tingkat 2: Ketukan Mad Asli (Thabi'i) &amp; Tanwin</span>
                    <span className="block text-[10px] text-muted-foreground dark:text-muted-foreground">Membaca kata/kalimat pendek dengan Mad 2 harakat dan Tanwin. Menguji kepekaan panjang/pendek dasar.</span>
                  </div>
                  <div className="border-l-2 border-border dark:border-border pl-3">
                    <span className="font-bold text-foreground dark:text-white block text-[11px]">Tingkat 3: Surat Pendek Pilihan (Juz 30)</span>
                    <span className="block text-[10px] text-muted-foreground dark:text-muted-foreground">Membaca surat pilihan (misal: <strong>QS. Al-Ghasyiyah, QS. Al-A'la, atau QS. Ad-Dhuha</strong>) untuk memverifikasi makhraj huruf inti yang sering tertukar (س-ص, ع-ء, dll.).</span>
                  </div>
                  <div className="border-l-2 border-border dark:border-border pl-3">
                    <span className="font-bold text-foreground dark:text-white block text-[11px]">Tingkat 4: Ayat Al-Qur'an Pilihan (Juz 1–29)</span>
                    <span className="block text-[10px] text-muted-foreground dark:text-muted-foreground">Membaca beberapa baris ayat acak untuk menguji penerapan hukum tajwid (Ghunnah, Qalqalah, Mad Arid, dll.) secara refleks/konsisten serta ketepatan Waqaf-Ibtida'.</span>
                  </div>
                  <div className="border-l-2 border-border dark:border-border pl-3">
                    <span className="font-bold text-foreground dark:text-white block text-[11px]">Tingkat 5: Tanya Jawab Teori Tajwid Dasar</span>
                    <span className="block text-[10px] text-muted-foreground dark:text-muted-foreground">Pertanyaan lisan acak mengenai hukum bacaan yang baru saja dibaca. Wajib dijawab dengan benar untuk penempatan <strong>Marhalah Al-Itqan</strong>.</span>
                  </div>
                </div>
              </section>

            </div>

            <div className="flex justify-end pt-4 border-t dark:border-border">
              <button 
                onClick={() => setShowPedomanModal(false)}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-6 py-2.5 rounded-xl transition-all active:scale-95 text-xs shadow-md shadow-primary/10"
              >
                Tutup Pedoman
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- 5. GURU ABSEN HALAQAH VIEW --- */}
      {currentTab === 'guruAbsen' && (
        <div className="space-y-6 max-w-3xl mx-auto">
          <div className="bg-gradient-to-br from-emerald-700 to-teal-800 text-white rounded-3xl p-6 shadow-xl flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-extrabold">📋 Absensi Halaqah PPAK</h2>
              <p className="text-sm text-emerald-100 mt-1">
                Selamat datang, <strong>{displayName}</strong>. Catat kehadiran anggota halaqah di bawah ini.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyAbsenLink}
                className="bg-primary/30 hover:bg-primary/90 text-white text-xs font-extrabold px-3.5 py-2 rounded-xl border border-white/30 backdrop-blur-md transition-all active:scale-95 shadow-sm flex items-center gap-1.5 cursor-pointer"
                title="Salin Link Presensi Pengajar untuk dibagikan ke WhatsApp"
              >
                <Share2 size={14} /> Salin Link Absen
              </button>
              {isSystemAdmin && allAvailableGroups.length > 0 && (
                <button
                  type="button"
                  onClick={() => setGuruAbsenShowAll(prev => !prev)}
                  className="bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold px-4 py-2 rounded-xl border border-white/20 backdrop-blur-md transition-all active:scale-95 shadow-sm cursor-pointer"
                >
                  {guruAbsenShowAll ? "👁️ Tampilkan Kelompok Saya" : `🌐 Lihat Semua Kelompok (${allAvailableGroups.length})`}
                </button>
              )}
            </div>
          </div>

          {/* Banner Info Admin */}
          {isSystemAdmin && guruAbsenShowAll && allAvailableGroups.length > 0 && (
            <div className="bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 rounded-2xl px-5 py-3 text-xs text-primary dark:text-primary font-bold flex items-center justify-between gap-2">
              <span>ℹ️ Menampilkan seluruh kelompok halaqah PPAK yang tersedia ({allAvailableGroups.length} Kelompok).</span>
            </div>
          )}

          {/* Quick Date Switcher Bar */}
          {(() => {
            const todayStr = new Date().toISOString().split('T')[0];
            const yesterdayStr = new Date(Date.now() - 86400000).toISOString().split('T')[0];
            const isToday = guruAbsenTanggal === todayStr;
            const isYesterday = guruAbsenTanggal === yesterdayStr;

            return (
              <div className="bg-white dark:bg-card border dark:border-border rounded-2xl p-4 shadow-sm space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted-foreground dark:text-muted-foreground">Pilih Tanggal:</span>
                    <button
                      type="button"
                      onClick={() => setGuruAbsenTanggal(todayStr)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        isToday 
                          ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20' 
                          : 'bg-muted/60 dark:bg-muted text-foreground dark:text-foreground hover:bg-muted'
                      }`}
                    >
                      📅 Hari Ini ({todayStr})
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuruAbsenTanggal(yesterdayStr)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                        isYesterday 
                          ? 'bg-warning text-warning-foreground shadow-md shadow-warning/20' 
                          : 'bg-muted/60 dark:bg-muted text-foreground dark:text-foreground hover:bg-muted'
                      }`}
                    >
                      📅 Kemarin ({yesterdayStr})
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="date"
                      value={guruAbsenTanggal}
                      onChange={e => setGuruAbsenTanggal(e.target.value)}
                      className="text-xs border dark:border-border bg-muted/50 dark:bg-background px-3 py-1.5 rounded-xl font-bold"
                    />
                    <select
                      value={guruAbsenSesi}
                      onChange={e => setGuruAbsenSesi(e.target.value)}
                      className="text-xs border dark:border-border bg-muted/50 dark:bg-background px-3 py-1.5 rounded-xl font-bold"
                    >
                      <option>Pagi</option>
                      <option>Siang</option>
                      <option>Sore</option>
                      <option>Malam</option>
                    </select>
                  </div>
                </div>

                <div className={`text-xs px-3.5 py-2 rounded-xl flex items-center justify-between gap-2 ${
                  isToday 
                    ? 'bg-primary/10 dark:bg-primary/10 text-primary dark:text-primary border border-primary/30 dark:border-primary/40'
                    : 'bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning border border-warning/30 dark:border-warning/40'
                }`}>
                  <span>
                    {isToday ? (
                      <>ℹ️ Anda sedang melihat form absensi <strong>Hari Ini ({todayStr})</strong>. Data sesi kemarin aman tersimpan di database.</>
                    ) : (
                      <>🗓️ Anda sedang melihat / mengedit form absensi tanggal lampau: <strong>{guruAbsenTanggal} (Sesi {guruAbsenSesi})</strong>.</>
                    )}
                  </span>
                  {!isToday && (
                    <button
                      type="button"
                      onClick={() => setGuruAbsenTanggal(todayStr)}
                      className="text-[11px] font-black underline hover:text-amber-800/80 dark:hover:text-amber-200 cursor-pointer shrink-0"
                    >
                      Kembali ke Hari Ini
                    </button>
                  )}
                </div>
              </div>
            );
          })()}

          {(() => {
            // Admin: tampilkan semua atau hanya miliknya. Guru biasa: HANYA halaqah miliknya, tidak boleh lihat kelompok lain.
            const groupsToShow = isSystemAdmin
              ? (guruAbsenShowAll ? allAvailableGroups : (guruHalaqahGroups.length > 0 ? guruHalaqahGroups : allAvailableGroups))
              : guruHalaqahGroups;

            return groupsToShow.length === 0 ? (
            <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-10 text-center space-y-4 shadow-sm">
              <div className="text-5xl">🕌</div>
              <h3 className="font-extrabold text-foreground dark:text-white text-lg">Belum Ada Kelompok Halaqah PPAK</h3>
              <p className="text-sm text-muted-foreground dark:text-muted-foreground max-w-md mx-auto leading-relaxed">
                Kelompok halaqah PPAK belum dibentuk atau nama Anda (<strong>{displayName}</strong>) belum terdaftar di kelompok halaqah.
              </p>
              {isSystemAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    switchTab('admin');
                    setAdminSubTab('halaqah');
                  }}
                  className="inline-flex items-center gap-2 bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-5 py-2.5 rounded-xl text-xs transition-all shadow-md active:scale-95"
                >
                  <Plus size={16} /> Buat / Atur Kelompok Halaqah PPAK
                </button>
              )}
            </div>
          ) : (
            groupsToShow.map(group => {
              const activeTeacher = selectedGuruPerGroup[group.id] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
              const sessionKey = `${group.id}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;
              const activeDraft = guruAbsenDrafts[sessionKey] || {};
              const savedLog = absensiLogs.find(l => 
                l.tanggal === guruAbsenTanggal && 
                l.sesi === guruAbsenSesi && 
                l.halaqah === group.nama && 
                (l.guru === activeTeacher || isSameTeacher(l.guru, activeTeacher))
              ) || absensiLogs.find(l => 
                l.tanggal === guruAbsenTanggal && 
                l.sesi === guruAbsenSesi && 
                l.halaqah === group.nama
              );

              // Cari sesi terakhir yang tersimpan untuk kelompok ini
              const lastLogForGroup = absensiLogs
                .filter(l => l.halaqah === group.nama)
                .sort((a, b) => (b.tanggal + (b.waktu || '')).localeCompare(a.tanggal + (a.waktu || '')))[0];

              const anggota = group.pesertaIds.map(pId => pesertaList.find(p => p.id === pId)).filter(Boolean) as typeof pesertaList;
              const sudahDiisi = group.pesertaIds.filter(pId => {
                const raw = activeDraft[pId] !== undefined ? activeDraft[pId] : (savedLog ? savedLog.detail?.[pId] : null);
                return raw && raw !== 'none';
              }).length;
              const belumDiisi = group.pesertaIds.length - sudahDiisi;

              return (
                <div key={group.id} className="bg-white dark:bg-card border dark:border-border rounded-3xl shadow-sm overflow-hidden">
                  {/* Group Header */}
                  <div className="bg-primary/10 dark:bg-primary/10 border-b dark:border-border px-6 py-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <span className="text-[10px] font-bold uppercase text-primary dark:text-primary bg-primary/10 dark:bg-primary/10 px-2 py-0.5 rounded border border-primary/30 dark:border-primary/30">
                          {group.marhalah || 'At-Tahsin'}
                        </span>
                        <h3 className="font-extrabold text-primary dark:text-primary text-lg mt-1">{group.nama}</h3>
                        <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-0.5">
                          Total Anggota: <strong>{group.pesertaIds.length} Santri / Peserta</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="bg-white dark:bg-muted text-primary dark:text-primary text-xs font-extrabold px-3 py-1.5 rounded-xl border dark:border-border shadow-xs">
                          Sudah Diisi: {sudahDiisi}
                        </span>
                        <span className="bg-white dark:bg-muted text-muted-foreground dark:text-muted-foreground text-xs font-extrabold px-3 py-1.5 rounded-xl border dark:border-border shadow-xs">
                          Belum: {belumDiisi}
                        </span>
                      </div>
                    </div>

                    {group.gurus && group.gurus.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        <span className="text-[11px] font-bold text-muted-foreground dark:text-muted-foreground">Pengajar:</span>
                        {group.gurus.map((g, gIdx) => (
                          <span key={gIdx} className="bg-primary/10 text-emerald-800 dark:bg-primary/10 dark:text-primary text-[11px] font-bold px-2.5 py-0.5 rounded-lg border border-primary/30 dark:border-primary/30">
                            👤 {g}
                          </span>
                        ))}
                      </div>
                    )}

                    {/* Info Sesi Terakhir Tercatat */}
                    {lastLogForGroup && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-primary/30 dark:border-primary/30 text-[11px]">
                        <span className="text-primary dark:text-primary font-semibold flex items-center gap-1">
                          🕒 Absensi Terakhir: <strong>{lastLogForGroup.tanggal}</strong> (Sesi {lastLogForGroup.sesi}) oleh {lastLogForGroup.guru} — <em>{Object.values(lastLogForGroup.detail || {}).filter(s => s === 'hadir').length} Hadir</em>
                        </span>
                        {lastLogForGroup.tanggal !== guruAbsenTanggal && (
                          <button
                            type="button"
                            onClick={() => {
                              setGuruAbsenTanggal(lastLogForGroup.tanggal);
                              setGuruAbsenSesi(lastLogForGroup.sesi);
                            }}
                            className="text-[10px] font-extrabold text-primary dark:text-primary underline hover:text-primary/80 cursor-pointer"
                          >
                            Buka Sesi {lastLogForGroup.tanggal} →
                          </button>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Sesi, Tanggal & Quick Fill Buttons */}
                  <div className="px-6 py-4 border-b dark:border-border flex flex-wrap items-end justify-between gap-4">
                    <div className="flex flex-wrap gap-4 items-end">
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-muted-foreground dark:text-muted-foreground">Tanggal Sesi</label>
                        <input
                          type="date"
                          value={guruAbsenTanggal}
                          onChange={e => setGuruAbsenTanggal(e.target.value)}
                          className="text-sm border dark:border-border bg-muted/50 dark:bg-background px-3 py-2 rounded-xl font-bold"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-bold text-muted-foreground dark:text-muted-foreground">Sesi</label>
                        <select
                          value={guruAbsenSesi}
                          onChange={e => setGuruAbsenSesi(e.target.value)}
                          className="text-sm border dark:border-border bg-muted/50 dark:bg-background px-3 py-2 rounded-xl font-bold"
                        >
                          <option>Pagi</option>
                          <option>Siang</option>
                          <option>Sore</option>
                          <option>Malam</option>
                        </select>
                      </div>
                      {group.gurus && group.gurus.length > 1 && (
                        <div className="space-y-1">
                          <label className="text-xs font-bold text-amber-800 dark:text-warning">Pengajar Sesi Ini</label>
                          <select
                            value={selectedGuruPerGroup[group.id] || (group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName)) || group.gurus[0] || '')}
                            onChange={(e) => setSelectedGuruPerGroup(prev => ({ ...prev, [group.id]: e.target.value }))}
                            className="text-sm border border-warning/30 dark:border-warning/60 bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-amber-200 px-3 py-2 rounded-xl font-bold cursor-pointer"
                          >
                            {group.gurus.map((g, gIdx) => (
                              <option key={gIdx} value={g}>👤 {g}</option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Quick Fill Buttons */}
                    {(() => {
                      const activeTeacher = selectedGuruPerGroup[group.id] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
                      const sessionKey = `${group.id}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;
                      return (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setGuruAbsenDrafts(prev => {
                                const nextGroup = { ...(prev[sessionKey] || {}) };
                                group.pesertaIds.forEach(pId => { nextGroup[pId] = 'hadir'; });
                                return { ...prev, [sessionKey]: nextGroup };
                              });
                            }}
                            className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-3.5 py-1.5 rounded-xl text-xs transition-all active:scale-95 shadow-md shadow-primary/20 flex items-center gap-1.5 cursor-pointer"
                            title="Tandai Semua Santri di Kelompok Ini Sebagai Hadir"
                          >
                            ⚡ Set Semua Hadir
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setGuruAbsenDrafts(prev => {
                                const nextGroup = { ...(prev[sessionKey] || {}) };
                                group.pesertaIds.forEach(pId => { nextGroup[pId] = 'alfa'; });
                                return { ...prev, [sessionKey]: nextGroup };
                              });
                            }}
                            className="bg-muted hover:bg-slate-300 text-foreground dark:bg-muted dark:text-foreground font-bold px-3 py-1.5 rounded-xl text-xs transition-all active:scale-95 border dark:border-border flex items-center gap-1 cursor-pointer"
                            title="Tandai Semua Santri di Kelompok Ini Sebagai Alfa"
                          >
                            ⚡ Set Semua Alfa
                          </button>
                        </div>
                      );
                    })()}
                  </div>

                  {/* Daftar Peserta */}
                  <div className="divide-y dark:divide-border">
                    {(() => {
                      const activeTeacher = selectedGuruPerGroup[group.id] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
                      const sessionKey = `${group.id}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;
                      const activeDraft = guruAbsenDrafts[sessionKey] || {};
                      
                      // Cari log sesi yang disimpan khusus oleh guru yang sedang dipilih atau kelompok tersebut
                      const savedLog = absensiLogs.find(l => 
                        l.tanggal === guruAbsenTanggal && 
                        l.sesi === guruAbsenSesi && 
                        l.halaqah === group.nama && 
                        (l.guru === activeTeacher || isSameTeacher(l.guru, activeTeacher))
                      ) || absensiLogs.find(l => 
                        l.tanggal === guruAbsenTanggal && 
                        l.sesi === guruAbsenSesi && 
                        l.halaqah === group.nama
                      );
                      
                      if (anggota.length === 0) {
                        return <p className="p-6 text-center text-sm text-muted-foreground">Belum ada anggota di kelompok ini.</p>;
                      }

                      return (
                        <>
                          {/* Status Tersimpan Ringkas Jika Sesi Ini Sudah Pernah Disimpan */}
                          {savedLog && (
                            <div className="px-6 pt-3 pb-1">
                              <div className={`rounded-xl px-3.5 py-2 text-xs flex items-center justify-between gap-2 shadow-xs ${
                                isSameTeacher(savedLog.guru, activeTeacher)
                                  ? 'bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/40 text-primary dark:text-primary'
                                  : 'bg-info/10 dark:bg-info/10 border border-info/30 dark:border-info/40 text-info dark:text-info'
                              }`}>
                                <span>
                                  {isSameTeacher(savedLog.guru, activeTeacher) ? (
                                    <>✓ Sesi ini telah diampu &amp; tersimpan oleh <strong>{savedLog.guru}</strong> (pukul {savedLog.waktu}).</>
                                  ) : (
                                    <>ℹ️ Sesi ini diampu &amp; tersimpan oleh rekan pengajar: <strong>{savedLog.guru}</strong> (pukul {savedLog.waktu}). Anda ({activeTeacher}) sedang off/jadwal bergilir.</>
                                  )}
                                </span>
                                <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded shrink-0 ${
                                  isSameTeacher(savedLog.guru, activeTeacher)
                                    ? 'bg-primary/10 dark:bg-primary/15 text-primary dark:text-emerald-100'
                                    : 'bg-info/10 dark:bg-info/15 text-info dark:text-blue-100'
                                }`}>
                                  {isSameTeacher(savedLog.guru, activeTeacher) ? 'Tersimpan' : `Jadwal ${savedLog.guru}`}
                                </span>
                              </div>
                            </div>
                          )}

                          {/* Baris Santri */}
                          {anggota.map(p => {
                            const rawStatus = activeDraft[p.id] !== undefined
                              ? activeDraft[p.id]
                              : (savedLog ? savedLog.detail?.[p.id] : null);
                            const status = rawStatus === 'none' ? null : rawStatus;

                            return (
                              <div key={p.id} className="px-6 py-3 flex items-center justify-between gap-4">
                                <div>
                                  <p className="font-extrabold text-sm text-foreground dark:text-white">{p.nama}</p>
                                  <p className="text-[10px] text-muted-foreground font-mono">{p.id}</p>
                                </div>
                                <div className="flex gap-1.5 items-center">
                                  {(['hadir', 'izin', 'alfa'] as const).map(s => (
                                    <button
                                      key={s}
                                      type="button"
                                      onClick={() => setGuruAbsenDrafts(prev => ({
                                        ...prev,
                                        [sessionKey]: {
                                          ...(prev[sessionKey] || {}),
                                          [p.id]: s
                                        }
                                      }))}
                                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${
                                        status === s
                                          ? s === 'hadir' ? 'bg-primary text-primary-foreground shadow-md shadow-primary/30 ring-2 ring-primary'
                                            : s === 'izin' ? 'bg-warning text-warning-foreground shadow-md shadow-warning/30 ring-2 ring-warning'
                                            : 'bg-destructive text-white shadow-md shadow-destructive/30 ring-2 ring-destructive'
                                          : 'bg-muted/60 dark:bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted/80'
                                      }`}
                                    >
                                      {s === 'hadir' ? '✓ Hadir' : s === 'izin' ? '~ Izin' : '✗ Alfa'}
                                    </button>
                                  ))}
                                  {status && (
                                    <button
                                      type="button"
                                      onClick={() => setGuruAbsenDrafts(prev => ({
                                        ...prev,
                                        [sessionKey]: {
                                          ...(prev[sessionKey] || {}),
                                          [p.id]: 'none'
                                        }
                                      }))}
                                      title="Batalkan / Kosongkan status absen santri ini"
                                      className="w-6 h-6 flex items-center justify-center rounded-full bg-muted hover:bg-slate-300 dark:bg-muted dark:hover:bg-slate-600 text-muted-foreground dark:text-foreground text-xs font-black transition-all cursor-pointer"
                                    >
                                      ×
                                    </button>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </>
                      );
                    })()}
                  </div>

                  {/* Tombol Simpan */}
                  <div className="px-6 py-4 border-t dark:border-border flex flex-col sm:flex-row items-center justify-between gap-4">
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground font-medium">
                      💡 <strong>Petunjuk:</strong> Klik <strong>⚡ Set Semua Hadir</strong> di atas untuk pengisian cepat, atau pilih status tiap santri lalu klik <strong>Simpan Absensi</strong>.
                    </p>
                    <div className="flex gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          const activeTeacher = selectedGuruPerGroup[group.id] || (group.gurus && group.gurus.find(g => Boolean(g) && isSameTeacher(g, displayName))) || group.gurus?.[0] || displayName || 'Pengajar PPAK';
                          const sessionKey = `${group.id}_${activeTeacher}_${guruAbsenTanggal}_${guruAbsenSesi}`;
                          setGuruAbsenDrafts(prev => {
                            const next = { ...prev };
                            delete next[sessionKey];
                            return next;
                          });
                        }}
                        className="bg-muted/60 hover:bg-muted dark:bg-muted dark:hover:bg-muted/80 text-muted-foreground dark:text-foreground font-bold px-4 py-2.5 rounded-xl text-xs transition-all active:scale-95"
                      >
                        ✕ Reset Form
                      </button>
                      <button
                        onClick={() => handleSaveGuruAbsen(group.id)}
                        disabled={isSavingAbsen}
                        className="bg-primary hover:bg-primary/90 disabled:opacity-60 text-primary-foreground font-extrabold px-6 py-2.5 rounded-xl text-xs transition-all active:scale-95 shadow flex items-center gap-2 cursor-pointer"
                      >
                        {isSavingAbsen ? '⏳ Menyimpan...' : <><Save size={14} /> Simpan Absensi Sesi Ini</>}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          );
          })()}
        </div>
      )}

      {/* --- QUICK AUDIO UPLOAD MODAL FOR REGISTERED PARTICIPANTS --- */}
      {showQuickAudioModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 max-w-lg w-full shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 dark:text-warning block">Khusus Peserta Terdaftar</span>
                <h3 className="text-lg font-extrabold text-foreground dark:text-white">🎙️ Kirim Rekaman Audio Placement Test</h3>
              </div>
              <button 
                onClick={() => setShowQuickAudioModal(false)}
                className="text-muted-foreground hover:text-muted-foreground dark:hover:text-white text-xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-foreground dark:text-foreground">
                  1. Masukkan ID Registrasi / Nama Lengkap / No. WA Anda: <span className="text-destructive dark:text-red-300">*</span>
                </label>
                <input 
                  type="text" 
                  value={quickAudioId}
                  onChange={e => setQuickAudioId(e.target.value)}
                  placeholder="Contoh: PPAK-2026-001 atau Nama Anda"
                  className="w-full text-xs border dark:border-border bg-muted/50 dark:bg-background p-3 rounded-xl focus:ring-primary font-semibold"
                />
                <p className="text-[10px] text-muted-foreground">
                  Audio akan otomatis terhubung ke data pendaftaran Anda tanpa perlu mengisi ulang data formulir.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-xs font-extrabold text-foreground dark:text-foreground">
                  2. Rekam Suara atau Unggah File Audio ({settings.suratTest || "QS. Al-Fatihah & QS. Ad-Dhuha"}):
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button 
                    type="button" 
                    disabled={isUploadingAudio}
                    onClick={isRecording ? stopRecording : startRecording}
                    className={`w-full font-bold py-2.5 px-3 rounded-xl text-xs transition-all flex items-center justify-center gap-2 disabled:opacity-60 ${
                      isRecording ? 'bg-destructive text-white animate-pulse' : 'bg-primary text-primary-foreground hover:bg-primary/90'
                    }`}
                  >
                    {isUploadingAudio ? '⏫ Mengunggah...' : isRecording ? `⏹️ Stop (${recordingTime}s)` : '🔴 Rekam Suara Langsung'}
                  </button>

                  <label className={`w-full bg-muted/60 dark:bg-muted hover:bg-muted text-foreground dark:text-foreground font-bold py-2.5 px-3 rounded-xl text-xs transition-all text-center cursor-pointer block ${isUploadingAudio ? 'opacity-60 pointer-events-none' : ''}`}>
                    📁 Upload File Audio
                    <input 
                      type="file" 
                      accept="audio/*"
                      onChange={async e => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        if (file.size > 15 * 1024 * 1024) {
                          toast({ title: 'File Terlalu Besar', description: 'Maksimal 15 MB.', variant: 'destructive' });
                          return;
                        }
                        setIsUploadingAudio(true);
                        toast({ title: '⏫ Mengunggah file audio...', description: 'Mohon tunggu sebentar.' });
                        try {
                          const cloudUrl = await uploadAudioToSupabase(file, `quick_file_${Date.now()}`);
                          setQuickAudioUrl(cloudUrl);
                          toast({ title: '✓ File Siap', description: 'Audio berhasil diunggah ke server.' });
                        } catch (err) {
                          toast({ title: 'Gagal Unggah', description: 'Periksa koneksi dan coba lagi.', variant: 'destructive' });
                        } finally {
                          setIsUploadingAudio(false);
                        }
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              {(quickAudioUrl || audioUrl) && (
                <div className="bg-primary/10 dark:bg-primary/10 p-3 rounded-xl border border-primary/30 dark:border-primary space-y-2">
                  <span className="text-xs font-bold text-primary dark:text-primary block">✓ Audio Rekaman Siap Disimpan:</span>
                  <audio controls src={formatAudioUrl(quickAudioUrl || audioUrl)} className="w-full h-10" />
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t dark:border-border">
              <button 
                type="button"
                disabled={isUploadingAudio || isRecording}
                onClick={handleSaveQuickAudio}
                className="flex-1 bg-primary hover:bg-primary/90 disabled:opacity-60 text-primary-foreground font-extrabold py-3 rounded-xl text-xs shadow-lg transition-all active:scale-95"
              >
                {isUploadingAudio ? '⏫ Mengunggah...' : '💾 SIMPAN & KIRIM REKAMAN SAYA'}
              </button>
              <button 
                type="button"
                onClick={() => setShowQuickAudioModal(false)}
                className="bg-muted/60 dark:bg-muted hover:bg-muted text-muted-foreground dark:text-foreground font-bold py-3 px-4 rounded-xl text-xs"
              >
                Batal
              </button>
            </div>
          </div>
        </div>
      )}

      {/* --- HALAQAH GROUP CREATION & EDITING MODAL (3-STEP WORKFLOW) --- */}
      {showHalaqahModal && (
        <div className="fixed inset-0 bg-slate-900/70 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-card border dark:border-border rounded-3xl p-6 md:p-8 max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl space-y-6">
            <div className="flex justify-between items-center border-b pb-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-primary dark:text-primary block">Manajemen Kelompok PPAK</span>
                <h3 className="text-lg font-black text-foreground dark:text-white">
                  🕌 {editingGroupId ? 'Edit Kelompok Halaqah' : 'Buat Kelompok Halaqah Baru'}
                </h3>
              </div>
              <button 
                onClick={() => setShowHalaqahModal(false)}
                className="text-muted-foreground hover:text-muted-foreground dark:hover:text-white text-xl font-bold p-1"
              >
                ✕
              </button>
            </div>

            <div className="space-y-6">
              {/* STEP 1: INFORMASI KELOMPOK */}
              <div className="space-y-3 bg-muted/50 dark:bg-muted/30 p-4 rounded-2xl border dark:border-border">
                <h4 className="text-xs font-black uppercase text-primary dark:text-primary tracking-wider">
                  LANGKAH 1: NAMA &amp; MARHALAH KELOMPOK
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Nama Kelompok Halaqah: <span className="text-destructive dark:text-red-300">*</span>
                    </label>
                    <input 
                      type="text" 
                      value={groupNama}
                      onChange={e => setGroupNama(e.target.value)}
                      placeholder="Contoh: Halaqah PPAK-IC-1"
                      className="w-full text-xs border dark:border-border bg-white dark:bg-background p-2.5 rounded-xl font-extrabold focus:ring-primary"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-foreground dark:text-foreground block mb-1">
                      Tingkat / Marhalah:
                    </label>
                    <select
                      value={groupMarhalah}
                      onChange={e => setGroupMarhalah(e.target.value)}
                      className="w-full text-xs border dark:border-border bg-white dark:bg-background p-2.5 rounded-xl font-bold focus:ring-primary"
                    >
                      <option value="At-Ta'sis">At-Ta'sis (Fondasi)</option>
                      <option value="At-Tahsin">At-Tahsin</option>
                      <option value="At-Tartil">At-Tartil</option>
                      <option value="Al-Itqan">Al-Itqan</option>
                      <option value="Umum">Umum / Semua Marhalah</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* FILTER TOGGLE: HIDE ASSIGNED */}
              <div className="bg-primary/10 dark:bg-primary/10 p-3 rounded-xl border border-primary/30 dark:border-primary/40 flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer text-xs font-extrabold text-primary dark:text-primary">
                  <input 
                    type="checkbox"
                    checked={hideAssignedInModal}
                    onChange={e => setHideAssignedInModal(e.target.checked)}
                    className="rounded border-primary text-primary focus:ring-primary"
                  />
                  <span>🛡️ Sembunyikan Peserta &amp; Guru yang Sudah Memiliki Kelompok (Cegah Bentrok)</span>
                </label>
                <span className="text-[10px] text-muted-foreground font-semibold hidden sm:inline">
                  {hideAssignedInModal ? 'Mode Bersih Aktif' : 'Menampilkan Semua'}
                </span>
              </div>

              {/* STEP 2: PILIH GURU (MULTI-GURU SUPPORT) */}
              <div className="space-y-3 bg-warning/10 dark:bg-warning/10 p-4 rounded-2xl border border-warning/30 dark:border-warning/30">
                <div className="flex flex-wrap justify-between items-center gap-2">
                  <h4 className="text-xs font-black uppercase text-amber-800 dark:text-warning tracking-wider">
                    LANGKAH 2: PILIH GURU / PENGAJAR TAHFIZH (BISA &gt; 1 GURU)
                  </h4>
                  <div className="flex items-center gap-2">
                    {groupSelectedGurus.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setGroupSelectedGurus([])}
                        className="text-[10px] font-bold text-destructive dark:text-red-300 hover:underline"
                      >
                        ✕ Reset Pilihan ({groupSelectedGurus.length})
                      </button>
                    )}
                    <span className="text-[10px] font-extrabold bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-amber-200 px-2 py-0.5 rounded-full">
                      {groupSelectedGurus.length} Guru Dipilih
                    </span>
                  </div>
                </div>
                
                <p className="text-[10px] text-amber-800 dark:text-warning">
                  Centang hanya ustadz/ustadzah atau Wali Kelas yang Anda inginkan (tidak harus semua). Satu kelompok bisa diisi 1 atau lebih pengajar.
                </p>

                {/* DAFTAR GURU TERPILIH DENGAN TOMBOL HAPUS */}
                {groupSelectedGurus.length > 0 && (
                  <div className="bg-white/80 dark:bg-card/80 border dark:border-border p-2.5 rounded-xl space-y-1.5">
                    <span className="text-[10px] font-black uppercase text-muted-foreground dark:text-muted-foreground tracking-wider">
                      Guru Terpilih Saat Ini ({groupSelectedGurus.length}):
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {groupSelectedGurus.map((gName, idx) => {
                        const existsInStaff = (rawStaffList || []).some(s => (s.name || '').trim().toLowerCase() === gName.trim().toLowerCase());
                        return (
                          <span
                            key={idx}
                            className={`inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg font-bold shadow-sm ${
                              existsInStaff
                                ? 'bg-warning/10 text-amber-800 border border-warning/30 dark:bg-warning/10 dark:border-warning dark:text-amber-200'
                                : 'bg-destructive/10 text-destructive dark:text-red-300 border border-destructive/30 dark:bg-destructive/10 dark:border-destructive'
                            }`}
                          >
                            <span>👤 {gName}</span>
                            {!existsInStaff && (
                              <span className="text-[9px] bg-destructive/10 text-destructive dark:text-red-300 dark:bg-destructive/10 dark:text-red-200 px-1 rounded font-normal">
                                ⚠️ Nama Lama
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setGroupSelectedGurus(prev => prev.filter(g => g !== gName))}
                              className="ml-1 text-destructive dark:text-red-300 hover:text-destructive/80 dark:hover:text-destructive font-black cursor-pointer"
                              title="Hapus guru ini dari kelompok"
                            >
                              ✕
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Filter & Search Bar Guru */}
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex-1 min-w-[160px]">
                    <input
                      type="text"
                      placeholder="🔍 Cari guru / wali kelas..."
                      value={modalGuruSearch}
                      onChange={e => setModalGuruSearch(e.target.value)}
                      className="w-full text-xs border dark:border-border bg-white dark:bg-card px-3 py-1.5 rounded-xl"
                    />
                  </div>
                  <div className="flex gap-1 text-[10px] bg-muted dark:bg-muted p-0.5 rounded-xl">
                    <button
                      type="button"
                      onClick={() => setModalGuruSource('all')}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        modalGuruSource === 'all'
                          ? 'bg-warning text-warning-foreground shadow-sm'
                          : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Semua Guru & Wali Kelas
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalGuruSource('tahfizh')}
                      className={`px-2.5 py-1 rounded-lg font-bold transition-all ${
                        modalGuruSource === 'tahfizh'
                          ? 'bg-warning text-warning-foreground shadow-sm'
                          : 'text-muted-foreground dark:text-muted-foreground hover:text-foreground'
                      }`}
                    >
                      Guru Tahfizh Saja
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {(() => {
                    const baseList = modalGuruSource === 'tahfizh' ? guruTahfizhList : (rawStaffList || []);
                    const filtered = baseList.filter(st => {
                      const matchesSearch = !modalGuruSearch || st.name.toLowerCase().includes(modalGuruSearch.toLowerCase()) || ((st as any).position && (st as any).position.toLowerCase().includes(modalGuruSearch.toLowerCase()));
                      if (!matchesSearch) return false;
                      if (!hideAssignedInModal) return true;
                      const isAssignedOther = halaqahGroups.some(grp => grp.id !== editingGroupId && grp.gurus.includes(st.name));
                      const isCheckedInCurrent = groupSelectedGurus.includes(st.name);
                      return !isAssignedOther || isCheckedInCurrent;
                    });

                    return filtered.length === 0 ? (
                      <p className="col-span-2 text-center text-xs text-muted-foreground py-3">Tidak ada guru / wali kelas yang cocok dengan pencarian.</p>
                    ) : (
                      filtered.map((st, idx) => {
                        const assignedGroups = halaqahGroups.filter(grp => grp.id !== editingGroupId && grp.gurus.includes(st.name));
                        const isAssignedOther = assignedGroups.length > 0;
                        const isChecked = groupSelectedGurus.includes(st.name);

                        return (
                          <label 
                            key={idx} 
                            className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                              isAssignedOther
                                ? 'bg-muted dark:bg-muted/40 border-border dark:border-border opacity-60 cursor-not-allowed text-muted-foreground'
                                : isChecked 
                                  ? 'bg-warning/10 border-warning text-amber-800 dark:bg-warning/10 dark:border-warning dark:text-amber-200 font-bold shadow-sm' 
                                  : 'bg-white dark:bg-card border-border dark:border-border text-foreground dark:text-foreground hover:bg-muted/50'
                            }`}
                          >
                            <div className="flex items-center gap-2 truncate">
                              <input 
                                type="checkbox"
                                checked={isChecked}
                                disabled={isAssignedOther}
                                onChange={e => {
                                  if (isAssignedOther) return;
                                  if (e.target.checked) {
                                    setGroupSelectedGurus(prev => [...prev, st.name]);
                                  } else {
                                    setGroupSelectedGurus(prev => prev.filter(g => g !== st.name));
                                  }
                                }}
                                className="rounded border-warning text-amber-800 dark:text-warning focus:ring-warning disabled:opacity-40"
                              />
                              <span className="truncate font-bold">👤 {st.name}</span>
                            </div>
                            {isAssignedOther ? (
                              <span className="text-[9px] font-bold bg-muted dark:bg-muted text-muted-foreground dark:text-foreground px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
                                🔒 {assignedGroups.map(g => g.nama).join(', ')}
                              </span>
                            ) : (st as any).position ? (
                              <span className="text-[9px] font-medium text-muted-foreground truncate max-w-[100px] shrink-0">
                                {(st as any).position}
                              </span>
                            ) : null}
                          </label>
                        );
                      })
                    );
                  })()}
                </div>
              </div>

              {/* STEP 3: PILIH ANGGOTA SANTRI */}
              <div className="space-y-3 bg-primary/10 dark:bg-primary/10 p-4 rounded-2xl border border-primary/30 dark:border-primary/30">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <h4 className="text-xs font-black uppercase text-primary dark:text-primary tracking-wider">
                    LANGKAH 3: PILIH ANGGOTA SANTRI / PESERTA
                  </h4>
                  <div className="flex gap-2 items-center">
                    <span className="text-[10px] font-extrabold bg-primary/10 dark:bg-primary/10 text-primary dark:text-emerald-200 px-2 py-0.5 rounded-full">
                      {groupSelectedPesertaIds.length} Santri Dipilih
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const availableIds = pesertaList
                          .filter(p => {
                            const isAssignedOther = halaqahGroups.some(grp => grp.id !== editingGroupId && grp.pesertaIds.includes(p.id)) ||
                                                    (p.halaqah && p.halaqah !== '-' && p.halaqah !== groupNama);
                            return !isAssignedOther;
                          })
                          .map(p => p.id);
                        setGroupSelectedPesertaIds(availableIds);
                      }}
                      className="text-[10px] text-primary dark:text-primary font-bold hover:underline"
                    >
                      Pilih Semua Bebas
                    </button>
                    <button
                      type="button"
                      onClick={() => setGroupSelectedPesertaIds([])}
                      className="text-[10px] text-muted-foreground font-bold hover:underline"
                    >
                      Reset
                    </button>
                  </div>
                </div>

                {/* DIRECT FILTER INPUTS INSIDE STEP 3 MODAL */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder="Cari santri (nama / ID / anak / WA)..."
                    value={groupSearchQuery}
                    onChange={e => setGroupSearchQuery(e.target.value)}
                    className="w-full text-xs bg-white dark:bg-background border dark:border-border p-2 rounded-xl font-semibold"
                  />
                  <select
                    value={modalFilterGender}
                    onChange={e => setModalFilterGender(e.target.value)}
                    className="w-full text-xs font-bold bg-white dark:bg-background border dark:border-border p-2 rounded-xl focus:ring-primary"
                  >
                    <option value="">-- Semua Gender --</option>
                    <option value="Perempuan">Perempuan (Akhwat)</option>
                    <option value="Laki-laki">Laki-laki (Ikhwan)</option>
                  </select>
                  <select
                    value={modalFilterKemampuan}
                    onChange={e => setModalFilterKemampuan(e.target.value)}
                    className="w-full text-xs font-bold bg-white dark:bg-background border dark:border-border p-2 rounded-xl focus:ring-primary"
                  >
                    <option value="">-- Semua Kemampuan Al-Qur'an --</option>
                    {kemampuanOptions.map((opt, idx) => (
                      <option key={idx} value={opt}>{opt}</option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-between items-center text-xs px-1">
                  <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-bold text-muted-foreground dark:text-muted-foreground select-none">
                    <input
                      type="checkbox"
                      checked={hideAssignedInModal}
                      onChange={e => setHideAssignedInModal(e.target.checked)}
                      className="rounded text-primary focus:ring-primary"
                    />
                    <span>🔒 Sembunyikan santri yang sudah terdaftar di kelompok lain</span>
                  </label>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                  {(() => {
                    // Combine master pesertaList with any missing/phantom IDs currently selected in this group
                    const phantomSelected = groupSelectedPesertaIds
                      .filter(id => !pesertaList.some(p => p.id === id))
                      .map(id => ({
                        id,
                        nama: `⚠️ ${id} (ID Phantom / Tanpa Nama)`,
                        anak: 'Data Kosong',
                        jenjang: '-',
                        gender: 'Laki-laki',
                        tglLahir: '-',
                        wa: '-',
                        pekerjaan: '-',
                        alamat: '-',
                        kemampuan: '-',
                        komitmen: false,
                        kelas: '-',
                        halaqah: '-',
                        guru: '-'
                      }));

                    const combinedList = [...pesertaList, ...phantomSelected];

                    const listToShow = combinedList.filter(p => {
                      const matchSearch = (p.nama || '').toLowerCase().includes(groupSearchQuery.toLowerCase()) ||
                                          (p.id || '').toLowerCase().includes(groupSearchQuery.toLowerCase()) ||
                                          (p.anak || '').toLowerCase().includes(groupSearchQuery.toLowerCase()) ||
                                          (p.wa || '').includes(groupSearchQuery);
                      if (!matchSearch) return false;

                      if (modalFilterGender && !matchesGender(p.gender, modalFilterGender)) {
                        return false;
                      }

                      if (modalFilterKemampuan) {
                        const kem = (p.kemampuan || '').toLowerCase().trim();
                        if (kem !== modalFilterKemampuan.toLowerCase().trim()) return false;
                      }

                      if (hideAssignedInModal) {
                        const isAssignedOther = halaqahGroups.some(grp => grp.id !== editingGroupId && grp.pesertaIds.includes(p.id)) ||
                                                (p.halaqah && p.halaqah !== '-' && p.halaqah !== groupNama);
                        const isCheckedInCurrent = groupSelectedPesertaIds.includes(p.id);
                        return !isAssignedOther || isCheckedInCurrent;
                      }
                      return true;
                    });

                    if (listToShow.length === 0) {
                      return (
                        <div className="col-span-full p-4 text-center text-xs text-muted-foreground bg-white dark:bg-card rounded-xl border border-dashed border-border dark:border-border space-y-1.5">
                          <p className="font-extrabold text-amber-800 dark:text-warning flex items-center justify-center gap-1">⚠️ Tidak Ada Peserta Ditampilkan</p>
                          <p className="text-[11px] text-muted-foreground dark:text-muted-foreground leading-relaxed max-w-md mx-auto">
                            1. Jika <strong>Elsa Mulia</strong> baru mendaftar online di HP/browser lain, klik tombol <strong>🔄 Refresh Data</strong> di halaman utama PPAK untuk mengambil data pendaftaran terbarunya dari cloud.<br />
                            2. Jika Elsa Mulia sudah dimasukkan ke kelompok lain, <strong>hilangkan centang 'Sembunyikan santri yang sudah terdaftar di kelompok lain'</strong> di atas.
                          </p>
                        </div>
                      );
                    }

                    return listToShow.map((p, idx) => {
                      const assignedGroup = halaqahGroups.find(grp => grp.id !== editingGroupId && grp.pesertaIds.includes(p.id));
                      const isAssignedOther = !!assignedGroup || (p.halaqah && p.halaqah !== '-' && p.halaqah !== groupNama);
                      const groupNameLabel = assignedGroup ? assignedGroup.nama : (p.halaqah && p.halaqah !== '-' ? p.halaqah : '');
                      const isChecked = groupSelectedPesertaIds.includes(p.id);

                      return (
                        <label
                          key={idx}
                          className={`flex items-center justify-between p-2 rounded-xl border text-xs cursor-pointer transition-all ${
                            isAssignedOther
                              ? 'bg-muted dark:bg-muted/40 border-border dark:border-border opacity-60 cursor-not-allowed text-muted-foreground'
                              : isChecked
                                ? 'bg-primary/10 border-primary text-primary dark:bg-primary/10 dark:border-primary dark:text-emerald-200 font-bold shadow-sm'
                                : 'bg-white dark:bg-card border-border dark:border-border text-foreground dark:text-foreground hover:bg-muted/50'
                          }`}
                        >
                          <div className="flex items-center gap-2 truncate">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              disabled={isAssignedOther}
                              onChange={e => {
                                if (isAssignedOther) return;
                                if (e.target.checked) {
                                  setGroupSelectedPesertaIds(prev => [...prev, p.id]);
                                } else {
                                  setGroupSelectedPesertaIds(prev => prev.filter(id => id !== p.id));
                                }
                              }}
                              className="rounded border-primary text-primary focus:ring-primary disabled:opacity-40"
                            />
                            <div className="truncate">
                              <span className="block font-bold">{p.nama} ({p.anak})</span>
                              <span className="text-[9px] text-muted-foreground font-mono">{p.id} | {p.jenjang} | <strong className="text-primary dark:text-primary">{p.gender}</strong> | <span className="text-amber-800 dark:text-warning font-semibold">{p.kemampuan || 'Belum diisi'}</span></span>
                            </div>
                          </div>
                          {isAssignedOther && (
                            <span className="text-[9px] font-bold bg-muted dark:bg-muted text-muted-foreground dark:text-foreground px-1.5 py-0.5 rounded flex items-center gap-1 shrink-0">
                              🔒 {groupNameLabel || 'Sudah di Kelompok'}
                            </span>
                          )}
                        </label>
                      );
                    });
                  })()}
                </div>
              </div>

            </div>

            <div className="flex justify-end gap-3 pt-4 border-t dark:border-border">
              <button
                type="button"
                onClick={() => setShowHalaqahModal(false)}
                className="bg-muted/60 hover:bg-muted text-foreground font-bold px-4 py-2.5 rounded-xl transition-all text-xs"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={handleSaveHalaqahGroup}
                className="bg-primary hover:bg-primary/90 text-primary-foreground font-extrabold px-6 py-2.5 rounded-xl transition-all active:scale-95 text-xs shadow-md shadow-primary/20"
              >
                💾 SIMPAN KELOMPOK HALAQAH &amp; PENETAPAN ANGGOTA
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default PpakPage;
