import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useStudentData } from '@/hooks/useStudentData';
import { 
  fetchSpmbStudents,
  saveSpmbEvaluation,
  pushSpmbMilestoneToHijrah,
  plotSpmbStudentsToDatabase,
  SpmbStudent,
  getKriteriaByLembaga,
  calculateKelulusan,
  bersihkanCatatanAlamat,
  tandaiWaTerkirim,
  tandaiWaTerkirimBulk,
} from '@/services/spmbService';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { getSpmbAccess } from '@/lib/spmbAccess';
import {
  JENIS_SPMB_SURAT_KETERANGAN,
  ambilTtdSurat,
  buatSurat,
  listSurat,
} from '@/services/suratService';
import { KEPALA_LEMBAGA, type LembagaTtd } from '@/lib/spmbKepala';
import { masaPerbaikanAktif, statusEfektif } from '@/lib/spmbStatus';
import { buildPesanWaJadwalTes, buildPesanWaKelulusan, buildWaLink, formatNomorWa } from '@/lib/spmbWaMessage';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Users, 
  UserCheck, 
  Search, 
  RefreshCw, 
  CheckCircle2, 
  XCircle, 
  AlertCircle, 
  Award, 
  BookOpen, 
  GraduationCap, 
  FileSpreadsheet, 
  SlidersHorizontal,
  PenLine,
  ChevronRight,
  Sparkles,
  ShieldCheck,
  ClipboardList,
  Lock,
  MessageSquare,
  Download,
  Calculator,
  Heart,
  HelpCircle,
  Settings,
  ChevronDown,
  ChevronUp,
  Send,
  School,
  Building2,
  Calendar,
  FileCheck2,
  X,
  MapPin,
  Clock,
  Info,
  History,
} from 'lucide-react';
import { Popover, PopoverTrigger, PopoverContent } from '@/components/ui/popover';
import * as XLSX from 'xlsx';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import SpmbTestConfigModal from '@/components/spmb/SpmbTestConfigModal';
import SpmbTtdSuratModal from '@/components/spmb/SpmbTtdSuratModal';
import SpmbJadwalTab from '@/components/spmb/SpmbJadwalTab';
import { TKTA, isUnitTk, kelompokLembaga, lembagaKonfigurasi } from '@/lib/spmbLembaga';
import { 
  fetchSpmbTestConfig, 
  fetchSpmbTugasHafalan,
  getDefaultRubrikForLembaga, 
  maxBarisHafalan,
  saringButirDinilai,
  SpmbTestConfig, 
  SpmbTugasHafalan,
  RubrikItem,
  LembagaRubrikConfig,
  PointCriteria
} from '@/services/spmbTestConfigService';
import { downloadSpmbMathExamPdf } from '@/utils/spmbMathExamPdf';
import { downloadSpmbHafalanExamPdf } from '@/utils/spmbHafalanExamPdf';
import { downloadSpmbRubrikExamPdf, type ModeRubrikPdf } from '@/utils/spmbRubrikExamPdf';
import SyncHijrahModal from '@/components/SyncHijrahModal';
import { 
  getPertanyaanWawancara, 
  PEDOMAN_SKALA_UMUM, 
  PRINSIP_PENILAIAN_ADIL 
} from '@/services/spmbPanduanWawancara';

// ─── KOP surat SPMB ───────────────────────────────────────────────────────────
// SMP/SMA/MTA memakai KOP Pondok Pesantren; TK & SD memakai KOP Yayasan.
const KOP_LOGO_PONPES = '/logo/ikon-ict.png';
const KOP_LOGO_YAYASAN = '/logo/logo Yayasan.png';
const KOP_LOGO_LEMBAGA: Record<string, string> = {
  TKTA: '/logo/logo-tkta.png',
  SDITA: '/logo/logo-sdita.png',
  SMPITA: '/logo/logo-smpita.png',
  SMAITA: '/logo/logo-smaita.png',
  MTA: '/logo/logo-mta.png',
};
const HIJRAH_PAYMENT_URL = 'https://app.hijrah-attauhid.or.id';

/** Batas baris setor hafalan (SMP/SMA 10, MTA 15): ikut target_baris paket lembaga, fallback rujukan SPMB. */
const batasBarisHafalan = (config: SpmbTestConfig | null, lembaga: string) =>
  maxBarisHafalan(config?.hafalanQuestions?.[lembaga], lembaga);

/** Makna poin untuk kriteria bawaan yang belum pernah disimpan ke bank rubrik. */
const KRITERIA_PENILAIAN_STANDAR: Record<'anak' | 'ortu', PointCriteria> = {
  anak: {
    1: 'Sangat kurang / belum menguasai indikator',
    2: 'Kurang / perlu banyak arahan',
    3: 'Cukup / memenuhi standar dasar',
    4: 'Baik / konsisten dan mandiri',
    5: 'Sangat baik / istiqomah dan unggul',
  },
  ortu: {
    1: 'Sangat kurang / belum berkomitmen',
    2: 'Kurang / perlu dorongan intensif',
    3: 'Cukup / memenuhi standar',
    4: 'Baik / kooperatif dan mendukung',
    5: 'Sangat baik / komitmen tinggi dan istiqomah',
  },
};

// Muat gambar sebagai data URL agar bisa disisipkan ke PDF (jsPDF).
// `potong` = buang padding di tepi lalu perkecil: kedua logo kop jadi sama besar secara
// optik dan PDF tidak membengkak oleh bitmap resolusi penuh.
const loadImageAsDataUrl = (
  src: string,
  opts: { potong?: boolean; maksSisi?: number } = {},
): Promise<{ ratio: number; dataURL: string | null }> =>
  new Promise(resolve => {
    const selesai = (ratio: number, dataURL: string | null) => resolve({ ratio, dataURL });
    try {
      const img = new Image();
      img.crossOrigin = 'Anonymous';
      img.onload = () => {
        const ratioAsli = img.width && img.height ? img.width / img.height : 1;
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) { selesai(ratioAsli, null); return; }
        ctx.drawImage(img, 0, 0);
        if (!opts.potong) {
          try { selesai(ratioAsli, canvas.toDataURL('image/png')); } catch { selesai(ratioAsli, null); }
          return;
        }
        let x0 = canvas.width, y0 = canvas.height, x1 = -1, y1 = -1;
        try {
          const { data, width, height } = ctx.getImageData(0, 0, canvas.width, canvas.height);
          for (let yy = 0; yy < height; yy++) {
            for (let xx = 0; xx < width; xx++) {
              const i = (yy * width + xx) * 4;
              if (data[i + 3] < 24) continue;
              if (data[i] > 242 && data[i + 1] > 242 && data[i + 2] > 242) continue;
              if (xx < x0) x0 = xx;
              if (xx > x1) x1 = xx;
              if (yy < y0) y0 = yy;
              if (yy > y1) y1 = yy;
            }
          }
        } catch { selesai(ratioAsli, null); return; }
        if (x1 < 0 || y1 < 0) { selesai(ratioAsli, null); return; }
        const cw = x1 - x0 + 1, ch = y1 - y0 + 1;
        const skala = Math.min(1, (opts.maksSisi ?? 300) / Math.max(cw, ch));
        const out = document.createElement('canvas');
        out.width = Math.max(1, Math.round(cw * skala));
        out.height = Math.max(1, Math.round(ch * skala));
        const octx = out.getContext('2d');
        if (!octx) { selesai(cw / ch, null); return; }
        octx.drawImage(canvas, x0, y0, cw, ch, 0, 0, out.width, out.height);
        try { selesai(out.width / out.height, out.toDataURL('image/png')); } catch { selesai(cw / ch, null); }
      };
      img.onerror = () => selesai(1, null);
      img.src = src;
    } catch {
      selesai(1, null);
    }
  });

interface BiayaRow {
  kategori: string;
  label: string;
  biaya: number;
  satuan: string | null;
}

interface BiayaSurat {
  kategori: string;
  pangkal: { label: string; nilai: number }[];
  spp: number;
  sppLabel: string;
  total: number;
}

// Ambil komponen biaya surat dari daftar resmi di Management SPMB (spmb_biaya),
// termasuk baris Uang Pangkal khusus Alumni bila pendaftar berstatus alumni.
function resolveBiayaSurat(
  rows: BiayaRow[],
  opts: { lembaga: string; isTk: boolean; isAsrama: boolean; isAlumni: boolean; mtaLevel: 'SMP' | 'SMA'; program?: string },
): BiayaSurat | null {
  const { lembaga, isTk, isAsrama, isAlumni, mtaLevel } = opts;
  // TK/SD: 'Reguler' (data pendaftar tidak membedakan Day Care).
  const program = opts.program || 'Reguler';

  let kategoriMatch: (k: string) => boolean;
  if (lembaga === 'SDITA') {
    kategoriMatch = isTk
      ? (k => k.includes('TKTA') && k.includes(program))
      : (k => k.includes('SDITA') && k.includes(program));
  } else if (lembaga === 'MTA') {
    kategoriMatch = k => k.includes('MTA (Takhosus)') && k.includes(`Setara ${mtaLevel}`);
  } else {
    kategoriMatch = k => k.includes(lembaga) && (isAsrama ? !k.includes('Non Asrama') : k.includes('Non Asrama'));
  }

  // Kunci ke SATU kategori persis (TK punya kategori Reguler & Day Care).
  const kategori = Array.from(new Set(rows.map(r => r.kategori))).find(kategoriMatch);
  const rowsKategori = kategori ? rows.filter(r => r.kategori === kategori) : [];
  if (!kategori || rowsKategori.length === 0) return null;

  const normalized = (s: string | null) => String(s || '').toLowerCase().replace(/\s+/g, ' ').trim();
  const isSppBulanan = (r: BiayaRow) => normalized(r.label).includes('spp') && normalized(r.satuan).includes('/bln');
  const isPangkalUmum = (r: BiayaRow) => normalized(r.label).includes('uang pangkal') && !normalized(r.label).includes('alumni');

  const sppRow = rowsKategori.find(isSppBulanan);
  const spp = sppRow ? Number(sppRow.biaya) || 0 : 0;

  let pangkalRows: { label: string; nilai: number }[] = [];
  if (isAlumni) {
    pangkalRows = rowsKategori
      .filter(r => normalized(r.label).includes('uang pangkal') && normalized(r.label).includes('alumni'))
      .map(r => ({ label: r.label, nilai: Number(r.biaya) || 0 }));
  }
  if (pangkalRows.length === 0) {
    pangkalRows = rowsKategori
      .filter(isPangkalUmum)
      .slice(0, 1)
      .map(r => ({ label: 'Uang Pangkal', nilai: Number(r.biaya) || 0 }));
  }

  // Bila ada beberapa varian keringanan alumni, TOTAL memakai nilai terendah.
  const pangkalTerendah = pangkalRows.length > 0 ? Math.min(...pangkalRows.map(p => p.nilai)) : 0;

  return {
    kategori: kategori,
    pangkal: pangkalRows,
    spp,
    sppLabel: isAsrama ? 'Kewajiban SPP' : 'Angsuran SPP (per bulan)',
    total: pangkalTerendah + spp,
  };
}

/**
 * Nama penguji diketik bebas di form nilai, jadi kunci kelompoknya adalah nama
 * yang sudah dirapikan (trim, spasi tunggal, huruf kecil). 'Panitia SPMB' adalah
 * nilai bawaan yang ditulis saat data dibuat tanpa penguji — diperlakukan sama
 * dengan kosong, mengikuti konvensi di tab Nilai.
 */
const BELUM_PENGUJI = '__BELUM_PENGUJI__';
function kunciPenguji(nama?: string | null): string {
  const bersih = String(nama || '').trim().replace(/\s+/g, ' ');
  if (!bersih || bersih === 'Panitia SPMB') return '';
  return bersih.toLowerCase();
}

export default function SpmbManagementPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { displayName, currentUser, role, roles = [], position, positions = [], institution, loading: authLoading } = useAuth();
  const { authorizedStaffList = [] } = useAuthorizedStaff();
  const staffList = authorizedStaffList || [];
  const { students: dbStudents, refetchStudents } = useStudentData({ includeInactive: true });

  // Scoping & Role checks
  const userRole = String(role || '').toLowerCase();
  const userRoles = (roles || []).map(r => String(r || '').toLowerCase());
  const userPosition = String(position || '').toLowerCase();
  const userPositions = (positions || []).map(p => String(p || '').toLowerCase());
  const allRoles = [userRole, ...userRoles, userPosition, ...userPositions];

  // Hak akses SPMB bersumber dari SATU tempat: src/lib/spmbAccess.ts
  //   kelola → Admin/Super Admin/TU | nilai → Penguji | pantau → Kepsek & Pengurus Yayasan
  const spmbAccess = useMemo(
    () => getSpmbAccess({ role, position, roles, positions }),
    [role, position, roles, positions]
  );
  const { mode: spmbMode, canManage, canEvaluate, isReadOnly: isReadOnlyView, isSuperAdminOrKepsek } = spmbAccess;

  const hasRoleMatch = (targets: string[]) =>
    allRoles.some(r => targets.some(t => r.includes(t)));

  // Hanya untuk pembatasan institusi (bukan hak tulis) — lihat isRestrictedByInstitution.
  const isAdmin = spmbMode === 'kelola';
  const isKepsek = hasRoleMatch(['kepala_sekolah', 'kepala sekolah', 'kepsek']);
  const isTu = hasRoleMatch(['tata_usaha', 'tata usaha']) || userRole === 'tu' || userPosition === 'tu';
  const isPenguji = spmbMode === 'nilai';

  // Akses HANYA untuk: Admin/TU (kelola), Penguji (nilai), Kepala Sekolah & Pengurus Yayasan (pantau).
  const isAllowedRole = spmbAccess.allowed;

  const manageOnlyToastText = 'Hanya Panitia SPMB (Admin/TU) yang dapat mengubah data ini.';

  // 'pantau' (Kepsek / Yayasan) = lihat & cetak saja. Flag ini menjaga SEMUA jalur tulis
  // di halaman ini (dan diturunkan ke SpmbJadwalTab).
  const blockIfReadOnly = () => {
    if (!isReadOnlyView) return false;
    toast({
      title: 'Mode pemantauan',
      description: 'Anda dapat melihat dan mencetak data SPMB, tetapi tidak mengubahnya.',
      variant: 'destructive',
    });
    return true;
  };

  // Aksi khusus panitia (jadwal, rombel, biaya, rubrik, sync, push milestone) —
  // diblokir untuk 'pantau' maupun 'nilai'.
  const blockIfNotManage = () => {
    if (canManage) return false;
    toast({
      title: spmbMode === 'nilai' ? 'Khusus Panitia SPMB' : 'Mode pemantauan',
      description: manageOnlyToastText,
      variant: 'destructive',
    });
    return true;
  };

  const userInst = String(institution || '').toUpperCase();

  // Kepsek & TU locked to their own institution, Penguji and Admin can view all candidates
  const isRestrictedByInstitution = !isAdmin && !isPenguji && (isKepsek || isTu) && Boolean(userInst);

  const [students, setStudents] = useState<SpmbStudent[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'list' | 'test' | 'plot' | 'jadwal'>('list');

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [filterLembaga, setFilterLembaga] = useState('ALL');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterPenguji, setFilterPenguji] = useState('ALL');
  /** 'ALL' | 'SUDAH' | 'BELUM' — status penyerahan Surat Keterangan ke ortu. */
  const [filterSurat, setFilterSurat] = useState('ALL');
  /** 'ALL' | 'L' | 'P' — filter jenis kelamin peserta */
  const [filterGender, setFilterGender] = useState<'ALL' | 'L' | 'P'>('ALL');
  /** 'ALL' | 'ASRAMA' | 'NON_ASRAMA' — filter status asrama peserta */
  const [filterAsrama, setFilterAsrama] = useState<'ALL' | 'ASRAMA' | 'NON_ASRAMA'>('ALL');

  // Sync locked institution if restricted user
  useEffect(() => {
    if (isRestrictedByInstitution && userInst) {
      setFilterLembaga(userInst);
      setPlotLembaga(userInst);
    }
  }, [isRestrictedByInstitution, userInst]);

  // Modal / Selected for Testing
  const [selectedStudentForTest, setSelectedStudentForTest] = useState<SpmbStudent | null>(null);
  const [isTestDialogOpen, setIsTestDialogOpen] = useState(false);
  const [penilaianAnakState, setPenilaianAnakState] = useState<Record<string, number>>({});
  const [penilaianOrtuState, setPenilaianOrtuState] = useState<Record<string, number>>({});
  const [mathScore, setMathScore] = useState<number>(0);
  /** Lembar koreksi matematika: id soal → huruf yang dijawab peserta. */
  const [mathAnswers, setMathAnswers] = useState<Record<string, string>>({});
  /** Penguji menandai peserta sedang diberi kesempatan memperbaiki nilai. */
  const [masaPerbaikan, setMasaPerbaikan] = useState(false);
  const [hafalanScore, setHafalanScore] = useState<number>(0);
  const [catatanPenguji, setCatatanPenguji] = useState('');
  const [riwayatPenyakit, setRiwayatPenyakit] = useState('');
  const [pekerjaanOrangTua, setPekerjaanOrangTua] = useState('');
  const [namaPenguji, setNamaPenguji] = useState('Penguji SPMB');
  const [namaPetugas, setNamaPetugas] = useState('');
  const [statusKelulusan, setStatusKelulusan] = useState<string>('LULUS');
  const [isManualOverride, setIsManualOverride] = useState<boolean>(false);
  const [isSavingTest, setIsSavingTest] = useState(false);

  // Test Configuration Modal & Data State
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isTtdModalOpen, setIsTtdModalOpen] = useState(false);
  const [isSyncHijrahOpen, setIsSyncHijrahOpen] = useState(false);
  const [isSyncConfirmOpen, setIsSyncConfirmOpen] = useState(false);
  const tabListRef = useRef<HTMLDivElement>(null);
  const [testConfig, setTestConfig] = useState<SpmbTestConfig | null>(null);
  const [tugasHafalan, setTugasHafalan] = useState<SpmbTugasHafalan[]>([]);
  const [pushingMilestoneId, setPushingMilestoneId] = useState<string | null>(null);
  /** Peserta yang sedang dimuat jadwalnya untuk draf pesan WA (mencegah klik ganda). */
  const [waBusyId, setWaBusyId] = useState<string | null>(null);
  /** Peserta yang sedang diarsipkan suratnya (mencegah klik ganda → surat dobel). */
  const [arsipSuratBusy, setArsipSuratBusy] = useState<string | null>(null);
  /** Progres kirim WA pengumuman hasil massal: indeks peserta yang sedang dibuka. */
  const [waLulusBulkIndex, setWaLulusBulkIndex] = useState<number | null>(null);
  /** Penanda "Surat Keterangan sudah diserahkan ke ortu" — manual, tanpa bukti kirim. */
  const [suratBusyId, setSuratBusyId] = useState<string | null>(null);
  const [suratBulkBusy, setSuratBulkBusy] = useState(false);
  const [expandedRubrikHints, setExpandedRubrikHints] = useState<Set<string>>(new Set());
  const [isPedomanBuka, setIsPedomanBuka] = useState(false);

  const toggleAllRubrikHints = (items: { id?: string; name: string }[]) => {
    setExpandedRubrikHints(prev => {
      const next = new Set(prev);
      const keys = items.map(i => i.id || i.name);
      const allExpanded = keys.every(k => next.has(k));
      if (allExpanded) {
        keys.forEach(k => next.delete(k));
      } else {
        keys.forEach(k => next.add(k));
      }
      return next;
    });
  };

  // Plotting State
  const [plotLembaga, setPlotLembaga] = useState<string>('SMPITA');
  const [plotKelasTarget, setPlotKelasTarget] = useState<string>('7A');
  const [plotAngkatan, setPlotAngkatan] = useState<string>('2027/2028');
  const [selectedPlotIds, setSelectedPlotIds] = useState<Set<string>>(new Set());
  const [isPlotting, setIsPlotting] = useState(false);
  const [plotFilterGender, setPlotFilterGender] = useState<'ALL' | 'L' | 'P'>('ALL');
  const [plotFilterAsrama, setPlotFilterAsrama] = useState<'ALL' | 'ASRAMA' | 'NON_ASRAMA'>('ALL');
  const [plotFilterStatus, setPlotFilterStatus] = useState<'ALL' | 'BELUM' | 'SUDAH'>('ALL');
  const [plotSearchQuery, setPlotSearchQuery] = useState<string>('');

  const loadTestConfig = async () => {
    try {
      const cfg = await fetchSpmbTestConfig();
      setTestConfig(cfg);
    } catch (e) {
      console.error('Error fetching SPMB test config:', e);
    }
  };

  // ─── State & fetch biaya pendidikan dari DB ───────────────────────────────
  const SPMB_API = (import.meta.env.VITE_SIPAKSA_API_URL as string) || 'https://sipaksa.azaseradigital.workers.dev';

  interface BiayaItem {
    id: string;
    kategori: string;
    no: string;
    label: string;
    biaya: number;
    satuan: string | null;
    is_highlight: number;
    is_sub: number;
    urutan: number;
    aktif: number;
    keterangan: string | null;
  }

  const [biayaList, setBiayaList] = useState<BiayaItem[]>([]);
  const [biayaLoading, setBiayaLoading] = useState(false);

  const loadBiaya = async () => {
    setBiayaLoading(true);
    try {
      const res = await fetch(`${SPMB_API}/api/spmb-biaya`);
      const json = await res.json();
      if (json.ok) setBiayaList(json.data || []);
    } catch (e) {
      console.error('Gagal load biaya:', e);
    } finally {
      setBiayaLoading(false);
    }
  };

  // Dipakai surat/hasil: pakai cache bila sudah ada, jika belum ambil dari server.
  const ambilBiaya = async (): Promise<BiayaItem[]> => {
    if (biayaList.length > 0) return biayaList;
    try {
      const res = await fetch(`${SPMB_API}/api/spmb-biaya`);
      const json = await res.json();
      const data: BiayaItem[] = json?.ok ? (json.data || []) : [];
      if (data.length > 0) setBiayaList(data);
      return data;
    } catch (e) {
      console.error('Gagal load biaya:', e);
      return [];
    }
  };

  useEffect(() => {
    if ((activeTab as any) === 'biaya' && biayaList.length === 0) {
      loadBiaya();
    }
  }, [activeTab]); // eslint-disable-line react-hooks/exhaustive-deps

  // Kelompokkan biaya per kategori (urutan kategori sesuai urutan pertama kali muncul)
  const biayaGrouped = React.useMemo(() => {
    const map: Record<string, BiayaItem[]> = {};
    const order: string[] = [];
    biayaList.forEach(item => {
      if (!map[item.kategori]) { map[item.kategori] = []; order.push(item.kategori); }
      map[item.kategori].push(item);
    });
    return order.map(cat => ({ cat, rows: map[cat] }));
  }, [biayaList]);

  // ─── Slot Jadwal Tes dari DB (spmb_jadwal_tes) ────────────────────────────
  interface JadwalSlotItem {
    id: string;
    lembaga: string;
    nama_sesi: string;
    tanggal: string;
    jam_mulai: string;
    jam_selesai: string;
    tempat: string;
    kapasitas?: number;
    catatan?: string;
    created_at?: string;
    created_by?: string;
  }

  const formatDatetimeWib = (ds?: string | null) => {
    if (!ds) return '-';
    try {
      const d = new Date(ds);
      if (isNaN(d.getTime())) return ds;
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }) + ' WIB';
    } catch {
      return ds;
    }
  };

  const [jadwalMap, setJadwalMap] = useState<Record<string, JadwalSlotItem>>({});

  const loadJadwalList = async () => {
    try {
      const res = await fetch(`${SPMB_API}/api/spmb-jadwal`, {
        headers: { Accept: 'application/json' },
        credentials: 'omit',
      });
      const json = await res.json();
      if (json?.ok && Array.isArray(json?.data)) {
        const map: Record<string, JadwalSlotItem> = {};
        json.data.forEach((slot: JadwalSlotItem) => {
          if (slot.id) map[slot.id] = slot;
        });
        setJadwalMap(map);
      }
    } catch (e) {
      console.warn('Gagal load jadwal tes SPMB:', e);
    }
  };

  const loadData = async (showNotification = true) => {
    setLoading(true);
    try {
      const data = await fetchSpmbStudents();
      setStudents(data);
      if (showNotification) {
        toast({
          title: 'Data SPMB Diperbarui',
          description: `Ditemukan ${data.length} pendaftar dari server SPMB.`
        });
      }
    } catch (err: any) {
      if (showNotification) {
        toast({
          title: 'Koneksi Gagal',
          description: err.message || 'Gagal terhubung ke server SPMB.',
          variant: 'destructive'
        });
      }
    } finally {
      setLoading(false);
    }
  };

  const loadTugasHafalan = async () => {
    setTugasHafalan(await fetchSpmbTugasHafalan());
  };

  useEffect(() => {
    loadData();
    loadTestConfig();
    loadTugasHafalan();
    loadJadwalList();

    const refreshTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadData(false);
        loadJadwalList();
      }
    }, 60_000);

    return () => window.clearInterval(refreshTimer);
  }, []);

  // Segarkan tugas hafalan & jadwal tes setiap kembali ke tab daftar (mungkin baru diubah di tab Jadwal & WA).
  useEffect(() => {
    if (activeTab === 'list') {
      loadTugasHafalan();
      loadJadwalList();
    }
  }, [activeTab]);

  // Filtered list
  const filteredStudents = useMemo(() => {
    return students.filter(s => {
      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
      const nama = String(details.namaSiswa || '').toLowerCase();
      const noTes = String(s.noTes || '').toLowerCase();
      const nik = String(details.nik || '').toLowerCase();
      const q = searchQuery.toLowerCase();

      const matchSearch = q === '' || nama.includes(q) || noTes.includes(q) || nik.includes(q);
      const matchLembaga = filterLembaga === 'ALL' || kelompokLembaga(s) === filterLembaga;

      // Status efektif: peserta masa perbaikan tidak ikut tersaring sebagai
      // CADANGAN/TIDAK LULUS, karena label itu belum ditetapkan ke mereka.
      const st = statusEfektif(s);
      let matchStatus = true;
      if (filterStatus === 'LULUS') matchStatus = st === 'LULUS';
      else if (filterStatus === 'TIDAK LULUS') matchStatus = st === 'TIDAK LULUS';
      else if (filterStatus === 'CADANGAN') matchStatus = st === 'CADANGAN';
      else if (filterStatus === 'PERBAIKAN') matchStatus = st === 'PERBAIKAN';
      else if (filterStatus === 'BELUM DIUJI') matchStatus = !s.status || s.status !== 'SUDAH DIUJI';

      const kunci = kunciPenguji(s.penguji);
      let matchPenguji = true;
      if (filterPenguji === BELUM_PENGUJI) matchPenguji = !kunci;
      else if (filterPenguji !== 'ALL') matchPenguji = kunci === filterPenguji;

      let matchSurat = true;
      if (filterSurat === 'SUDAH') matchSurat = !!s.suratSentAt;
      else if (filterSurat === 'BELUM') matchSurat = !s.suratSentAt;

      // Filter Jenis Kelamin
      const jk = (details.jenisKelamin || '').toLowerCase().trim();
      const isLaki = jk.includes('laki') || jk === 'l';
      const isPerempuan = jk.includes('perempuan') || jk.includes('wanita') || jk === 'p' || (!isLaki && jk !== '');
      let matchGender = true;
      if (filterGender === 'L') matchGender = isLaki;
      else if (filterGender === 'P') matchGender = isPerempuan;

      // Filter Asrama / Non Asrama
      const asr = (details.asrama || '').toUpperCase().trim();
      const isAsrama = (asr.includes('ASRAMA') && !asr.includes('NON')) || asr === 'YA';
      let matchAsrama = true;
      if (filterAsrama === 'ASRAMA') matchAsrama = isAsrama;
      else if (filterAsrama === 'NON_ASRAMA') matchAsrama = !isAsrama;

      return matchSearch && matchLembaga && matchStatus && matchPenguji && matchSurat && matchGender && matchAsrama;
    });
  }, [students, searchQuery, filterLembaga, filterStatus, filterPenguji, filterSurat, filterGender, filterAsrama]);

  // Dasar hitungan kartu status + rekap penguji: sebatas lembaga yang dipilih.
  const statsStudents = useMemo(() => {
    return students.filter(s => filterLembaga === 'ALL' || kelompokLembaga(s) === filterLembaga);
  }, [students, filterLembaga]);

  // Rekap calon teruji per penguji, sebatas lembaga yang sedang disaring. Ejaan
  // yang paling sering dipakai yang jadi label, supaya "Ustadz A" dan
  // "ustadz a " tidak muncul dua kali.
  const pengujiRekap = useMemo(() => {
    const kelompok = new Map<string, { jumlah: number; ejaan: Map<string, number> }>();
    let belum = 0;
    statsStudents.forEach(s => {
      const kunci = kunciPenguji(s.penguji);
      if (!kunci) { belum++; return; }
      const asli = String(s.penguji).trim().replace(/\s+/g, ' ');
      const g = kelompok.get(kunci) || { jumlah: 0, ejaan: new Map<string, number>() };
      g.jumlah++;
      g.ejaan.set(asli, (g.ejaan.get(asli) || 0) + 1);
      kelompok.set(kunci, g);
    });
    const daftar = Array.from(kelompok.entries()).map(([kunci, g]) => {
      let label = '';
      let terbanyak = 0;
      g.ejaan.forEach((n, ejaan) => { if (n > terbanyak) { terbanyak = n; label = ejaan; } });
      return { kunci, label, jumlah: g.jumlah };
    }).sort((a, b) => b.jumlah - a.jumlah || a.label.localeCompare(b.label));
    return { daftar, belum, diuji: daftar.reduce((t, p) => t + p.jumlah, 0) };
  }, [statsStudents]);

  // Counts per lembaga untuk kartu statistik (TK dihitung sendiri, bukan di SDITA)
  const lembagaCounts = useMemo(() => {
    const counts: Record<string, number> = { TKTA: 0, SDITA: 0, SMPITA: 0, SMAITA: 0, MTA: 0 };
    students.forEach(s => {
      const lem = kelompokLembaga(s);
      if (lem) counts[lem] = (counts[lem] || 0) + 1;
    });
    return counts;
  }, [students]);

  // Statistics — CADANGAN/TDK LULUS hanya menghitung hasil yang sudah ditetapkan.
  const stats = useMemo(() => {
    const total      = statsStudents.length;
    const lulus      = statsStudents.filter(s => s.kelulusan === 'LULUS').length;
    const perbaikan  = statsStudents.filter(s => masaPerbaikanAktif(s)).length;
    const cadangan   = statsStudents.filter(s => s.kelulusan === 'CADANGAN' && !masaPerbaikanAktif(s)).length;
    const tidakLulus = statsStudents.filter(s => s.kelulusan === 'TIDAK LULUS' && !masaPerbaikanAktif(s)).length;
    const sudahDiuji = statsStudents.filter(s => s.status === 'SUDAH DIUJI').length;
    const belumDiuji = total - sudahDiuji;
    const laki       = statsStudents.filter(s => {
      const jk = (s.data?.jenisKelamin || '').toLowerCase().trim();
      return jk.includes('laki') || jk === 'l';
    }).length;
    const perempuan  = total - laki;
    const asrama     = statsStudents.filter(s => {
      const asr = (s.data?.asrama || '').toUpperCase().trim();
      return asr.includes('ASRAMA') && !asr.includes('NON');
    }).length;
    const nonAsrama  = total - asrama;
    const todayStr = new Date().toISOString().split('T')[0];
    const tesHariIni = statsStudents.filter(s => {
      const slot = s.jadwalId ? jadwalMap[s.jadwalId] : undefined;
      const tgl = slot?.tanggal || s.data?.tanggalTes;
      return tgl === todayStr;
    }).length;
    return { total, lulus, cadangan, tidakLulus, perbaikan, sudahDiuji, belumDiuji, laki, perempuan, asrama, nonAsrama, tesHariIni };
  }, [statsStudents, jadwalMap]);

  // Open Test Dialog for a student
  const handleOpenTest = (student: SpmbStudent) => {
    if (blockIfReadOnly()) return;
    setSelectedStudentForTest(student);
    // Rubrik TK kunci sendiri ('TKTA'), padahal kolom `lembaga` di D1 masih 'SDITA',
    // jadi kuncinya diambil dari kelompokLembaga — bukan dari kolom.
    const kunciRubrik = kelompokLembaga(student);
    const fallbackKriteria = getKriteriaByLembaga(kunciRubrik);
    const configuredRubrik = testConfig?.rubrik?.[kunciRubrik];
    
    const kriteriaAnak = (configuredRubrik?.anak || [])
      .filter(i => i.active)
      .map(i => i.name);
    const effectiveAnak = kriteriaAnak.length > 0 ? kriteriaAnak : fallbackKriteria.anak;

    const kriteriaOrtu = (configuredRubrik?.ortu || [])
      .filter(i => i.active)
      .map(i => i.name);
    const effectiveOrtu = kriteriaOrtu.length > 0 ? kriteriaOrtu : fallbackKriteria.ortu;

    const pA = student.penilaianAnak || {};
    const pO = student.penilaianOrtu || {};

    // Init dengan nilai sebelumnya, default 4
    const initPA: Record<string, number> = {};
    effectiveAnak.forEach(c => { initPA[c] = pA[c] || 4; });
    const initPO: Record<string, number> = {};
    effectiveOrtu.forEach(c => { initPO[c] = pO[c] || 4; });

    setPenilaianAnakState(initPA);
    setPenilaianOrtuState(initPO);
    setMathScore(student.mathCorrect || 0);
    setMathAnswers({ ...(student.data?.mathJawaban || {}) });
    setMasaPerbaikan(Boolean(student.data?.masaPerbaikanAt));
    setHafalanScore(student.hafalanBenar || 0);
    setCatatanPenguji(bersihkanCatatanAlamat(student.catatanPenguji));
    setRiwayatPenyakit(student.riwayatPenyakit || '');
    setPekerjaanOrangTua(student.pekerjaanOrangTua || '');

    const currentUserName = displayName || currentUser?.displayName || '';
    const existingPenguji = student.penguji && student.penguji !== 'Panitia SPMB' ? student.penguji : '';
    setNamaPenguji(existingPenguji || currentUserName || 'Penguji SPMB');

    const details: SpmbStudent['data'] = student.data || ({} as SpmbStudent['data']);
    const existingPetugas = details.petugas && details.petugas !== 'Hijrah API Sync' && !details.petugas.includes('(-)') ? details.petugas : '';
    const fallbackPetugas = (details.namaOrangTua && details.namaOrangTua !== '-') 
      ? `Aplikasi Hijrah (${details.namaOrangTua})` 
      : 'Aplikasi Hijrah (Online)';
    setNamaPetugas(existingPetugas || fallbackPetugas);

    const initCalc = calculateKelulusan(
      initPA, initPO,
      student.mathCorrect || 0,
      student.hafalanBenar || 0,
      student.lembaga,
      batasBarisHafalan(testConfig, student.lembaga),
    );

    // Cek apakah status yang tersimpan di database berbeda dengan hasil hitungan Auto
    const hasStoredKelulusan = Boolean(student.kelulusan && student.kelulusan !== 'BELUM DIUJI');
    const isDifferentFromAuto = hasStoredKelulusan && student.kelulusan !== initCalc.status;

    if (isDifferentFromAuto) {
      // Hanya aktifkan mode manual jika penguji memang sengaja meng-override berbeda dengan rumus
      setStatusKelulusan(student.kelulusan!);
      setIsManualOverride(true);
    } else {
      // Default selalu Auto dan sinkron dengan rumus KKM 70
      setStatusKelulusan(initCalc.status);
      setIsManualOverride(false);
    }
    setIsTestDialogOpen(true);
  };

  // Score calculation — pakai formula sesuai lembaga (referensi)
  // Lembar koreksi: selama bank soal lembaga tersedia, jumlah benar dihitung
  // otomatis dari jawaban yang dipilih penguji (tanpa input manual 0–5).
  const mathKoreksi = useMemo(() => {
    const lembaga = selectedStudentForTest?.lembaga || 'SMPITA';
    const list = testConfig?.mathQuestions?.[lembaga] || [];
    if (list.length === 0) return null;
    // Bagian A hanya dinilai satu butir, jadi totalnya bukan jumlah seluruh soal.
    const disaring = saringButirDinilai(list, mathAnswers);
    const yatim = Object.keys(mathAnswers).filter(id => !list.some(q => q.id === id)).length;
    // Bank soal pernah diganti dan tidak ada jawaban lama yang masih cocok:
    // angka tersimpan tidak bisa diturunkan ulang, jadi koreksi otomatis dimatikan
    // supaya menekan Simpan tidak menimpanya jadi 0.
    if (disaring.diKoreksi === 0 && yatim > 0) return null;
    return {
      total: disaring.dinilai.length,
      diKoreksi: disaring.diKoreksi,
      benar: disaring.benar,
      yatim,
      adaBagianA: list.some(q => q.bagian === 'A'),
    };
  }, [testConfig, selectedStudentForTest, mathAnswers]);

  /** Jawaban tersimpan yang id-nya tidak lagi ada di bank soal. */
  const mathYatim = useMemo(() => {
    const lembaga = selectedStudentForTest?.lembaga || 'SMPITA';
    const list = testConfig?.mathQuestions?.[lembaga] || [];
    return Object.keys(mathAnswers).filter(id => !list.some(q => q.id === id)).length;
  }, [testConfig, selectedStudentForTest, mathAnswers]);

  const effectiveMathCorrect = mathKoreksi ? mathKoreksi.benar : mathScore;

  const calculatedResult = useMemo(() => {
    const lembaga = selectedStudentForTest?.lembaga || 'SMPITA';
    return calculateKelulusan(
      penilaianAnakState, penilaianOrtuState, effectiveMathCorrect, hafalanScore, lembaga,
      batasBarisHafalan(testConfig, lembaga),
    );
  }, [penilaianAnakState, penilaianOrtuState, effectiveMathCorrect, hafalanScore, selectedStudentForTest, testConfig]);

  const calculatedTotalScore = calculatedResult.finalScore;

  // Auto-sync status kelulusan sesuai nilai jika tidak di-override manual
  useEffect(() => {
    if (!isManualOverride && isTestDialogOpen && calculatedResult.status) {
      setStatusKelulusan(calculatedResult.status);
    }
  }, [calculatedResult.status, isManualOverride, isTestDialogOpen]);

  // Cek apakah data penilaian pada form telah diubah dari nilai database
  const isTestFormDirty = useMemo(() => {
    if (!selectedStudentForTest) return false;
    const prevAnak = selectedStudentForTest.penilaianAnak || {};
    const prevOrtu = selectedStudentForTest.penilaianOrtu || {};
    const anakDirty = Object.keys(penilaianAnakState).some(k => (penilaianAnakState[k] ?? 4) !== (prevAnak[k] ?? 4));
    const ortuDirty = Object.keys(penilaianOrtuState).some(k => (penilaianOrtuState[k] ?? 4) !== (prevOrtu[k] ?? 4));
    const mathDirty = mathKoreksi
      ? (() => {
          const norm = (o: Record<string, string>) => JSON.stringify(Object.entries(o).filter(([, v]) => v).sort());
          return norm(mathAnswers) !== norm(selectedStudentForTest.data?.mathJawaban || {})
            || effectiveMathCorrect !== (selectedStudentForTest.mathCorrect || 0);
        })()
      : mathScore !== (selectedStudentForTest.mathCorrect || 0);
    const hafalanDirty = hafalanScore !== (selectedStudentForTest.hafalanBenar || 0);
    const catatanDirty = catatanPenguji.trim() !== bersihkanCatatanAlamat(selectedStudentForTest.catatanPenguji).trim();
    const riwayatDirty = riwayatPenyakit.trim() !== (selectedStudentForTest.riwayatPenyakit || '').trim();
    const pekerjaanDirty = pekerjaanOrangTua.trim() !== (selectedStudentForTest.pekerjaanOrangTua || '').trim();
    const perbaikanDirty = masaPerbaikan !== Boolean(selectedStudentForTest.data?.masaPerbaikanAt);
    return anakDirty || ortuDirty || mathDirty || hafalanDirty || catatanDirty || riwayatDirty || pekerjaanDirty || perbaikanDirty;
  }, [selectedStudentForTest, penilaianAnakState, penilaianOrtuState, mathScore, mathAnswers, mathKoreksi, effectiveMathCorrect, hafalanScore, catatanPenguji, riwayatPenyakit, pekerjaanOrangTua, masaPerbaikan]);

  // Proteksi keluar form: cegah data yang sudah diisi hilang tanpa konfirmasi
  const handleCloseTestDialog = async (open: boolean) => {
    if (!open) {
      if (isTestFormDirty) {
        const okTutup = await confirm({
          title: 'Tutup form penilaian?',
          description: 'Data penilaian yang sedang diisi dan belum disimpan akan hilang.',
          confirmLabel: 'Tutup',
          tone: 'danger',
        });
        if (!okTutup) return;
      }
      setIsTestDialogOpen(false);
    } else {
      setIsTestDialogOpen(true);
    }
  };

  // Save Test Evaluation
  const handleSaveTest = async () => {
    if (blockIfReadOnly()) return;
    if (!selectedStudentForTest) return;
    setIsSavingTest(true);
    try {
      const ok = await saveSpmbEvaluation(selectedStudentForTest.id, {
        penilaianAnak: penilaianAnakState,
        penilaianOrtu: penilaianOrtuState,
        mathCorrect: effectiveMathCorrect,
        mathJawaban: mathKoreksi ? mathAnswers : undefined,
        masaPerbaikanAt: masaPerbaikan
          ? (selectedStudentForTest.data?.masaPerbaikanAt || new Date().toISOString())
          : null,
        hafalanBenar: hafalanScore,
        nilaiAkhir: calculatedTotalScore,
        kelulusan: statusKelulusan,
        catatanPenguji,
        penguji: namaPenguji,
        petugas: namaPetugas,
        currentData: selectedStudentForTest.data,
        riwayatPenyakit,
        pekerjaanOrangTua,
      });

      if (ok) {
        toast({
          title: 'Hasil Tes Berhasil Disimpan',
          description: `Nilai akhir ${selectedStudentForTest.data.namaSiswa}: ${calculatedTotalScore.toFixed(1)} (${statusKelulusan})`
        });
        setIsTestDialogOpen(false);
        loadData();
      } else {
        throw new Error('Gagal menyimpan hasil tes ke server. Pastikan Anda masih login.');
      }
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan',
        description: err.message || 'Terjadi kesalahan.',
        variant: 'destructive'
      });
    } finally {
      setIsSavingTest(false);
    }
  };

  // ── Push milestone hasil seleksi ke aplikasi Hijrah ───────────────────────
  const handlePushMilestone = async (s: SpmbStudent) => {
    if (blockIfNotManage()) return;
    setPushingMilestoneId(s.id);
    try {
      const res = await pushSpmbMilestoneToHijrah(s.id);
      if (res.ok) {
        toast({
          title: 'Milestone terkirim ke Hijrah',
          description: `${s.data?.namaSiswa || s.noTes}: ${res.milestone}`,
        });
        loadData(false);
      } else {
        toast({
          title: 'Gagal push ke Hijrah',
          description: res.error || 'Terjadi kesalahan.',
          variant: 'destructive',
        });
      }
    } finally {
      setPushingMilestoneId(null);
    }
  };

  // Reset centang pilihan saat filter plotting diubah agar tidak salah rombel
  useEffect(() => {
    setSelectedPlotIds(new Set());
  }, [plotLembaga, plotFilterGender, plotFilterAsrama, plotFilterStatus]);

  // Peta data santri di database untuk mengetahui siapa yang sudah/belum diplot
  const plottedInfoMap = useMemo(() => {
    const map = new Map<string, { isPlotted: boolean; kelas?: string; angkatan?: string; status?: string }>();
    if (!dbStudents || dbStudents.length === 0) return map;

    const targetT = plotLembaga.toUpperCase();
    const relevantDb = dbStudents.filter(s => {
      const t = String(s.tingkat || s.institution || s.lembaga || '').toUpperCase();
      return t === targetT;
    });

    const byNoTes = new Map<string, any>();
    const byNik = new Map<string, any>();
    const byName = new Map<string, any>();

    relevantDb.forEach(st => {
      const k = String(st.kelas || '').trim();
      const hasPlottedClass = k !== '' && !k.toLowerCase().includes('calon');
      if (!hasPlottedClass) return;

      const stNoTes = String(st.noTes || '').trim().toLowerCase();
      if (stNoTes) byNoTes.set(stNoTes, st);

      const stNik = String(st.nik || '').trim();
      if (stNik) byNik.set(stNik, st);

      const stName = String(st.nama || '').trim().toLowerCase();
      if (stName) byName.set(stName, st);
    });

    students.forEach(spmb => {
      const details: SpmbStudent['data'] = spmb.data || ({} as SpmbStudent['data']);
      const noTes = String(spmb.noTes || '').trim().toLowerCase();
      const nik = String(details.nik || '').replace(/'/g, '').trim();
      const name = String(details.namaSiswa || '').trim().toLowerCase();

      let matched = null;
      if (noTes && byNoTes.has(noTes)) {
        matched = byNoTes.get(noTes);
      } else if (nik && byNik.has(nik)) {
        matched = byNik.get(nik);
      } else if (name && byName.has(name)) {
        matched = byName.get(name);
      }

      if (matched) {
        map.set(spmb.id, {
          isPlotted: true,
          kelas: matched.kelas,
          angkatan: matched.angkatan,
          status: matched.status,
        });
      } else {
        map.set(spmb.id, {
          isPlotted: false,
        });
      }
    });

    return map;
  }, [students, dbStudents, plotLembaga]);

  // Seluruh calon santri lulus untuk filter dasar (lembaga, gender, asrama, search)
  const plottableStudentsBase = useMemo(() => {
    return students.filter(s => {
      const matchLembaga = (s.lembaga === plotLembaga) || (kelompokLembaga(s) === plotLembaga);
      const isLulus = s.kelulusan === 'LULUS';
      if (!matchLembaga || !isLulus) return false;

      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);

      // Filter Gender
      const jk = (details.jenisKelamin || '').toLowerCase().trim();
      const isLaki = jk.includes('laki') || jk === 'l';
      const isPerempuan = jk.includes('perempuan') || jk.includes('wanita') || jk === 'p' || (!isLaki && jk !== '');
      if (plotFilterGender === 'L' && !isLaki) return false;
      if (plotFilterGender === 'P' && !isPerempuan) return false;

      // Filter Asrama / Non Asrama
      const asr = (details.asrama || '').toUpperCase().trim();
      const isAsrama = (asr.includes('ASRAMA') && !asr.includes('NON')) || asr === 'YA';
      if (plotFilterAsrama === 'ASRAMA' && !isAsrama) return false;
      if (plotFilterAsrama === 'NON_ASRAMA' && isAsrama) return false;

      // Pencarian nama, no tes, NIK
      if (plotSearchQuery.trim()) {
        const q = plotSearchQuery.toLowerCase().trim();
        const nama = String(details.namaSiswa || '').toLowerCase();
        const noTes = String(s.noTes || '').toLowerCase();
        const nik = String(details.nik || '').toLowerCase();
        if (!nama.includes(q) && !noTes.includes(q) && !nik.includes(q)) return false;
      }

      return true;
    });
  }, [students, plotLembaga, plotFilterGender, plotFilterAsrama, plotSearchQuery]);

  // Statistik berapa yang belum diplot vs sudah diplot
  const plottableStats = useMemo(() => {
    let belumCount = 0;
    let sudahCount = 0;
    plottableStudentsBase.forEach(s => {
      const info = plottedInfoMap.get(s.id);
      if (info?.isPlotted) sudahCount++;
      else belumCount++;
    });
    return {
      total: plottableStudentsBase.length,
      belum: belumCount,
      sudah: sudahCount,
    };
  }, [plottableStudentsBase, plottedInfoMap]);

  // Santri yang tampil di tabel (setelah filter status plotting diterapkan)
  const plottableStudents = useMemo(() => {
    if (plotFilterStatus === 'ALL') return plottableStudentsBase;
    return plottableStudentsBase.filter(s => {
      const info = plottedInfoMap.get(s.id);
      if (plotFilterStatus === 'BELUM') return !info?.isPlotted;
      if (plotFilterStatus === 'SUDAH') return !!info?.isPlotted;
      return true;
    });
  }, [plottableStudentsBase, plotFilterStatus, plottedInfoMap]);

  const handleToggleSelectPlot = (id: string) => {
    setSelectedPlotIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleSelectAllPlot = () => {
    if (selectedPlotIds.size === plottableStudents.length) {
      setSelectedPlotIds(new Set());
    } else {
      setSelectedPlotIds(new Set(plottableStudents.map(s => s.id)));
    }
  };

  // Pilih hanya santri yang belum pernah diplot
  const handleSelectOnlyUnplotted = () => {
    const unplottedIds = plottableStudentsBase
      .filter(s => !plottedInfoMap.get(s.id)?.isPlotted)
      .map(s => s.id);
    setSelectedPlotIds(new Set(unplottedIds));
  };

  const handleExecutePlot = async () => {
    if (blockIfNotManage()) return;
    const selectedList = plottableStudents.filter(s => selectedPlotIds.has(s.id));
    if (selectedList.length === 0) {
      toast({
        title: 'Pilih Santri Terlebih Dahulu',
        description: 'Centang santri yang ingin dipindahkan ke rombel.',
        variant: 'destructive'
      });
      return;
    }

    setIsPlotting(true);
    try {
      const res = await plotSpmbStudentsToDatabase(selectedList, plotLembaga, plotKelasTarget, plotAngkatan);
      toast({
        title: 'Plotting Rombel Berhasil',
        description: `${res.successCount} santri berhasil dimasukkan ke ${plotLembaga} Kelas ${plotKelasTarget}.`
      });
      setSelectedPlotIds(new Set());
      refetchStudents();
    } catch (err: any) {
      toast({
        title: 'Gagal Plotting',
        description: err.message || 'Terjadi kesalahan saat memproses data.',
        variant: 'destructive'
      });
    } finally {
      setIsPlotting(false);
    }
  };

  // ── Kirim jadwal tes via WhatsApp ─────────────────────────────────────────
  // Redaksi pesan diambil dari src/lib/spmbWaMessage.ts supaya identik dengan
  // tombol 💬 di tab "Jadwal Tes & WA". Sumber tanggal/jam/tempat = slot jadwal
  // (`spmb_jadwal_tes` lewat `jadwal_id`), BUKAN `data.tanggalTes`/`data.jamTes`
  // yang sudah tidak pernah terisi (0 dari 131 baris per audit D1 2026-10-10) —
  // itulah sebabnya pesan lama selalu terkirim dengan "📅 -" dan "⏰ -".
  const handleSendWA = async (s: SpmbStudent) => {
    const waLinkNomor = formatNomorWa(s.data?.kontakOrtu);
    if (!waLinkNomor) {
      toast({
        title: 'Nomor WhatsApp tidak valid',
        description: `Kontak ortu/wali "${s.data?.kontakOrtu || '(kosong)'}" tidak dapat dipakai. Perbaiki data pendaftarnya.`,
        variant: 'destructive',
      });
      return;
    }
    if (!s.jadwalId) {
      toast({
        title: 'Peserta belum memiliki jadwal tes',
        description: 'Tentukan slotnya di tab "Jadwal Tes & WA" agar tanggal, jam, dan tempat ikut terkirim.',
        variant: 'destructive',
      });
      return;
    }

    setWaBusyId(s.id);
    try {
      const [slotRes, dokRes] = await Promise.all([
        fetch(`${SPMB_API}/api/spmb-jadwal`, { headers: { Accept: 'application/json' }, credentials: 'omit' }).then(r => r.json()).catch(() => null),
        fetch(`${SPMB_API}/api/spmb-dokumen-persyaratan`, { headers: { Accept: 'application/json' }, credentials: 'omit' }).then(r => r.json()).catch(() => null),
      ]);
      const slot = (slotRes?.data || []).find((j: any) => j.id === s.jadwalId);
      if (!slot) {
        toast({
          title: 'Slot jadwal tidak ditemukan',
          description: 'Slot mungkin sudah dihapus. Periksa kembali di tab "Jadwal Tes & WA".',
          variant: 'destructive',
        });
        return;
      }
      const msg = buildPesanWaJadwalTes({
        peserta: s,
        slot,
        tugasHafalan,
        dokumenPersyaratan: dokRes?.data || [],
      });
      const link = buildWaLink(s.data?.kontakOrtu, msg);
      if (!link) return;
      window.open(link, '_blank');
    } catch {
      toast({ title: 'Gagal memuat jadwal tes', description: 'Periksa koneksi ke server lalu coba lagi.', variant: 'destructive' });
    } finally {
      setWaBusyId(null);
    }
  };

  // ── Kirim pengumuman hasil seleksi via WhatsApp ───────────────────────────
  // Redaksi dari src/lib/spmbWaMessage.ts (`buildPesanWaKelulusan`). Isi pesan
  // sengaja tidak mengulang nominal uang pangkal/link Hijrah — itu wilayah Surat
  // Keterangan; WA ini hanya mengabari status ke orang tua.
  // Penanda terkirimnya `wa_sent_kelulusan_at`, BUKAN `wa_sent_at` milik jadwal,
  // supaya badge "📲 WA Terkirim" di tab Jadwal Tes tetap berarti "jadwal terkirim".
  const handleSendWAKelulusan = async (s: SpmbStudent) => {
    const nomor = formatNomorWa(s.data?.kontakOrtu);
    if (!nomor) {
      toast({
        title: 'Nomor WhatsApp tidak valid',
        description: `Kontak ortu/wali "${s.data?.kontakOrtu || '(kosong)'}" tidak dapat dipakai. Perbaiki data pendaftarnya.`,
        variant: 'destructive',
      });
      return;
    }

    if (masaPerbaikanAktif(s)) {
      toast({
        title: 'Masih masa perbaikan',
        description: `${s.data?.namaSiswa || 'Peserta'} sedang diberi kesempatan ulang. Selesaikan koreksi lalu tekan "✓ Tetapkan Hasil" di modal Uji & Nilai sebelum mengirim pengumuman.`,
        variant: 'destructive',
      });
      return;
    }

    const pesan = buildPesanWaKelulusan({ peserta: s, kelulusan: s.kelulusan || '' });
    const link = buildWaLink(s.data?.kontakOrtu, pesan);
    if (!link) return;
    window.open(link, '_blank', 'noopener,noreferrer');

    const tersimpan = await tandaiWaTerkirim(s.id, 'kelulusan');
    if (tersimpan) await loadData(false);
    toast({
      title: tersimpan ? 'Pengumuman terkirim' : 'WhatsApp terbuka, tapi status gagal ditandai',
      description: tersimpan
        ? `Draf untuk ${s.data?.namaSiswa || 'wali santri'} sudah terisi — tekan Kirim di WhatsApp.`
        : `Draf sudah terisi, tapi penanda "WA Kelulusan" tidak masuk ke data (kemungkinan koneksi/token). Tab WhatsApp tetap bisa dipakai — klik lagi untuk menandai.`,
      variant: tersimpan ? 'success' : 'warning',
    });
  };

  /** Peserta pada daftar terfilter yang boleh dikirimi pengumuman hasil. */
  const kandidatWaKelulusan = useMemo(
    () => filteredStudents.filter(s =>
      ['LULUS', 'CADANGAN', 'TIDAK LULUS'].includes(statusEfektif(s))
      && !!formatNomorWa(s.data?.kontakOrtu)
    ),
    [filteredStudents]
  );

  /**
   * Buka tab WA untuk semua peserta berstatus pada daftar terfilter, berurutan
   * (pola yang sama dengan tombol "kirim ke semua" di tab Jadwal), lalu satu
   * permintaan batch menandai `wa_sent_kelulusan_at`.
   */
  const handleKirimWAKelulusanKeSemua = async () => {
    if (waLulusBulkIndex !== null) return;

    const siap = kandidatWaKelulusan;
    if (siap.length === 0) {
      toast({
        title: 'Belum ada yang bisa dikirimi',
        description: 'Pada daftar yang sedang tampil, belum ada peserta berstatus LULUS/CADANGAN/TIDAK LULUS dengan nomor ortu yang valid.',
        variant: 'destructive',
      });
      return;
    }

    // Peserta yang sudah ditandai tidak dikirimi lagi diam-diam: pesan "anda lulus"
    // dua kali ke satu orang tua tidak bisa ditarik kembali.
    const belum = siap.filter(s => !s.waSentKelulusanAt);
    const sudah = siap.length - belum.length;
    let tujuan = belum;
    if (belum.length === 0) {
      const okUlang = await confirm({
        title: 'Kirim ulang pengumuman kelulusan?',
        description: `Semua ${siap.length} peserta pada daftar ini sudah ditandai WA kelulusan terkirim.`,
        confirmLabel: 'Kirim ulang',
      });
      if (!okUlang) return;
      tujuan = siap;
    }

    const dilewati = filteredStudents.length - siap.length;
    const okBuka = await confirm({
      title: `Buka ${tujuan.length} tab WhatsApp?`,
      description: (
        <span className="whitespace-pre-line">
          {`Pengumuman hasil seleksi akan dibuka berurutan.` +
            (sudah && tujuan === belum ? `\n${sudah} peserta yang sudah ditandai dilewati.` : '') +
            (dilewati ? `\n${dilewati} peserta pada daftar ini dilewati (belum ada hasil tes / nomor tidak valid).` : '') +
            `\n\nIzinkan pop-up untuk situs ini bila browser meminta.`}
        </span>
      ),
      confirmLabel: 'Buka',
    });
    if (!okBuka) return;

    const dibuka: string[] = [];
    try {
      for (let i = 0; i < tujuan.length; i++) {
        setWaLulusBulkIndex(i);
        const link = buildWaLink(tujuan[i].data?.kontakOrtu, buildPesanWaKelulusan({
          peserta: tujuan[i],
          kelulusan: tujuan[i].kelulusan || '',
        }));
        if (link) {
          window.open(link, '_blank', 'noopener,noreferrer');
          dibuka.push(tujuan[i].id);
        }
        // Jeda: tanpa ini browser memblokir tab ke-2 dan seterusnya sebagai pop-up.
        await new Promise(r => setTimeout(r, 800));
      }
    } finally {
      setWaLulusBulkIndex(null);
    }

    const tersimpan = await tandaiWaTerkirimBulk(dibuka, 'kelulusan');
    await loadData(false);
    toast({
      title: tersimpan
        ? `${dibuka.length} pengumuman terbuka`
        : `${dibuka.length} tab terbuka, tapi status gagal ditandai`,
      description: tersimpan
        ? `${dibuka.length} draf pengumuman terbuka dan ditandai terkirim — tekan Kirim di tiap tab WhatsApp.`
        : `Draf sudah terbuka, tapi penandanya gagal disimpan (kemungkinan koneksi/token). Klik tombol ➜ pada peserta yang bersangkutan untuk menandai satu per satu.`,
      variant: tersimpan ? 'success' : 'warning',
    });
  };

  // ── Penanda Surat Keterangan diserahkan ke ortu ───────────────────────────
  // Bukan bagian dari kirim WA: PDF bertanda tangan biasanya diserahkan langsung
  // atau difoto, dan tidak ada gateway yang bisa membuktikan penyerahannya.
  // Karena itu penandanya manual dan bisa dibatalkan.
  const kandidatSurat = useMemo(
    () => filteredStudents.filter(s => ['LULUS', 'CADANGAN', 'TIDAK LULUS'].includes(statusEfektif(s))),
    [filteredStudents]
  );
  const suratBelumTerkirim = useMemo(
    () => kandidatSurat.filter(s => !s.suratSentAt),
    [kandidatSurat]
  );

  const handleToggleSuratTerkirim = async (s: SpmbStudent) => {
    if (suratBusyId) return;
    const sudah = !!s.suratSentAt;
    if (sudah) {
      const okBatal = await confirm({
        title: `Batalkan penanda Surat Keterangan ${s.data?.namaSiswa || s.noTes}?`,
        description: 'Peserta akan kembali masuk daftar "belum diserahkan".',
        confirmLabel: 'Batalkan',
        tone: 'danger',
      });
      if (!okBatal) return;
    }
    setSuratBusyId(s.id);
    const tersimpan = await tandaiWaTerkirim(s.id, 'surat', sudah);
    if (tersimpan) await loadData(false);
    toast({
      title: tersimpan
        ? sudah ? 'Penanda dibatalkan' : 'Surat ditandai diserahkan'
        : sudah ? 'Gagal membatalkan penanda' : 'Gagal menandai surat',
      description: tersimpan
        ? `${s.data?.namaSiswa || s.noTes} — ${sudah ? 'keluar dari daftar terkirim.' : 'tidak akan muncul lagi di tombol tandai massal.'}`
        : 'Perubahan tidak masuk ke data (kemungkinan koneksi/token). Coba lagi.',
      variant: tersimpan ? 'success' : 'destructive',
    });
    setSuratBusyId(null);
  };

  /** Tandai semua peserta berstatus final pada daftar terfilter yang belum bertanda. */
  const handleTandaiSuratSemua = async () => {
    if (suratBulkBusy) return;
    const tujuan = suratBelumTerkirim;
    if (tujuan.length === 0) {
      toast({
        title: 'Semua surat sudah ditandai',
        description: 'Tidak ada peserta berstatus LULUS/CADANGAN/TIDAK LULUS tanpa penanda pada daftar ini.',
      });
      return;
    }
    const okTandai = await confirm({
      title: `Tandai ${tujuan.length} Surat Keterangan sudah diserahkan?`,
      description: 'Penanda ini dibuat manual — pastikan PDF bertanda tangan benar-benar sudah diberikan. Salah centang masih bisa dibatalkan lewat tombol "Surat ✓" pada kartu peserta.',
      confirmLabel: 'Tandai',
    });
    if (!okTandai) return;
    setSuratBulkBusy(true);
    const tersimpan = await tandaiWaTerkirimBulk(tujuan.map(s => s.id), 'surat');
    await loadData(false);
    setSuratBulkBusy(false);
    toast({
      title: tersimpan ? `${tujuan.length} surat ditandai diserahkan` : 'Penanda gagal disimpan',
      description: tersimpan
        ? 'Daftar "belum diserahkan" sekarang kosong pada filter ini.'
        : 'Penanda tidak masuk ke data (kemungkinan koneksi/token). Coba lagi.',
      variant: tersimpan ? 'success' : 'destructive',
    });
  };

  // ── Hasil PDF — jsPDF download langsung (sama persis referensi) ─────────
  const handleHasilPDF = async (s: SpmbStudent) => {
    try {
      const { jsPDF } = await import('jspdf');
      const autoTable = (await import('jspdf-autotable')).default;

      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const PW = pdf.internal.pageSize.getWidth();
      const PH = pdf.internal.pageSize.getHeight();

      const fmtDate = (d: string) => d ? new Date(d).toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '-';

      // ── HEADER ──
      pdf.setFillColor(37, 99, 235);
      pdf.rect(0, 0, PW, 15, 'F');
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(14);
      pdf.setTextColor(255, 255, 255);
      pdf.text('HASIL TES SELEKSI PENERIMAAN MURID BARU', PW / 2, 10, { align: 'center' });
      pdf.setTextColor(0, 0, 0);

      let y = 25;
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(13);
      pdf.text('Pondok Pesantren Islamic Centre At Tauhid', PW / 2, y, { align: 'center' }); y += 7;
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(11);
      pdf.text('Bangka Belitung', PW / 2, y, { align: 'center' }); y += 6;
      pdf.setFontSize(10); pdf.setTextColor(100, 100, 100);
      pdf.text('Tahun Ajaran 2027/2028', PW / 2, y, { align: 'center' }); y += 10;
      pdf.setDrawColor(37, 99, 235); pdf.setLineWidth(0.8);
      pdf.line(20, y, PW - 20, y); y += 12;

      // ── SECTION: INFORMASI SANTRI ──
      pdf.setTextColor(0, 0, 0);
      pdf.setFillColor(239, 246, 255);
      pdf.rect(20, y, PW - 40, 10, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(37, 99, 235);
      pdf.text('INFORMASI CALON SANTRI', 25, y + 7); y += 15;

      const slot = s.jadwalId ? jadwalMap[s.jadwalId] : undefined;
      const resolvedTanggalTes = slot?.tanggal || details.tanggalTes;
      const resolvedJamTes = slot?.jam_mulai
        ? (slot.jam_selesai ? `${slot.jam_mulai} - ${slot.jam_selesai}` : slot.jam_mulai)
        : details.jamTes;

      const lH = 7; const lX = 25; const cX = 75; const vX = 80;
      const rows = [
        { l: 'No. Tes',            v: s.noTes || '-' },
        { l: 'Nama Lengkap',       v: details.namaSiswa || '-' },
        { l: 'Tempat, Tgl. Lahir', v: `${details.tempatLahir || '-'}, ${details.tanggalLahir ? fmtDate(details.tanggalLahir) : '-'}` },
        { l: 'Jenis Kelamin',      v: details.jenisKelamin || '-' },
        { l: 'NIK',                v: details.nik || '-' },
        { l: 'Nama Orang Tua',     v: details.namaOrangTua || '-' },
        { l: 'Kontak Orang Tua',   v: details.kontakOrtu || '-' },
        { l: 'Alamat',             v: s.data.alamat || '-' },
        { l: 'Lembaga',            v: kelompokLembaga(s) },
        { l: 'Tanggal Tes',        v: resolvedTanggalTes ? fmtDate(resolvedTanggalTes) : '-' },
        { l: 'Jam Tes',            v: resolvedJamTes ? `${resolvedJamTes} WIB` : '-' },
        { l: 'Status Tes',         v: s.status || 'BELUM DIUJI' },
        { l: 'Penguji',            v: s.penguji || 'Belum ditentukan' },
      ];
      rows.forEach((r, i) => {
        pdf.setTextColor(0, 0, 0);
        if (i % 2 === 0) { pdf.setFillColor(248, 250, 252); pdf.rect(20, y - 4, PW - 40, lH, 'F'); }
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.text(r.l, lX, y);
        pdf.setFont('helvetica', 'normal'); pdf.text(':', cX, y);
        if (r.l === 'Status Tes') {
          pdf.setTextColor(r.v === 'SUDAH DIUJI' ? 16 : 245, r.v === 'SUDAH DIUJI' ? 185 : 158, r.v === 'SUDAH DIUJI' ? 129 : 11);
          pdf.setFont('helvetica', 'bold');
        }
        const lines = pdf.splitTextToSize(r.v, PW - vX - 25);
        pdf.text(lines, vX, y);
        y += lH;
      }); y += 8;

      // ── SECTION: HASIL PENILAIAN ──
      pdf.setTextColor(0, 0, 0);
      pdf.setFillColor(239, 246, 255); pdf.rect(20, y, PW - 40, 10, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(37, 99, 235);
      pdf.text('HASIL PENILAIAN', 25, y + 7); y += 15;

      const nilaiAkhir = s.nilaiAkhir || 0;
      const kelulusan  = masaPerbaikanAktif(s) ? 'MASA PERBAIKAN' : (s.kelulusan || 'BELUM DINILAI');
      const bW = 70, bH = 30, bGap = 10;
      const bStartX = (PW - (bW * 2 + bGap)) / 2;

      // Box nilai akhir
      pdf.setFillColor(239, 246, 255); pdf.rect(bStartX, y, bW, bH, 'F');
      pdf.setDrawColor(37, 99, 235); pdf.setLineWidth(0.5); pdf.rect(bStartX, y, bW, bH, 'S');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(24); pdf.setTextColor(37, 99, 235);
      pdf.text(nilaiAkhir.toFixed(1), bStartX + bW / 2, y + 15, { align: 'center' });
      pdf.setFontSize(10); pdf.setTextColor(100, 100, 100);
      pdf.text('Nilai Akhir', bStartX + bW / 2, y + 23, { align: 'center' });

      // Box kelulusan
      const kColor = kelulusan === 'LULUS' ? [236,253,245] : kelulusan === 'TIDAK LULUS' ? [254,242,242] : [249,250,251];
      const kText  = kelulusan === 'LULUS' ? [16,185,129] : kelulusan === 'TIDAK LULUS' ? [239,68,68] : [107,114,128];
      const bx2 = bStartX + bW + bGap;
      pdf.setFillColor(kColor[0], kColor[1], kColor[2]); pdf.rect(bx2, y, bW, bH, 'F');
      pdf.setDrawColor(kText[0], kText[1], kText[2]); pdf.rect(bx2, y, bW, bH, 'S');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.setTextColor(kText[0], kText[1], kText[2]);
      pdf.text(kelulusan, bx2 + bW / 2, y + 15, { align: 'center' });
      pdf.setFontSize(10); pdf.setTextColor(100, 100, 100);
      pdf.text('Status Kelulusan', bx2 + bW / 2, y + 23, { align: 'center' });
      y += bH + 12;

      // ── SECTION: RINCIAN NILAI ──
      pdf.setTextColor(0, 0, 0);
      pdf.setFillColor(239, 246, 255); pdf.rect(20, y, PW - 40, 10, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(37, 99, 235);
      pdf.text('RINCIAN NILAI', 25, y + 7); y += 15;

      pdf.setTextColor(0, 0, 0); pdf.setFontSize(10);
      const detailRows: { l: string; v: string }[] = [];
      if (s.penilaianAnak) {
        const all = [...Object.values(s.penilaianAnak), ...Object.values(s.penilaianOrtu || {})];
        const avg = all.length ? (all.reduce((a,b)=>a+b,0)/all.length).toFixed(2) : '-';
        detailRows.push({ l: 'Nilai Wawancara (avg 1–5)', v: avg });
      }
      if (s.lembaga !== 'SDITA') {
        if (s.mathCorrect !== undefined) detailRows.push({ l: 'Tes Matematika', v: `${s.mathCorrect} dari 5 soal` });
        if (s.hafalanBenar !== undefined) detailRows.push({ l: 'Tes Hafalan',    v: `${s.hafalanBenar} dari ${batasBarisHafalan(testConfig, s.lembaga)} baris` });
      }
      detailRows.push({ l: 'Formula Penilaian', v: s.lembaga === 'SDITA' ? 'Wawancara 100%' : 'Wawancara 30% + Matematika 35% + Hafalan 35%' });

      detailRows.forEach((r, i) => {
        if (i % 2 === 0) { pdf.setFillColor(248, 250, 252); pdf.rect(20, y - 4, PW - 40, lH, 'F'); }
        pdf.setFont('helvetica', 'bold'); pdf.text(r.l, lX, y);
        pdf.setFont('helvetica', 'normal'); pdf.text(':', cX, y); pdf.text(r.v, vX, y);
        y += lH;
      }); y += 5;

      // ── SECTION: INFORMASI TAMBAHAN ──
      const catatanBersih = bersihkanCatatanAlamat(s.catatanPenguji);
      if (s.riwayatPenyakit || s.pekerjaanOrangTua || catatanBersih) {
        if (y > PH - 80) { pdf.addPage(); y = 20; }
        pdf.setFillColor(239, 246, 255); pdf.rect(20, y, PW - 40, 10, 'F');
        pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(37, 99, 235);
        pdf.text('INFORMASI TAMBAHAN', 25, y + 7); y += 15;
        pdf.setTextColor(0, 0, 0); pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10);
        const extras = [
          { l: 'Riwayat Penyakit', v: s.riwayatPenyakit },
          { l: 'Pekerjaan Orang Tua', v: s.pekerjaanOrangTua },
          { l: 'Catatan Penguji', v: catatanBersih },
        ];
        extras.forEach(({ l, v }) => {
          if (!v) return;
          pdf.setFont('helvetica', 'bold'); pdf.text(l + ':', lX, y); y += 6;
          pdf.setFont('helvetica', 'normal');
          const lines = pdf.splitTextToSize(v, PW - 50);
          pdf.text(lines, lX, y); y += lines.length * 5 + 5;
        });
      }

      // ── FOOTER ──
      pdf.setDrawColor(200, 200, 200); pdf.setLineWidth(0.3);
      pdf.line(20, PH - 20, PW - 20, PH - 20);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(8); pdf.setTextColor(100, 100, 100);
      pdf.text(`Dicetak pada: ${new Date().toLocaleString('id-ID')}`, 20, PH - 15);
      pdf.text('Sistem SPMB - Ponpes IC At Tauhid Bangka Belitung', PW / 2, PH - 15, { align: 'center' });

      pdf.save(`Hasil_Tes_${s.noTes}_${(details.namaSiswa || 'Santri').replace(/\s+/g,'_')}.pdf`);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal generate PDF', description: 'Coba lagi.', variant: 'destructive' });
    }
  };

  // ── Surat Keterangan — jsPDF ───────────────────────────────────────────────
  // Membangun dokumen PDF dan mengembalikannya (tanpa menyimpan) supaya pemanggil
  // bisa memilih: unduh saja, atau arsipkan + kirim ke Yayasan (perlu Blob).
  const bangunSuratKeterangan = async (s: SpmbStudent) => {
    try {
      if (masaPerbaikanAktif(s)) {
        toast({
          title: 'Masih masa perbaikan',
          description: `Surat keterangan belum dapat dibuat untuk ${s.data?.namaSiswa || 'peserta'} — status CADANGAN/TIDAK LULUS-nya belum ditetapkan. Selesaikan koreksi lalu tekan "✓ Tetapkan Hasil" di modal Uji & Nilai.`,
          variant: 'destructive',
        });
        return null;
      }
      const { jsPDF } = await import('jspdf');
      // Cast ke tipe data pendaftar: `|| {}` membuat TS menganggap properti
      // peserta tidak ada, padahal berkas ini selalu membacanya.
      const details = s.data || ({} as SpmbStudent['data']);

      const lembagaMap: Record<string, string> = {
        SDITA: "Sekolah Dasar Islam Tahfizh Al-Qur'an",
        SMPITA: "Sekolah Menengah Pertama Islam Tahfizh Al-Qur'an",
        SMAITA: "Sekolah Menengah Atas Islam Tahfizh Al-Qur'an",
        MTA: "Manzhumah Takhoshush Al-Qur'an",
      };
      const kepalaMap = KEPALA_LEMBAGA;

      const asramaRaw = (details.asrama || '').toUpperCase().trim();
      const isAsrama  = asramaRaw === 'ASRAMA' || asramaRaw === 'YA';
      const statusAsrama = isAsrama ? 'Asrama' : 'Non Asrama';
      const isAlumni   = String(details.alumni || '').toUpperCase() === 'YA';
      const statusAlumni = isAlumni ? 'Alumni' : 'Non Alumni';
      const isLulus      = s.kelulusan === 'LULUS';
      const isTidakLulus = s.kelulusan === 'TIDAK LULUS';
      const lembagaFull  = lembagaMap[s.lembaga] || s.lembaga;

      const normLembaga = (() => {
        const l = (s.lembaga || '').toUpperCase();
        if (l === 'SMPITA' || l === 'SMP') return 'SMPITA';
        if (l === 'SMAITA' || l === 'SMA') return 'SMAITA';
        if (l === 'SDITA'  || l === 'SD')  return 'SDITA';
        if (l === 'MTA')                    return 'MTA';
        return l;
      })();
      const isTk = isUnitTk(normLembaga, details);

      // Nama penanda tangan satu sumber dengan panel unggah TTD (src/lib/spmbKepala.ts).
      // TK terdaftar sebagai lembaga SDITA, tetapi kepalanya (dan TTD-nya) berbeda.
      // Kunci yang sama dipakai panel unggah tanda tangan — src/lib/spmbKepala.ts.
      const ttdKunci = (isTk ? 'TK' : normLembaga) as LembagaTtd;
      const kepala = kepalaMap[ttdKunci] || { nama: '-', niy: '-' };
      const fmt  = (n: number) => 'Rp ' + n.toLocaleString('id-ID') + ',-';

      // Level MTA (Setara SMP / Setara SMA) tidak tersimpan di data pendaftar — default Setara SMA.
      const mtaLevel: 'SMP' | 'SMA' = 'SMA';

      // Rincian biaya diambil dari daftar resmi di Management SPMB (spmb_biaya).
      const biayaSurat = resolveBiayaSurat(await ambilBiaya(), {
        lembaga: normLembaga, isTk, isAsrama, isAlumni, mtaLevel,
      });

      // Gambar TTD + stempel lembaga dari panel "Tanda Tangan Kepala Sekolah".
      // Gagal membaca tidak membatalkan surat — hasilnya seperti dulu (kosong).
      const pasanganTtd = await ambilTtdSurat()
        .then(map => map?.[ttdKunci] || null)
        .catch(() => null);

      const nomorUrut  = (s.noTes || '').match(/-(\d+)$/)?.[1]?.padStart(3,'0') || '001';
      const now        = new Date();
      const bulan      = String(now.getMonth() + 1).padStart(2, '0');
      const kodeLembaga = isTk ? 'TKTA' : (normLembaga || s.lembaga);
      const nomorSurat = `${nomorUrut}/SLP/${kodeLembaga}/${bulan}/${now.getFullYear()}`;
      const tglSurat   = now.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      const ttl        = details.tanggalLahir
        ? new Date(details.tanggalLahir).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : '-';

      // F4: 210 × 330 mm
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: [210, 330] });
      const PW = 210; const PH = 330;
      const lX = 20; const cX = 70; const vX = 75; const lH = 6;
      let y = 0;

      const textWrap = (text: string, maxW: number) => pdf.splitTextToSize(text, maxW);

      // Redaksi daftar ulang panjang — pindah halaman otomatis bila ruang tidak cukup.
      const siapkanRuang = (butuh: number) => {
        if (y + butuh > PH - 25) {
          pdf.addPage([PW, PH], 'portrait');
          y = 25;
        }
      };

      // ── KOP ── Meniru kop rapor (RaportPage.cetakRaport) supaya surat SPMB dan rapor
      // lembaga yang sama memakai kepala surat yang sama. TK tidak punya rapor, jadi
      // ikut gaya kop Yayasan seperti SD.
      const useYayasanKop = isTk || normLembaga === 'SDITA';
      const KOP_NAMA_LEMBAGA: Record<string, string> = {
        [TKTA]: "TK TAHFIZH AL QUR'AN AT-TAUHID",
        SDITA: "SD ISLAM TAHFIZH AL QUR'AN AT TAUHID",
        SMPITA: "SMP ISLAM TAHFIZH AL-QUR'AN AT-TAUHID",
        SMAITA: "SMA ISLAM TAHFIZH AL QUR'AN AT-TAUHID",
        MTA: "MANZHUMAH TAKHOSHUSH AL QUR'AN AT-TAUHID",
      };
      const kopLembaga = KOP_NAMA_LEMBAGA[isTk ? TKTA : normLembaga] || `${lembagaFull} At-Tauhid Pangkalpinang`;
      const kopAlamat = useYayasanKop
        ? 'Jl. Jebung Dalam Kel. Jerambah Gantung Kec. Gabek Pangkal Pinang'
        : 'Jl. Gerunggang Dalam RT 08 RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang Kota Pangkal Pinang';
      // Nama institusi untuk kalimat isi surat (bukan KOP).
      const lembagaInstitusi = isTk
        ? "TK Tahfizh Al-Qur'an At-Tauhid Pangkalpinang"
        : useYayasanKop
          ? "SD Islam Tahfizh Al-Qur'an At-Tauhid Pangkalpinang"
          : `${lembagaFull} At-Tauhid Pangkalpinang`;

      const kopMargin = 15;
      const logoTinggi = 24;      // tinggi optik kedua logo disamakan
      const logoLebarMaks = 26;   // ruang yang diperhitungkan untuk teks kop
      const kopTextW = PW - 2 * (kopMargin + logoLebarMaks);
      const pusatLogo = 19;       // sama seperti kop rapor: logo 7–31 mm, garis 34 mm
      const garisKop = 34;

      // Logo kiri: ponpes/yayasan. Logo kanan: logo lembaga.
      const [kopLogoKiri, kopLogoKanan] = await Promise.all([
        loadImageAsDataUrl(useYayasanKop ? KOP_LOGO_YAYASAN : KOP_LOGO_PONPES, { potong: true }),
        loadImageAsDataUrl(KOP_LOGO_LEMBAGA[isTk ? TKTA : normLembaga] || KOP_LOGO_PONPES, { potong: true }),
      ]);
      const gambarLogoKop = (img: { ratio: number; dataURL: string | null }, kanan: boolean) => {
        if (!img.dataURL) return;
        const r = img.ratio || 1;
        let h = logoTinggi, w = h * r;
        if (w > logoLebarMaks) { w = logoLebarMaks; h = w / r; }
        pdf.addImage(img.dataURL, 'PNG', kanan ? PW - kopMargin - w : kopMargin, pusatLogo - h / 2, w, h);
      };
      gambarLogoKop(kopLogoKiri, false);
      gambarLogoKop(kopLogoKanan, true);

      // Bila nama lembaga terpaksa dua baris: nama naik 2 mm, alamat naik 1 mm — persis pola rapor.
      const namaBaris = pdf.splitTextToSize(kopLembaga, kopTextW);
      const namaDuaBaris = namaBaris.length > 1;
      const kopBaris: { teks: string; ukuran: number; y: number; miring?: boolean; lebar?: number }[] = useYayasanKop
        ? [
            { teks: 'YAYASAN AT TAUHID AL ISLAMY BANGKA BELITUNG', ukuran: 11, y: 10 },
            { teks: 'KOTA PANGKAL PINANG', ukuran: 10, y: 14 },
            { teks: kopLembaga, ukuran: 14, y: 20 },
            { teks: kopAlamat, ukuran: 9, y: 25, miring: true },
            { teks: 'Kep. Bangka Belitung', ukuran: 9, y: 29, miring: true },
          ]
        : [
            { teks: 'PONDOK PESANTREN', ukuran: 10, y: 9 },
            { teks: 'ISLAMIC CENTRE AT-TAUHID BANGKA BELITUNG', ukuran: 10, y: 14 },
            { teks: kopLembaga, ukuran: 15, y: namaDuaBaris ? 21 : 23 },
            { teks: kopAlamat, ukuran: 7.5, y: namaDuaBaris ? 30 : 31, miring: true, lebar: kopTextW + 10 },
          ];
      kopBaris.forEach(b => {
        pdf.setFont('helvetica', b.miring ? 'italic' : 'bold');
        pdf.setFontSize(b.ukuran);
        pdf.setTextColor(0, 0, 0);
        pdf.text(b.teks === kopLembaga ? namaBaris : pdf.splitTextToSize(b.teks, b.lebar ?? kopTextW), PW / 2, b.y, { align: 'center' });
      });

      pdf.setDrawColor(26, 26, 26);
      pdf.setLineWidth(0.1);
      pdf.line(kopMargin, garisKop, PW - kopMargin, garisKop);

      // ── JUDUL SURAT ──
      y = 46;
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.setTextColor(0,0,0);
      pdf.text('SURAT KETERANGAN TES SPMB 2027/2028', PW/2, y, { align: 'center' }); y += 8;
      pdf.setFontSize(12);
      pdf.text(`Nomor : ${nomorSurat}`, PW/2, y, { align: 'center' }); y += 12;

      // ── PEMBUKA ──
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(11);
      const pembuka = textWrap(`Yang bertanda tangan di bawah ini, Kepala ${lembagaInstitusi} Provinsi Bangka Belitung, menerangkan bahwa:`, PW - 40);
      pdf.text(pembuka, lX, y); y += pembuka.length * lH + 6;

      // ── DATA SANTRI ──
      const dataRows = [
        ['Nama',              details.namaSiswa || '-'],
        ['Jenis Kelamin',     details.jenisKelamin || '-'],
        ['NIK',               details.nik || '-'],
        ['Tempat, Tgl. Lahir',`${details.tempatLahir || '-'}, ${ttl}`],
        ['Nama Orangtua',     details.namaOrangTua || '-'],
        ['Nomor Tes',         s.noTes || '-'],
        ['Status Alumni',     statusAlumni],
        ['Keterangan',        statusAsrama],
      ];
      pdf.setFontSize(11);
      dataRows.forEach(([l, v]) => {
        pdf.setFont('helvetica', 'bold');   pdf.text(l, lX + 5, y);
        pdf.setFont('helvetica', 'normal'); pdf.text(':', cX, y); pdf.text(v, vX, y);
        y += 5;
      }); y += 6;

      // ── ISI SURAT ──
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(11);
      if (isLulus) {
        // Nominal uang pangkal yang berlaku (varian terendah bila alumni punya 2 varian).
        const pangkalNilai = biayaSurat && biayaSurat.pangkal.length > 0
          ? Math.min(...biayaSurat.pangkal.map(p => p.nilai))
          : 0;
        const tahap25 = Math.round(pangkalNilai * 0.25);
        const tahap50 = Math.round(pangkalNilai * 0.5);

        const tulis = (
          text: string,
          gap = 3,
          style: { bold?: boolean; size?: number; indent?: number } = {},
        ) => {
          pdf.setFont('helvetica', style.bold ? 'bold' : 'normal');
          pdf.setFontSize(style.size || 11);
          pdf.setTextColor(0, 0, 0);
          const lines = textWrap(text, PW - 40 - (style.indent || 0));
          siapkanRuang(lines.length * lH + gap);
          pdf.text(lines, lX + (style.indent || 0), y);
          y += lines.length * lH + gap;
        };

        tulis(`dinyatakan LULUS dari tes seleksi penerimaan peserta didik baru Tahun Ajaran 2027/2028.`);
        tulis(`Status: ${statusAlumni} - ${statusAsrama}`, 6);

        tulis('Mohon untuk segera melakukan daftar ulang dengan ketentuan:', 6);

        tulis('1. Membayar kewajiban uang pangkal', 4, { bold: true });

        tulis('Pembayaran uang pangkal selambat-lambatnya 14 hari kalender setelah tanggal surat keterangan lulus ini, dengan pilihan:', 6);

        tulis('a. Pembayaran sekaligus', 3, { bold: true });
        tulis(`Pembayaran seluruh uang pangkal sebesar ${fmt(pangkalNilai)}.`, 6);

        tulis('b. Pembayaran bertahap', 3, { bold: true });
        tulis(`- Tahap pertama: sekurang-kurangnya 25% atau sejumlah ${fmt(tahap25)}, dibayarkan paling lambat 14 hari kalender setelah tanggal surat ini.`, 2, { indent: 4 });
        tulis(`- Tahap kedua: sekurang-kurangnya 25% atau sejumlah ${fmt(tahap25)}, dibayarkan selambat-lambatnya 30 hari kalender setelah pembayaran pertama.`, 2, { indent: 4 });
        tulis(`- Tahap ketiga: sekurang-kurangnya 50% atau sejumlah ${fmt(tahap50)}, dibayarkan selambat-lambatnya 30 hari kalender setelah pembayaran kedua.`, 6, { indent: 4 });

        tulis(`Dengan demikian, seluruh uang pangkal sebesar ${fmt(pangkalNilai)} harus sudah lunas paling lambat 64 hari kalender setelah tanggal surat ini.`, 6);

        tulis('2. Menyerahkan surat pernyataan ke Staf Tata Usaha sekolah.', 3);
        tulis('3. Melakukan pengukuran baju di Staf Tata Usaha sekolah.', 6);

        tulis('Pembayaran tunai bisa langsung ke kasir sekolah pada jam operasional 06.50 WIB s/d 11.45 WIB, atau dapat dilakukan pembayaran melalui Aplikasi Hijrah:', 3);
        tulis('Link aplikasi pembayaran Hijrah:', 2);
        tulis(HIJRAH_PAYMENT_URL, 8);

        tulis(`Rincian biaya sesuai status: ${statusAlumni} - ${statusAsrama}`, 3);

        // Tabel biaya — nominal bersumber dari daftar biaya resmi Management SPMB
        const tW = 170; const c1 = 120; const c2 = 50; const rH = 8;
        siapkanRuang(rH * 2);
        pdf.setFillColor(37,99,235); pdf.rect(lX, y, tW, rH, 'F');
        pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold'); pdf.setFontSize(10);
        pdf.text('RINCIAN BIAYA', lX+3, y+5.5);
        pdf.text('NOMINAL', lX+c1+3, y+5.5); y += rH;
        pdf.setTextColor(0,0,0); pdf.setFont('helvetica','normal'); pdf.setFontSize(10);

        const biayaRows: [string, string][] = biayaSurat && biayaSurat.pangkal.length > 0
          ? biayaSurat.pangkal.map(p => [p.label, fmt(p.nilai)] as [string, string])
          : [['Uang Pangkal', '-']];
        biayaRows.push([
          biayaSurat ? `${biayaSurat.sppLabel} Juli 2027` : 'SPP Juli 2027',
          biayaSurat ? fmt(biayaSurat.spp) : '-',
        ]);

        biayaRows.forEach(([label, val], i) => {
          siapkanRuang(rH);
          if (i%2===0) { pdf.setFillColor(248,250,252); pdf.rect(lX, y, tW, rH, 'F'); }
          pdf.setDrawColor(200,200,200); pdf.setLineWidth(0.3);
          pdf.rect(lX, y, c1, rH); pdf.rect(lX+c1, y, c2, rH);
          const labelLines = textWrap(label, c1 - 6);
          pdf.text(labelLines.slice(0, 1), lX+3, y+5.5);
          if (labelLines.length > 1) pdf.setFontSize(8);
          if (labelLines.length > 1) pdf.text(labelLines.slice(1, 2), lX+3, y+5.5 + 3);
          pdf.setFontSize(10);
          pdf.text(val, lX+c1+c2-3, y+5.5, { align: 'right' }); y += rH;
        });
        siapkanRuang(rH);
        pdf.setFillColor(37,99,235); pdf.rect(lX, y, tW, rH, 'F');
        pdf.setTextColor(255,255,255); pdf.setFont('helvetica','bold');
        pdf.text('TOTAL BIAYA', lX+3, y+5.5);
        pdf.text(biayaSurat ? fmt(biayaSurat.total) : '-', lX+c1+c2-3, y+5.5, { align: 'right' });
        pdf.setTextColor(0,0,0); y += rH + 4;

        const catatanBiaya = !biayaSurat
          ? '*Rincian biaya belum tersedia — hubungi bagian keuangan.'
          : biayaSurat.pangkal.length > 1
            ? '*Uang pangkal alumni menyesuaikan riwayat jenjang/asrama; TOTAL memakai varian terendah.'
            : '';
        if (catatanBiaya) {
          pdf.setFont('helvetica', 'italic'); pdf.setFontSize(8); pdf.setTextColor(120,120,120);
          siapkanRuang(6);
          pdf.text(catatanBiaya, lX, y);
          pdf.setTextColor(0,0,0);
          y += 6;
        }
        y += 8;
      } else if (isTidakLulus) {
        const paraGagal = [
          `Dengan penuh hormat, kami mengucapkan terima kasih atas partisipasi Bapak/Ibu dan ananda yang telah mengikuti proses seleksi SPMB di ${lembagaInstitusi}.`,
          `Berdasarkan hasil evaluasi seleksi, kami sampaikan bahwa untuk saat ini ananda belum dapat dinyatakan lulus dalam seleksi penerimaan siswa baru tahun pelajaran 2027/2028.`,
          `Kami sangat menghargai semangat belajar ananda. Semoga Allah Subhanahu wa Ta'ala senantiasa memberikan keberkahan dan kemudahan dalam setiap langkah ananda.`,
          `Demikian informasi ini kami sampaikan. Atas perhatian dan kerja sama Bapak/Ibu kami ucapkan terima kasih.`,
        ];
        paraGagal.forEach(p => {
          const lines = textWrap(p, PW - 40);
          siapkanRuang(lines.length * lH + 5);
          pdf.text(lines, lX, y); y += lines.length * lH + 5;
        }); y += 6;
      } else {
        const lines = textWrap('Rincian biaya akan disampaikan setelah proses seleksi selesai.', PW - 40);
        siapkanRuang(lines.length * lH + 10);
        pdf.text(lines, lX, y); y += lines.length * lH + 10;
      }

      // ── TTD ──
      // Pastikan blok tanda tangan + tembusan tidak terpotong ke halaman berikutnya.
      const sigX = 130;
      siapkanRuang(58);
      pdf.setFont('helvetica','normal'); pdf.setFontSize(11); pdf.setTextColor(0,0,0);
      pdf.text(`Pangkalpinang, ${tglSurat}`, sigX, y); y += 7;
      pdf.text('Kepala Sekolah,', sigX, y);
      const yAreaTtd = y + 2;
      y += 28;

      // Tengah kolom = tengah nama kepala sekolah (bukan offset tetap), supaya
      // stempel & tanda tangan tidak bergeser saat nama pendek atau panjang.
      // Ditarik 7 mm (≈20 pt) ke kiri dari tengah nama.
      pdf.setFont('helvetica', 'bold');
      const cx = sigX + Math.max(28, pdf.getTextWidth(kepala.nama)) / 2 - 7;

      if (pasanganTtd) {
        const [gambarTtd, gambarStempel] = await Promise.all([
          pasanganTtd.tandaTangan ? loadImageAsDataUrl(pasanganTtd.tandaTangan) : Promise.resolve(null),
          pasanganTtd.stempel ? loadImageAsDataUrl(pasanganTtd.stempel) : Promise.resolve(null),
        ]);
        const sisip = (
          img: { ratio: number; dataURL: string | null } | null,
          maksW: number, maksH: number, xTengah: number, yAtas: number
        ) => {
          if (!img?.dataURL) return;
          const r = img.ratio || 1;
          let w = maksW;
          let h = w / r;
          if (h > maksH) { h = maksH; w = h * r; }
          try { pdf.addImage(img.dataURL, 'PNG', xTengah - w / 2, yAtas, w, h); }
          catch (err) { console.warn('[surat] gambar TTD dilewati:', err); }
        };
        // Kolom tanda tangan: 130 s/d 195 mm. Stempel di kiri, tanda tangan
        // ditulis setelahnya agar sedikit menindih tepi kanan stempel — sama
        // seperti PDF memo (services/memoPdfService.ts). Bawah gambar sengaja
        // mepet ke nama (±2 mm) supaya tidak terlihat menggantung.
        if (gambarTtd?.dataURL && gambarStempel?.dataURL) {
          sisip(gambarStempel, 22, 21, cx - 10, yAreaTtd);
          sisip(gambarTtd, 46, 20, cx + 14, yAreaTtd + 1);
        } else if (gambarTtd?.dataURL) {
          sisip(gambarTtd, 46, 20, cx + 4, yAreaTtd + 2);
        } else {
          sisip(gambarStempel, 24, 21, cx, yAreaTtd);
        }
      }

      pdf.setFont('helvetica','bold');
      pdf.text(kepala.nama, sigX, y); y += 6;
      pdf.setFont('helvetica','normal');
      pdf.text(`NIY. ${kepala.niy}`, sigX, y); y += 14;

      // ── TEMBUSAN ──
      pdf.setFontSize(10);
      pdf.text('Tembusan :', lX, y); y += 5;
      ['Ketua Panitia PPDB Tahun Ajaran 2027/2028','Staf Administrasi Sistem Yayasan','Staf Keuangan Yayasan']
        .forEach(t => { pdf.text('- ' + t, lX+5, y); y += 5; });

      const namaBerkas = `Surat_Keterangan_${s.noTes || 'peserta'}_${(details.namaSiswa || 'Santri').replace(/\s+/g, '_')}.pdf`;
      return { pdf, namaBerkas, nomorSurat, judul: `Surat Keterangan — ${details.namaSiswa || 'Santri'}`, lembaga: normLembaga, details };
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal generate PDF', description: 'Coba lagi.', variant: 'destructive' });
      return null;
    }
  };

  /** Tombol "Surat" lama: hanya unduh ke perangkat. */
  const handleSuratKeterangan = async (s: SpmbStudent) => {
    const hasil = await bangunSuratKeterangan(s);
    if (hasil) hasil.pdf.save(hasil.namaBerkas);
  };

  /**
   * Cegah duplikasi arsip: satu nomor surat hanya boleh masuk arsip Yayasan sekali.
   * Kegagalan jaringan dianggap "belum ada" agar panitia tetap bisa menyimpan.
   */
  const cekArsipSurat = async (nomor: string) => {
    try {
      const daftar = await listSurat();
      return daftar.find(x => (x.nomorSurat || '') === nomor) || null;
    } catch {
      return null;
    }
  };

  /**
   * Arsipkan surat + kirim ke Yayasan (Panitia/TU/Admin).
   *
   * Dokumen yang naik ke arsip adalah PDF yang BARUSAJA dibangun di sini, jadi
   * isinya identik dengan yang diunduh — tidak ada salinan kedua yang bisa
   * berbeda redaksi. Setelah tersimpan, Yayasan membukanya di menu
   * "Surat untuk Yayasan"; versi bertanda tangan (setelah distempel) menyusul
   * lewat tombol "Unggah versi TTD" di halaman itu.
   */
  const handleArsipSuratKeterangan = async (s: SpmbStudent) => {
    if (arsipSuratBusy) return;
    const hasil = await bangunSuratKeterangan(s);
    if (!hasil) return;
    const { pdf, namaBerkas, nomorSurat, judul, lembaga, details } = hasil;

    const sudahAda = await cekArsipSurat(nomorSurat);
    if (sudahAda) {
      toast({
        title: 'Surat ini sudah terarsip',
        description: `Nomor ${nomorSurat} sudah ada di arsip Yayasan. Buka ulang berkasnya lewat menu Surat untuk Yayasan, atau unduh ulang dari sini.`,
      });
      return;
    }

    setArsipSuratBusy(s.id);
    try {
      const blob = pdf.output('blob');
      await buatSurat({
        jenis: JENIS_SPMB_SURAT_KETERANGAN,
        judul,
        nomorSurat,
        refTable: 'spmb_students',
        refId: s.id,
        kepada: details.namaSiswa || 'Calon Santri',
        lembaga,
        sumber: 'generate_app',
        kirimKeYayasan: true,
        blob,
        filename: namaBerkas,
      });
      pdf.save(namaBerkas);
      toast({
        title: 'Surat terkirim ke Yayasan',
        description: `${nomorSurat} — Yayasan dapat membukanya di menu "Surat untuk Yayasan". Setelah ditandatangani & distempel, unggah PDF-nya di sana sebagai versi bertanda tangan.`,
      });
    } catch (err: any) {
      console.error('[SPMB] gagal mengarsipkan surat:', err);
      toast({
        variant: 'destructive',
        title: 'Gagal mengirim ke Yayasan',
        description: err?.message || 'Berkas tetap dapat diunduh dari tombol Surat.',
      });
    } finally {
      setArsipSuratBusy(null);
    }
  };

  // ── Download Kartu Peserta — jsPDF download langsung ─────────────────────
  const handleKartuPeserta = async (s: SpmbStudent) => {
    try {
      const { jsPDF } = await import('jspdf');
      const d: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
      const slot = s.jadwalId ? jadwalMap[s.jadwalId] : undefined;
      const rawTanggalTes = slot?.tanggal || d.tanggalTes;
      const rawJamTes = slot?.jam_mulai
        ? (slot.jam_selesai ? `${slot.jam_mulai} - ${slot.jam_selesai}` : slot.jam_mulai)
        : d.jamTes;

      const fmtDate = (ds: string, opts: Intl.DateTimeFormatOptions) =>
        ds ? new Date(ds).toLocaleDateString('id-ID', opts) : '-';

      const tgl = fmtDate(rawTanggalTes || '', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      const ttl = fmtDate(d.tanggalLahir || '', { day: 'numeric', month: 'long', year: 'numeric' });

      // A5 portrait: 148 × 210 mm
      const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });
      const PW = 148;

      // ── BORDER ──
      pdf.setDrawColor(0); pdf.setLineWidth(1);
      pdf.rect(8, 8, PW - 16, 210 - 16);
      pdf.setLineWidth(0.3);
      pdf.rect(10, 10, PW - 20, 210 - 20);

      let y = 22;

      // ── JUDUL ──
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(14); pdf.setTextColor(0,0,0);
      pdf.text('KARTU PESERTA TES', PW / 2, y, { align: 'center' }); y += 7;
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(80,80,80);
      pdf.text('SPMB Ponpes IC At Tauhid  ·  Bangka Belitung', PW / 2, y, { align: 'center' }); y += 8;

      // ── NOMOR TES BOX ──
      pdf.setFillColor(30, 126, 52);
      pdf.rect(15, y, PW - 30, 14, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(18); pdf.setTextColor(255,255,255);
      pdf.text(`NO TES: ${s.noTes || '-'}`, PW / 2, y + 9.5, { align: 'center' });
      y += 20;

      // ── DATA SANTRI ──
      pdf.setFontSize(9); pdf.setTextColor(0,0,0);
      const rows: [string, string][] = [
        ['Nama Lengkap',    d.namaSiswa    || '-'],
        ['Tempat, Tgl Lahir', `${d.tempatLahir || '-'}, ${ttl}`],
        ['Jenis Kelamin',   d.jenisKelamin  || '-'],
        ['NIK',             d.nik           || '-'],
        ['Nama Orang Tua',  d.namaOrangTua  || '-'],
        ['Kontak WA',       d.kontakOrtu    || '-'],
        ['Lembaga',         kelompokLembaga(s) ],
        ['Status Asrama',   d.asrama        || '-'],
      ];
      rows.forEach(([label, value], i) => {
        if (i % 2 === 0) { pdf.setFillColor(248, 250, 252); pdf.rect(15, y - 3.5, PW - 30, 6, 'F'); }
        pdf.setFont('helvetica', 'bold');   pdf.text(label,  15,  y);
        pdf.setFont('helvetica', 'normal'); pdf.text(':',    58,  y);
                                            pdf.text(value,  61,  y);
        y += 6;
      });

      // ── GARIS ──
      y += 2;
      pdf.setDrawColor(180,180,180); pdf.setLineWidth(0.3);
      pdf.line(15, y, PW - 15, y); y += 6;

      // ── JADWAL TES ──
      pdf.setFillColor(21, 101, 192);
      pdf.rect(15, y, PW - 30, 16, 'F');
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(10); pdf.setTextColor(255,255,255);
      pdf.text('JADWAL TES', PW / 2, y + 5.5, { align: 'center' });
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9);
      pdf.text(`${tgl}  |  ${rawJamTes ? rawJamTes + ' WIB' : '-'}`, PW / 2, y + 12, { align: 'center' });
      y += 22;

      // ── LEMBAGA ADDRESS (sesuai referensi) ──
      const alamatMap: Record<string, string> = {
        SDITA:  'Jl. Jebung Dalam, Kec. Jerambah Gantung, Kota Pangkalpinang',
        SMPITA: 'Jl. Gerunggang Dalam RT.08 RW.03, Kel. Air Kepala Tujuh, Kota Pangkalpinang',
        SMAITA: 'Jl. Gerunggang Dalam RT.08 RW.03, Kel. Air Kepala Tujuh, Kota Pangkalpinang',
        MTA:    'Jl. Gerunggang Dalam RT.08 RW.03, Kel. Air Kepala Tujuh, Kota Pangkalpinang',
      };
      const alamat = alamatMap[s.lembaga] || '-';
      pdf.setFont('helvetica', 'bold'); pdf.setFontSize(8); pdf.setTextColor(0,0,0);
      pdf.text('LOKASI TES:', 15, y); y += 5;
      pdf.setFont('helvetica', 'normal');
      const alamatLines = pdf.splitTextToSize(alamat, PW - 30);
      pdf.text(alamatLines, 15, y); y += alamatLines.length * 4 + 5;

      // ── CATATAN ──
      pdf.setFont('helvetica', 'italic'); pdf.setFontSize(8); pdf.setTextColor(60,60,60);
      ['• Hadir 15 menit sebelum jadwal tes', '• Bawa alat tulis', '• Berpakaian rapi dan sopan', '• Kartu ini wajib dibawa saat tes']
        .forEach(note => { pdf.text(note, 15, y); y += 5; });

      pdf.save(`Kartu_Peserta_${s.noTes || 'noTes'}.pdf`);
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal generate kartu', description: 'Coba lagi.', variant: 'destructive' });
    }
  };

  const handleExportExcel = () => {
    const textCell = (val: any) => ({
      t: 's' as const,
      v: val !== undefined && val !== null ? String(val) : '-',
      z: '@'
    });

    const headers = [
      'No', 'No. Tes', 'Nama Santri', 'Lembaga', 'JK', 'NIK',
      'Tempat Lahir', 'Tanggal Lahir', 'Nama Ortu/Wali', 'No. WA Ortu',
      'Asrama', 'Status Kelulusan', 'Nilai Akhir', 'Penguji'
    ];

    const rows = filteredStudents.map((s, idx) => {
      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
      const asr = (details.asrama || '').toUpperCase().trim();
      const statusAsrama = (asr.includes('ASRAMA') && !asr.includes('NON')) || asr === 'YA' ? 'Asrama' : 'Non Asrama';

      return [
        idx + 1,
        textCell(s.noTes || '-'),
        textCell(details.namaSiswa || '-'),
        textCell(kelompokLembaga(s)),
        textCell(details.jenisKelamin || '-'),
        textCell(details.nik || '-'),
        textCell(details.tempatLahir || '-'),
        textCell(details.tanggalLahir || '-'),
        textCell(details.namaOrangTua || '-'),
        textCell(details.kontakOrtu || '-'),
        textCell(statusAsrama),
        textCell(masaPerbaikanAktif(s) ? 'MASA PERBAIKAN (belum ditetapkan)' : (s.kelulusan || 'BELUM DIUJI')),
        Number(s.nilaiAkhir || 0),
        textCell(s.penguji || '-')
      ];
    });

    const worksheet = XLSX.utils.aoa_to_sheet([headers, ...rows]);

    const colWidths = headers.map((h, colIdx) => {
      let maxLen = h.length;
      rows.forEach(row => {
        const cell = row[colIdx];
        const val = typeof cell === 'object' && cell !== null && 'v' in cell ? String(cell.v) : String(cell ?? '');
        if (val.length > maxLen) maxLen = val.length;
      });
      return { wch: Math.min(Math.max(maxLen + 3, 10), 40) };
    });
    worksheet['!cols'] = colWidths;

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Data SPMB');
    XLSX.writeFile(workbook, `Data_SPMB_${filterLembaga}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  // ── Unduh lembar ujian SPMB sebagai berkas PDF (tanpa jendela cetak browser) ──
  const identitasUjianPdf = () => {
    const s = selectedStudentForTest;
    const slot = s?.jadwalId ? jadwalMap[s.jadwalId] : undefined;
    const rawTanggalTes = slot?.tanggal || s?.data?.tanggalTes;
    return {
      noTes: s?.noTes,
      namaSantri: s?.data?.namaSiswa,
      tanggalTes: rawTanggalTes
        ? new Date(rawTanggalTes).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })
        : undefined,
      penguji: namaPenguji && namaPenguji !== BELUM_PENGUJI ? namaPenguji : undefined,
    };
  };

  const unduhSoalMathPDF = async (mode: 'peserta' | 'penguji') => {
    const lembaga = selectedStudentForTest?.lembaga || 'SMPITA';
    try {
      const filename = await downloadSpmbMathExamPdf(
        lembaga,
        testConfig?.mathQuestions?.[lembaga] || [],
        mode,
        identitasUjianPdf()
      );
      toast({ title: 'PDF soal tersimpan', description: filename });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal membuat PDF soal', description: (err as Error).message, variant: 'destructive' });
    }
  };

  /** Kriteria aktif untuk modal nilai & lembar PDF; tanpa bank tersimpan, pakai standar lembaga. */
  const rubrikPenilaian = (): LembagaRubrikConfig => {
    const kunci = selectedStudentForTest ? kelompokLembaga(selectedStudentForTest) : 'SMPITA';
    const cfg = testConfig?.rubrik?.[kunci] || getDefaultRubrikForLembaga(kunci);
    const standar = getKriteriaByLembaga(kunci);
    const lengkap = (category: 'anak' | 'ortu'): RubrikItem[] => {
      const aktif = (cfg[category] || []).filter((i) => i.active);
      if (aktif.length > 0) return aktif;
      return standar[category].map((name, idx) => ({
        id: `${category}_fb_${idx}`,
        name,
        category,
        active: true,
        order: idx + 1,
        criteria: KRITERIA_PENILAIAN_STANDAR[category],
      }));
    };
    return { anak: lengkap('anak'), ortu: lengkap('ortu') };
  };

  const unduhRubrikPDF = async (mode: ModeRubrikPdf) => {
    // Kelompok, bukan kolom lembaga: santri TK tersimpan sebagai SDITA padahal rubriknya TKTA.
    const lembaga = selectedStudentForTest ? kelompokLembaga(selectedStudentForTest) : 'SMPITA';
    try {
      const filename = await downloadSpmbRubrikExamPdf(lembaga, rubrikPenilaian(), mode, identitasUjianPdf());
      toast({ title: 'PDF rubrik tersimpan', description: filename });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal membuat PDF rubrik',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  const unduhLembarHafalanPDF = async () => {
    const lembaga = selectedStudentForTest?.lembaga || 'SMPITA';
    try {
      const filename = await downloadSpmbHafalanExamPdf(
        lembaga,
        testConfig?.hafalanQuestions?.[lembaga] || [],
        identitasUjianPdf()
      );
      toast({ title: 'PDF lembar hafalan tersimpan', description: filename });
    } catch (err) {
      console.error(err);
      toast({
        title: 'Gagal membuat PDF lembar hafalan',
        description: (err as Error).message,
        variant: 'destructive',
      });
    }
  };

  if (authLoading) {
    return (
      <div className="container mx-auto p-12 text-center my-16">
        <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-800 dark:text-primary mb-3" />
        <p className="text-sm font-semibold text-muted-foreground">Memverifikasi hak akses pengguna...</p>
      </div>
    );
  }

  if (!isAllowedRole) {
    return (
      <div className="container mx-auto p-8 max-w-lg text-center my-16">
        <Card className="rounded-3xl border-destructive/30 bg-destructive/10 p-6">
          <CardContent className="space-y-4 pt-4">
            <div className="w-12 h-12 rounded-full bg-destructive/10 text-destructive dark:text-red-300 flex items-center justify-center mx-auto">
              <Lock className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-foreground">Akses Terbatas</h2>
            <p className="text-xs text-muted-foreground">
              {spmbAccess.roleHint}
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="bg-gradient-to-br from-slate-50 via-white to-emerald-50/30 dark:from-slate-950 dark:via-slate-900 dark:to-emerald-950/20">
      <div className="max-w-7xl mx-auto px-3 sm:px-5 py-4 sm:py-5 space-y-4 animate-in fade-in duration-300">

      {/* ─── TOP BAR — Premium Header ─── */}
      <div className="flex items-center justify-between gap-3">
        {/* Left: title + badge */}
        <div className="flex items-center gap-3 min-w-0">
          {/* Icon accent */}
          <div className="hidden sm:flex w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-500 to-teal-600 items-center justify-center shadow-lg shadow-primary/20 flex-shrink-0">
            <GraduationCap className="w-5 h-5 text-white" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-lg font-extrabold text-foreground dark:text-foreground tracking-tight truncate">
                {spmbAccess.title}
              </h1>
              {/* Chip kapasitas peran — tidak dipasang pada mode pantau (permintaan user
                  2026-10-10: teks "Pengawas · baca-saja" dihapus dari judul halaman). */}
              {spmbMode !== 'pantau' && (
                <span className={`inline-flex items-center gap-1 text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                  spmbMode === 'kelola'
                    ? 'bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary border-primary/30 dark:border-primary/60'
                    : 'bg-info/10 dark:bg-info/10 text-info dark:text-info border-info/30 dark:border-info/60'
                }`}>
                  {spmbMode === 'kelola' ? 'Panitia · akses penuh' : 'Penguji · menilai tes'}
                </span>
              )}
              {isRestrictedByInstitution && (
                <span className="inline-flex items-center gap-1 bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning text-[10px] font-bold px-2.5 py-1 rounded-full border border-warning/30 dark:border-warning/60">
                  <Lock className="w-2.5 h-2.5" />{userInst}
                </span>
              )}
            </div>
            <p className="text-[11px] text-muted-foreground dark:text-muted-foreground font-medium mt-0.5 hidden sm:block">
              Penerimaan &amp; Seleksi Murid Baru · Ponpes IC At-Tauhid
            </p>
          </div>
        </div>

        {/* Right: action buttons */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => loadData()}
            disabled={loading}
            aria-label="Refresh data"
            className="flex items-center justify-center w-9 h-9 rounded-xl border border-border dark:border-border bg-white dark:bg-muted text-muted-foreground hover:bg-muted/50 hover:border-border dark:hover:bg-muted/80 transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-primary disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-emerald-800 dark:text-primary' : ''}`} />
          </button>
          <button
            onClick={handleExportExcel}
            aria-label="Export Excel"
            className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-primary/30 dark:border-primary/60 bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary text-xs font-semibold hover:bg-primary/10 dark:hover:bg-primary/10 transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-primary"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Export</span>
            <span className="sm:hidden">XLS</span>
          </button>
          {canManage && (
            <button
              onClick={() => setIsSyncConfirmOpen(true)}
              aria-label="Sinkron Hijrah API"
              className="flex items-center gap-1.5 h-9 px-3 rounded-xl border border-border dark:border-border bg-white dark:bg-muted text-muted-foreground dark:text-muted-foreground text-xs font-semibold hover:bg-muted/50 hover:text-foreground dark:hover:bg-muted/80 transition-all shadow-sm focus-visible:ring-2 focus-visible:ring-ring"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Sync</span>
            </button>
          )}
        </div>
      </div>

      {/* Banner kapasitas peran sengaja tidak dipasang (permintaan user 2026-10-10):
          halaman ini tidak menampilkan teks "Mode pemantauan — …" di bawah judul.
          Penjelasannya muncul lewat toast saat aksi tulis dicegah blockIfReadOnly(). */}

      {/* ─── STATISTIK — Premium stat cards ─── */}
      <div
        className="scrollbar-hide flex gap-2.5 overflow-x-auto pb-0.5"
        style={{ scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch' }}
      >
        {/* ─ Card "Semua" ─ */}
        {!isRestrictedByInstitution && (() => {
          const isActive = filterLembaga === 'ALL';
          return (
            <button
              onClick={() => setFilterLembaga('ALL')}
              style={{ scrollSnapAlign: 'start', minWidth: 96, flexShrink: 0 }}
              className={[
                'relative flex flex-col items-center justify-center rounded-2xl border-2 py-3.5 px-2 transition-all duration-200',
                'focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none',
                isActive
                  ? 'bg-gradient-to-br from-emerald-500 to-teal-600 border-primary text-white shadow-lg shadow-primary/25'
                  : 'bg-white dark:bg-muted/80 border-border dark:border-border hover:border-primary/30 hover:shadow-md text-foreground dark:text-foreground',
              ].join(' ')}
            >
              {isActive && <div className="absolute inset-0 rounded-2xl bg-white/10 pointer-events-none" />}
              <span className={`text-[9px] font-bold uppercase tracking-widest leading-none mb-2 ${isActive ? 'text-emerald-100' : 'text-muted-foreground dark:text-muted-foreground'}`}>Semua</span>
              <span className="text-2xl font-black leading-none tabular-nums">{students.length}</span>
              <span className={`text-[9px] font-medium mt-1.5 leading-none ${isActive ? 'text-emerald-100/80' : 'text-slate-500 dark:text-slate-400'}`}>pendaftar</span>
            </button>
          );
        })()}

        {/* ─ Chip per lembaga ─ */}
        {[
          { key: TKTA,   label: 'TKTA',   accent: 'from-pink-500 to-rose-600',    ring: 'ring-info',   hoverBorder: 'hover:border-info/30'  },
          { key: 'SDITA',  label: 'SDITA',  accent: 'from-blue-500 to-sky-600',   ring: 'ring-info',   hoverBorder: 'hover:border-info/30'  },
          { key: 'SMPITA', label: 'SMPITA', accent: 'from-emerald-500 to-teal-600', ring: 'ring-primary', hoverBorder: 'hover:border-primary/30' },
          { key: 'SMAITA', label: 'SMAITA', accent: 'from-violet-500 to-purple-600', ring: 'ring-info', hoverBorder: 'hover:border-info/30' },
          { key: 'MTA',    label: 'MTA',    accent: 'from-orange-500 to-amber-600', ring: 'ring-warning', hoverBorder: 'hover:border-warning/30'  },
        ].map(item => {
          const isActive = filterLembaga === item.key;
          const count = lembagaCounts[item.key] || 0;
          // Kepsek/TU hanya melihat lembaganya, tapi TK tetap boleh dibuka oleh
          // pejabat SD karena konfigurasi tes/jadwal keduanya memakai SDITA.
          const locked = isRestrictedByInstitution
            && lembagaKonfigurasi(userInst) !== lembagaKonfigurasi(item.key);
          return (
            <button
              key={item.key}
              onClick={() => { if (!locked) setFilterLembaga(isActive ? 'ALL' : item.key); }}
              disabled={locked}
              style={{ scrollSnapAlign: 'start', minWidth: 88, flexShrink: 0 }}
              className={[
                'relative flex flex-col items-center justify-center rounded-2xl border-2 py-3.5 px-2 transition-all duration-200',
                'focus-visible:ring-2 focus-visible:outline-none',
                locked ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer',
                isActive
                  ? `bg-gradient-to-br ${item.accent} border-transparent text-white shadow-lg ${item.ring} shadow-current/20`
                  : `bg-white dark:bg-muted/80 border-border dark:border-border ${item.hoverBorder} hover:shadow-md text-foreground dark:text-foreground`,
              ].join(' ')}
            >
              {isActive && <div className="absolute inset-0 rounded-2xl bg-white/10 pointer-events-none" />}
              <span className={`text-[9px] font-bold uppercase tracking-widest leading-none mb-2 ${isActive ? 'text-white/80' : 'text-muted-foreground dark:text-muted-foreground'}`}>{item.label}</span>
              <span className="text-2xl font-black leading-none tabular-nums">{count}</span>
              <span className={`text-[9px] font-medium mt-1.5 leading-none ${isActive ? 'text-white/70' : 'text-slate-500 dark:text-slate-400'}`}>pendaftar</span>
            </button>
          );
        })}

        {/* ─ Divider ─ */}
        <div className="self-stretch flex items-center px-0.5">
          <div className="w-px h-12 bg-muted dark:bg-muted rounded-full" />
        </div>

        {/* ─ Stat status cards ─
            "Perbaikan" hanya muncul bila ada peserta yang sedang diberi kesempatan
            ulang, supaya jumlahnya tetap terbaca sebagai "belum ditetapkan". */}
        {[
          { label: 'Lulus',      value: stats.lulus,      icon: '✓', bg: 'from-emerald-50 to-teal-50 dark:from-emerald-950/40 dark:to-teal-950/30',   border: 'border-primary/30 dark:border-primary/50', val: 'text-emerald-800 dark:text-primary', lbl: 'text-emerald-800 dark:text-primary' },
          ...(stats.perbaikan > 0
            ? [{ label: 'Perbaikan', value: stats.perbaikan, icon: '↻', bg: 'from-sky-50 to-indigo-50 dark:from-sky-950/40 dark:to-indigo-950/30', border: 'border-info/30 dark:border-info/50', val: 'text-info dark:text-info', lbl: 'text-info' }]
            : []),
          { label: 'Cadangan',   value: stats.cadangan,   icon: '◆', bg: 'from-amber-50 to-yellow-50 dark:from-amber-950/40 dark:to-yellow-950/30',   border: 'border-warning/30 dark:border-warning/50',   val: 'text-amber-800 dark:text-warning',   lbl: 'text-amber-800 dark:text-warning'   },
          { label: 'Tdk Lulus',  value: stats.tidakLulus, icon: '✗', bg: 'from-rose-50 to-red-50 dark:from-rose-950/40 dark:to-red-950/30',           border: 'border-destructive/30 dark:border-destructive/50',     val: 'text-destructive dark:text-red-300',     lbl: 'text-destructive dark:text-red-300'    },
          { label: 'Belum Uji',  value: stats.belumDiuji, icon: '○', bg: 'from-slate-50 to-gray-50 dark:from-slate-800/60 dark:to-slate-800/40',       border: 'border-border dark:border-border',      val: 'text-muted-foreground dark:text-muted-foreground',   lbl: 'text-muted-foreground'   },
        ].map(s => (
          <div
            key={s.label}
            style={{ minWidth: 80, flexShrink: 0 }}
            className={`flex flex-col items-center justify-center rounded-2xl border bg-gradient-to-br py-3.5 px-2 ${s.bg} ${s.border}`}
          >
            <span className={`text-[9px] font-bold uppercase tracking-widest leading-none mb-2 ${s.lbl}`}>{s.label}</span>
            <span className={`text-2xl font-black leading-none tabular-nums ${s.val}`}>{s.value}</span>
            <span className={`text-[10px] font-bold mt-1.5 leading-none ${s.val} opacity-60`}>{s.icon}</span>
          </div>
        ))}
      </div>

      {/* ─── TABS NAVIGATION — Premium pill tabs ─── */}
      {(() => {
        const tabs = [
          {
            id: 'list',
            label: 'Pendaftar',
            labelFull: 'Data Pendaftar',
            icon: <Users className="w-4 h-4 shrink-0" />,
            badge: filteredStudents.length,
            color: 'emerald',
            onClick: () => setActiveTab('list'),
            isActive: activeTab === 'list',
          },
          {
            id: 'plot',
            label: 'Rombel',
            labelFull: 'Plotting Rombel',
            icon: <GraduationCap className="w-4 h-4 shrink-0" />,
            badge: null,
            color: 'emerald',
            onClick: () => setActiveTab('plot'),
            isActive: activeTab === 'plot',
          },
          {
            id: 'jadwal',
            label: 'Jadwal',
            labelFull: 'Jadwal Tes & WA',
            icon: <Calendar className="w-4 h-4 shrink-0" />,
            badge: null,
            color: 'emerald',
            onClick: () => setActiveTab('jadwal'),
            isActive: activeTab === 'jadwal',
          },
          {
            id: 'biaya',
            label: 'Biaya',
            labelFull: 'Biaya Pendidikan',
            icon: <Award className="w-4 h-4 shrink-0" />,
            badge: null,
            color: 'amber',
            onClick: () => setActiveTab('biaya' as any),
            isActive: (activeTab as any) === 'biaya',
          },
          {
            id: 'soal',
            label: 'Rubrik',
            labelFull: 'Soal & Rubrik Tes',
            icon: <SlidersHorizontal className="w-4 h-4 shrink-0" />,
            badge: null,
            color: 'indigo',
            onClick: () => setIsConfigModalOpen(true),
            isActive: false,
          },
          {
            id: 'ttd',
            label: 'TTD Surat',
            labelFull: 'Tanda Tangan Kepala Sekolah',
            icon: <PenLine className="w-4 h-4 shrink-0" />,
            badge: null,
            color: 'indigo',
            onClick: () => setIsTtdModalOpen(true),
            isActive: false,
          },
        ] as const;

        return (
          <div
            className="scrollbar-hide flex items-center gap-1 overflow-x-auto p-1 bg-muted/60 rounded-xl border border-border/60"
            style={{ scrollbarWidth: 'none', msOverflowStyle: 'none', scrollSnapType: 'x proximity', WebkitOverflowScrolling: 'touch' }}
            ref={tabListRef}
            role="tablist"
            aria-label="Navigasi SPMB"
          >
            {tabs.filter(tab => {
              // Rubrik soal & gambar TTD kepsek menentukan isi resmi surat dan
              // kriteria penilaian bersama: Super Admin / Kepala Sekolah saja.
              if (tab.id === 'soal' || tab.id === 'ttd') return isSuperAdminOrKepsek;
              if (tab.id === 'plot') return canManage;
              return true;
            }).map((tab) => {
              const isActive = tab.isActive;
              const activeStyles: Record<string, string> = {
                emerald: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-lg shadow-primary/20 border-transparent',
                amber:   'bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-lg shadow-warning/20 border-transparent',
                indigo:  'bg-gradient-to-r from-violet-500 to-indigo-600 text-white shadow-lg shadow-info/20 border-transparent',
              };
              return (
                <button
                  key={tab.id}
                  role="tab"
                  aria-selected={isActive}
                  onClick={(e) => {
                    tab.onClick();
                    (e.currentTarget as HTMLElement).scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
                  }}
                  style={{ scrollSnapAlign: 'center' }}
                  className={[
                    'relative flex items-center justify-center gap-1.5 px-3 h-8 rounded-lg border',
                    'whitespace-nowrap transition-colors shrink-0',
                    'text-xs font-bold',
                    'focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:ring-ring',
                    isActive
                      ? activeStyles[tab.color] || activeStyles.emerald
                      : 'border-transparent text-muted-foreground dark:text-muted-foreground hover:text-foreground dark:hover:text-foreground hover:bg-muted/80 dark:hover:bg-muted/50',
                  ].join(' ')}
                  title={tab.labelFull}
                >
                  <span className={`transition-transform duration-200 ${isActive ? 'scale-110' : ''}`}>
                    {tab.icon}
                  </span>
                  <span className="md:hidden">{tab.label}</span>
                  <span className="hidden md:inline">{tab.labelFull}</span>
                  {tab.badge !== null && tab.badge > 0 && (
                    <span className={[
                      'inline-flex items-center justify-center rounded-full text-[10px] font-black leading-none px-1.5 py-0.5 min-w-[20px]',
                      isActive
                        ? 'bg-white/25 text-white'
                        : 'bg-muted dark:bg-muted text-muted-foreground dark:text-foreground',
                    ].join(' ')}>
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })()}

      {/* ─── TAB CONTENT WRAPPER ─── */}
      <div className={[
        'rounded-2xl border shadow-sm overflow-hidden',
        (activeTab as any) === 'biaya'
          ? 'border-warning/30 dark:border-warning/50'
          : 'border-border/80 dark:border-border',
      ].join(' ')}>
        {/* Garis aksen atas */}
        <div className={[
          'h-[3px]',
          (activeTab as any) === 'biaya'
            ? 'bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-400'
            : 'bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-500',
        ].join(' ')} />

        {/* ─── TAB 1: DATA PENDAFTAR (CARD VIEW) ─── */}
        {activeTab === 'list' && (
        <div className="space-y-3 p-3 md:p-4 bg-white dark:bg-card">

          {/* ── Filter bar premium ── */}
          <div className="flex flex-wrap items-center gap-2 bg-muted/50 dark:bg-muted/50 p-2.5 rounded-2xl border border-border dark:border-border">
            <div className="relative flex-1 min-w-44">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Cari nama, No.Tes, NIK..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-8 h-8 text-xs rounded-xl bg-white dark:bg-muted border-border dark:border-border shadow-sm"
              />
            </div>
            <Select value={filterLembaga} onValueChange={setFilterLembaga} disabled={isRestrictedByInstitution}>
              <SelectTrigger className="h-8 w-32 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Lembaga" />
              </SelectTrigger>
              <SelectContent>
                {!isRestrictedByInstitution && <SelectItem value="ALL">Semua Lembaga</SelectItem>}
                <SelectItem value={TKTA}>TKTA</SelectItem>
                <SelectItem value="SDITA">SDITA</SelectItem>
                <SelectItem value="SMPITA">SMPITA</SelectItem>
                <SelectItem value="SMAITA">SMAITA</SelectItem>
                <SelectItem value="MTA">MTA</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterGender} onValueChange={(val: 'ALL' | 'L' | 'P') => setFilterGender(val)}>
              <SelectTrigger className="h-8 w-32 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Jenis Kelamin" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua JK</SelectItem>
                <SelectItem value="L">Laki-laki (L)</SelectItem>
                <SelectItem value="P">Perempuan (P)</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterAsrama} onValueChange={(val: 'ALL' | 'ASRAMA' | 'NON_ASRAMA') => setFilterAsrama(val)}>
              <SelectTrigger className="h-8 w-36 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Asrama" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Asrama</SelectItem>
                <SelectItem value="ASRAMA">Asrama</SelectItem>
                <SelectItem value="NON_ASRAMA">Non Asrama</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterStatus} onValueChange={setFilterStatus}>
              <SelectTrigger className="h-8 w-36 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status</SelectItem>
                <SelectItem value="LULUS">LULUS</SelectItem>
                <SelectItem value="CADANGAN">CADANGAN</SelectItem>
                <SelectItem value="PERBAIKAN">Masa Perbaikan</SelectItem>
                <SelectItem value="TIDAK LULUS">TIDAK LULUS</SelectItem>
                <SelectItem value="BELUM DIUJI">BELUM DIUJI</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterPenguji} onValueChange={setFilterPenguji}>
              <SelectTrigger className="h-8 w-48 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Penguji" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Penguji ({pengujiRekap.diuji} teruji)</SelectItem>
                {pengujiRekap.daftar.map(p => (
                  <SelectItem key={p.kunci} value={p.kunci}>{p.label} ({p.jumlah})</SelectItem>
                ))}
                <SelectItem value={BELUM_PENGUJI}>Belum ada penguji ({pengujiRekap.belum})</SelectItem>
              </SelectContent>
            </Select>
            <Select value={filterSurat} onValueChange={setFilterSurat}>
              <SelectTrigger className="h-8 w-40 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                <SelectValue placeholder="Surat" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="ALL">Semua Status Surat</SelectItem>
                <SelectItem value="BELUM">Surat belum diserahkan</SelectItem>
                <SelectItem value="SUDAH">Surat sudah diserahkan</SelectItem>
              </SelectContent>
            </Select>
            {(filterGender !== 'ALL' || filterAsrama !== 'ALL' || filterStatus !== 'ALL' || filterPenguji !== 'ALL' || filterSurat !== 'ALL' || (!isRestrictedByInstitution && filterLembaga !== 'ALL') || searchQuery !== '') && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  if (!isRestrictedByInstitution) setFilterLembaga('ALL');
                  setFilterStatus('ALL');
                  setFilterPenguji('ALL');
                  setFilterSurat('ALL');
                  setFilterGender('ALL');
                  setFilterAsrama('ALL');
                }}
                className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-xs font-bold text-destructive dark:text-red-300 bg-destructive/10 dark:bg-destructive/10 hover:bg-destructive/10 dark:hover:bg-destructive/10 border border-destructive/30 dark:border-destructive transition-colors shadow-sm"
                title="Reset semua filter"
              >
                <X className="w-3.5 h-3.5" />
                Reset Filter
              </button>
            )}
            {/* Kirim pengumuman hasil ke semua peserta pada daftar terfilter. */}
            {canManage && kandidatWaKelulusan.length > 0 && (
              <button
                onClick={handleKirimWAKelulusanKeSemua}
                disabled={waLulusBulkIndex !== null}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-black shadow-sm bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white transition-all disabled:opacity-60 disabled:cursor-wait"
                title={
                  waLulusBulkIndex !== null
                    ? `Membuka tab ${waLulusBulkIndex + 1} dari ${kandidatWaKelulusan.length}…`
                    : `Membuka draf pengumuman hasil untuk ${kandidatWaKelulusan.filter(s => !s.waSentKelulusanAt).length} peserta yang belum ditandai (dari ${kandidatWaKelulusan.length} peserta berstatus di daftar ini)`
                }
              >
                {waLulusBulkIndex !== null
                  ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  : <Send className="w-3.5 h-3.5" />}
                {waLulusBulkIndex !== null
                  ? `Membuka ${waLulusBulkIndex + 1}/${kandidatWaKelulusan.length}…`
                  : `WA Hasil ke semua (${kandidatWaKelulusan.filter(s => !s.waSentKelulusanAt).length})`}
              </button>
            )}
            {/* Tandai massal Surat Keterangan sudah diserahkan — jalan pintas TU
                supaya tidak perlu membuka satu per satu kartu peserta. */}
            {canManage && kandidatSurat.length > 0 && (
              <button
                onClick={handleTandaiSuratSemua}
                disabled={suratBulkBusy}
                className="inline-flex items-center gap-1.5 h-8 px-3 rounded-xl text-xs font-black shadow-sm border border-primary/30 dark:border-primary/50 bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary hover:bg-primary/10 transition-colors disabled:opacity-60"
                title={
                  suratBelumTerkirim.length === 0
                    ? `Semua ${kandidatSurat.length} peserta berstatus final pada daftar ini sudah ditandai`
                    : `Menandai ${suratBelumTerkirim.length} surat belum diserahkan sebagai sudah diserahkan (dari ${kandidatSurat.length} peserta berstatus final di daftar ini)`
                }
              >
                {suratBulkBusy
                  ? <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  : <FileCheck2 className="w-3.5 h-3.5" />}
                {suratBulkBusy
                  ? 'Menandai…'
                  : `Tandai surat diserahkan (${suratBelumTerkirim.length})`}
              </button>
            )}
            <span className="text-[11px] text-muted-foreground font-semibold ml-auto tabular-nums">
              {filteredStudents.length} pendaftar
            </span>
          </div>

          {/* ── Cards ── */}
          {loading ? (
            <div className="text-center py-20">
              <div className="w-12 h-12 rounded-2xl bg-primary/10 dark:bg-primary/10 flex items-center justify-center mx-auto mb-4">
                <RefreshCw className="w-6 h-6 animate-spin text-emerald-800 dark:text-primary" />
              </div>
              <p className="text-sm font-semibold text-muted-foreground">Memuat data calon santri...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="text-center py-20 rounded-2xl bg-muted/50 dark:bg-muted/30 border border-dashed border-border dark:border-border">
              <div className="w-12 h-12 rounded-2xl bg-muted dark:bg-muted flex items-center justify-center mx-auto mb-3">
                <Users className="w-6 h-6 text-slate-500 dark:text-slate-400" />
              </div>
              <p className="text-sm font-semibold text-muted-foreground">Tidak ada data sesuai filter</p>
            </div>
          ) : (
            <div className="grid gap-3">
            {filteredStudents.map((s) => {
              const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
              const isSudahUji = s.status === 'SUDAH DIUJI';
              const isLulus = s.kelulusan === 'LULUS';
              const isCadangan = s.kelulusan === 'CADANGAN';
              const isTidakLulus = s.kelulusan === 'TIDAK LULUS';

              // Warna & gradient per lembaga
              const lembagaStyle: Record<string, { bg: string; gradient: string; text: string; ring: string }> = {
                TKTA:   { bg: 'bg-info',    gradient: 'from-pink-500 to-rose-600',     text: 'text-info',   ring: 'ring-info dark:ring-info/40'       },
                SDITA:  { bg: 'bg-info',     gradient: 'from-sky-500 to-blue-600',      text: 'text-info',    ring: 'ring-info dark:ring-info/40'     },
                SMPITA: { bg: 'bg-primary',  gradient: 'from-emerald-500 to-teal-600',  text: 'text-emerald-800 dark:text-primary', ring: 'ring-primary dark:ring-primary/40' },
                SMAITA: { bg: 'bg-info',   gradient: 'from-violet-500 to-purple-600', text: 'text-info', ring: 'ring-info dark:ring-info/40'   },
                MTA:    { bg: 'bg-warning',   gradient: 'from-orange-500 to-amber-600',  text: 'text-amber-800 dark:text-warning', ring: 'ring-warning dark:ring-warning/40'   },
              };
              const ls = lembagaStyle[kelompokLembaga(s)] || { bg: 'bg-slate-500', gradient: 'from-slate-500 to-slate-600', text: 'text-muted-foreground', ring: 'ring-ring' };

              // Status kelulusan styling — penanda masa perbaikan menutupi label
              // CADANGAN/TDK LULUS supaya calon yang sedang diberi kesempatan ulang
              // tidak membaca hasil sementara sebagai keputusan final.
              const inPerbaikan = masaPerbaikanAktif(s);
              const statusStyle = inPerbaikan
                ? { cls: 'bg-gradient-to-r from-sky-500 to-indigo-600 text-white shadow-info/20',     icon: '↻', label: 'Masa Perbaikan' }
                : isLulus
                ? { cls: 'bg-gradient-to-r from-emerald-500 to-teal-600 text-white shadow-primary/20', icon: '✓', label: 'LULUS' }
                : isCadangan
                ? { cls: 'bg-gradient-to-r from-amber-500 to-yellow-500 text-white shadow-warning/20',   icon: '◆', label: 'CADANGAN' }
                : isTidakLulus
                ? { cls: 'bg-gradient-to-r from-rose-500 to-red-600 text-white shadow-destructive/20',         icon: '✗', label: 'TDK LULUS' }
                : { cls: 'bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground shadow-none',   icon: '○', label: 'BELUM DIUJI' };

              const slot = s.jadwalId ? jadwalMap[s.jadwalId] : undefined;
              const rawTanggalTes = slot?.tanggal || details.tanggalTes;
              const rawJamTes = slot?.jam_mulai
                ? (slot.jam_selesai ? `${slot.jam_mulai} - ${slot.jam_selesai}` : slot.jam_mulai)
                : details.jamTes;

              const tglTes = rawTanggalTes
                ? new Date(rawTanggalTes).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })
                : null;

              // Inisial untuk avatar
              const initials = (details.namaSiswa || 'X')
                .split(' ').slice(0, 2).map((w: string) => w[0]).join('').toUpperCase();

              return (
                <div
                  key={s.id}
                  className={`group relative bg-white dark:bg-card rounded-2xl border hover:shadow-lg transition-all duration-200 overflow-hidden ${
                    inPerbaikan ? 'border-info/30 dark:border-info/50 hover:border-info/30' :
                    isLulus ? 'border-primary/30 dark:border-primary/50 hover:border-primary/30' :
                    isCadangan ? 'border-warning/30 dark:border-warning/50 hover:border-warning/30' :
                    isTidakLulus ? 'border-destructive/30 dark:border-destructive/50 hover:border-destructive/30' :
                    'border-border dark:border-border/80 hover:border-border'
                  }`}
                >
                  {/* Garis aksen kiri */}
                  <div className={`absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b ${ls.gradient} rounded-l-2xl`} />

                  <div className="pl-4 pr-4 pt-4 pb-3">

                    {/* ── Baris 1: Avatar + Nama + Status ── */}
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar inisial */}
                        <div className={`w-11 h-11 rounded-xl bg-gradient-to-br ${ls.gradient} flex items-center justify-center text-white text-sm font-black flex-shrink-0 shadow-sm ring-2 ring-white dark:ring-ring ${ls.ring}`}>
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-[15px] text-foreground dark:text-foreground leading-tight truncate">
                            {details.namaSiswa || 'Tanpa Nama'}
                          </p>
                          <p className="text-[11px] text-muted-foreground dark:text-muted-foreground mt-0.5 flex items-center gap-1 truncate">
                            <Users className="w-3 h-3 flex-shrink-0" />
                            {details.namaOrangTua || '-'}
                          </p>
                        </div>
                      </div>

                      {/* Status badge kanan */}
                      <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[10px] font-black shadow-sm ${statusStyle.cls}`}>
                          {statusStyle.icon} {statusStyle.label}
                        </span>
                        {isSudahUji && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground text-[9px] font-bold">
                            <CheckCircle2 className="w-2.5 h-2.5 text-emerald-800 dark:text-primary" />
                            SUDAH DIUJI
                          </span>
                        )}
                      </div>
                    </div>

                    {/* ── Baris 2: Info chips ── */}
                    <div className="flex flex-wrap gap-1.5 mt-3">
                      {/* No Tes */}
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gradient-to-r ${ls.gradient} text-white text-[10px] font-black shadow-sm`}>
                        # {s.noTes || '-'}
                      </span>
                      {/* Lembaga */}
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-muted dark:bg-muted text-muted-foreground dark:text-foreground text-[10px] font-bold">
                        <School className="w-2.5 h-2.5" />
                        {kelompokLembaga(s)}
                      </span>
                      {/* Jadwal with Interactive Popover */}
                      {tglTes && (
                        <Popover>
                          <PopoverTrigger asChild>
                            <button
                              type="button"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-warning/10 hover:bg-warning/10 dark:bg-warning/10 dark:hover:bg-warning/10 text-amber-800 dark:text-warning text-[10px] font-bold border border-warning/30 dark:border-warning/60 shadow-2xs transition-all cursor-pointer group"
                              title="Klik untuk melihat detail & riwayat jadwal ujian"
                            >
                              <Calendar className="w-2.5 h-2.5 text-amber-800 dark:text-warning group-hover:scale-110 transition-transform" />
                              <span>{tglTes}{rawJamTes ? ` · ${rawJamTes}` : ''}</span>
                              <Info className="w-2.5 h-2.5 opacity-60 ml-0.5 text-amber-800 dark:text-warning" />
                            </button>
                          </PopoverTrigger>
                          <PopoverContent
                            align="start"
                            sideOffset={6}
                            className="w-84 sm:w-96 p-0 rounded-2xl shadow-xl border border-border dark:border-border bg-white dark:bg-card overflow-hidden text-xs z-50"
                          >
                            {/* Header */}
                            <div className="bg-gradient-to-r from-orange-500/15 via-amber-500/10 to-transparent p-3.5 border-b border-border dark:border-border flex items-start justify-between gap-2">
                              <div>
                                <div className="flex items-center gap-1.5 text-amber-800 dark:text-warning font-bold text-[10.5px] uppercase tracking-wider">
                                  <Calendar className="w-3.5 h-3.5" />
                                  <span>Detail & Riwayat Ujian SPMB</span>
                                </div>
                                <p className="font-extrabold text-[13px] text-foreground dark:text-foreground mt-0.5 leading-snug">
                                  {details.namaSiswa || 'Santri'}
                                </p>
                                <p className="text-[10.5px] text-muted-foreground dark:text-muted-foreground">
                                  No. Tes: <span className="font-mono font-bold text-foreground dark:text-foreground">#{s.noTes || '-'}</span> · {kelompokLembaga(s)}
                                </p>
                              </div>
                              <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold uppercase shrink-0 ${
                                isLulus ? 'bg-primary/10 text-emerald-800 dark:text-primary dark:bg-primary/10 dark:text-primary' :
                                isCadangan ? 'bg-warning/10 text-amber-800 dark:bg-warning/10 dark:text-warning' :
                                isTidakLulus ? 'bg-destructive/10 text-destructive dark:text-red-300 dark:bg-destructive/10' :
                                'bg-muted text-foreground dark:bg-muted dark:text-foreground'
                              }`}>
                                {isSudahUji ? (s.kelulusan || 'SUDAH DIUJI') : 'BELUM DIUJI'}
                              </span>
                            </div>

                            {/* Section 1: Informasi Pelaksanaan Tes */}
                            <div className="p-3.5 space-y-2 bg-muted/50 dark:bg-card/60 border-b border-border dark:border-border">
                              <div className="grid grid-cols-2 gap-2 text-[11px]">
                                <div className="space-y-0.5">
                                  <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
                                    <MapPin className="w-3 h-3 text-destructive dark:text-red-300 shrink-0" /> Tempat Tes
                                  </span>
                                  <p className="font-bold text-foreground dark:text-foreground">
                                    {slot?.tempat || 'Ruangan Sekolah'}
                                  </p>
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
                                    <Clock className="w-3 h-3 text-info shrink-0" /> Sesi & Waktu
                                  </span>
                                  <p className="font-bold text-foreground dark:text-foreground">
                                    {slot?.nama_sesi || 'Sesi Ujian'} {rawJamTes ? `(${rawJamTes} WIB)` : ''}
                                  </p>
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
                                    <UserCheck className="w-3 h-3 text-emerald-800 dark:text-primary shrink-0" /> Penguji
                                  </span>
                                  <p className="font-bold text-foreground dark:text-foreground truncate" title={s.penguji || '-'}>
                                    {s.penguji || 'Belum ditentukan'}
                                  </p>
                                </div>
                                <div className="space-y-0.5">
                                  <span className="text-[10px] text-muted-foreground flex items-center gap-1 font-medium">
                                    <CheckCircle2 className="w-3 h-3 text-emerald-800 dark:text-primary shrink-0" /> Kehadiran
                                  </span>
                                  <p className="font-bold text-foreground dark:text-foreground">
                                    {s.konfirmasiHadir === 'YA' || isSudahUji ? '✅ Hadir' : s.konfirmasiHadir === 'TIDAK' ? '❌ Tidak Hadir' : '⏳ Belum Konfirmasi'}
                                  </p>
                                </div>
                              </div>
                              {s.nilaiAkhir !== undefined && s.nilaiAkhir !== null && (
                                <div className="mt-1 pt-2 border-t border-border/60 dark:border-border flex items-center justify-between text-[11px]">
                                  <span className="text-muted-foreground dark:text-muted-foreground font-medium">Nilai Akhir:</span>
                                  <span className="font-black text-info dark:text-info text-xs">
                                    {s.nilaiAkhir.toFixed(1)} / 100 {s.kelulusan ? `(${s.kelulusan})` : ''}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Section 2: Kronologi Riwayat (Audit Log) */}
                            <div className="p-3.5 space-y-2.5">
                              <p className="text-[10.5px] font-bold text-muted-foreground dark:text-muted-foreground flex items-center gap-1.5 uppercase tracking-wider">
                                <History className="w-3.5 h-3.5 text-info" />
                                Kronologi Riwayat (Audit Log)
                              </p>

                              <div className="space-y-2.5 relative before:absolute before:left-1.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-muted dark:before:bg-muted pl-4 text-[11px]">
                                {/* 1. Slot Jadwal Dibuat */}
                                <div className="relative">
                                  <div className="absolute -left-4 top-1 w-2.5 h-2.5 rounded-full bg-primary ring-2 ring-white dark:ring-ring" />
                                  <p className="font-bold text-foreground dark:text-foreground leading-tight">
                                    Slot Jadwal Dibuat Panitia
                                  </p>
                                  <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-0.5">
                                    {slot?.created_at ? formatDatetimeWib(slot.created_at) : (slot?.tanggal ? `${slot.tanggal}` : 'Tersimpan')}
                                    {slot?.created_by ? ` · oleh ${slot.created_by.split('@')[0]}` : ''}
                                  </p>
                                </div>

                                {/* 2. Pelaksanaan Ujian */}
                                <div className="relative">
                                  <div className={`absolute -left-4 top-1 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-ring ${
                                    isSudahUji ? 'bg-primary' : 'bg-warning/20 animate-pulse'
                                  }`} />
                                  <p className="font-bold text-foreground dark:text-foreground leading-tight">
                                    {isSudahUji ? 'Ujian Wawancara Santri & Ortu' : 'Jadwal Pelaksanaan Ujian'}
                                  </p>
                                  <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-0.5">
                                    {rawTanggalTes ? `${rawTanggalTes}` : ''}{rawJamTes ? ` (${rawJamTes} WIB)` : ''}
                                    {s.penguji ? ` · Penguji: ${s.penguji}` : ''}
                                  </p>
                                </div>

                                {/* 3. Penyerahan Surat Keterangan */}
                                <div className="relative">
                                  <div className={`absolute -left-4 top-1 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-ring ${
                                    s.suratSentAt ? 'bg-primary' : 'bg-slate-300 dark:bg-muted'
                                  }`} />
                                  <p className={`font-bold leading-tight ${s.suratSentAt ? 'text-foreground dark:text-foreground' : 'text-muted-foreground dark:text-muted-foreground'}`}>
                                    Surat Keterangan Hasil Seleksi
                                  </p>
                                  <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-0.5">
                                    {s.suratSentAt ? `Diserahkan: ${formatDatetimeWib(s.suratSentAt)}` : 'Belum diserahkan ke wali santri'}
                                  </p>
                                </div>

                                {/* 4. Notifikasi WA Kelulusan */}
                                <div className="relative">
                                  <div className={`absolute -left-4 top-1 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-ring ${
                                    s.waSentKelulusanAt ? 'bg-primary' : 'bg-slate-300 dark:bg-muted'
                                  }`} />
                                  <p className={`font-bold leading-tight ${s.waSentKelulusanAt ? 'text-foreground dark:text-foreground' : 'text-muted-foreground dark:text-muted-foreground'}`}>
                                    Pengumuman via WhatsApp
                                  </p>
                                  <p className="text-[10px] text-muted-foreground dark:text-muted-foreground mt-0.5">
                                    {s.waSentKelulusanAt ? `Terkirim: ${formatDatetimeWib(s.waSentKelulusanAt)}` : 'Belum dikirim ke nomor wali'}
                                  </p>
                                </div>
                              </div>
                            </div>
                          </PopoverContent>
                        </Popover>
                      )}
                      {/* Asrama */}
                      {details.asrama && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-info/10 dark:bg-info/10 text-info dark:text-info text-[10px] font-bold border border-info/30 dark:border-info/50">
                          <Building2 className="w-2.5 h-2.5" />
                          {(details.asrama || '').toUpperCase() === 'ASRAMA' ? 'Asrama' : 'Non Asrama'}
                        </span>
                      )}
                      {/* Alumni / Non Alumni */}
                      <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                        details.alumni === 'YA'
                          ? 'bg-info/10 dark:bg-info/10 text-info dark:text-info border-info/30 dark:border-info/50'
                          : 'bg-muted/50 dark:bg-muted/60 text-muted-foreground dark:text-muted-foreground border-border dark:border-border'
                      }`}>
                        <Award className="w-2.5 h-2.5" />
                        {details.alumni === 'YA' ? 'Alumni' : 'Non Alumni'}
                      </span>
                      {/* Jalur pendaftaran */}
                      {details.petugas && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-info/10 dark:bg-info/10 text-info dark:text-info text-[10px] font-bold border border-info/30 dark:border-info/50">
                          <ChevronRight className="w-2.5 h-2.5" />
                          {details.petugas === 'Hijrah API Sync' || details.petugas.includes('(-)') ? 'Online' : details.petugas}
                        </span>
                      )}
                      {/* Hijrah Sync */}
                      {details.hijrahSyncedAt ? (
                        isLulus && details.hijrahMilestone !== 'tes + lulus' && canManage ? (
                          <button
                            onClick={() => handlePushMilestone(s)}
                            disabled={pushingMilestoneId === s.id}
                            title="Kirim hasil LULUS ke aplikasi Hijrah"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning text-[10px] font-bold border border-warning/30 dark:border-warning/50 hover:bg-warning/10 dark:hover:bg-warning/10 transition-colors disabled:opacity-60 disabled:cursor-wait"
                          >
                            {pushingMilestoneId === s.id
                              ? <><RefreshCw className="w-2.5 h-2.5 animate-spin" /> Mengirim...</>
                              : '⏳ Push lulus ke Hijrah'}
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary text-[10px] font-bold border border-primary/30 dark:border-primary/50">
                            🔗 {details.hijrahMilestone || 'Tersinkron'}
                          </span>
                        )
                      ) : isSudahUji ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-warning/10 dark:bg-warning/10 text-amber-800 dark:text-warning text-[10px] font-bold border border-warning/30 dark:border-warning/50">
                          ⏳ Belum Sync
                        </span>
                      ) : null}
                    </div>

                    {/* ── Baris 3: Nilai (hanya jika sudah diuji) ── */}
                    {isSudahUji && (
                      <div className="mt-3 pt-2.5 border-t border-border dark:border-border flex items-center gap-4">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-primary/10 dark:bg-primary/10 flex items-center justify-center">
                            <UserCheck className="w-3.5 h-3.5 text-emerald-800 dark:text-primary" />
                          </div>
                          <div>
                            <p className="text-[9px] text-muted-foreground font-medium leading-none mb-0.5">Penguji</p>
                            <p className="text-[11px] font-bold text-foreground dark:text-foreground leading-none">{s.penguji || '-'}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-info/10 dark:bg-info/10 flex items-center justify-center">
                            <ClipboardList className="w-3.5 h-3.5 text-info dark:text-info" />
                          </div>
                          <div>
                            <p className="text-[9px] text-muted-foreground font-medium leading-none mb-0.5">Nilai Akhir</p>
                            <p className="text-[14px] font-black text-info dark:text-info leading-none tabular-nums">{s.nilaiAkhir ? s.nilaiAkhir.toFixed(1) : '0.0'}</p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* ── Baris 4: Action buttons ── */}
                    <div className="flex items-center justify-between gap-2 mt-3 pt-2.5 border-t border-border dark:border-border">
                      {/* Left: dokumen */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          onClick={() => handleHasilPDF(s)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-info/30 dark:border-info/50 bg-info/10 dark:bg-info/10 text-info dark:text-info text-[10px] font-bold hover:bg-info/10 transition-colors"
                          title="Download Hasil PDF"
                        >
                          <ClipboardList className="w-3 h-3" />
                          <span className="hidden sm:inline">Hasil</span>
                        </button>
                        <button
                          onClick={() => handleSuratKeterangan(s)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-primary/30 dark:border-primary/50 bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary text-[10px] font-bold hover:bg-primary/10 transition-colors"
                          title="Download Surat Keterangan"
                        >
                          <FileSpreadsheet className="w-3 h-3" />
                          <span className="hidden sm:inline">Surat</span>
                        </button>
                        {/* Arsip + kirim ke Yayasan — khusus panitia (kelola). */}
                        {canManage && (
                          <button
                            onClick={() => handleArsipSuratKeterangan(s)}
                            disabled={arsipSuratBusy === s.id}
                            className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-info/30 dark:border-info/50 bg-info/10 dark:bg-info/10 text-info dark:text-info text-[10px] font-bold hover:bg-info/10 transition-colors disabled:opacity-60"
                            title={
                              arsipSuratBusy === s.id
                                ? 'Mengirim surat ke arsip Yayasan…'
                                : 'Menyimpan surat keterangan ke arsip dan menampilkannya di menu "Surat untuk Yayasan"'
                            }
                          >
                            {arsipSuratBusy === s.id
                              ? <RefreshCw className="w-3 h-3 animate-spin" />
                              : <Send className="w-3 h-3" />}
                            <span className="hidden sm:inline">{arsipSuratBusy === s.id ? 'Mengirim…' : 'Arsip'}</span>
                          </button>
                        )}
                        {/* Penanda penyerahan surat — hanya untuk peserta yang suratnya
                            bisa dibuat (status final). Klik kedua membatalkan. */}
                        {canManage && (isLulus || isCadangan || isTidakLulus) && (
                          <button
                            onClick={() => handleToggleSuratTerkirim(s)}
                            disabled={suratBusyId === s.id}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[10px] font-bold transition-colors disabled:opacity-60 ${
                              s.suratSentAt
                                ? 'border-primary/30 dark:border-primary bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary'
                                : 'border-border dark:border-border bg-muted/50 dark:bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-muted'
                            }`}
                            title={s.suratSentAt
                              ? `Ditandai diserahkan ${new Date(s.suratSentAt).toLocaleString('id-ID')}. Klik untuk membatalkan.`
                              : 'Tandai Surat Keterangan sudah diserahkan ke orang tua/wali (klik lagi untuk membatalkan)'}
                          >
                            {s.suratSentAt
                              ? <CheckCircle2 className="w-3 h-3" />
                              : <FileCheck2 className="w-3 h-3" />}
                            <span className="hidden sm:inline">{s.suratSentAt ? 'Surat ✓' : 'Surat belum'}</span>
                          </button>
                        )}
                        <button
                          onClick={() => handleKartuPeserta(s)}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-border dark:border-border bg-muted/50 dark:bg-muted text-muted-foreground dark:text-muted-foreground text-[10px] font-bold hover:bg-muted transition-colors"
                          title="Download Kartu Peserta"
                        >
                          <Download className="w-3 h-3" />
                          <span className="hidden sm:inline">Kartu</span>
                        </button>
                        <button
                          onClick={() => handleSendWA(s)}
                          disabled={waBusyId === s.id}
                          className="inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border border-primary/30 dark:border-primary/50 bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary text-[10px] font-bold hover:bg-primary/10 transition-colors disabled:opacity-50"
                          title={s.jadwalId
                            ? 'Kirim WhatsApp berisi jadwal tes (redaksi sama dengan tab Jadwal Tes & WA)'
                            : 'Peserta belum punya slot jadwal — atur dulu di tab Jadwal Tes & WA'}
                        >
                          <MessageSquare className="w-3 h-3" />
                          <span className="hidden sm:inline">{waBusyId === s.id ? 'Memuat…' : 'WA'}</span>
                        </button>
                        {/* Pengumuman hasil — hanya panitia (kelola), termasuk TU.
                            Tidak ditawarkan selama masa perbaikan: hasilnya belum ditetapkan. */}
                        {!inPerbaikan && (isLulus || isCadangan || isTidakLulus) && canManage && (
                          <button
                            onClick={() => handleSendWAKelulusan(s)}
                            className={`inline-flex items-center gap-1 h-7 px-2.5 rounded-lg border text-[10px] font-bold transition-colors ${
                              s.waSentKelulusanAt
                                ? 'border-primary/30 dark:border-primary bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary'
                                : 'border-primary/30 dark:border-primary/50 bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary hover:bg-primary/10'
                            }`}
                            title={s.waSentKelulusanAt
                              ? `Sudah ditandai terkirim ${new Date(s.waSentKelulusanAt).toLocaleString('id-ID')}. Klik untuk kirim ulang.`
                              : 'Kirim WhatsApp pengumuman hasil seleksi ke orang tua/wali'}
                          >
                            {s.waSentKelulusanAt
                              ? <CheckCircle2 className="w-3 h-3" />
                              : <MessageSquare className="w-3 h-3" />}
                            <span className="hidden sm:inline">WA Hasil</span>
                          </button>
                        )}
                      </div>
                      {/* Right: aksi utama — khusus Panitia SPMB & Penguji */}
                      {canEvaluate && (
                        <button
                          onClick={() => handleOpenTest(s)}
                          className={`inline-flex items-center gap-1.5 h-8 px-4 rounded-xl text-xs font-black shadow-sm transition-all ${
                            isSudahUji
                              ? 'bg-slate-800 dark:bg-muted hover:bg-slate-700 dark:hover:bg-slate-600 text-white'
                              : 'bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-primary/20'
                          }`}
                        >
                          <ClipboardList className="w-3.5 h-3.5" />
                          {isSudahUji ? 'Edit Nilai' : 'Uji & Nilai'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
            </div>
          )}
        </div>
        )} {/* end tab list */}

        {/* ─── TAB 2: PLOTTING ROMBEL ─── */}
        {activeTab === 'plot' && (
        <div className="bg-white dark:bg-card p-3 md:p-4">
        <Card className="rounded-2xl border shadow-sm">
          <CardHeader className="pb-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <CardTitle className="text-lg font-bold">Plotting Rombel / Pembagian Kelas Massal</CardTitle>
                <CardDescription className="text-xs">
                  Pindahkan calon santri baru yang lulus dari status <code className="bg-muted dark:bg-muted px-1 rounded font-bold">Calon SMP/SD</code> ke kelas reguler target.
                </CardDescription>
              </div>

              {/* Target Controls */}
              <div className="flex flex-wrap items-center gap-3 bg-muted/50 dark:bg-card p-3 rounded-2xl border">
                <div>
                  <label className="text-[10px] font-bold text-muted-foreground block mb-1">LEMBAGA TARGET</label>
                  <Select value={plotLembaga} onValueChange={setPlotLembaga} disabled={isRestrictedByInstitution}>
                    <SelectTrigger className="h-9 w-32 text-xs rounded-xl font-bold bg-white dark:bg-muted">
                      <SelectValue placeholder="Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="SDITA">SDITA</SelectItem>
                      <SelectItem value="SMPITA">SMPITA</SelectItem>
                      <SelectItem value="SMAITA">SMAITA</SelectItem>
                      <SelectItem value="MTA">MTA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-muted-foreground block mb-1">KELAS TARGET</label>
                  <Input
                    value={plotKelasTarget}
                    onChange={e => setPlotKelasTarget(e.target.value.toUpperCase())}
                    placeholder="misal: 7A, 7B, 1A"
                    className="h-9 w-28 text-xs rounded-xl font-bold uppercase bg-white dark:bg-muted"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-muted-foreground block mb-1">ANGKATAN / TP</label>
                  <Input
                    value={plotAngkatan}
                    onChange={e => setPlotAngkatan(e.target.value)}
                    placeholder="2027/2028"
                    className="h-9 w-28 text-xs rounded-xl font-bold bg-white dark:bg-muted"
                  />
                </div>

                <div className="self-end pt-2 sm:pt-0 flex items-center gap-2 flex-wrap">
                  {canManage && plottableStats.belum > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={handleSelectOnlyUnplotted}
                      className="h-9 px-3 rounded-xl border-warning/30 text-amber-800 bg-warning/10 hover:bg-warning/10 dark:bg-warning/10 dark:text-warning dark:border-warning font-bold text-xs gap-1.5 shadow-sm"
                      title="Centang hanya calon santri yang belum memiliki rombel"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-amber-700 dark:text-warning" />
                      Pilih Belum Diplot ({plottableStats.belum})
                    </Button>
                  )}

                  {canManage && (
                    <Button
                      onClick={handleExecutePlot}
                      disabled={isPlotting || selectedPlotIds.size === 0}
                      className="h-9 px-4 rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs shadow-md gap-1.5"
                    >
                      <GraduationCap className={`w-4 h-4 ${isPlotting ? 'animate-spin' : ''}`} />
                      Plot {selectedPlotIds.size} Santri Ke {plotLembaga} {plotKelasTarget}
                    </Button>
                  )}
                </div>
              </div>
            </div>

            {/* Proteksi Banner */}
            <div className="mt-3 flex items-center gap-2 p-3 rounded-xl bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary text-emerald-800 dark:text-primary text-xs font-semibold">
              <ShieldCheck className="w-4 h-4 text-emerald-800 dark:text-primary flex-shrink-0" />
              <span>
                <strong>Proteksi Aktif:</strong> Hanya santri baru pendaftar {plotLembaga} yang berstatus LULUS yang ditampilkan di bawah ini. Santri aktif kelas 8/9/11/12 yang sudah ada tidak akan terpengaruh.
              </span>
            </div>

            {/* Filter Bar Plotting */}
            <div className="mt-3 flex flex-wrap items-center gap-2.5 p-2.5 rounded-xl bg-muted/50 dark:bg-card/60 border border-border dark:border-border">
              <div className="relative flex-1 min-w-44">
                <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Cari nama, No.Tes, NIK..."
                  value={plotSearchQuery}
                  onChange={e => setPlotSearchQuery(e.target.value)}
                  className="pl-8 h-8 text-xs rounded-xl bg-white dark:bg-muted border-border dark:border-border shadow-sm"
                />
              </div>

              {/* Filter Jenis Kelamin */}
              <Select value={plotFilterGender} onValueChange={(val: 'ALL' | 'L' | 'P') => setPlotFilterGender(val)}>
                <SelectTrigger className="h-8 w-32 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                  <SelectValue placeholder="Jenis Kelamin" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua JK</SelectItem>
                  <SelectItem value="L">Laki-laki (L)</SelectItem>
                  <SelectItem value="P">Perempuan (P)</SelectItem>
                </SelectContent>
              </Select>

              {/* Filter Asrama / Non Asrama */}
              <Select value={plotFilterAsrama} onValueChange={(val: 'ALL' | 'ASRAMA' | 'NON_ASRAMA') => setPlotFilterAsrama(val)}>
                <SelectTrigger className="h-8 w-36 text-xs rounded-xl font-semibold bg-white dark:bg-muted border-border dark:border-border shadow-sm">
                  <SelectValue placeholder="Asrama" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Asrama</SelectItem>
                  <SelectItem value="ASRAMA">Asrama</SelectItem>
                  <SelectItem value="NON_ASRAMA">Non Asrama</SelectItem>
                </SelectContent>
              </Select>

              {/* Filter Status Plotting */}
              <Select value={plotFilterStatus} onValueChange={(val: 'ALL' | 'BELUM' | 'SUDAH') => setPlotFilterStatus(val)}>
                <SelectTrigger className={`h-8 w-44 text-xs rounded-xl font-semibold border-border dark:border-border shadow-sm ${
                  plotFilterStatus === 'BELUM' 
                    ? 'bg-warning/10 text-amber-800 border-warning/30 font-bold dark:bg-warning/10 dark:text-warning' 
                    : plotFilterStatus === 'SUDAH'
                    ? 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/30 font-bold dark:bg-primary/10 dark:text-primary'
                    : 'bg-white dark:bg-muted'
                }`}>
                  <SelectValue placeholder="Status Plotting" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="ALL">Semua Status Plotting</SelectItem>
                  <SelectItem value="BELUM">⏳ Belum Diplot ({plottableStats.belum})</SelectItem>
                  <SelectItem value="SUDAH">✅ Sudah Diplot ({plottableStats.sudah})</SelectItem>
                </SelectContent>
              </Select>

              {/* Reset Filter Button */}
              {(plotFilterGender !== 'ALL' || plotFilterAsrama !== 'ALL' || plotFilterStatus !== 'ALL' || plotSearchQuery.trim() !== '') && (
                <button
                  type="button"
                  onClick={() => {
                    setPlotFilterGender('ALL');
                    setPlotFilterAsrama('ALL');
                    setPlotFilterStatus('ALL');
                    setPlotSearchQuery('');
                  }}
                  className="inline-flex items-center gap-1 h-8 px-2.5 rounded-xl text-xs font-bold text-destructive dark:text-red-300 bg-destructive/10 dark:bg-destructive/10 hover:bg-destructive/10 dark:hover:bg-destructive/10 border border-destructive/30 dark:border-destructive transition-colors shadow-sm"
                  title="Reset filter plotting"
                >
                  <X className="w-3.5 h-3.5" />
                  Reset Filter
                </button>
              )}

              {/* Indikator Rekap Status */}
              <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                <button
                  type="button"
                  onClick={() => setPlotFilterStatus('ALL')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${
                    plotFilterStatus === 'ALL'
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-white dark:bg-muted text-muted-foreground dark:text-foreground border-border dark:border-border hover:bg-muted/50'
                  }`}
                  title="Tampilkan semua calon santri lulus"
                >
                  Semua ({plottableStats.total})
                </button>
                <button
                  type="button"
                  onClick={() => setPlotFilterStatus(plotFilterStatus === 'BELUM' ? 'ALL' : 'BELUM')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${
                    plotFilterStatus === 'BELUM'
                      ? 'bg-warning text-warning-foreground border-warning shadow-sm'
                      : 'bg-warning/10 text-amber-800 border-warning/30 dark:bg-warning/10 dark:text-warning dark:border-warning hover:bg-warning/10'
                  }`}
                  title="Filter hanya calon santri yang belum diplot"
                >
                  ⏳ Belum Diplot ({plottableStats.belum})
                </button>
                <button
                  type="button"
                  onClick={() => setPlotFilterStatus(plotFilterStatus === 'SUDAH' ? 'ALL' : 'SUDAH')}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all border ${
                    plotFilterStatus === 'SUDAH'
                      ? 'bg-primary text-primary-foreground border-primary shadow-sm'
                      : 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/30 dark:bg-primary/10 dark:text-primary dark:border-primary hover:bg-primary/10'
                  }`}
                  title="Filter calon santri yang sudah diplot ke rombel"
                >
                  ✅ Sudah Diplot ({plottableStats.sudah})
                </button>
              </div>
            </div>
          </CardHeader>

          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-muted/50 dark:bg-card/50 text-muted-foreground font-semibold border-y">
                  <tr>
                    <th className="p-3 pl-6 w-10">
                      <input
                        type="checkbox"
                        checked={selectedPlotIds.size > 0 && selectedPlotIds.size === plottableStudents.length}
                        onChange={handleSelectAllPlot}
                        className="rounded border-border text-emerald-800 dark:text-primary focus:ring-primary h-4 w-4"
                      />
                    </th>
                    <th className="p-3">NO. TES</th>
                    <th className="p-3">NAMA CALON SANTRI</th>
                    <th className="p-3">LEMBAGA</th>
                    <th className="p-3">JK</th>
                    <th className="p-3">WALI / NO. WA</th>
                    <th className="p-3">ASRAMA</th>
                    <th className="p-3">STATUS PLOTTING / ROMBEL</th>
                    <th className="p-3 text-right pr-6">STATUS KELULUSAN</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {plottableStudents.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="text-center py-12 text-muted-foreground">
                        Tidak ada calon santri {plotLembaga} yang berstatus LULUS {plotFilterStatus === 'BELUM' ? 'yang belum diplot' : plotFilterStatus === 'SUDAH' ? 'yang sudah diplot' : ''} untuk kriteria filter ini.
                      </td>
                    </tr>
                  ) : (
                    plottableStudents.map((s) => {
                      const details: SpmbStudent['data'] = s.data || ({} as SpmbStudent['data']);
                      const isSelected = selectedPlotIds.has(s.id);
                      const plotInfo = plottedInfoMap.get(s.id);

                      return (
                        <tr
                          key={s.id}
                          onClick={() => handleToggleSelectPlot(s.id)}
                          className={`cursor-pointer transition-colors ${
                            isSelected ? 'bg-primary/10 dark:bg-primary/10' : 'hover:bg-muted/50 dark:hover:bg-card/30'
                          }`}
                        >
                          <td className="p-3 pl-6">
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={() => handleToggleSelectPlot(s.id)}
                              className="rounded border-border text-emerald-800 dark:text-primary focus:ring-primary h-4 w-4"
                            />
                          </td>
                          <td className="p-3 font-mono font-bold text-foreground dark:text-foreground">
                            {s.noTes || '-'}
                          </td>
                          <td className="p-3 font-bold text-foreground">
                            {details.namaSiswa || 'Tanpa Nama'}
                          </td>
                          <td className="p-3 font-semibold text-emerald-800 dark:text-primary">
                            {kelompokLembaga(s)}
                          </td>
                          <td className="p-3 font-semibold">
                            {details.jenisKelamin === 'Laki-laki' || details.jenisKelamin === 'L' ? 'L' : 'P'}
                          </td>
                          <td className="p-3">
                            <div className="font-medium text-foreground dark:text-foreground">{details.namaOrangTua || '-'}</div>
                            <div className="text-[10px] text-muted-foreground">{details.kontakOrtu || '-'}</div>
                          </td>
                          <td className="p-3 font-medium">
                            {details.asrama || 'Non Asrama'}
                          </td>
                          <td className="p-3 font-semibold">
                            {plotInfo?.isPlotted ? (
                              <div className="flex flex-col gap-0.5">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-extrabold bg-primary/10 text-emerald-800 border border-primary/30 dark:bg-primary/10 dark:text-emerald-200 dark:border-primary w-fit shadow-xs">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-800 dark:text-primary" />
                                  Sudah Diplot: Kelas {plotInfo.kelas}
                                </span>
                                {plotInfo.angkatan && (
                                  <span className="text-[10px] text-muted-foreground dark:text-muted-foreground font-semibold ml-1">
                                    TP {plotInfo.angkatan.includes('/') ? plotInfo.angkatan : `${plotInfo.angkatan}/${parseInt(plotInfo.angkatan) + 1}`}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-warning/10 text-amber-800 border border-warning/30 dark:bg-warning/10 dark:text-warning dark:border-warning w-fit">
                                <AlertCircle className="w-3.5 h-3.5 text-amber-700 dark:text-warning" />
                                Belum Diplot
                              </span>
                            )}
                          </td>
                          <td className="p-3 text-right pr-6">
                            <Badge className="bg-primary text-primary-foreground font-bold text-[10px]">
                              LULUS SPMB
                            </Badge>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
        </div>
        )} {/* end tab plot */}

        {/* ─── TAB BIAYA PENDIDIKAN ─── */}
        {(activeTab as any) === 'biaya' && (
        <div style={{ background: '#0c1a10', padding: '24px 20px', fontFamily: "'Segoe UI', sans-serif", color: '#e8dfc8' }}>

          {/* ── Kop Header ── */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, marginBottom: 6 }}>
            <svg width={32} height={32} viewBox="0 0 40 40" fill="none"><polygon points="20,2 38,11 38,29 20,38 2,29 2,11" fill="none" stroke="#b8860b" strokeWidth="1.2"/><circle cx="20" cy="20" r="5" fill="none" stroke="#d4a843" strokeWidth="1"/></svg>
            <div style={{ textAlign: 'center' }}>
              <div style={{ fontSize: 9, color: '#a89060', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 2 }}>📜 Ketetapan Resmi Yayasan</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: '#d4a843', letterSpacing: 0.5 }}>RINCIAN BIAYA PENDIDIKAN</div>
              <div style={{ fontSize: 11, color: '#c8a84a', fontWeight: 600 }}>Pondok Pesantren Islamic Centre At-Tauhid</div>
            </div>
            <svg width={32} height={32} viewBox="0 0 40 40" fill="none"><polygon points="20,2 38,11 38,29 20,38 2,29 2,11" fill="none" stroke="#b8860b" strokeWidth="1.2"/><circle cx="20" cy="20" r="5" fill="none" stroke="#d4a843" strokeWidth="1"/></svg>
          </div>
          <div style={{ fontSize: 10, color: '#a89060', textAlign: 'center', letterSpacing: 1, marginBottom: 4 }}>Tahun Ajaran 2027 – 2028</div>
          <div style={{ height: 1, background: 'linear-gradient(90deg, transparent, #b8860b, transparent)', marginBottom: 20 }}/>

          {/* ── Catatan Penting ── */}
          <div style={{ background: 'rgba(184,134,11,0.08)', border: '1px solid rgba(184,134,11,0.2)', borderRadius: 10, padding: '10px 14px', marginBottom: 20 }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#d4a843', marginBottom: 6, letterSpacing: 0.5 }}>📝 CATATAN PENTING</div>
            {[
              'Tanda bintang (*) pada SPP Program Asrama menandakan biaya sudah termasuk konsumsi/makan harian santri dan fasilitas pembinaan asrama.',
              'Biaya seragam dan buku paket pembelajaran diatur lebih lanjut oleh masing-masing manajemen unit jenjang pendidikan.',
              'Keringanan uang pangkal khusus berlaku bagi alumni internal berprestasi atau santri lanjutan dari jenjang sebelumnya di lingkungan Islamic Centre At-Tauhid.',
              'Pendaftaran dinyatakan sah dan resmi setelah berkas administrasi dan biaya pendaftaran diverifikasi oleh panitia SPMB.',
            ].map((note, i) => (
              <div key={i} style={{ fontSize: 10, color: '#c8b87a', lineHeight: 1.6, marginBottom: 2 }}>
                <span style={{ color: '#d4a843', fontWeight: 700 }}>{i + 1}.</span> {note}
              </div>
            ))}
          </div>

          {biayaLoading ? (
            <div style={{ textAlign: 'center', padding: '40px 0', color: '#a89060', fontSize: 12 }}>Memuat data biaya...</div>
          ) : (
            <div style={{ overflowX: 'auto' }}>
              {/* ── Tabel per seksi ── */}
              {biayaGrouped.map(({ cat, rows }) => (
                <div key={cat} style={{ marginBottom: 28 }}>
                  {/* Judul seksi */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <div style={{ width: 3, height: 18, background: '#d4a843', borderRadius: 2, flexShrink: 0 }} />
                    <div style={{ fontSize: 12, fontWeight: 700, color: '#d4a843', letterSpacing: 0.3 }}>{cat}</div>
                    <div style={{ flex: 1, height: '1px', background: 'linear-gradient(90deg, rgba(184,134,11,0.4), transparent)' }} />
                  </div>

                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11, minWidth: 500 }}>
                    <thead>
                      <tr>
                        {[
                          { label: 'No.', w: 36, align: 'center' as const },
                          { label: 'Komponen Biaya', w: undefined, align: 'left' as const },
                          { label: 'Besaran Biaya', w: 140, align: 'center' as const },
                          { label: 'Keterangan', w: 200, align: 'left' as const },
                        ].map(h => (
                          <th key={h.label} style={{ background: '#1a3020', color: '#c8a84a', fontSize: 10, fontWeight: 600, padding: '7px 10px', textAlign: h.align, width: h.w, borderBottom: '1px solid #b8860b', letterSpacing: 0.4 }}>
                            {h.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={r.id} style={{ background: r.is_highlight ? 'rgba(184,134,11,0.12)' : i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.03)' }}>
                          {/* No */}
                          <td style={{ padding: '7px 10px', color: '#a89060', textAlign: 'center', borderBottom: '0.5px solid rgba(184,134,11,0.08)', fontSize: 10, fontWeight: 600 }}>
                            {r.no}
                          </td>
                          {/* Komponen Biaya */}
                          <td style={{
                            padding: '7px 10px',
                            paddingLeft: r.is_sub ? 22 : 10,
                            borderBottom: '0.5px solid rgba(184,134,11,0.08)',
                            color: r.is_highlight ? '#f0d87a' : '#d6c9a8',
                            fontStyle: r.is_sub ? 'italic' : 'normal',
                            fontWeight: r.is_highlight ? 700 : 400,
                            fontSize: 11,
                          }}>
                            {r.label}
                          </td>
                          {/* Besaran Biaya */}
                          <td style={{
                            padding: '7px 10px',
                            textAlign: 'center',
                            borderBottom: '0.5px solid rgba(184,134,11,0.08)',
                            color: r.is_highlight ? '#f0d87a' : '#e8c97a',
                            fontWeight: 700,
                            fontSize: 11,
                            whiteSpace: 'nowrap',
                            fontVariantNumeric: 'tabular-nums',
                          }}>
                            Rp {r.biaya.toLocaleString('id-ID')},-
                            {r.satuan && <span style={{ fontSize: 9.5, color: '#a89060', fontWeight: 400, marginLeft: 2 }}>{r.satuan}</span>}
                          </td>
                          {/* Keterangan */}
                          <td style={{
                            padding: '7px 10px',
                            borderBottom: '0.5px solid rgba(184,134,11,0.08)',
                            color: '#8a7a5a',
                            fontSize: 10,
                            fontStyle: 'italic',
                          }}>
                            {r.keterangan || '—'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ))}

              {/* ── Ringkasan SPP per Semester ── */}
              {(() => {
                const sppRows = biayaGrouped.flatMap(({ cat, rows }) =>
                  rows
                    .filter(r => r.satuan === '/bln' && r.is_highlight === 1)
                    .map(r => ({ jenjang: cat.split('–')[0].trim(), program: (cat.split('–')[1] || '').trim(), sppBln: r.biaya, sppSmt: r.biaya * 6 }))
                );
                if (sppRows.length === 0) return null;
                return (
                  <div style={{ marginTop: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                      <div style={{ width: 3, height: 18, background: '#6db88a', borderRadius: 2, flexShrink: 0 }} />
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#6db88a', letterSpacing: 0.3 }}>💡 Ringkasan SPP per Semester (× 6 bulan)</div>
                      <div style={{ flex: 1, height: '1px', background: 'linear-gradient(90deg, rgba(109,184,138,0.4), transparent)' }} />
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                      <thead>
                        <tr>
                          {['Jenjang', 'Program', 'SPP / Bulan', 'SPP / Semester'].map((h, i) => (
                            <th key={h} style={{ background: '#162a1c', color: '#6db88a', fontSize: 10, fontWeight: 600, padding: '7px 10px', textAlign: i >= 2 ? 'center' : 'left', borderBottom: '1px solid rgba(109,184,138,0.3)', letterSpacing: 0.3 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sppRows.map((r, i) => (
                          <tr key={i} style={{ background: i % 2 === 0 ? 'rgba(255,255,255,0.015)' : 'rgba(255,255,255,0.03)' }}>
                            <td style={{ padding: '6px 10px', color: '#d6c9a8', borderBottom: '0.5px solid rgba(109,184,138,0.08)', fontWeight: 600, fontSize: 11 }}>{r.jenjang}</td>
                            <td style={{ padding: '6px 10px', color: '#a89060', borderBottom: '0.5px solid rgba(109,184,138,0.08)', fontSize: 10 }}>{r.program || '–'}</td>
                            <td style={{ padding: '6px 10px', color: '#e8c97a', borderBottom: '0.5px solid rgba(109,184,138,0.08)', textAlign: 'center', fontVariantNumeric: 'tabular-nums', fontSize: 11 }}>
                              Rp {r.sppBln.toLocaleString('id-ID')},-
                            </td>
                            <td style={{ padding: '6px 10px', color: '#f0d87a', borderBottom: '0.5px solid rgba(109,184,138,0.08)', textAlign: 'center', fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontSize: 11 }}>
                              Rp {r.sppSmt.toLocaleString('id-ID')},-
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ── Informasi Kontak ── */}
          <div style={{ marginTop: 20, height: 1, background: 'linear-gradient(90deg, transparent, #b8860b, transparent)', marginBottom: 14 }} />
          <div style={{ fontSize: 10, fontWeight: 700, color: '#d4a843', marginBottom: 8, letterSpacing: 0.5 }}>📞 LAYANAN INFORMASI DAN KONSULTASI BIAYA</div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 6 }}>
            {[
              { label: 'Portal Resmi SPMB', val: 'app.hijrah-attauhid.or.id/spmb' },
              { label: 'Website Resmi Lembaga', val: 'ic-attauhid.ponpes.id' },
              { label: 'Sekretariat SPMB', val: 'PP. Islamic Centre At-Tauhid Bangka Belitung' },
            ].map((k, i) => (
              <div key={i} style={{ fontSize: 10, lineHeight: 1.6 }}>
                <div style={{ color: '#a89060', fontSize: 9.5 }}>{k.label}</div>
                <div style={{ color: '#a0d0b0', fontWeight: 600 }}>{k.val}</div>
              </div>
            ))}
          </div>
        </div>
        )} {/* end tab biaya */}

        {/* ─── TAB JADWAL TES & WA ─── */}
        {activeTab === 'jadwal' && (
        <div className="bg-white dark:bg-card p-3 md:p-4">
        <SpmbJadwalTab
          students={students}
          filterLembaga={filterLembaga}
          isRestrictedByInstitution={isRestrictedByInstitution}
          readOnly={!canManage}
          onStudentsRefresh={() => {
            loadData(false);
            loadJadwalList();
          }}
        />
        </div>
        )} {/* end tab jadwal */}

      </div> {/* end TAB CONTENT WRAPPER */}

      {/* ─── TEST DIALOG (DIGITAL OFFLINE RUBRIC) ─── */}
      <Dialog open={isTestDialogOpen} onOpenChange={handleCloseTestDialog}>
        <DialogContent 
          className="max-w-4xl max-h-[90vh] overflow-y-auto rounded-3xl p-6"
          onPointerDownOutside={(e) => {
            // Cegah modal langsung tertutup jika penguji tidak sengaja klik di luar modal/backdrop
            e.preventDefault();
          }}
          onInteractOutside={(e) => {
            e.preventDefault();
          }}
          onEscapeKeyDown={(e) => {
            if (isTestFormDirty) {
              e.preventDefault();
              void (async () => {
                const okTutup = await confirm({
                  title: 'Keluar dari form penilaian?',
                  description: 'Data penilaian yang belum disimpan akan hilang.',
                  confirmLabel: 'Keluar',
                  tone: 'danger',
                });
                if (okTutup) setIsTestDialogOpen(false);
              })();
            }
          }}
        >
          <DialogHeader>
            <div className="flex items-center gap-2 text-emerald-800 dark:text-primary font-bold text-xs">
              <ClipboardList className="w-4 h-4" />
              FORM PENILAIAN TES OFFLINE SPMB — {selectedStudentForTest?.lembaga}
            </div>
            <DialogTitle className="text-xl font-extrabold">
              {selectedStudentForTest?.data.namaSiswa} ({selectedStudentForTest?.noTes})
            </DialogTitle>
            <DialogDescription className="text-xs">
              Isi rubrik penilaian penguji saat menguji lisan santri &amp; wawancara orang tua di lokasi sekolah.
            </DialogDescription>
            {selectedStudentForTest?.data?.alamat && (
              <p className="text-[11px] leading-snug text-muted-foreground pt-1 border-t">
                <span className="font-bold">Alamat rumah:</span> {selectedStudentForTest.data.alamat}
              </p>
            )}
          </DialogHeader>

          <div className="space-y-6 my-2">
            {/* SCORE SUMMARY BAR */}
            <div className="p-4 rounded-2xl bg-gradient-to-r from-[#07172c] via-[#0d2a4f] to-[#153e70] text-white shadow-lg space-y-3 border border-info/20">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div>
                  <p className="text-[10px] text-sky-200 font-semibold">NILAI AKHIR (OTOMATIS)</p>
                  <h2 className="text-3xl font-black text-info">
                    {calculatedTotalScore.toFixed(1)}
                    <span className="text-sm text-white/80 font-normal ml-1">/ 100</span>
                  </h2>
                  <p className="text-[10px] text-sky-200/80 mt-0.5">
                    {selectedStudentForTest?.lembaga === 'SDITA'
                      ? 'Wawancara 100%'
                      : `Wawancara ${calculatedResult.breakdown.interview.toFixed(1)} × 30% + Matematika ${calculatedResult.breakdown.math.toFixed(1)} × 35% + Hafalan ${calculatedResult.breakdown.hafalan.toFixed(1)} × 35%`}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <div className={`px-4 py-2 rounded-xl font-black text-sm ${
                    masaPerbaikan ? 'bg-info' :
                    calculatedResult.status === 'LULUS' ? 'bg-primary' :
                    calculatedResult.status === 'CADANGAN' ? 'bg-warning' : 'bg-destructive'
                  }`}>
                    {masaPerbaikan ? 'Masa Perbaikan' : `Auto: ${calculatedResult.status}`}
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[10px] font-bold text-sky-200">
                        {isManualOverride ? 'STATUS (MANUAL)' : 'STATUS (AUTO)'}
                      </label>
                      {isManualOverride && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsManualOverride(false);
                            setStatusKelulusan(calculatedResult.status);
                          }}
                          className="text-[9px] text-amber-800 dark:text-warning hover:text-white underline ml-2"
                        >
                          ↺ Auto
                        </button>
                      )}
                    </div>
                    <Select 
                      value={statusKelulusan} 
                      onValueChange={(val) => {
                        setStatusKelulusan(val);
                        setIsManualOverride(true);
                      }}
                    >
                      <SelectTrigger className="h-9 w-36 text-xs font-bold rounded-xl bg-white/10 text-white border-white/20">
                        <SelectValue placeholder="Status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="LULUS">LULUS</SelectItem>
                        <SelectItem value="CADANGAN">CADANGAN</SelectItem>
                        <SelectItem value="TIDAK LULUS">TIDAK LULUS</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Progress bar nilai */}
              <div className="h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all ${
                    calculatedTotalScore >= 70 ? 'bg-primary/20' :
                    calculatedTotalScore >= 60 ? 'bg-warning/20' : 'bg-destructive/20'
                  }`}
                  style={{ width: `${Math.min(calculatedTotalScore, 100)}%` }}
                />
              </div>
              <p className="text-[10px] text-white/60">KKM: ≥70 Lulus · 60–69 Cadangan · &lt;60 Tidak Lulus</p>

              {/* Pengalih masa perbaikan — label final belum ditetapkan ke peserta */}
              <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-white/10">
                {masaPerbaikan ? (
                  <>
                    <p className="text-[10.5px] font-semibold text-sky-200 leading-snug">
                      ↻ Masa perbaikan berjalan — peserta boleh setor ulang / nilai dikoreksi lagi.
                      Label CADANGAN/TIDAK LULUS disembunyikan sampai hasil ditetapkan.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setMasaPerbaikan(false)}
                      className="h-7 shrink-0 rounded-xl text-[11px] font-extrabold bg-white/10 text-white border-white/25 hover:bg-white/20"
                    >
                      ✓ Tetapkan Hasil
                    </Button>
                  </>
                ) : (
                  <>
                    <p className="text-[10.5px] text-sky-200/70 leading-snug">
                      Peserta akan diberi kesempatan memperbaiki nilai? Tandai dulu agar statusnya belum terbaca sebagai keputusan final.
                    </p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setMasaPerbaikan(true)}
                      className="h-7 shrink-0 rounded-xl text-[11px] font-extrabold bg-info/20 text-sky-100 border-info/30 hover:bg-info/90"
                    >
                      ↻ Beri Kesempatan Ulang
                    </Button>
                  </>
                )}
              </div>
            </div>

            {/* PANEL PANDUAN OPERASIONAL & ETIKA PENGUJI */}
            <div className="rounded-2xl border border-info/30 bg-gradient-to-r from-indigo-50/80 via-sky-50/50 to-indigo-50/80 dark:border-info/60 dark:from-indigo-950/40 dark:to-slate-900/40 p-3 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setIsPedomanBuka(prev => !prev)}
                  className="flex items-center gap-2.5 text-left group flex-1 min-w-0"
                >
                  <div className="w-7 h-7 rounded-lg bg-info text-info-foreground flex items-center justify-center shadow-xs shrink-0">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-black text-info dark:text-indigo-200 group-hover:text-info/80 transition-colors flex items-center gap-1.5 flex-wrap">
                      Pedoman Operasional &amp; Etika Pengujian
                      <span className="text-[10px] font-bold text-info dark:text-info bg-info/10 dark:bg-info/10 px-1.5 py-0.5 rounded-md">
                        {isPedomanBuka ? 'Tutup Panduan' : 'Buka Panduan (Halaman 6 PDF)'}
                      </span>
                    </div>
                    <p className="text-[10.5px] text-muted-foreground truncate">
                      Standar skala 1–5, kode etik penguji objektif, &amp; prinsip evaluasi adil
                    </p>
                  </div>
                </button>
              </div>

              {isPedomanBuka && (
                <div className="pt-2 border-t border-info/30 dark:border-info/50 space-y-2.5 text-xs text-foreground dark:text-foreground">
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-1.5">
                    {PEDOMAN_SKALA_UMUM.map((p) => (
                      <div key={p.nilai} className="p-2 rounded-xl bg-white dark:bg-card border border-border dark:border-border space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-info dark:text-info">Skor {p.nilai}</span>
                          <Badge variant="secondary" className="text-[9px] px-1 py-0">{p.kategori}</Badge>
                        </div>
                        <p className="text-[10px] leading-snug text-muted-foreground">{p.pedoman}</p>
                      </div>
                    ))}
                  </div>
                  <div className="p-2.5 rounded-xl bg-white/80 dark:bg-card/80 border border-info/30 dark:border-info/40 space-y-1">
                    <span className="text-[10px] font-black uppercase tracking-wider text-info dark:text-info block">
                      Prinsip Penilaian yang Adil &amp; Beradab:
                    </span>
                    <ul className="grid grid-cols-1 md:grid-cols-2 gap-x-4 gap-y-1 text-[10.5px] text-muted-foreground dark:text-muted-foreground list-disc pl-4">
                      {PRINSIP_PENILAIAN_ADIL.map((pr, i) => (
                        <li key={i}>{pr}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 1: PENILAIAN SANTRI (ANAK) */}
            {(() => {
              const anakList = rubrikPenilaian().anak;
              const allAnakExpanded = anakList.length > 0 && anakList.every(i => expandedRubrikHints.has(i.id || i.name));

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-4 h-4 text-emerald-800 dark:text-primary" />
                      <h3 className="font-extrabold text-sm text-foreground">
                        1. Rubrik Penilaian Calon Santri ({anakList.length} kriteria aktif)
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 flex-wrap justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleAllRubrikHints(anakList)}
                        className="text-[11px] h-7 font-bold text-emerald-800 dark:text-primary border-primary/30 hover:bg-primary/10 rounded-lg gap-1"
                      >
                        <HelpCircle className="w-3 h-3 text-emerald-800 dark:text-primary" />
                        {allAnakExpanded ? 'Ringkas Poin' : 'Buka Semua Poin 1-5'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => unduhRubrikPDF('penilaian')}
                        title="Satu berkas PDF: lembar penilaian calon santri & wawancara orang tua, siap dicentang penguji"
                        className="text-[11px] h-7 font-bold text-emerald-800 dark:text-primary hover:bg-primary/10 rounded-lg gap-1"
                      >
                        <Download className="w-3 h-3" />
                        Unduh Rubrik (PDF)
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsConfigModalOpen(true)}
                        className="text-[11px] h-7 font-bold text-emerald-800 dark:text-primary hover:bg-primary/10 rounded-lg gap-1"
                      >
                        <Settings className="w-3 h-3" />
                        Edit Kriteria &amp; Poin
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {anakList.map((item, idx) => {
                      const criterion = item.name;
                      const val = (penilaianAnakState[criterion] || 4) as 1 | 2 | 3 | 4 | 5;
                      const isExpandedHint = expandedRubrikHints.has(item.id || criterion);
                      const currentPointDesc = item.criteria?.[val];
                      const promptQuestion = item.panduan || getPertanyaanWawancara('anak', criterion, item.id);

                      return (
                        <div key={item.id || criterion} className="p-3 rounded-xl border bg-muted/50 dark:bg-card/30 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-foreground dark:text-foreground flex-1 min-w-0">
                              <span className="text-muted-foreground mr-1">{idx + 1}.</span>{criterion}
                            </span>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {([1, 2, 3, 4, 5] as const).map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  title={`Skor ${score}: ${item.criteria?.[score] || ''}`}
                                  onClick={() => setPenilaianAnakState(prev => ({ ...prev, [criterion]: score }))}
                                  className={`w-7 h-7 rounded-lg text-xs font-black transition-all ${
                                    val === score
                                      ? score <= 2 ? 'bg-destructive text-white shadow-sm scale-105'
                                        : score === 3 ? 'bg-warning text-warning-foreground shadow-sm scale-105'
                                        : 'bg-primary text-primary-foreground shadow-sm scale-105'
                                      : 'bg-white dark:bg-muted text-muted-foreground hover:bg-muted border'
                                  }`}
                                >
                                  {score}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedRubrikHints(prev => {
                                    const next = new Set(prev);
                                    const key = item.id || criterion;
                                    if (next.has(key)) next.delete(key);
                                    else next.add(key);
                                    return next;
                                  });
                                }}
                                className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-emerald-800 dark:text-primary/80"
                                title="Lihat panduan seluruh skor 1-5"
                              >
                                {isExpandedHint ? <ChevronUp className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* Pertanyaan Pemantik untuk Calon Santri */}
                          {promptQuestion && (
                            <div className="p-2 rounded-lg bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/50 text-[11px] leading-relaxed text-emerald-800 dark:text-emerald-200">
                              <div className="font-black text-[9px] uppercase tracking-wider text-emerald-800 dark:text-primary mb-0.5 flex items-center justify-between">
                                <span className="flex items-center gap-1">
                                  <MessageSquare className="w-3 h-3 inline shrink-0" />
                                  Pertanyaan / Arahan untuk Calon Santri:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setIsConfigModalOpen(true)}
                                  className="text-[9px] lowercase underline font-medium text-emerald-800 dark:text-primary hover:text-emerald-800 dark:text-primary/80"
                                  title="Edit pertanyaan/arahan ini di pengaturan rubrik"
                                >
                                  edit
                                </button>
                              </div>
                              &ldquo;{promptQuestion}&rdquo;
                            </div>
                          )}

                          {/* Deskripsi Poin Terpilih */}
                          {currentPointDesc && !isExpandedHint && (
                            <div className="text-[10.5px] leading-snug text-emerald-800 dark:text-primary bg-white/80 dark:bg-card/60 p-2 rounded-lg border border-primary/30">
                              <span className="font-black mr-1">Indikator Skor {val}:</span>
                              {currentPointDesc}
                            </div>
                          )}

                          {/* Rincian Poin 1-5 Lengkap jika diexpand */}
                          {isExpandedHint && (
                            <div className="pt-2 border-t space-y-1 bg-white/90 dark:bg-card/80 p-2 rounded-lg text-[10px]">
                              {([1, 2, 3, 4, 5] as const).map((s) => (
                                <div key={s} className={`flex gap-1.5 p-1 rounded-md transition-colors ${val === s ? 'font-black bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary border border-primary/30 dark:border-primary' : 'text-muted-foreground dark:text-muted-foreground'}`}>
                                  <span className="font-bold w-4 shrink-0">[{s}]</span>
                                  <span className="flex-1">{item.criteria?.[s] || '-'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* SECTION 2: PENILAIAN WAWANCARA ORANG TUA */}
            {(() => {
              const ortuList = rubrikPenilaian().ortu;
              const allOrtuExpanded = ortuList.length > 0 && ortuList.every(i => expandedRubrikHints.has(i.id || i.name));

              return (
                <div className="space-y-3">
                  <div className="flex items-center justify-between border-b pb-2">
                    <div className="flex items-center gap-2">
                      <Users className="w-4 h-4 text-emerald-800 dark:text-primary" />
                      <h3 className="font-extrabold text-sm text-foreground">
                        2. Rubrik Penilaian Wawancara Orang Tua ({ortuList.length} kriteria aktif)
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 flex-wrap justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => toggleAllRubrikHints(ortuList)}
                        className="text-[11px] h-7 font-bold text-emerald-800 dark:text-primary border-primary/30 hover:bg-primary/10 rounded-lg gap-1"
                      >
                        <HelpCircle className="w-3 h-3 text-emerald-800 dark:text-primary" />
                        {allOrtuExpanded ? 'Ringkas Poin' : 'Buka Semua Poin 1-5'}
                      </Button>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setIsConfigModalOpen(true)}
                        className="text-[11px] h-7 font-bold text-emerald-800 dark:text-primary hover:bg-primary/10 rounded-lg gap-1"
                      >
                        <Settings className="w-3 h-3" />
                        Edit Kriteria &amp; Poin
                      </Button>
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {ortuList.map((item, idx) => {
                      const criterion = item.name;
                      const val = (penilaianOrtuState[criterion] || 4) as 1 | 2 | 3 | 4 | 5;
                      const isExpandedHint = expandedRubrikHints.has(item.id || criterion);
                      const currentPointDesc = item.criteria?.[val];
                      const promptQuestion = item.panduan || getPertanyaanWawancara('ortu', criterion, item.id);

                      return (
                        <div key={item.id || criterion} className="p-3 rounded-xl border bg-muted/50 dark:bg-card/30 space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-foreground dark:text-foreground flex-1 min-w-0">
                              <span className="text-muted-foreground mr-1">{idx + 1}.</span>{criterion}
                            </span>
                            <div className="flex items-center gap-1 flex-shrink-0">
                              {([1, 2, 3, 4, 5] as const).map((score) => (
                                <button
                                  key={score}
                                  type="button"
                                  title={`Skor ${score}: ${item.criteria?.[score] || ''}`}
                                  onClick={() => setPenilaianOrtuState(prev => ({ ...prev, [criterion]: score }))}
                                  className={`w-7 h-7 rounded-lg text-xs font-black transition-all ${
                                    val === score
                                      ? score <= 2 ? 'bg-destructive text-white shadow-sm scale-105'
                                        : score === 3 ? 'bg-warning text-warning-foreground shadow-sm scale-105'
                                        : 'bg-primary text-primary-foreground shadow-sm scale-105'
                                      : 'bg-white dark:bg-muted text-muted-foreground hover:bg-muted border'
                                  }`}
                                >
                                  {score}
                                </button>
                              ))}
                              <button
                                type="button"
                                onClick={() => {
                                  setExpandedRubrikHints(prev => {
                                    const next = new Set(prev);
                                    const key = item.id || criterion;
                                    if (next.has(key)) next.delete(key);
                                    else next.add(key);
                                    return next;
                                  });
                                }}
                                className="w-5 h-5 flex items-center justify-center text-muted-foreground hover:text-emerald-800 dark:text-primary/80"
                                title="Lihat panduan seluruh skor 1-5"
                              >
                                {isExpandedHint ? <ChevronUp className="w-3.5 h-3.5" /> : <HelpCircle className="w-3.5 h-3.5" />}
                              </button>
                            </div>
                          </div>

                          {/* Pertanyaan Pemantik untuk Orang Tua / Wali */}
                          {promptQuestion && (
                            <div className="p-2 rounded-lg bg-primary/10 dark:bg-primary/10 border border-primary/30 dark:border-primary/50 text-[11px] leading-relaxed text-emerald-800 dark:text-teal-200">
                              <div className="font-black text-[9px] uppercase tracking-wider text-emerald-800 dark:text-primary mb-0.5 flex items-center justify-between">
                                <span className="flex items-center gap-1">
                                  <MessageSquare className="w-3 h-3 inline shrink-0" />
                                  Pertanyaan / Konfirmasi untuk Orang Tua / Wali:
                                </span>
                                <button
                                  type="button"
                                  onClick={() => setIsConfigModalOpen(true)}
                                  className="text-[9px] lowercase underline font-medium text-emerald-800 dark:text-primary hover:text-emerald-800 dark:text-primary/80"
                                  title="Edit pertanyaan/arahan ini di pengaturan rubrik"
                                >
                                  edit
                                </button>
                              </div>
                              &ldquo;{promptQuestion}&rdquo;
                            </div>
                          )}

                          {/* Deskripsi Poin Terpilih */}
                          {currentPointDesc && !isExpandedHint && (
                            <div className="text-[10.5px] leading-snug text-emerald-800 dark:text-primary bg-white/80 dark:bg-card/60 p-2 rounded-lg border border-primary/30">
                              <span className="font-black mr-1">Indikator Skor {val}:</span>
                              {currentPointDesc}
                            </div>
                          )}

                          {/* Rincian Poin 1-5 Lengkap jika diexpand */}
                          {isExpandedHint && (
                            <div className="pt-2 border-t space-y-1 bg-white/90 dark:bg-card/80 p-2 rounded-lg text-[10px]">
                              {([1, 2, 3, 4, 5] as const).map((s) => (
                                <div key={s} className={`flex gap-1.5 p-1 rounded-md transition-colors ${val === s ? 'font-black bg-primary/10 dark:bg-primary/10 text-emerald-800 dark:text-primary border border-primary/30 dark:border-primary' : 'text-muted-foreground dark:text-muted-foreground'}`}>
                                  <span className="font-bold w-4 shrink-0">[{s}]</span>
                                  <span className="flex-1">{item.criteria?.[s] || '-'}</span>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* SECTION 3: TES MATEMATIKA & HAFALAN (SMP/SMA/MTA) */}
            {selectedStudentForTest?.lembaga !== 'SDITA' && (() => {
              const activeLembaga = selectedStudentForTest?.lembaga || 'SMPITA';
              const mathQuestionsList = testConfig?.mathQuestions?.[activeLembaga] || [];
              const hafalanList = testConfig?.hafalanQuestions?.[activeLembaga] || [];
              const maxBaris = batasBarisHafalan(testConfig, activeLembaga);

              return (
                <div className="space-y-4 border rounded-2xl p-4 bg-info/10 dark:bg-info/10">
                  {/* Sub-section Matematika — lembar koreksi per soal */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Calculator className="w-4 h-4 text-info" />
                        <h3 className="font-extrabold text-sm">3. Tes Matematika ({mathQuestionsList.length || 5} soal)</h3>
                      </div>
                      {mathQuestionsList.length > 0 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => unduhSoalMathPDF('peserta')}
                          className="h-6 text-[10.5px] font-bold text-info hover:bg-info/10 px-2 rounded-md"
                        >
                          <Download className="w-3 h-3 mr-1" />
                          Unduh Soal (PDF)
                        </Button>
                      )}
                    </div>

                    {mathKoreksi ? (
                      <div className="space-y-2">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-muted-foreground">Jawaban benar (otomatis):</span>
                            <span className="min-w-[3rem] px-3 py-1 rounded-xl bg-info text-info-foreground text-center font-black text-lg leading-6">
                              {mathKoreksi.benar}
                            </span>
                            <span className="text-xs text-muted-foreground">dari {mathKoreksi.total}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <Badge variant="outline" className={`text-[10px] font-bold ${
                              mathKoreksi.diKoreksi === mathKoreksi.total
                                ? 'bg-primary/10 text-emerald-800 dark:text-primary border-primary/30'
                                : 'bg-warning/10 text-amber-800 dark:text-warning border-warning/30'
                            }`}>
                              Dikoreksi {mathKoreksi.diKoreksi}/{mathKoreksi.total}
                            </Badge>
                            {mathKoreksi.diKoreksi > 0 && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => setMathAnswers({})}
                                className="h-6 text-[10.5px] font-bold text-muted-foreground px-2 rounded-md hover:bg-info/10"
                              >
                                Bersihkan jawaban
                              </Button>
                            )}
                          </div>
                        </div>

                        {mathKoreksi.yatim > 0 && (
                          <p className="text-[10.5px] font-semibold text-amber-800 dark:text-warning bg-warning/10 border border-warning/30 rounded-lg px-2 py-1">
                            {mathKoreksi.yatim} jawaban tersimpan tidak cocok dengan bank soal sekarang (soal mungkin sudah diganti) — koreksi ulang dari daftar di bawah.
                          </p>
                        )}

                        {mathKoreksi.adaBagianA && (
                          <p className="text-[10.5px] font-semibold text-info bg-info/10 border border-info/30 rounded-lg px-2 py-1">
                            Bagian A dikerjakan salah satu: menjawab satu butir A sudah cukup, butir A lainnya tidak ikut dinilai.
                          </p>
                        )}

                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-2">
                          {(() => {
                            const penanda = (q: typeof mathQuestionsList[number]) => {
                              if (q.bagian !== 'A' && !mathQuestionsList.some((x) => x.bagian === 'A')) return `${q.no}`;
                              const hurufBagian = q.bagian === 'A' ? 'A' : 'B';
                              const dalam = mathQuestionsList.filter((x) => (x.bagian === 'A') === (q.bagian === 'A'));
                              return `${hurufBagian}${dalam.findIndex((x) => x.id === q.id) + 1}`;
                            };
                            const aDipilih = mathQuestionsList.find(x => x.bagian === 'A' && mathAnswers[x.id]);
                            return mathQuestionsList.map(q => {
                            const dipilih = mathAnswers[q.id] || '';
                            const kunci = String(q.kunci).toUpperCase();
                            const sudahDikoreksi = Boolean(dipilih);
                            const benar = sudahDikoreksi && dipilih === kunci;
                            // Butir A lain jadi tidak dinilai begitu satu butir A dijawab.
                            const takDinilai = q.bagian === 'A' && Boolean(aDipilih) && aDipilih.id !== q.id;
                            return (
                              <div key={q.id} className={`rounded-xl border p-3 bg-white dark:bg-card transition-colors ${
                                takDinilai ? 'border-border opacity-50'
                                  : sudahDikoreksi ? (benar ? 'border-primary/30' : 'border-destructive/30') : 'border-border'
                              }`}>
                                <p className="text-xs font-semibold leading-snug">
                                  <span className="text-info font-black mr-1">#{penanda(q)}</span>
                                  {q.soal}
                                  {takDinilai && <span className="ml-1 text-[10px] font-bold text-muted-foreground">(tidak dinilai — Bagian A cukup satu)</span>}
                                </p>
                                <div className="grid grid-cols-2 gap-1.5 mt-2">
                                  {(['A', 'B', 'C', 'D'] as const).map(letter => {
                                    const isDipilih = dipilih === letter;
                                    const isKunci = kunci === letter;
                                    let cls = 'bg-muted/50 border-border text-foreground hover:bg-info/10';
                                    if (isDipilih && isKunci) cls = 'bg-primary border-primary text-primary-foreground';
                                    else if (isDipilih) cls = 'bg-destructive border-destructive text-white';
                                    else if (sudahDikoreksi && isKunci) cls = 'bg-primary/10 border-primary/30 text-emerald-800 dark:text-primary';
                                    return (
                                      <button
                                        key={letter}
                                        type="button"
                                        title={sudahDikoreksi && isKunci && !isDipilih ? 'Kunci jawaban yang benar' : 'Tandai jawaban peserta'}
                                        onClick={() => setMathAnswers(prev => {
                                          const next = { ...prev };
                                          if (next[q.id] === letter) delete next[q.id];
                                          else {
                                            next[q.id] = letter;
                                            // Satu soal Bagian A saja yang boleh tercatat sebagai pilihan peserta.
                                            if (q.bagian === 'A') {
                                              mathQuestionsList.filter(x => x.bagian === 'A' && x.id !== q.id).forEach(x => delete next[x.id]);
                                            }
                                          }
                                          return next;
                                        })}
                                        className={`flex items-center gap-1.5 rounded-lg border px-2 py-1.5 text-left text-[11px] font-semibold transition-all ${cls}`}
                                      >
                                        <span className="w-5 h-5 shrink-0 rounded-md bg-white/60 border border-black/10 text-center font-black text-[11px] leading-5">
                                          {letter}
                                        </span>
                                        <span className="truncate">{q.pilihan?.[letter] || '—'}</span>
                                        {isDipilih && (benar
                                          ? <CheckCircle2 className="w-3.5 h-3.5 ml-auto shrink-0" />
                                          : <XCircle className="w-3.5 h-3.5 ml-auto shrink-0" />)}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            );
                          });
                          })()}
                        </div>
                        <p className="text-[10.5px] text-muted-foreground">
                          Klik huruf yang dijawab peserta pada lembarannya. Klik huruf yang sama untuk membatalkan. Jumlah benar dan nilai akhir terhitung otomatis.
                        </p>
                      </div>
                    ) : (
                      <>
                        {mathYatim > 0 ? (
                          <p className="text-[10.5px] font-semibold text-amber-800 dark:text-warning bg-warning/10 border border-warning/30 rounded-lg px-2 py-1">
                            {mathYatim} jawaban tersimpan tidak cocok dengan bank soal sekarang karena soal sudah diganti. Nilai tidak bisa dihitung ulang, jadi angka di bawah dipertahankan sampai peserta diuji dengan soal yang baru.
                          </p>
                        ) : (
                          <p className="text-[10.5px] font-semibold text-amber-800 dark:text-warning">Bank soal belum termuat — isi jumlah benar manual.</p>
                        )}
                        <div className="flex items-center gap-3">
                          <label className="text-xs font-bold text-muted-foreground">Jawaban benar:</label>
                          <Input
                            type="number"
                            min={0} max={5}
                            value={mathScore}
                            onChange={e => setMathScore(Math.min(5, Math.max(0, parseInt(e.target.value) || 0)))}
                            className="w-20 text-center font-black text-lg rounded-xl h-10"
                          />
                          <span className="text-xs text-muted-foreground">dari 5</span>
                        </div>
                        <div className="flex gap-1">
                          {[0,1,2,3,4,5].map(n => (
                            <button key={n} type="button"
                              onClick={() => setMathScore(n)}
                              className={`w-9 h-9 rounded-lg text-xs font-black transition-all ${
                                mathScore === n ? 'bg-info text-info-foreground' : 'bg-white dark:bg-card border border-border text-muted-foreground hover:bg-info/10 dark:hover:bg-info/20'
                              }`}
                            >{n}</button>
                          ))}
                        </div>
                      </>
                    )}
                  </div>

                  {/* Sub-section Hafalan */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <BookOpen className="w-4 h-4 text-info" />
                        <h3 className="font-extrabold text-sm">4. Tes Setoran Hafalan ({maxBaris} baris)</h3>
                      </div>
                      {hafalanList.length > 0 ? (
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => unduhLembarHafalanPDF()}
                          className="h-6 text-[10.5px] font-bold text-info hover:bg-info/10 px-2 rounded-md"
                        >
                          <Download className="w-3 h-3 mr-1" />
                          Unduh Lembar Penilaian (PDF)
                        </Button>
                      ) : (
                        <Badge variant="outline" className="text-[10px] font-bold bg-info/10 text-info border-info/30">
                          Setor Lisan (Bil-Ghaib)
                        </Badge>
                      )}
                    </div>

                    <div className="flex items-center gap-3 pt-1">
                      <label className="text-xs font-bold text-muted-foreground">Baris benar:</label>
                      <Input
                        type="number"
                        min={0} max={maxBaris}
                        value={hafalanScore}
                        onChange={e => setHafalanScore(Math.min(maxBaris, Math.max(0, parseInt(e.target.value) || 0)))}
                        className="w-20 text-center font-black text-lg rounded-xl h-10"
                      />
                      <span className="text-xs text-muted-foreground">dari {maxBaris}</span>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {Array.from({ length: maxBaris + 1 }, (_, n) => n).map(n => (
                        <button key={n} type="button"
                          onClick={() => setHafalanScore(n)}
                          className={`w-9 h-9 rounded-lg text-xs font-black transition-all ${
                            hafalanScore === n ? 'bg-info text-info-foreground' : 'bg-white dark:bg-card border border-border text-muted-foreground hover:bg-info/10 dark:hover:bg-info/20'
                          }`}
                        >{n}</button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* SECTION 4: INFORMASI TAMBAHAN */}
            <div className="space-y-3 border rounded-2xl p-4 bg-muted/50 dark:bg-card/20">
              <div className="flex items-center gap-2 mb-1">
                <Heart className="w-4 h-4 text-destructive dark:text-red-300" />
                <h3 className="font-extrabold text-sm">{selectedStudentForTest?.lembaga !== 'SDITA' ? '5' : '3'}. Informasi Tambahan</h3>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-muted-foreground block mb-1">RIWAYAT PENYAKIT / KONDISI KESEHATAN</label>
                  <Textarea
                    value={riwayatPenyakit}
                    onChange={e => setRiwayatPenyakit(e.target.value)}
                    placeholder="Catatan riwayat penyakit, alergi, atau kondisi kesehatan khusus..."
                    className="text-xs rounded-xl font-medium resize-none"
                    rows={3}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted-foreground block mb-1">PEKERJAAN ORANG TUA</label>
                  <Textarea
                    value={pekerjaanOrangTua}
                    onChange={e => setPekerjaanOrangTua(e.target.value)}
                    placeholder="Jabatan, perusahaan, atau bidang pekerjaan orang tua..."
                    className="text-xs rounded-xl font-medium resize-none"
                    rows={3}
                  />
                </div>
              </div>
            </div>

            {/* SECTION 5: NAMA PENGUJI, PETUGAS & CATATAN */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-4">
              <div className="space-y-3">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-info" />
                      NAMA PENGUJI / USTADZ
                    </label>
                    {displayName && (
                      <button
                        type="button"
                        onClick={() => setNamaPenguji(displayName)}
                        className="text-[10px] text-info hover:text-info/80 font-semibold underline underline-offset-2"
                      >
                        Gunakan nama saya
                      </button>
                    )}
                  </div>
                  <Input
                    list="penguji-options"
                    value={namaPenguji}
                    onChange={e => setNamaPenguji(e.target.value)}
                    placeholder="Ketik atau pilih nama ustadz penguji..."
                    className="text-xs rounded-xl font-medium"
                  />
                  <datalist id="penguji-options">
                    {displayName && <option value={displayName}>{displayName} (Saya)</option>}
                    {staffList.map(s => (
                      <option key={s.id} value={s.name}>
                        {s.name} {s.position ? `(${s.position})` : ''}
                      </option>
                    ))}
                  </datalist>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Pilih nama asatidzah terdaftar atau ketik nama penguji secara manual.
                  </p>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-muted-foreground flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5 text-emerald-800 dark:text-primary" />
                      SUMBER / PETUGAS PENDAFTARAN
                    </label>
                    <span className="text-[10px] text-muted-foreground font-medium">
                      (Sinkron dari Hijrah)
                    </span>
                  </div>
                  <Input
                    list="petugas-options"
                    value={namaPetugas}
                    onChange={e => setNamaPetugas(e.target.value)}
                    placeholder="Pendaftaran Online (Aplikasi Hijrah)..."
                    className="text-xs rounded-xl font-medium"
                  />
                  <datalist id="petugas-options">
                    <option value="Aplikasi Hijrah (Online)">Aplikasi Hijrah (Pendaftaran Online)</option>
                    <option value="Panitia SPMB Ponpes">Panitia SPMB Ponpes</option>
                    <option value="Loket SPMB Ponpes">Loket SPMB Ponpes</option>
                    {selectedStudentForTest?.data?.namaOrangTua && selectedStudentForTest.data.namaOrangTua !== '-' && (
                      <option value={`Wali Santri (${selectedStudentForTest.data.namaOrangTua})`}>
                        Wali Santri ({selectedStudentForTest.data.namaOrangTua})
                      </option>
                    )}
                    {staffList.map(s => (
                      <option key={`petugas-${s.id}`} value={s.name}>
                        {s.name} {s.institution ? `[${s.institution}]` : ''}
                      </option>
                    ))}
                  </datalist>
                  <p className="text-[10px] text-muted-foreground mt-1">
                    Kanal pendaftaran calon santri (default: Aplikasi Hijrah / pendaftaran online oleh wali).
                  </p>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-muted-foreground block mb-1">CATATAN PENGUJI</label>
                <Textarea
                  value={catatanPenguji}
                  onChange={e => setCatatanPenguji(e.target.value)}
                  placeholder="Catatan singkat hasil tes lisan/wawancara..."
                  className="text-xs rounded-xl font-medium resize-none h-[118px]"
                  rows={4}
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0 border-t pt-4">
            <Button variant="outline" onClick={() => handleCloseTestDialog(false)} className="rounded-xl text-xs font-bold">
              Batal
            </Button>
            <Button
              onClick={handleSaveTest}
              disabled={isSavingTest}
              className="rounded-xl bg-primary hover:bg-primary/90 text-primary-foreground font-bold text-xs gap-1.5"
            >
              <CheckCircle2 className={`w-4 h-4 ${isSavingTest ? 'animate-spin' : ''}`} />
              Simpan Hasil Tes ({calculatedTotalScore.toFixed(1)} — {statusKelulusan})
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── MODAL MANAJEMEN & EDITOR SOAL TES SPMB ─── */}
      <SpmbTestConfigModal
        isOpen={isConfigModalOpen}
        onClose={() => setIsConfigModalOpen(false)}
        defaultLembaga={filterLembaga !== 'ALL' ? filterLembaga : 'SMPITA'}
        onConfigUpdated={() => {
          loadTestConfig();
          loadData();
        }}
      />

      {/* ─── MODAL GAMBAR TTD + STEMPEL KEPALA SEKOLAH (untuk surat) ─── */}
      <SpmbTtdSuratModal
        isOpen={isTtdModalOpen}
        onClose={() => setIsTtdModalOpen(false)}
      />

      {/* ─── MODAL SINKRONISASI HIJRAH API ─── */}
      <SyncHijrahModal
        isOpen={isSyncHijrahOpen}
        onClose={() => setIsSyncHijrahOpen(false)}
        defaultType="spmb"
        onSuccess={loadData}
      />

      {/* ─── DIALOG KONFIRMASI SINKRON HIJRAH ─── */}
      {isSyncConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
          <div className="bg-white dark:bg-card rounded-2xl border border-border dark:border-border shadow-2xl p-6 max-w-sm w-full space-y-4 animate-in zoom-in-95 duration-150">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-warning/10 dark:bg-warning/10 flex items-center justify-center shrink-0">
                <RefreshCw className="w-5 h-5 text-amber-800 dark:text-warning" />
              </div>
              <div>
                <h3 className="font-bold text-foreground dark:text-foreground text-sm">Sinkron Data Hijrah API?</h3>
                <p className="text-xs text-muted-foreground dark:text-muted-foreground mt-1 leading-relaxed">
                  Proses ini akan mengambil dan memperbarui data pendaftar dari Hijrah API. Data pendaftar yang ada dapat berubah.
                </p>
              </div>
            </div>
            <div className="flex gap-2 pt-1">
              <button
                onClick={() => setIsSyncConfirmOpen(false)}
                className="flex-1 h-10 rounded-xl border border-border dark:border-border text-foreground dark:text-foreground text-sm font-semibold hover:bg-muted/50 dark:hover:bg-muted transition-all focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
              >
                Batal
              </button>
              <button
                onClick={() => { setIsSyncConfirmOpen(false); setIsSyncHijrahOpen(true); }}
                className="flex-1 h-10 rounded-xl bg-warning hover:bg-warning/90 text-warning-foreground text-sm font-bold transition-all focus-visible:ring-2 focus-visible:ring-warning focus-visible:outline-none shadow-md shadow-warning/25"
              >
                Ya, Sinkron
              </button>
            </div>
          </div>
        </div>
      )}

      </div>
    </div>
  );
}
