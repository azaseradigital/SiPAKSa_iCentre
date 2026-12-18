/**
 * PiketUmumPage.tsx
 *
 * Halaman Piket Santri (menu "Piket Santri", rute tetap /piket-umum) — mengatur
 * jadwal pembagian santri per area piket.
 *
 * Tab:
 *   - Area 1 / Area 2 / Piket Masjid  : checklist harian
 *   - Rekap                            : statistik hari ini
 *   - Jadwal Rotasi                    : tabel Senin-Jumat, penyusun bisa ubah kelas per hari
 *
 * Fitur:
 *   - Header kartu menampilkan badge kelas yang bertugas hari itu
 *   - Multi-santri per tugas (bisa assign lebih dari 1 santri ke 1 row tugas)
 *   - Santri picker otomatis difilter ke kelas yang bertugas
 *   - "Susun Minggu Ini": membuat baris Senin–Jumat sekaligus dan membawa
 *     penugasan dari hari yang sama pada minggu sebelumnya, sehingga jadwal
 *     tidak perlu diklik ulang 66 baris tiap hari (lihat src/utils/piketGenerator.ts)
 *
 * Penyimpanan:
 *   - Penugasan harian : tabel D1 `piket_umum_jadwal`, satu baris per
 *     (tanggal, area, no_urut).
 *   - Rotasi kelas      : tabel D1 `piket_umum_rotasi`, satu baris singleton.
 *
 * Hak tulis (src/lib/piketAccess.ts): boleh menyusun bila teridentifikasi
 * internal, mis. admin, kepala sekolah, berkedudukan musyrif / asatidzah /
 * wali kelas / koordinator; ditolak bila role ortu / wali santri / user.
 */

import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef } from 'react';
import { createPortal } from 'react-dom';
import { format, addDays, subDays, isToday } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Users,
  CheckCircle2,
  Circle,
  XCircle,
  Save,
  RefreshCw,
  Search,
  X,
  MapPin,
  Building2,
  Church,
  BarChart3,
  ChevronDown,
  UserCircle2,
  Loader2,
  AlertCircle,
  Info,
  CalendarRange,
  CalendarPlus,
  Plus,
  RotateCcw,
  UserPlus,
  ShieldCheck,
  Pencil,
  Trash2,
  SlidersHorizontal,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';

import { useStudentData } from '@/hooks/useStudentData';
import { useLembaga } from '@/contexts/LembagaContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import {
  piketUmumApi,
  piketUmumRotasiApi,
  piketUmumAreasApi,
  piketUmumTabsApi,
  DEFAULT_ROTASI,
  DEFAULT_PIKET_TABS,
  HARI_KERJA,
  type PiketUmumTugas,
  type PiketUmumGroup,
  type JadwalRotasi,
  type HariKerja,
  type RotasiSumber,
  type PiketTabConfig,
} from '@/services/sipaksaApi';
import { PIKET_AREAS_MASTER, dedupItems, type PiketAreaMaster, type PiketAreaGroup } from '@/utils/piketAreasMaster';
import {
  adaPenugasan,
  kelompokPerTanggal,
  hariKerjaSeminggu,
  namaHari,
  rentangUntukPenyusunan,
  susunTanggal,
  ymd,
} from '@/utils/piketGenerator';
import { piketAkses, PIKET_AKSES_PUBLIK_PESAN } from '@/lib/piketAccess';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import PiketReportPage from '@/pages/PiketReportPage';
import { useJadwalPiket } from '@/hooks/useJadwalPiket';
import type { CachedStudent } from '@/services/globalStudentCache';

// ─── Types lokal ──────────────────────────────────────────────────────────────

/** Satu santri yang ditetapkan untuk satu tugas */
interface AssignedSantri {
  id: string;
  nama: string;
  kelas: string;
}

/**
 * Ekstensi lokal PiketUmumTugas — tambah field `santriList` (multi-santri).
 * Field lama `santri_id / nama_santri / kelas` tetap diisi dengan santri pertama
 * agar backward-compatible dengan API lama.
 */
interface TugasLokal extends PiketUmumTugas {
  santriList: AssignedSantri[];
}

// ─── Konstanta & Warna Tab ───────────────────────────────────────────────────

export const COLOR_OPTIONS: { id: string; label: string; bg: string; text: string; border: string; ring: string; dot: string }[] = [
  { id: 'emerald', label: 'Hijau',  bg: 'bg-emerald-50 dark:bg-emerald-950/30', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-200 dark:border-emerald-800', ring: 'ring-emerald-400', dot: 'bg-emerald-500' },
  { id: 'blue',    label: 'Biru',   bg: 'bg-blue-50 dark:bg-blue-950/30',    text: 'text-blue-700 dark:text-blue-300',    border: 'border-blue-200 dark:border-blue-800',    ring: 'ring-blue-400',    dot: 'bg-blue-500' },
  { id: 'purple',  label: 'Ungu',   bg: 'bg-purple-50 dark:bg-purple-950/30',  text: 'text-purple-700 dark:text-purple-300',  border: 'border-purple-200 dark:border-purple-800',  ring: 'ring-purple-400',  dot: 'bg-purple-500' },
  { id: 'amber',   label: 'Kuning', bg: 'bg-amber-50 dark:bg-amber-950/30',   text: 'text-amber-700 dark:text-amber-300',   border: 'border-amber-200 dark:border-amber-800',   ring: 'ring-amber-400',   dot: 'bg-amber-500' },
  { id: 'rose',    label: 'Merah',  bg: 'bg-rose-50 dark:bg-rose-950/30',    text: 'text-rose-700 dark:text-rose-300',    border: 'border-rose-200 dark:border-rose-800',    ring: 'ring-rose-400',    dot: 'bg-rose-500' },
  { id: 'indigo',  label: 'Indigo', bg: 'bg-indigo-50 dark:bg-indigo-950/30',  text: 'text-indigo-700 dark:text-indigo-300',  border: 'border-indigo-200 dark:border-indigo-800',  ring: 'ring-indigo-400',  dot: 'bg-indigo-500' },
  { id: 'teal',    label: 'Teal',   bg: 'bg-teal-50 dark:bg-teal-950/30',    text: 'text-teal-700 dark:text-teal-300',    border: 'border-teal-200 dark:border-teal-800',    ring: 'ring-teal-400',    dot: 'bg-teal-500' },
  { id: 'orange',  label: 'Oranye', bg: 'bg-orange-50 dark:bg-orange-950/30',  text: 'text-orange-700 dark:text-orange-300',  border: 'border-orange-200 dark:border-orange-800',  ring: 'ring-orange-400',  dot: 'bg-orange-500' },
];

function getColorStyles(colorName?: string) {
  switch (colorName) {
    case 'blue':
      return { color: 'text-blue-700 dark:text-blue-300', bg: 'bg-blue-50 dark:bg-blue-950/30', border: 'border-blue-200 dark:border-blue-800', badgeBg: 'bg-blue-100 dark:bg-blue-950/40', ringColor: 'ring-blue-300' };
    case 'purple':
      return { color: 'text-purple-700 dark:text-purple-300', bg: 'bg-purple-50 dark:bg-purple-950/30', border: 'border-purple-200 dark:border-purple-800', badgeBg: 'bg-purple-100 dark:bg-purple-950/40', ringColor: 'ring-purple-300' };
    case 'amber':
      return { color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-50 dark:bg-amber-950/30', border: 'border-amber-200 dark:border-amber-800', badgeBg: 'bg-amber-100 dark:bg-amber-950/40', ringColor: 'ring-amber-300' };
    case 'rose':
      return { color: 'text-rose-700 dark:text-rose-300', bg: 'bg-rose-50 dark:bg-rose-950/30', border: 'border-rose-200 dark:border-rose-800', badgeBg: 'bg-rose-100 dark:bg-rose-950/40', ringColor: 'ring-rose-300' };
    case 'indigo':
      return { color: 'text-indigo-700 dark:text-indigo-300', bg: 'bg-indigo-50 dark:bg-indigo-950/30', border: 'border-indigo-200 dark:border-indigo-800', badgeBg: 'bg-indigo-100 dark:bg-indigo-950/40', ringColor: 'ring-indigo-300' };
    case 'teal':
      return { color: 'text-teal-700 dark:text-teal-300', bg: 'bg-teal-50 dark:bg-teal-950/30', border: 'border-teal-200 dark:border-teal-800', badgeBg: 'bg-teal-100 dark:bg-teal-950/40', ringColor: 'ring-teal-300' };
    case 'orange':
      return { color: 'text-orange-700 dark:text-orange-300', bg: 'bg-orange-50 dark:bg-orange-950/30', border: 'border-orange-200 dark:border-orange-800', badgeBg: 'bg-orange-100 dark:bg-orange-950/40', ringColor: 'ring-orange-300' };
    case 'emerald':
    default:
      return { color: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-50 dark:bg-emerald-950/30', border: 'border-emerald-200 dark:border-emerald-800', badgeBg: 'bg-emerald-100 dark:bg-emerald-950/40', ringColor: 'ring-emerald-300' };
  }
}

function getGroupMeta(group: string, tabConfigs: PiketTabConfig[] = DEFAULT_PIKET_TABS) {
  const cfg = tabConfigs.find(t => t.id === group);
  if (cfg) {
    const icon = group === 'area1' ? Building2 : group === 'masjid_siang' ? Church : MapPin;
    return {
      label: cfg.label,
      icon,
      ...getColorStyles(cfg.color),
    };
  }

  const cleanLabel = group
    .replace(/^area_?([0-9]+)$/i, 'Area $1')
    .replace(/^area_?/i, 'Area ')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, l => l.toUpperCase());

  return {
    label: cleanLabel || group,
    icon: MapPin,
    ...getColorStyles('indigo'),
  };
}

/** Idle dibuat netral supaya status terpilih terbaca dari jauh — warna = keadaan, bukan tombol. */
const STATUS_META = {
  Belum: {
    label: 'Belum', icon: Circle,
    color: 'text-slate-700 dark:text-slate-200', bg: 'bg-slate-200 dark:bg-muted',
    idleColor: 'text-slate-600 dark:text-slate-300', idleBg: 'bg-white dark:bg-card', idleBorder: 'border-slate-200 dark:border-border',
  },
  Selesai: {
    label: 'Selesai', icon: CheckCircle2,
    color: 'text-white', bg: 'bg-emerald-600',
    idleColor: 'text-slate-600 dark:text-slate-300', idleBg: 'bg-white dark:bg-card', idleBorder: 'border-slate-200 dark:border-border',
  },
  'Tidak Hadir': {
    label: 'Tidak Tuntas', icon: XCircle,
    color: 'text-white', bg: 'bg-red-600',
    idleColor: 'text-slate-600 dark:text-slate-300', idleBg: 'bg-white dark:bg-card', idleBorder: 'border-slate-200 dark:border-border',
  },
} as const;

type ActiveTab = string;

// ─── Helpers ──────────────────────────────────────────────────────────────────

function toYMD(d: Date): string { return format(d, 'yyyy-MM-dd'); }

function buildEmptyTugas(tanggal: string, hari: string, masterAreas: PiketAreaMaster[] = PIKET_AREAS_MASTER): TugasLokal[] {
  const rows: TugasLokal[] = [];
  for (const area of masterAreas) {
    area.tugas.forEach((teks, idx) => {
      rows.push({
        id: `${area.id}_${idx}`,
        area_id: area.id, area_nama: area.nama, area_group: area.group,
        no_urut: idx + 1, nama_tugas: teks,
        santri_id: null, nama_santri: null, kelas: null,
        santriList: [],
        status: 'Belum', tanggal, hari, catatan: null,
      });
    });
  }
  return rows;
}

function serverToLokal(t: PiketUmumTugas): TugasLokal {
  // Coba parse catatan sebagai JSON array santri (format baru)
  let santriList: AssignedSantri[] = [];
  try {
    if (t.catatan && t.catatan.startsWith('[')) {
      santriList = JSON.parse(t.catatan) as AssignedSantri[];
    }
  } catch { /* ignore */ }

  // Fallback: jika tidak ada santriList tapi ada santri_id tunggal, masukkan ke list
  if (santriList.length === 0 && t.santri_id && t.nama_santri) {
    santriList = [{ id: t.santri_id, nama: t.nama_santri, kelas: t.kelas || '' }];
  }

  return { ...t, santriList };
}

/** Serialisasi ke PiketUmumTugas untuk dikirim ke API */
function lokalToServer(t: TugasLokal): Omit<PiketUmumTugas, 'id' | 'created_at' | 'updated_at'> {
  const first = t.santriList[0] ?? null;
  return {
    area_id: t.area_id, area_nama: t.area_nama, area_group: t.area_group,
    no_urut: t.no_urut, nama_tugas: t.nama_tugas,
    santri_id: first?.id ?? null,
    nama_santri: first?.nama ?? null,
    kelas: first?.kelas ?? null,
    // Simpan full list sebagai JSON di field catatan
    catatan: t.santriList.length > 0 ? JSON.stringify(t.santriList) : null,
    status: t.status,
    tanggal: t.tanggal, hari: t.hari,
  };
}

function getKelasHariIni(rotasi: JadwalRotasi, hari: string, group: string): string[] {
  const row = rotasi.find(r => r.hari === hari);
  if (!row) return [];
  if (group === 'area1') return row.area1 || [];
  if (group === 'area2') return row.area2 || [];
  if (group === 'area3') return (row as any).area3 || [];
  if (group === 'masjid_siang') return row.masjid_siang || [];
  return ((row as any)[group] as string[]) || [];
}

// ─── MultiStudentPicker ───────────────────────────────────────────────────────
// Layout: chip nama depan + tombol +Tambah dalam satu baris wrap.
// Panel daftar santri dirender lewat portal ke <body> dengan position: fixed:
//   - tidak terpotong `overflow-hidden` pada kartu area (masalah lama: dropdown
//     "Pilih santri" tertutup/terhalang, khususnya di tab Masjid)
//   - selalu mengikuti posisi tombol saat halaman di-scroll
//   - otomatis membuka ke atas bila ruang di bawah sempit
//   - lebar/tinggi disesuaikan viewport (aman untuk mobile)

const LEMBAGA_OPTIONS = ['SMPITA', 'SMAITA', 'MTA'] as const;
type LembagaOption = typeof LEMBAGA_OPTIONS[number];

interface MultiStudentPickerProps {
  allStudents: CachedStudent[];
  selected: AssignedSantri[];
  onAdd: (s: AssignedSantri) => void;
  onRemove: (id: string) => void;
  disabled?: boolean;
}

/** Posisi panel dalam koordinat viewport (position: fixed). */
type PickerPos =
  | { place: 'bottom'; top: number; left: number; width: number; maxHeight: number }
  | { place: 'top'; bottom: number; left: number; width: number; maxHeight: number };

const PICKER_GAP = 8;      // jarak panel dari tombol pemicu
const PICKER_MARGIN = 12;  // jarak minimum dari tepi viewport
const PANEL_WIDTH = 340;   // lebar panel (dibatasi lebar viewport)
const PANEL_MIN_H = 300;   // ruang minimum di bawah agar layak dibuka ke bawah
const PANEL_FLOOR = 220;   // tinggi minimum panel apa pun kondisinya
const PANEL_MAX_H = 440;   // tinggi maksimum panel

const MultiStudentPicker: React.FC<MultiStudentPickerProps> = ({
  allStudents, selected, onAdd, onRemove, disabled,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [filterLembaga, setFilterLembaga] = useState<LembagaOption | ''>('');
  const [filterKelas, setFilterKelas] = useState('');
  const [pos, setPos] = useState<PickerPos | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  const normLembaga = (s: CachedStudent): string => {
    const raw = (s.tingkat || s.lembaga || '').toUpperCase().trim();
    if (raw.includes('SMP')) return 'SMPITA';
    if (raw.includes('SMA')) return 'SMAITA';
    if (raw === 'MTA' || raw.includes('TAHFIDZ') || raw.includes('TAHFIZ')) return 'MTA';
    if (raw.includes('SD')) return 'SDITA';
    const num = parseInt((s.kelas || '').replace(/\D/g, ''), 10);
    if (num >= 7 && num <= 9) return 'SMPITA';
    if (num >= 10 && num <= 12) return 'SMAITA';
    return raw || 'LAINNYA';
  };

  const basePool = useMemo(
    () => allStudents.filter(s => normLembaga(s) !== 'SDITA'),
    [allStudents]
  );

  const kelasOptions = useMemo(() => {
    const pool = filterLembaga ? basePool.filter(s => normLembaga(s) === filterLembaga) : basePool;
    const set = new Set<string>();
    pool.forEach(s => { if (s.kelas) set.add(s.kelas); });
    return Array.from(set).sort((a, b) => {
      const na = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const nb = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return na !== nb ? na - nb : a.localeCompare(b);
    });
  }, [basePool, filterLembaga]);

  const matched = useMemo(() => {
    let pool = basePool;
    if (filterLembaga) pool = pool.filter(s => normLembaga(s) === filterLembaga);
    if (filterKelas)   pool = pool.filter(s => (s.kelas || '').trim() === filterKelas.trim());
    if (query.trim())  pool = pool.filter(s => s.nama.toLowerCase().includes(query.toLowerCase().trim()));
    return pool;
  }, [basePool, filterLembaga, filterKelas, query]);

  /** Hanya 100 baris yang dirender agar tetap ringan — pencarian tetap menjangkau semua hasil. */
  const filtered = useMemo(() => matched.slice(0, 100), [matched]);

  const selectedIds = useMemo(() => new Set(selected.map(s => s.id)), [selected]);

  const handleLembagaChange = (val: LembagaOption | '') => {
    setFilterLembaga(val);
    setFilterKelas('');
  };

  const toggleStudent = (s: CachedStudent) => {
    if (selectedIds.has(s.id)) onRemove(s.id);
    else onAdd({ id: s.id, nama: s.nama, kelas: s.kelas || '' });
  };

  /** Hitung posisi panel terhadap tombol pemicu (koordinat viewport). */
  const computePos = useCallback(() => {
    const el = triggerRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.min(PANEL_WIDTH, window.innerWidth - PICKER_MARGIN * 2);
    const spaceBelow = window.innerHeight - r.bottom - PICKER_GAP - PICKER_MARGIN;
    const spaceAbove = r.top - PICKER_GAP - PICKER_MARGIN;
    // Buka ke atas hanya bila ruang bawah sempit & ruang atas lebih lega
    const place: 'bottom' | 'top' =
      spaceBelow < PANEL_MIN_H && spaceAbove > spaceBelow && spaceAbove >= PANEL_FLOOR ? 'top' : 'bottom';
    const maxHeight = Math.max(PANEL_FLOOR, Math.min(PANEL_MAX_H, place === 'bottom' ? spaceBelow : spaceAbove));
    const left = Math.min(
      Math.max(PICKER_MARGIN, r.left),
      Math.max(PICKER_MARGIN, window.innerWidth - width - PICKER_MARGIN),
    );
    setPos(place === 'bottom'
      ? { place, top: r.bottom + PICKER_GAP, left, width, maxHeight }
      : { place, bottom: Math.max(PICKER_MARGIN, window.innerHeight - r.top + PICKER_GAP), left, width, maxHeight });
  }, []);

  // Selalu ikuti tombol saat scroll / resize selama panel terbuka
  useLayoutEffect(() => {
    if (!open) return;
    computePos();
    window.addEventListener('scroll', computePos, true);
    window.addEventListener('resize', computePos);
    return () => {
      window.removeEventListener('scroll', computePos, true);
      window.removeEventListener('resize', computePos);
    };
  }, [open, computePos]);

  // Tutup panel saat klik di luar panel/tombol atau menekan Esc
  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (containerRef.current?.contains(t) || panelRef.current?.contains(t)) return;
      setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  // Fokus ke kolom pencarian begitu panel terbuka
  useEffect(() => { if (open) searchRef.current?.focus(); }, [open]);

  const toggleOpen = () => {
    if (open) { setOpen(false); return; }
    computePos();
    setOpen(true);
  };

  /** Kata pertama + terakhir — cukup membedakan dua santri bernama depan sama. */
  const namaPanggilan = (nama: string) => {
    const p = String(nama || '').trim().split(/\s+/);
    return p.length <= 2 ? p.join(' ') : `${p[0]} ${p[p.length - 1]}`;
  };

  return (
    <div ref={containerRef} className="relative w-full">
      {/* Chip + tombol tambah dalam satu baris */}
      <div className="flex flex-wrap gap-1.5 items-center">
        {selected.map(s => (
          <span key={s.id}
            title={[s.nama, s.kelas].filter(Boolean).join(' · ')}
            className="flex items-center gap-1 text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
            <span>{namaPanggilan(s.nama)}</span>
            {!disabled && (
              <button onClick={() => onRemove(s.id)} className="flex-shrink-0 hover:text-red-500">
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </span>
        ))}
        {!disabled && (
          <button type="button" ref={triggerRef} onClick={toggleOpen}
            aria-haspopup="dialog" aria-expanded={open}
            className={`flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1 rounded-full border transition-all ${
              open
                ? 'bg-emerald-600 text-white border-emerald-600'
                : selected.length > 0
                  ? 'bg-white dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                  : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-dashed border-slate-300 dark:border-border hover:border-emerald-400 hover:text-emerald-600'
            }`}
          >
            <UserPlus className="w-3 h-3 flex-shrink-0" />
            <span>{selected.length > 0 ? '+Tambah' : 'Pilih santri'}</span>
          </button>
        )}
        {selected.length === 0 && disabled && (
          <span className="text-[11px] text-slate-300 italic">Belum diisi</span>
        )}
      </div>

      {/* Panel daftar santri — portal ke <body> agar tidak terpotong overflow kartu */}
      {open && pos && createPortal(
          <motion.div
            ref={panelRef}
            initial={{ opacity: 0, y: pos.place === 'bottom' ? -6 : 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.12 }}
            role="dialog" aria-label="Pilih santri"
            style={pos.place === 'bottom'
              ? { position: 'fixed', top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }
              : { position: 'fixed', bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
            className="z-[100] flex flex-col bg-white dark:bg-card rounded-2xl shadow-2xl border border-slate-200 dark:border-border overflow-hidden"
          >
            {/* Filter */}
            <div className="shrink-0 px-3 pt-2.5 pb-2 space-y-2 bg-slate-50 dark:bg-muted/50 border-b border-slate-200 dark:border-border">
              {/* Lembaga */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 w-11 flex-shrink-0">Lembaga</span>
                <div className="flex gap-1 flex-wrap">
                  {(['', ...LEMBAGA_OPTIONS] as const).map(l => (
                    <button key={l || 'all'} onClick={() => handleLembagaChange(l as LembagaOption | '')}
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border transition-all ${
                        filterLembaga === l
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border hover:border-emerald-400'
                      }`}
                    >{l || 'Semua'}</button>
                  ))}
                </div>
              </div>
              {/* Kelas */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300 w-11 flex-shrink-0">Kelas</span>
                <select value={filterKelas} onChange={e => setFilterKelas(e.target.value)}
                  className="flex-1 text-xs border border-slate-200 dark:border-border rounded-lg px-2 py-1 bg-white dark:bg-card outline-none focus:border-emerald-400">
                  <option value="">Semua kelas</option>
                  {kelasOptions.map(k => <option key={k} value={k}>{k}</option>)}
                </select>
              </div>
              {/* Search */}
              <div className="flex items-center gap-1.5 bg-white dark:bg-card rounded-lg px-2.5 py-1.5 border border-slate-200 dark:border-border focus-within:border-emerald-400">
                <Search className="w-3 h-3 text-slate-600 dark:text-slate-300 flex-shrink-0" />
                <input ref={searchRef} value={query} onChange={e => setQuery(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && filtered[0]) { e.preventDefault(); toggleStudent(filtered[0]); }
                  }}
                  placeholder="Cari nama santri… (Enter = pilih)"
                  className="flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400 min-w-0"
                />
                {query && <button onClick={() => setQuery('')}><X className="w-3 h-3 text-slate-600 dark:text-slate-300" /></button>}
              </div>
            </div>

            {/* Daftar santri */}
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
              {filtered.length === 0
                ? <p className="text-xs text-slate-600 dark:text-slate-300 text-center py-6">Tidak ditemukan</p>
                : filtered.map(s => {
                  const isSel = selectedIds.has(s.id);
                  return (
                    <button key={s.id} type="button" title={`${s.nama} — ${s.kelas}`}
                      onClick={() => toggleStudent(s)}
                      className={`w-full text-left px-3 py-2.5 flex items-center gap-2.5 transition-colors ${isSel ? 'bg-emerald-50 dark:bg-emerald-950/30' : 'hover:bg-slate-50 dark:hover:bg-muted/50'}`}
                    >
                      <span className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center ${
                        isSel ? 'bg-emerald-500 border-emerald-500' : 'border-slate-300 dark:border-border'
                      }`}>
                        {isSel && <CheckCircle2 className="w-2.5 h-2.5 text-white" />}
                      </span>
                      <span className={`flex-1 text-xs font-medium truncate ${isSel ? 'text-emerald-700 dark:text-emerald-300' : 'text-slate-700 dark:text-slate-200'}`}>{s.nama}</span>
                      <span className="flex-shrink-0 text-[10px] bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 px-1.5 py-0.5 rounded font-medium">{s.kelas}</span>
                    </button>
                  );
                })
              }
            </div>

            {/* Footer */}
            <div className="shrink-0 px-3 py-2 border-t border-slate-100 dark:border-border bg-slate-50 dark:bg-muted/50 flex items-center justify-between gap-2">
              <span className="text-[10px] text-slate-600 dark:text-slate-300">
                {matched.length}{matched.length > filtered.length ? '+' : ''} santri · {selected.length} dipilih
              </span>
              <div className="flex gap-3 flex-shrink-0">
                {selected.length > 0 && (
                  <button type="button" onClick={() => selected.forEach(s => onRemove(s.id))}
                    className="text-[10px] text-red-400 hover:text-red-600 font-semibold">Hapus semua</button>
                )}
                <button type="button" onClick={() => setOpen(false)}
                  className="text-[10px] text-emerald-700 dark:text-emerald-400 font-bold hover:text-emerald-700">Selesai ✓</button>
              </div>
            </div>
          </motion.div>,
          document.body,
        )}
    </div>
  );
};

// ─── AreaCard ─────────────────────────────────────────────────────────────────
// Layout 2 baris per tugas:
//   Baris 1: nomor + nama tugas + status toggle (kanan)
//   Baris 2: picker santri (full width)

interface AreaCardProps {
  area: PiketAreaMaster;
  tugasList: TugasLokal[];
  allStudents: CachedStudent[];
  kelasList: string[];
  onUpdateTugas: (id: string, patch: Partial<TugasLokal>) => void;
  readOnly: boolean;
  onEditArea?: (area: PiketAreaMaster) => void;
  onDeleteArea?: (area: PiketAreaMaster) => void;
  tabConfigs?: PiketTabConfig[];
}

const AreaCard: React.FC<AreaCardProps> = ({
  area, tugasList, allStudents, kelasList, onUpdateTugas, readOnly,
  onEditArea, onDeleteArea, tabConfigs,
}) => {
  const meta = getGroupMeta(area.group, tabConfigs);
  const Icon = meta.icon;
  const doneCount = tugasList.filter(t => t.status === 'Selesai').length;
  const total = tugasList.length;
  const pct = total > 0 ? Math.round((doneCount / total) * 100) : 0;

  return (
    <div className={`rounded-2xl border ${meta.border} overflow-hidden bg-white dark:bg-card shadow-sm`}>
      {/* Header */}
      <div className={`${meta.bg} px-4 py-3`}>
        <div className="flex items-start gap-3">
          <div className={`w-7 h-7 rounded-lg ${meta.bg} border ${meta.border} flex items-center justify-center flex-shrink-0 mt-0.5`}>
            <Icon className={`w-3.5 h-3.5 ${meta.color}`} />
          </div>
          <div className="flex-1 min-w-0">
            <h3 className={`text-sm font-bold ${meta.color}`}>{area.nama}</h3>
            {area.keterangan && <p className="text-[10px] text-slate-600 dark:text-slate-300 mt-0.5">{area.keterangan}</p>}
            {kelasList.length > 0 ? (
              <div className="flex flex-wrap gap-1 mt-1.5">
                <span className="text-[10px] text-slate-600 dark:text-slate-300">Kelas:</span>
                {kelasList.map(k => (
                  <span key={k} className={`text-[10px] font-bold px-1.5 py-0 rounded ${meta.badgeBg} ${meta.color}`}>{k}</span>
                ))}
              </div>
            ) : (
              <p className="text-[10px] text-slate-600 dark:text-slate-300 mt-1 italic">Atur kelas di tab Rotasi</p>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-shrink-0">
            <div className={`text-[11px] font-bold rounded-full px-2.5 py-0.5 ${
              pct === 100 ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'bg-white/80 dark:bg-card/80 text-slate-600 dark:text-slate-300'
            }`}>
              {pct === 100 && '✓ '}{doneCount}/{total}
            </div>
            {!readOnly && (
              <div className="flex items-center gap-0.5 ml-1">
                {onEditArea && (
                  <button
                    type="button"
                    onClick={() => onEditArea(area)}
                    className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-white/80 transition-colors"
                    title={`Edit area ${area.nama}`}
                    aria-label={`Edit area ${area.nama}`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                )}
                {onDeleteArea && (
                  <button
                    type="button"
                    onClick={() => onDeleteArea(area)}
                    className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-white/80 transition-colors"
                    title={`Hapus area ${area.nama}`}
                    aria-label={`Hapus area ${area.nama}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Checklist rows — 2 baris per tugas */}
      <div className="divide-y divide-slate-100 dark:divide-border">
        {tugasList.map((tugas, idx) => {
          const sMeta = STATUS_META[tugas.status];
          const SIcon = sMeta.icon;

          return (
            <div key={tugas.id} className="px-4 py-3 space-y-2">
              {/* Baris 1: nomor + nama tugas + status */}
              <div className="flex items-center gap-2.5">
                <span className="flex-shrink-0 w-5 h-5 rounded-full bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 text-[10px] font-bold flex items-center justify-center">
                  {idx + 1}
                </span>
                <p className="flex-1 text-xs text-slate-700 dark:text-slate-200 leading-snug font-medium min-w-0">
                  {tugas.nama_tugas}
                </p>
                {/* Status toggle */}
                {!readOnly ? (
                  <div className="flex gap-1.5 flex-shrink-0" role="group" aria-label="Status checklist">
                    {(Object.keys(STATUS_META) as Array<keyof typeof STATUS_META>).map(st => {
                      const sm = STATUS_META[st];
                      const SmIcon = sm.icon;
                      const aktif = tugas.status === st;
                      return (
                        <button key={st} type="button" title={sm.label} aria-pressed={aktif}
                          onClick={() => onUpdateTugas(tugas.id, { status: st })}
                          className={`w-8 h-8 rounded-xl flex items-center justify-center transition-all border-2 ${
                            aktif
                              ? `${sm.bg} ${sm.color} border-transparent shadow-sm scale-105`
                              : `${sm.idleBg} ${sm.idleColor} ${sm.idleBorder} hover:scale-105`
                          }`}
                        >
                          <SmIcon className="w-4 h-4" strokeWidth={2.75} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <span className={`flex items-center gap-1 text-[10px] font-semibold rounded-full px-2 py-0.5 flex-shrink-0 ${sMeta.bg} ${sMeta.color}`}>
                    <SIcon className="w-3 h-3" />{sMeta.label}
                  </span>
                )}
              </div>

              {/* Baris 2: picker santri */}
              <div className="pl-7">
                <MultiStudentPicker
                  allStudents={allStudents}
                  selected={tugas.santriList}
                  disabled={readOnly}
                  onAdd={s => onUpdateTugas(tugas.id, { santriList: [...tugas.santriList, s] })}
                  onRemove={id => onUpdateTugas(tugas.id, { santriList: tugas.santriList.filter(s => s.id !== id) })}
                />
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// ─── RekapTab ─────────────────────────────────────────────────────────────────

const RekapTab: React.FC<{ tugasList: TugasLokal[] }> = ({ tugasList }) => {
  const byArea = useMemo(() => {
    const map = new Map<string, { area_nama: string; total: number; selesai: number; belum: number; tidak: number }>();
    for (const t of tugasList) {
      if (!map.has(t.area_id)) map.set(t.area_id, { area_nama: t.area_nama, total: 0, selesai: 0, belum: 0, tidak: 0 });
      const e = map.get(t.area_id)!;
      e.total++;
      if (t.status === 'Selesai') e.selesai++;
      else if (t.status === 'Tidak Hadir') e.tidak++;
      else e.belum++;
    }
    return Array.from(map.values());
  }, [tugasList]);

  const totals = useMemo(() => ({
    total: tugasList.length,
    selesai: tugasList.filter(t => t.status === 'Selesai').length,
    belum: tugasList.filter(t => t.status === 'Belum').length,
    tidak: tugasList.filter(t => t.status === 'Tidak Hadir').length,
  }), [tugasList]);

  // Kumpulkan semua santri dari santriList (multi)
  const santriList = useMemo(() => {
    const map = new Map<string, { nama: string; kelas: string; jumlahTugas: number }>();
    for (const t of tugasList) {
      for (const s of t.santriList) {
        if (!map.has(s.id)) map.set(s.id, { nama: s.nama, kelas: s.kelas, jumlahTugas: 0 });
        map.get(s.id)!.jumlahTugas++;
      }
    }
    return Array.from(map.values()).sort((a, b) => a.nama.localeCompare(b.nama));
  }, [tugasList]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: 'Total Tugas', value: totals.total, color: 'text-slate-700 dark:text-slate-200', bg: 'bg-slate-100 dark:bg-muted' },
          { label: 'Selesai', value: totals.selesai, color: 'text-emerald-700 dark:text-emerald-300', bg: 'bg-emerald-100 dark:bg-emerald-950/40' },
          { label: 'Belum', value: totals.belum, color: 'text-amber-700 dark:text-amber-300', bg: 'bg-amber-100 dark:bg-amber-950/40' },
          { label: 'Tidak Tuntas', value: totals.tidak, color: 'text-red-700 dark:text-red-300', bg: 'bg-red-100 dark:bg-red-950/40' },
        ].map(c => (
          <div key={c.label} className={`${c.bg} rounded-2xl p-4 text-center`}>
            <p className={`text-2xl font-black ${c.color}`}>{c.value}</p>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-medium">{c.label}</p>
          </div>
        ))}
      </div>

      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-muted/50 border-b border-slate-200 dark:border-border">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <BarChart3 className="w-4 h-4" />Status per Area
          </h3>
        </div>
        <div className="divide-y divide-slate-100 dark:divide-border">
          {byArea.map(area => {
            const pct = area.total > 0 ? Math.round((area.selesai / area.total) * 100) : 0;
            return (
              <div key={area.area_nama} className="px-4 py-3">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{area.area_nama}</span>
                  <span className="text-[10px] text-slate-600 dark:text-slate-300">{area.selesai}/{area.total}</span>
                </div>
                <div className="h-1.5 bg-slate-100 dark:bg-muted rounded-full overflow-hidden">
                  <div className="h-full bg-emerald-500 rounded-full transition-all duration-500" style={{ width: `${pct}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 dark:bg-muted/50 border-b border-slate-200 dark:border-border">
          <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200 flex items-center gap-2">
            <Users className="w-4 h-4" />Santri Bertugas ({santriList.length} orang)
          </h3>
        </div>
        {santriList.length === 0
          ? <p className="text-xs text-slate-600 dark:text-slate-300 text-center py-6">Belum ada santri yang ditugaskan.</p>
          : <div className="divide-y divide-slate-100 dark:divide-border">
              {santriList.map(s => (
                <div key={s.nama} className="px-4 py-2.5 flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{s.nama}</p>
                    <p className="text-[10px] text-slate-600 dark:text-slate-300">{s.kelas}</p>
                  </div>
                  <span className="text-[10px] text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-muted rounded-full px-2 py-0.5 font-medium">
                    {s.jumlahTugas} tugas
                  </span>
                </div>
              ))}
            </div>
        }
      </div>
    </div>
  );
};

// ─── RotasiTab ────────────────────────────────────────────────────────────────

interface RotasiTabProps {
  rotasi: JadwalRotasi;
  /** Boleh menulis rotasi — pengurus/asatidzah, bukan ortu & wali santri. */
  canSusun: boolean;
  /** Boleh mengembalikan rotasi ke bawaan — admin / Kepala Sekolah. */
  canReset: boolean;
  /** Dari mana `rotasi` ini diambil; dipakai untuk menampilkan peringatan. */
  sumber: RotasiSumber;
  onSave: (r: JadwalRotasi) => Promise<void>;
  allKelas: string[];
  areaGroups?: string[];
}

const RotasiTab: React.FC<RotasiTabProps> = ({
  rotasi, canSusun, canReset, sumber, onSave, allKelas, areaGroups = ['area1', 'area2', 'area3', 'masjid_siang'],
}) => {
  const [draft, setDraft] = useState<JadwalRotasi>(() => JSON.parse(JSON.stringify(rotasi)));
  const [saving, setSaving] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  useEffect(() => {
    setDraft(JSON.parse(JSON.stringify(rotasi)));
    setIsDirty(false);
  }, [rotasi]);

  const addKelas = (hariIdx: number, group: string, kelas: string) => {
    const trimmed = kelas.trim();
    if (!trimmed) return;
    setDraft(prev => prev.map((r, i) => {
      if (i !== hariIdx) return r;
      const existing = ((r as any)[group] as string[]) || [];
      if (existing.includes(trimmed)) return r;
      return { ...r, [group]: [...existing, trimmed] };
    }));
    setIsDirty(true);
  };

  const removeKelas = (hariIdx: number, group: string, kelas: string) => {
    setDraft(prev => prev.map((r, i) => {
      if (i !== hariIdx) return r;
      const existing = ((r as any)[group] as string[]) || [];
      return { ...r, [group]: existing.filter(k => k !== kelas) };
    }));
    setIsDirty(true);
  };

  const handleReset = () => { setDraft(JSON.parse(JSON.stringify(DEFAULT_ROTASI))); setIsDirty(true); };

  /** Notifikasi berhasil/gagal ada di induk (ia yang tahu apakah tulisan sampai ke server). */
  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
      setIsDirty(false);
    } finally {
      setSaving(false);
    }
  };

  const GROUPS = areaGroups.map(key => {
    const meta = getGroupMeta(key);
    return {
      key,
      label: key === 'masjid_siang' ? 'Piket Masjid' : meta.label,
      color: meta.color,
      bg: meta.bg,
    };
  });

  return (
    <div className="space-y-4">
      {sumber !== 'server' && (
        <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          <span>
            {sumber === 'local'
              ? 'Rotasi yang tampil adalah salinan di perangkat ini — belum tentu sama dengan yang tersimpan di server. Tekan Simpan untuk menyelaraskan.'
              : 'Belum ada rotasi tersimpan di server, jadi yang tampil adalah contoh bawaan. Tekan Simpan untuk menyimpan susunan Anda.'}
          </span>
        </div>
      )}

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-700 dark:text-slate-200">Jadwal Rotasi Kelas</h2>
          <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">Kelas mana yang bertugas per area, per hari</p>
        </div>
        {canSusun && (
          <div className="flex gap-2 flex-shrink-0">
            {canReset && (
              <button onClick={handleReset}
                className="flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50 transition-colors">
                <RotateCcw className="w-3.5 h-3.5" />Reset
              </button>
            )}
            <button
              onClick={handleSave}
              disabled={saving || (!isDirty && sumber === 'server')}
              title={!isDirty && sumber !== 'server' ? 'Salin susunan ini ke server' : undefined}
              className={`flex items-center gap-1.5 text-xs px-3 py-2 rounded-xl font-bold transition-all ${
                !isDirty && sumber === 'server'
                  ? 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 cursor-not-allowed'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm'
              }`}
            >
              {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
              Simpan
            </button>
          </div>
        )}
      </div>

      {/* Tabel rotasi */}
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200 dark:border-border overflow-hidden">
        {/* Desktop */}
        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-muted/50 border-b border-slate-200 dark:border-border">
                <th className="text-left px-4 py-3 font-bold text-slate-600 dark:text-slate-300 w-24">Hari</th>
                {GROUPS.map(g => (
                  <th key={g.key} className={`text-left px-4 py-3 font-bold ${g.color}`}>{g.label}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-border">
              {draft.map((row, hariIdx) => (
                <tr key={row.hari} className="hover:bg-slate-50/50 dark:hover:bg-muted/50 transition-colors">
                  <td className="px-4 py-3 font-bold text-slate-700 dark:text-slate-200">{row.hari}</td>
                  {GROUPS.map(g => (
                    <td key={g.key} className="px-4 py-3">
                      <KelasEditor
                        kelasList={((row as any)[g.key] as string[]) || []}
                        allKelas={allKelas}
                        readOnly={!canSusun}
                        color={g.color} bg={g.bg}
                        onAdd={k => addKelas(hariIdx, g.key, k)}
                        onRemove={k => removeKelas(hariIdx, g.key, k)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Mobile */}
        <div className="sm:hidden divide-y divide-slate-100 dark:divide-border">
          {draft.map((row, hariIdx) => (
            <div key={row.hari} className="px-4 py-4 space-y-3">
              <p className="font-bold text-slate-700 dark:text-slate-200 text-sm">{row.hari}</p>
              {GROUPS.map(g => (
                <div key={g.key}>
                  <p className={`text-[10px] font-bold mb-1.5 ${g.color}`}>{g.label}</p>
                  <KelasEditor
                    kelasList={((row as any)[g.key] as string[]) || []}
                    allKelas={allKelas}
                    readOnly={!canSusun}
                    color={g.color} bg={g.bg}
                    onAdd={k => addKelas(hariIdx, g.key, k)}
                    onRemove={k => removeKelas(hariIdx, g.key, k)}
                  />
                </div>
              ))}
            </div>
          ))}
        </div>
      </div>

      {!canSusun && (
        <p className="text-center text-xs text-slate-600 dark:text-slate-300">{PIKET_AKSES_PUBLIK_PESAN}</p>
      )}
    </div>
  );
};

// ─── KelasEditor ─────────────────────────────────────────────────────────────

interface KelasEditorProps {
  kelasList: string[]; allKelas: string[];
  readOnly: boolean; color: string; bg: string;
  onAdd: (k: string) => void; onRemove: (k: string) => void;
}

const KelasEditor: React.FC<KelasEditorProps> = ({ kelasList, allKelas, readOnly, color, bg, onAdd, onRemove }) => {
  const [inputOpen, setInputOpen] = useState(false);
  const [newKelas, setNewKelas] = useState('');
  const [pos, setPos] = useState<{ place: 'bottom' | 'top'; top?: number; bottom?: number; left: number; width: number; maxHeight: number } | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);

  const inputContainerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const suggestions = useMemo(() =>
    allKelas
      .filter(k => !kelasList.includes(k))
      .filter(k => !newKelas.trim() || k.toLowerCase().includes(newKelas.toLowerCase()))
      .slice(0, 10),
    [allKelas, kelasList, newKelas]
  );

  useEffect(() => {
    setHighlightedIndex(suggestions.length > 0 ? 0 : -1);
  }, [suggestions]);

  const handleAdd = (k: string) => { onAdd(k); setNewKelas(''); setInputOpen(false); };

  const computePos = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    const width = Math.max(160, r.width);
    const spaceBelow = window.innerHeight - r.bottom - 6 - 12;
    const spaceAbove = r.top - 6 - 12;
    const place: 'bottom' | 'top' =
      spaceBelow < 160 && spaceAbove > spaceBelow ? 'top' : 'bottom';
    const maxHeight = Math.max(120, Math.min(220, place === 'bottom' ? spaceBelow : spaceAbove));
    const left = Math.min(
      Math.max(12, r.left),
      Math.max(12, window.innerWidth - width - 12)
    );
    setPos(place === 'bottom'
      ? { place, top: r.bottom + 6, left, width, maxHeight }
      : { place, bottom: Math.max(12, window.innerHeight - r.top + 6), left, width, maxHeight });
  }, []);

  useLayoutEffect(() => {
    if (!inputOpen || suggestions.length === 0) return;
    computePos();
    window.addEventListener('scroll', computePos, true);
    window.addEventListener('resize', computePos);
    return () => {
      window.removeEventListener('scroll', computePos, true);
      window.removeEventListener('resize', computePos);
    };
  }, [inputOpen, suggestions.length, computePos]);

  useEffect(() => {
    if (!inputOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const t = e.target as Node;
      if (inputContainerRef.current?.contains(t) || dropdownRef.current?.contains(t)) return;
      setInputOpen(false);
      setNewKelas('');
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setInputOpen(false);
        setNewKelas('');
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [inputOpen]);

  return (
    <div className="flex flex-wrap gap-1.5 items-center">
      {kelasList.map(k => (
        <span key={k} className={`flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full ${bg} ${color}`}>
          {k}
          {!readOnly && (
            <button onClick={() => onRemove(k)} className="hover:text-red-500 transition-colors ml-0.5" title={`Hapus ${k}`}>
              <X className="w-2.5 h-2.5" />
            </button>
          )}
        </span>
      ))}
      {!readOnly && (
        inputOpen ? (
          <div ref={inputContainerRef} className="relative">
            <input
              ref={inputRef}
              autoFocus
              value={newKelas}
              onChange={e => setNewKelas(e.target.value)}
              onKeyDown={e => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  if (suggestions.length > 0) {
                    setHighlightedIndex(prev => (prev + 1) % suggestions.length);
                  }
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (suggestions.length > 0) {
                    setHighlightedIndex(prev => (prev - 1 + suggestions.length) % suggestions.length);
                  }
                } else if (e.key === 'Enter') {
                  e.preventDefault();
                  if (highlightedIndex >= 0 && suggestions[highlightedIndex]) {
                    handleAdd(suggestions[highlightedIndex]);
                  } else if (newKelas.trim()) {
                    handleAdd(newKelas.trim());
                  }
                } else if (e.key === 'Escape') {
                  setInputOpen(false);
                  setNewKelas('');
                }
              }}
              placeholder="Nama kelas…"
              className="text-xs border border-slate-300 dark:border-border rounded-lg px-2 py-1 w-28 outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-300"
            />
            {inputOpen && suggestions.length > 0 && pos && createPortal(
              <motion.div
                ref={dropdownRef}
                initial={{ opacity: 0, y: pos.place === 'bottom' ? -4 : 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.1 }}
                style={pos.place === 'bottom'
                  ? { position: 'fixed', top: pos.top, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }
                  : { position: 'fixed', bottom: pos.bottom, left: pos.left, width: pos.width, maxHeight: pos.maxHeight }}
                className="z-[100] bg-white dark:bg-card rounded-xl shadow-xl border border-slate-200 dark:border-border overflow-y-auto py-1 overscroll-contain"
              >
                {suggestions.map((s, idx) => (
                  <button
                    key={s}
                    type="button"
                    onMouseDown={e => {
                      e.preventDefault();
                      handleAdd(s);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs transition-colors font-medium ${
                      idx === highlightedIndex
                        ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 font-bold'
                        : 'text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </motion.div>,
              document.body
            )}
          </div>
        ) : (
          <button onClick={() => { setInputOpen(true); setTimeout(() => inputRef.current?.focus(), 50); }}
            title="Tambah kelas"
            className="w-6 h-6 rounded-full bg-slate-100 dark:bg-muted hover:bg-emerald-100 dark:hover:bg-emerald-900/40 text-slate-600 dark:text-slate-300 hover:text-emerald-600 flex items-center justify-center transition-colors">
            <Plus className="w-3.5 h-3.5" />
          </button>
        )
      )}
    </div>
  );
};

// ─── Modal Tambah / Edit Area ────────────────────────────────────────────────

interface AreaModalProps {
  open: boolean;
  onClose: () => void;
  area: PiketAreaMaster | null;
  defaultGroup: string;
  tabConfigs: PiketTabConfig[];
  onSave: (data: { id?: string; nama: string; group: string; keterangan: string; tugas: string[] }) => Promise<void>;
}

const AreaModal: React.FC<AreaModalProps> = ({
  open, onClose, area, defaultGroup, tabConfigs, onSave,
}) => {
  const [nama, setNama] = useState('');
  const [selectedGroup, setSelectedGroup] = useState<string>('area1');
  const [isCustomGroup, setIsCustomGroup] = useState(false);
  const [customGroupInput, setCustomGroupInput] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [tugas, setTugas] = useState<string[]>(['']);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (area) {
      setNama(area.nama || '');
      setKeterangan(area.keterangan || '');
      setTugas(area.tugas && area.tugas.length > 0 ? [...area.tugas] : ['']);
      const isKnown = tabConfigs.some(t => t.id === area.group);
      if (isKnown) {
        setSelectedGroup(area.group);
        setIsCustomGroup(false);
        setCustomGroupInput('');
      } else {
        setSelectedGroup('__new__');
        setIsCustomGroup(true);
        setCustomGroupInput(area.group);
      }
    } else {
      setNama('');
      setKeterangan('');
      setTugas(['']);
      const fallback = defaultGroup || tabConfigs[0]?.id || 'area1';
      setSelectedGroup(fallback);
      setIsCustomGroup(false);
      setCustomGroupInput('');
    }
  }, [area, defaultGroup, tabConfigs, open]);

  if (!open) return null;

  const handleTugasChange = (index: number, val: string) => {
    setTugas(prev => {
      const next = [...prev];
      next[index] = val;
      return next;
    });
  };

  const handleAddTugas = () => {
    setTugas(prev => [...prev, '']);
  };

  const handleRemoveTugas = (index: number) => {
    setTugas(prev => {
      if (prev.length <= 1) return [''];
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nama.trim()) return;
    const cleanTugas = tugas.map(t => t.trim()).filter(Boolean);
    if (cleanTugas.length === 0) {
      toast({ title: 'Tuliskan minimal 1 butir tugas / checklist', variant: 'destructive' });
      return;
    }

    let finalGroup = selectedGroup;
    if (isCustomGroup) {
      const cleanSlug = customGroupInput
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '');
      if (!cleanSlug) {
        toast({ title: 'Tuliskan nama kategori baru', variant: 'destructive' });
        return;
      }
      finalGroup = cleanSlug;
    }

    setSaving(true);
    try {
      await onSave({
        id: area?.id,
        nama: nama.trim(),
        group: finalGroup,
        keterangan: keterangan.trim(),
        tugas: cleanTugas,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-card w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-border overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-border flex items-center justify-between bg-slate-50/70 dark:bg-muted/50">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base">
              {area ? 'Edit Area Piket' : 'Tambah Area Piket Baru'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Atur nama lokasi dan butir tugas checklist santri
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-muted"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-5 space-y-4">
          <div>
            <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
              Nama Area / Lokasi <span className="text-rose-500 dark:text-rose-400">*</span>
            </label>
            <input
              type="text"
              required
              value={nama}
              onChange={e => setNama(e.target.value)}
              placeholder="Contoh: Lapangan Basket, Area Gazebo, Lantai 2, dll."
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-border text-sm focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                Kategori Tab <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <select
                value={isCustomGroup ? '__new__' : selectedGroup}
                onChange={e => {
                  if (e.target.value === '__new__') {
                    setIsCustomGroup(true);
                  } else {
                    setIsCustomGroup(false);
                    setSelectedGroup(e.target.value);
                  }
                }}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-border text-xs font-semibold focus:outline-none focus:border-emerald-500 bg-white dark:bg-card"
              >
                {tabConfigs.map(t => (
                  <option key={t.id} value={t.id}>{t.label}</option>
                ))}
                <option value="__new__">+ Buat Kategori Tab Baru...</option>
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block mb-1.5">
                Keterangan Waktu (opsional)
              </label>
              <input
                type="text"
                value={keterangan}
                onChange={e => setKeterangan(e.target.value)}
                placeholder="Misal: Pagi, setiap hari"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-border text-xs focus:outline-none focus:border-emerald-500"
              />
            </div>
          </div>

          {isCustomGroup && (
            <div className="p-3 bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border rounded-xl space-y-1">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200 block">
                Nama Kategori Tab Baru <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <input
                type="text"
                required={isCustomGroup}
                value={customGroupInput}
                onChange={e => setCustomGroupInput(e.target.value)}
                placeholder="Contoh: Area 4, Area Lapangan, Asrama Putra..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-border text-xs focus:outline-none focus:border-emerald-500 bg-white dark:bg-card"
              />
              <p className="text-[10px] text-slate-600 dark:text-slate-300">
                Tab baru ini akan otomatis muncul di baris menu atas halaman Piket Santri.
              </p>
            </div>
          )}

          {/* Butir Checklist */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                Butir Checklist Tugas Santri <span className="text-rose-500 dark:text-rose-400">*</span>
              </label>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 font-medium">
                {tugas.filter(t => t.trim()).length} butir
              </span>
            </div>

            <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
              {tugas.map((item, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <span className="w-5 text-center text-xs font-bold text-slate-600 dark:text-slate-300 flex-shrink-0">
                    {idx + 1}.
                  </span>
                  <input
                    type="text"
                    value={item}
                    onChange={e => handleTugasChange(idx, e.target.value)}
                    placeholder={`Contoh: Memungut sampah di area ${nama || 'piket'}`}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-200 dark:border-border text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={() => handleRemoveTugas(idx)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex-shrink-0"
                    title="Hapus butir ini"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={handleAddTugas}
              className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors"
            >
              <Plus className="w-3.5 h-3.5" />
              Tambah Butir Tugas
            </button>
          </div>

          {/* Footer */}
          <div className="pt-3 border-t border-slate-100 dark:border-border flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center gap-2"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {area ? 'Simpan Perubahan' : 'Tambah Area'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

// ─── Modal Kelola Tab Area ───────────────────────────────────────────────────

interface ManageTabsModalProps {
  open: boolean;
  onClose: () => void;
  tabs: PiketTabConfig[];
  masterAreas: PiketAreaMaster[];
  onSave: (
    newTabs: PiketTabConfig[],
    migrations?: { [oldTabId: string]: { action: 'move' | 'delete'; targetTabId?: string } }
  ) => Promise<void>;
}

const ManageTabsModal: React.FC<ManageTabsModalProps> = ({
  open, onClose, tabs, masterAreas, onSave,
}) => {
  const [items, setItems] = useState<PiketTabConfig[]>([]);
  const [migrations, setMigrations] = useState<{ [oldTabId: string]: { action: 'move' | 'delete'; targetTabId?: string } }>({});
  const [saving, setSaving] = useState(false);

  // Add new tab state
  const [showAddForm, setShowAddForm] = useState(false);
  const [newLabel, setNewLabel] = useState('');
  const [newColor, setNewColor] = useState('emerald');

  // Edit inline state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editLabel, setEditLabel] = useState('');
  const [editColor, setEditColor] = useState('emerald');

  // Delete confirm dialog
  const [deletingTab, setDeletingTab] = useState<PiketTabConfig | null>(null);
  const [deleteAction, setDeleteAction] = useState<'move' | 'delete'>('move');
  const [targetMoveTabId, setTargetMoveTabId] = useState<string>('');

  useEffect(() => {
    if (open) {
      setItems([...tabs]);
      setMigrations({});
      setShowAddForm(false);
      setEditingId(null);
      setDeletingTab(null);
    }
  }, [open, tabs]);

  if (!open) return null;

  const countAreasInTab = (tabId: string) => {
    return masterAreas.filter(a => a.group === tabId).length;
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const temp = next[index];
    next[index] = next[target];
    next[target] = temp;
    setItems(next);
  };

  const handleStartEdit = (t: PiketTabConfig) => {
    setEditingId(t.id);
    setEditLabel(t.label);
    setEditColor(t.color || 'emerald');
  };

  const handleSaveEdit = () => {
    if (!editLabel.trim() || !editingId) return;
    setItems(prev => prev.map(t => t.id === editingId ? { ...t, label: editLabel.trim(), color: editColor } : t));
    setEditingId(null);
  };

  const handleAddTab = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newLabel.trim();
    if (!clean) return;
    let slug = clean.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
    if (!slug) slug = `tab_${Date.now()}`;
    if (items.some(t => t.id === slug)) {
      slug = `${slug}_${Date.now()}`;
    }
    const newTab: PiketTabConfig = {
      id: slug,
      label: clean,
      color: newColor,
      order: items.length + 1,
    };
    setItems(prev => [...prev, newTab]);
    setNewLabel('');
    setNewColor('emerald');
    setShowAddForm(false);
  };

  const handleRequestDelete = (tab: PiketTabConfig) => {
    const count = countAreasInTab(tab.id);
    if (count > 0) {
      setDeletingTab(tab);
      const remaining = items.filter(t => t.id !== tab.id);
      setTargetMoveTabId(remaining[0]?.id || '');
      setDeleteAction('move');
    } else {
      setItems(prev => prev.filter(t => t.id !== tab.id));
    }
  };

  const handleConfirmDelete = () => {
    if (!deletingTab) return;
    setMigrations(prev => ({
      ...prev,
      [deletingTab.id]: {
        action: deleteAction,
        targetTabId: deleteAction === 'move' ? targetMoveTabId : undefined,
      },
    }));
    setItems(prev => prev.filter(t => t.id !== deletingTab.id));
    setDeletingTab(null);
  };

  const handleFinalSave = async () => {
    setSaving(true);
    try {
      const ordered = items.map((t, idx) => ({ ...t, order: idx + 1 }));
      await onSave(ordered, migrations);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm">
      <div className="bg-white dark:bg-card w-full max-w-lg rounded-2xl shadow-2xl border border-slate-200 dark:border-border overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-border flex items-center justify-between bg-slate-50/70 dark:bg-muted/50">
          <div>
            <h3 className="font-bold text-slate-800 dark:text-slate-100 text-base flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              Kelola Tab Area Piket
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
              Tambah, ubah nama, atur urutan, atau hapus tab navigasi area piket santri
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-muted">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {/* Daftar Tab */}
          <div className="space-y-2">
            {items.map((tab, idx) => {
              const count = countAreasInTab(tab.id);
              const isEditing = editingId === tab.id;

              if (isEditing) {
                return (
                  <div key={tab.id} className="p-3 rounded-xl border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-3">
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Nama Tab</label>
                      <input
                        type="text"
                        value={editLabel}
                        onChange={e => setEditLabel(e.target.value)}
                        className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-border text-xs font-semibold focus:outline-none focus:border-emerald-500 bg-white dark:bg-card"
                        autoFocus
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Warna Tema</label>
                      <div className="flex flex-wrap gap-1.5">
                        {COLOR_OPTIONS.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => setEditColor(c.id)}
                            className={`px-2 py-1 rounded-md text-[11px] font-semibold border flex items-center gap-1.5 transition-all ${
                              editColor === c.id ? `${c.bg} ${c.text} ${c.border} ring-2 ${c.ring}` : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border'
                            }`}
                          >
                            <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                            {c.label}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        className="px-2.5 py-1 text-xs text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-muted rounded-lg"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        onClick={handleSaveEdit}
                        className="px-3 py-1 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                      >
                        Selesai
                      </button>
                    </div>
                  </div>
                );
              }

              return (
                <div
                  key={tab.id}
                  className="flex items-center justify-between p-3 rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card hover:border-slate-300 transition-all gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="text-xs font-bold text-slate-300 w-4 text-center">{idx + 1}</span>
                    <span className={`w-3 h-3 rounded-full flex-shrink-0 ${COLOR_OPTIONS.find(c => c.id === tab.color)?.dot || 'bg-slate-400'}`} />
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-100 truncate">{tab.label}</p>
                      <span className="text-[10px] text-slate-600 dark:text-slate-300">
                        {count > 0 ? `${count} area piket` : 'Belum ada area'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 flex-shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMove(idx, 'up')}
                      className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-muted disabled:opacity-20"
                      title="Geser ke kiri / naik"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === items.length - 1}
                      onClick={() => handleMove(idx, 'down')}
                      className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-muted disabled:opacity-20"
                      title="Geser ke kanan / turun"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleStartEdit(tab)}
                      className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 ml-1"
                      title="Edit nama / warna"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={items.length <= 1}
                      onClick={() => handleRequestDelete(tab)}
                      className="p-1 rounded-lg text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-20"
                      title="Hapus tab"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Form Tambah Tab Baru */}
          {showAddForm ? (
            <form onSubmit={handleAddTab} className="p-3.5 rounded-xl border border-dashed border-emerald-300 dark:border-emerald-800 bg-emerald-50/30 dark:bg-emerald-950/30 space-y-3">
              <h4 className="text-xs font-bold text-emerald-800 dark:text-emerald-200">Tambah Tab Baru</h4>
              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Nama / Judul Tab <span className="text-rose-500 dark:text-rose-400">*</span></label>
                <input
                  type="text"
                  required
                  value={newLabel}
                  onChange={e => setNewLabel(e.target.value)}
                  placeholder="Contoh: Area 4, Area Lapangan, Asrama..."
                  className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-border text-xs font-semibold focus:outline-none focus:border-emerald-500 bg-white dark:bg-card"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-700 dark:text-slate-200 block mb-1">Warna Tema</label>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_OPTIONS.map(c => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => setNewColor(c.id)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold border flex items-center gap-1.5 transition-all ${
                        newColor === c.id ? `${c.bg} ${c.text} ${c.border} ring-2 ${c.ring}` : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border'
                      }`}
                    >
                      <span className={`w-2 h-2 rounded-full ${c.dot}`} />
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-muted rounded-lg font-medium"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg shadow-sm"
                >
                  + Tambahkan Tab
                </button>
              </div>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setShowAddForm(true)}
              className="w-full py-2.5 rounded-xl border border-dashed border-slate-300 dark:border-border hover:border-emerald-500 text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/40 text-xs font-bold transition-all flex items-center justify-center gap-1.5"
            >
              <Plus className="w-3.5 h-3.5" />
              + Tambah Tab Area Baru
            </button>
          )}

          {/* Konfirmasi Hapus Tab yang Berisi Area */}
          {deletingTab && (
            <div className="p-4 rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/70 dark:bg-amber-950/30 space-y-3">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-amber-700 dark:text-amber-400 mt-0.5 flex-shrink-0" />
                <div>
                  <h4 className="text-xs font-bold text-amber-900 dark:text-amber-100">
                    Tab "{deletingTab.label}" masih memiliki {countAreasInTab(deletingTab.id)} area piket
                  </h4>
                  <p className="text-[11px] text-amber-800 dark:text-amber-200 mt-0.5">
                    Pilih apa yang ingin Anda lakukan terhadap area piket yang ada di dalam tab ini:
                  </p>
                </div>
              </div>

              <div className="space-y-2 pt-1">
                <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
                  <input
                    type="radio"
                    name="deleteAction"
                    value="move"
                    checked={deleteAction === 'move'}
                    onChange={() => setDeleteAction('move')}
                    className="text-emerald-700 dark:text-emerald-400 focus:ring-emerald-500"
                  />
                  <span>Pindahkan semua area ke tab lain:</span>
                </label>
                {deleteAction === 'move' && (
                  <select
                    value={targetMoveTabId}
                    onChange={e => setTargetMoveTabId(e.target.value)}
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-200 dark:border-border text-xs bg-white dark:bg-card focus:outline-none focus:border-emerald-500 font-semibold"
                  >
                    {items
                      .filter(t => t.id !== deletingTab.id)
                      .map(t => (
                        <option key={t.id} value={t.id}>{t.label}</option>
                      ))}
                  </select>
                )}

                <label className="flex items-center gap-2 text-xs font-semibold text-rose-700 dark:text-rose-300 cursor-pointer pt-1">
                  <input
                    type="radio"
                    name="deleteAction"
                    value="delete"
                    checked={deleteAction === 'delete'}
                    onChange={() => setDeleteAction('delete')}
                    className="text-rose-700 dark:text-rose-400 focus:ring-rose-500"
                  />
                  <span>Hapus seluruh area piket dan tugas di tab ini</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-amber-200/60 dark:border-amber-800">
                <button
                  type="button"
                  onClick={() => setDeletingTab(null)}
                  className="px-3 py-1.5 text-xs text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-muted rounded-lg font-semibold"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDelete}
                  className="px-3.5 py-1.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-lg shadow-sm"
                >
                  Lanjutkan Hapus Tab
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-slate-100 dark:border-border flex items-center justify-between bg-slate-50/70 dark:bg-muted/50">
          <p className="text-[11px] text-slate-600 dark:text-slate-300">
            Total {items.length} tab aktif
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted"
            >
              Batal
            </button>
            <button
              type="button"
              onClick={handleFinalSave}
              disabled={saving || items.length === 0}
              className="px-5 py-2 rounded-xl text-xs font-black text-white bg-emerald-600 hover:bg-emerald-700 shadow-sm flex items-center gap-2 disabled:opacity-50"
            >
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Simpan Susunan Tab
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

// ─── Halaman Utama ────────────────────────────────────────────────────────────

const STANDARD_GROUPS = ['area1', 'area2', 'area3', 'masjid_siang'] as const;

/**
 * Pengawas tiap grup area, diambil dari Piket Guru (modul guru).
 * Kedua modul tidak punya relasi kolom — pertemuannya hanya di NAMA lokasi,
 * jadi kalau master data lokasi guru diganti namanya, tabel ini yang mengikuti.
 */
const PENGAWAS_GRUP: Record<string, string[]> = {
  area1: ['Piket Umum Area 1'],
  area2: ['Piket Umum Area 2'],
  area3: ['Piket Umum Area 3'],
  masjid_siang: ['Masjid', 'Waktu Zhuhur area Masjid'],
};

export default function PiketUmumPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const { allStudentsList } = useStudentData();
  const { filterByActiveLembaga } = useLembaga();
  const { role, position } = useAuth();
  // Roster & kehadiran petugas (dulu Piket Harian) — ditampilkan berdampingan dengan piket santri.
  const { guruHariIni } = useJadwalPiket();

  const [activeTab, setActiveTab]       = useState<ActiveTab>('area1');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [tugasList, setTugasList]       = useState<TugasLokal[]>([]);
  const [masterAreas, setMasterAreas]   = useState<PiketAreaMaster[]>(PIKET_AREAS_MASTER);
  const [tabConfigs, setTabConfigs]     = useState<PiketTabConfig[]>(DEFAULT_PIKET_TABS);
  const [manageTabsOpen, setManageTabsOpen] = useState(false);
  const [areaModalOpen, setAreaModalOpen] = useState(false);
  const [editingArea, setEditingArea]   = useState<PiketAreaMaster | null>(null);
  const [rotasi, setRotasi]             = useState<JadwalRotasi>(DEFAULT_ROTASI);
  const [rotasiSumber, setRotasiSumber] = useState<RotasiSumber>('server');
  const [loadingData, setLoadingData]   = useState(false);
  const [saving, setSaving]             = useState(false);
  const [menyusun, setMenyusun]         = useState(false);
  const [isDirty, setIsDirty]           = useState(false);
  const [loadError, setLoadError]       = useState<string | null>(null);
  /** Berapa penugasan yang sudah ada di server untuk tanggal yang sedang dibuka. */
  const [serverTerisi, setServerTerisi] = useState(0);
  const [konfirmasiKosong, setKonfirmasiKosong] = useState(false);

  const filteredStudents = useMemo(
    () => filterByActiveLembaga(allStudentsList || []).sort((a, b) => a.nama.localeCompare(b.nama)),
    [allStudentsList, filterByActiveLembaga]
  );

  const allKelas = useMemo(() => {
    const set = new Set<string>();
    (allStudentsList || []).forEach(s => { if (s.kelas) set.add(s.kelas); });
    return Array.from(set).sort();
  }, [allStudentsList]);

  const tanggalStr = toYMD(selectedDate);
  const hariStr    = namaHari(selectedDate);

  const akses = useMemo(() => piketAkses({ role, position }), [role, position]);
  const isReadOnly = !akses.canSusun;

  // Load master tabs dinamis
  useEffect(() => {
    piketUmumTabsApi.get()
      .then(({ tabs }) => {
        if (tabs && tabs.length > 0) {
          setTabConfigs(tabs);
        }
      })
      .catch(() => {
        setTabConfigs(DEFAULT_PIKET_TABS);
      });
  }, []);

  // Load master areas dinamis
  useEffect(() => {
    piketUmumAreasApi.get()
      .then(({ areas }) => {
        if (areas && areas.length > 0) {
          setMasterAreas(areas);
        }
      })
      .catch(() => {
        setMasterAreas(PIKET_AREAS_MASTER);
      });
  }, []);

  // Load rotasi
  useEffect(() => {
    piketUmumRotasiApi.get()
      .then(({ rotasi: r, sumber }) => { setRotasi(r); setRotasiSumber(sumber); })
      .catch(() => { setRotasi(DEFAULT_ROTASI); setRotasiSumber('default'); });
  }, []);

  // Load tugas harian
  const loadData = useCallback(async (tanggal: string, hari: string, areasToUse: PiketAreaMaster[] = masterAreas) => {
    setLoadingData(true); setLoadError(null);
    try {
      const data = await piketUmumApi.getByDate(tanggal);
      setServerTerisi(data ? data.filter(adaPenugasan).length : 0);
      if (data && data.length > 0) {
        const serverMap = new Map(data.map(t => [`${t.area_id}_${t.no_urut - 1}`, t]));
        const merged = buildEmptyTugas(tanggal, hari, areasToUse).map(empty => {
          const key = `${empty.area_id}_${empty.no_urut - 1}`;
          const srv = serverMap.get(key);
          return srv ? serverToLokal(srv) : empty;
        });
        setTugasList(merged);
      } else {
        setTugasList(buildEmptyTugas(tanggal, hari, areasToUse));
      }
      setIsDirty(false);
    } catch {
      setTugasList(buildEmptyTugas(tanggal, hari, areasToUse));
      setServerTerisi(0);
      setLoadError('Data server tidak tersedia — jadwal tersisa untuk dibaca, jangan tekan Simpan sebelum muat ulang berhasil.');
      setIsDirty(false);
    } finally {
      setLoadingData(false);
    }
  }, [masterAreas]);

  useEffect(() => {
    loadData(tanggalStr, hariStr, masterAreas);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tanggalStr, masterAreas]);

  const handleOpenAddArea = (_grp?: PiketAreaGroup) => {
    setEditingArea(null);
    setAreaModalOpen(true);
  };

  const handleOpenEditArea = (area: PiketAreaMaster) => {
    setEditingArea(area);
    setAreaModalOpen(true);
  };

  const handleSaveAreaModal = async (data: { id?: string; nama: string; group: PiketAreaGroup; keterangan: string; tugas: string[] }) => {
    let updated: PiketAreaMaster[];
    const isEdit = !!data.id;
    if (isEdit) {
      updated = masterAreas.map(a => a.id === data.id ? {
        ...a,
        nama: data.nama,
        group: data.group,
        keterangan: data.keterangan,
        tugas: data.tugas,
      } : a);
    } else {
      const slug = data.nama.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `area_${Date.now()}`;
      const newId = masterAreas.some(a => a.id === slug) ? `${slug}_${Date.now()}` : slug;
      const newArea: PiketAreaMaster = {
        id: newId,
        nama: data.nama,
        group: data.group,
        keterangan: data.keterangan,
        tugas: data.tugas,
        asal: ['umum'],
      };
      updated = [...masterAreas, newArea];

      // Tambahkan langsung baris checklist baru untuk tanggal yang sedang dibuka
      const newEmptyRows: TugasLokal[] = data.tugas.map((teks, idx) => ({
        id: `${newId}_${idx}`,
        area_id: newId,
        area_nama: data.nama,
        area_group: data.group,
        no_urut: idx + 1,
        nama_tugas: teks,
        santri_id: null,
        nama_santri: null,
        kelas: null,
        santriList: [],
        status: 'Belum',
        tanggal: tanggalStr,
        hari: hariStr,
        catatan: null,
      }));
      setTugasList(prev => [...prev, ...newEmptyRows]);
      setIsDirty(true);
    }

    // Auto-tambah tab baru ke tabConfigs jika kategori baru dibuat dari modal
    if (!tabConfigs.some(t => t.id === data.group)) {
      const meta = getGroupMeta(data.group, tabConfigs);
      const newTab: PiketTabConfig = {
        id: data.group,
        label: meta.label,
        color: 'indigo',
        order: tabConfigs.length + 1,
      };
      const nextTabs = [...tabConfigs, newTab];
      setTabConfigs(nextTabs);
      piketUmumTabsApi.save(nextTabs).catch(() => {});
    }

    setMasterAreas(updated);
    const res = await piketUmumAreasApi.save(updated);
    toast({
      title: isEdit ? 'Area diperbarui' : 'Area baru ditambahkan',
      description: res.persisted
        ? `Area "${data.nama}" tersimpan ke database.`
        : `Area "${data.nama}" tersimpan di perangkat ini.`,
    });
  };

  const handleSaveTabs = async (
    newTabs: PiketTabConfig[],
    migrations?: { [oldTabId: string]: { action: 'move' | 'delete'; targetTabId?: string } }
  ) => {
    setTabConfigs(newTabs);

    let updatedAreas = [...masterAreas];
    if (migrations && Object.keys(migrations).length > 0) {
      for (const [oldTabId, mig] of Object.entries(migrations)) {
        if (mig.action === 'delete') {
          updatedAreas = updatedAreas.filter(a => a.group !== oldTabId);
          setTugasList(prev => prev.filter(t => t.area_group !== oldTabId));
        } else if (mig.action === 'move' && mig.targetTabId) {
          updatedAreas = updatedAreas.map(a => a.group === oldTabId ? { ...a, group: mig.targetTabId! } : a);
          setTugasList(prev => prev.map(t => t.area_group === oldTabId ? { ...t, area_group: mig.targetTabId! } : t));
        }
      }
      setMasterAreas(updatedAreas);
      setIsDirty(true);
      await piketUmumAreasApi.save(updatedAreas);
    }

    // Jika tab yang sedang dibuka dihapus, pindah ke tab pertama
    if (!newTabs.some(t => t.id === activeTab) && activeTab !== 'petugas' && activeTab !== 'rekap' && activeTab !== 'rotasi') {
      setActiveTab(newTabs[0]?.id || 'area1');
    }

    const res = await piketUmumTabsApi.save(newTabs);
    toast({
      title: 'Susunan Tab Tersimpan',
      description: res.persisted
        ? 'Daftar tab area piket berhasil diperbarui di server.'
        : 'Daftar tab area piket tersimpan di perangkat ini.',
    });
  };

  const handleDeleteArea = async (area: PiketAreaMaster) => {
    const ok = await confirm({
      title: `Hapus area "${area.nama}"?`,
      description: 'Seluruh checklist pada area ini juga akan dihapus.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!ok) return;
    const updated = masterAreas.filter(a => a.id !== area.id);
    setMasterAreas(updated);
    setTugasList(prev => prev.filter(t => t.area_id !== area.id));
    setIsDirty(true);
    await piketUmumAreasApi.save(updated);
    toast({
      title: 'Area dihapus',
      description: `Area "${area.nama}" telah dihapus.`,
    });
  };

  const handleUpdateTugas = useCallback((id: string, patch: Partial<TugasLokal>) => {
    setTugasList(prev => prev.map(t => t.id === id ? { ...t, ...patch } : t));
    setIsDirty(true);
  }, []);

  const handleSave = async (confirmWipe = false) => {
    if (loadError) {
      toast({
        title: 'Muat data gagal',
        description: 'Tekan ikon putar (muat ulang) lalu simpan lagi. Menyimpan sekarang akan menimpa jadwal dengan baris kosong.',
        variant: 'destructive',
      });
      return;
    }

    const tugas = tugasList.map(lokalToServer);
    const terisi = tugas.filter(adaPenugasan).length;

    // Pengguna bermaksud mengirim hari tanpa satu nama pun, padahal server
    // masih punya penugasan → minta persetujuan dulu.
    if (terisi === 0 && serverTerisi > 0 && !confirmWipe) {
      setKonfirmasiKosong(true);
      return;
    }

    setSaving(true);
    try {
      await piketUmumApi.save(
        { tanggal: tanggalStr, hari: hariStr, tugas },
        { confirm: confirmWipe }
      );
      setIsDirty(false);
      setKonfirmasiKosong(false);
      setServerTerisi(terisi);
      toast({ title: 'Jadwal tersimpan', description: `${hariStr}, ${format(selectedDate, 'd MMMM yyyy', { locale: idLocale })}` });
    } catch (e) {
      toast({ title: 'Gagal menyimpan', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  /**
   * Susun jadwal dari rotasi + penugasan minggu sebelumnya.
   *
   * Baris yang sudah ada untuk suatu tanggal tidak pernah ditimpa: status
   * hasil centang dan nama yang sudah terpasang dipakai apa adanya.
   */
  const susun = async (dates: Date[], label: string) => {
    setMenyusun(true);
    try {
      const { dari, sampai } = rentangUntukPenyusunan(dates);
      const rows = await piketUmumApi.getByRange(dari, sampai);
      const plans = susunTanggal(dates, kelompokPerTanggal(rows));

      let hariTerisi = 0;
      let dibawa = 0;
      for (const p of plans) {
        await piketUmumApi.save({ tanggal: p.tanggal, hari: p.hari, tugas: p.tugas });
        if (p.terisi > 0) hariTerisi++;
        dibawa += p.membawa;
      }

      toast({
        title: `${label} tersusun`,
        description: hariTerisi === 0
          ? 'Belum ada penugasan minggu lalu untuk dibawa — kelas bertugas sudah siap, tinggal pilih santri.'
          : `${hariTerisi}/${plans.length} hari terisi; ${dibawa} baris diambil dari jadwal minggu sebelumnya.`,
      });
      await loadData(ymd(selectedDate), namaHari(selectedDate));
    } catch (e) {
      toast({ title: 'Gagal menyusun jadwal', description: (e as Error).message, variant: 'destructive' });
    } finally {
      setMenyusun(false);
    }
  };

  const handleSaveRotasi = async (newRotasi: JadwalRotasi) => {
    const { persisted } = await piketUmumRotasiApi.save(newRotasi);
    setRotasi(newRotasi);
    if (persisted) {
      setRotasiSumber('server');
      toast({ title: 'Rotasi tersimpan', description: 'Semua perangkat kini melihat susunan yang sama.' });
    } else {
      toast({
        title: 'Belum tersimpan di server',
        description: 'Perubahan hanya tercatat di perangkat ini. Periksa koneksi / login, lalu simpan lagi.',
        variant: 'destructive',
      });
    }
  };

  // Semua santri non-SDITA untuk picker (tidak difilter oleh LembagaContext)
  const allStudentsForPicker = useMemo(
    () => (allStudentsList || []).sort((a, b) => a.nama.localeCompare(b.nama)),
    [allStudentsList]
  );

  const tugasByAreaId = useMemo(() => {
    const map = new Map<string, TugasLokal[]>();
    for (const t of tugasList) {
      if (!map.has(t.area_id)) map.set(t.area_id, []);
      map.get(t.area_id)!.push(t);
    }
    return map;
  }, [tugasList]);

  const areasForTab = useMemo(
    () => masterAreas.filter(a => a.group === activeTab),
    [masterAreas, activeTab]
  );

  const allAreaGroups = useMemo(() => {
    const configIds = tabConfigs.map(t => t.id);
    const orphans = Array.from(new Set(masterAreas.map(a => a.group))).filter(
      g => !configIds.includes(g)
    );
    return [...configIds, ...orphans];
  }, [tabConfigs, masterAreas]);

  const areaTabs = useMemo(() => {
    return allAreaGroups.map(grp => {
      const meta = getGroupMeta(grp, tabConfigs);
      return {
        id: grp,
        label: meta.label,
        icon: meta.icon,
      };
    });
  }, [allAreaGroups, tabConfigs]);

  const allTabs = useMemo(() => [
    ...areaTabs,
    { id: 'petugas', label: 'Petugas', icon: ShieldCheck },
    { id: 'rekap', label: 'Rekap', icon: BarChart3 },
    { id: 'rotasi', label: 'Rotasi', icon: CalendarRange },
  ], [areaTabs]);

  const tabStats = useMemo(() => {
    const result: Record<string, { selesai: number; total: number }> = {};
    for (const grp of allAreaGroups) {
      const ids = new Set(masterAreas.filter(a => a.group === grp).map(a => a.id));
      const rows = tugasList.filter(t => ids.has(t.area_id));
      result[grp] = { selesai: rows.filter(t => t.status === 'Selesai').length, total: rows.length };
    }
    return result;
  }, [allAreaGroups, masterAreas, tugasList]);

  /**
   * Pengawas grup area yang sedang dibuka, satu baris per waktu. Jadwal guru
   * berkunci NAMA HARI, jadi barisnya hanya dipakai bila tanggal yang dibuka
   * memang hari itu — kalau tidak, blok ini hilang daripada menyesatkan.
   * Dua lokasi masjid digabung tanpa label: yang dibutuhkan layar ini "siapa
   * yang mengawasi di sini jam segini", bukan pembagian lokasi versi modul guru.
   */
  const pengawasGrup = useMemo(() => {
    const namaLokasi = PENGAWAS_GRUP[activeTab] || [
      `Piket Umum ${getGroupMeta(activeTab, tabConfigs).label}`,
      getGroupMeta(activeTab, tabConfigs).label,
    ];
    if (!namaLokasi) return [];

    // Jadwal guru menulis Ahad sebagai 'Ahad', tanggal halaman ini menuliskannya
    // sebagai 'Minggu'. Tanpa jembatan ini, blok pengawas hilang tiap Ahad.
    const hariTerkait = new Set(
      hariStr === 'Minggu' ? ['Minggu', 'Ahad'] : hariStr === 'Ahad' ? ['Ahad', 'Minggu'] : [hariStr]
    );

    type Orang = { key: string; nama: string; hadir: boolean };
    const perWaktu = new Map<string, { label: string; jam: string; orang: Map<string, Orang> }>();

    for (const g of guruHariIni) {
      if (!hariTerkait.has(String(g.hari || ''))) continue;
      if (!namaLokasi.includes(String(g.lokasi || ''))) continue;
      const sesi = String(g.sesi || '');
      const key = String(g.shift_id || sesi || '-');
      const w = perWaktu.get(key) ?? {
        label: sesi.split(' ')[0] || 'Tanpa waktu',
        jam: sesi.replace(/^[^\d]*/, '').trim(),
        orang: new Map<string, Orang>(),
      };
      const id = String(g.jadwalUserId || g.nama || '');
      const dikenal = !!g.nama && g.nama !== id;
      const o = w.orang.get(id) ?? {
        key: id,
        nama: dikenal ? String(g.nama) : 'Petugas tak dikenal',
        hadir: false,
      };
      o.hadir = o.hadir || !!g.sudahHadir;
      w.orang.set(id, o);
      perWaktu.set(key, w);
    }

    return [...perWaktu.values()]
      .sort((a, b) => a.jam.localeCompare(b.jam))
      .map(w => ({
        ...w,
        orang: [...w.orang.values()].sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
      }));
  }, [guruHariIni, activeTab, hariStr]);

  const jumlahPengawas = pengawasGrup.reduce((n, w) => n + w.orang.length, 0);
  const pengawasHadir = pengawasGrup.reduce((n, w) => n + w.orang.filter(o => o.hadir).length, 0);

  return (
    <div className="pb-24">

      {/* ── Sticky Header ── */}
      <div className="bg-white dark:bg-card border-b border-slate-200 dark:border-border px-4 sm:px-6 py-5 sticky top-0 z-30">
        <div className="max-w-4xl mx-auto space-y-4">

          {/* Title + Save */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-slate-800 dark:text-slate-100 tracking-tight">Piket Santri</h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">Gerakan Sekolah Berbenah · Checklist & Penugasan Santri Harian</p>
            </div>
            {!isReadOnly && activeTab !== 'rotasi' && activeTab !== 'petugas' && (
              <div className="flex gap-2 flex-shrink-0">
                <button
                  onClick={() => susun(hariKerjaSeminggu(selectedDate), 'Minggu ini')}
                  disabled={menyusun || saving || isDirty}
                  title={isDirty
                    ? 'Simpan perubahan yang sedang dikerjakan dulu'
                    : 'Buat baris Senin–Jumat dan bawa penugasan dari hari yang sama pada minggu lalu'}
                  className={`flex items-center gap-2 px-3 py-2 rounded-xl text-sm font-bold transition-all ${
                    menyusun || saving || isDirty
                      ? 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 cursor-not-allowed'
                      : 'bg-white dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/60'
                  }`}
                >
                  {menyusun ? <Loader2 className="w-4 h-4 animate-spin" /> : <CalendarPlus className="w-4 h-4" />}
                  <span className="hidden sm:inline">Susun Minggu Ini</span>
                </button>
                <button onClick={() => handleSave()} disabled={saving || !isDirty}
                  className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
                    isDirty && !saving
                      ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-md shadow-emerald-200'
                      : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 cursor-not-allowed'
                  }`}
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  {saving ? 'Menyimpan…' : 'Simpan'}
                </button>
              </div>
            )}
          </div>

          {/* Date navigator */}
          {activeTab !== 'rotasi' && activeTab !== 'petugas' && (
            <div className="flex items-center gap-2">
              <button onClick={() => setSelectedDate(d => subDays(d, 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-muted hover:bg-slate-200 text-slate-600 dark:text-slate-300 transition-colors">
                <ChevronLeft className="w-4 h-4" />
              </button>
              <div className="flex-1 text-center">
                <p className="text-sm font-bold text-slate-800 dark:text-slate-100">
                  {hariStr}, {format(selectedDate, 'd MMMM yyyy', { locale: idLocale })}
                </p>
                {isToday(selectedDate) && <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">Hari ini</span>}
              </div>
              <button onClick={() => setSelectedDate(d => addDays(d, 1))}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-muted hover:bg-slate-200 text-slate-600 dark:text-slate-300 transition-colors">
                <ChevronRight className="w-4 h-4" />
              </button>
              {!isToday(selectedDate) && (
                <button onClick={() => setSelectedDate(new Date())}
                  className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 hover:text-emerald-700 px-2 py-1 rounded-lg hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition-colors flex-shrink-0">
                  Hari ini
                </button>
              )}
              <button onClick={() => loadData(tanggalStr, hariStr)} disabled={loadingData} title="Muat ulang"
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-slate-100 dark:bg-muted hover:bg-slate-200 text-slate-600 dark:text-slate-300 transition-colors">
                <RefreshCw className={`w-3.5 h-3.5 ${loadingData ? 'animate-spin' : ''}`} />
              </button>
            </div>
          )}

          {/* Tab bar */}
          <div className="flex items-center gap-1.5">
            <div className="flex-1 min-w-0 flex bg-slate-100/80 dark:bg-muted p-1 rounded-2xl overflow-x-auto gap-1">
              {allTabs.map(tab => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const stat = tabStats[tab.id];
                return (
                  <button key={tab.id} onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all whitespace-nowrap flex-1 justify-center ${
                      isActive
                        ? 'bg-white dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 shadow-sm border border-slate-200/50 dark:border-emerald-800'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-700 hover:bg-slate-200/50'
                    }`}
                  >
                    <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-emerald-500 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300'}`} />
                    <span>{tab.label}</span>
                    {stat && stat.total > 0 && (
                      <span className={`text-[9px] rounded-full px-1.5 py-0.5 font-bold ${
                        stat.selesai === stat.total ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300' : 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300'
                      }`}>
                        {stat.selesai}/{stat.total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {!isReadOnly && (
              <button
                type="button"
                onClick={() => setManageTabsOpen(true)}
                className="p-2.5 rounded-2xl bg-slate-100 dark:bg-muted hover:bg-slate-200 text-slate-600 dark:text-slate-300 hover:text-emerald-700 transition-all flex items-center justify-center flex-shrink-0"
                title="Kelola Tab Area Piket (tambah/edit/hapus/atur urutan tab)"
              >
                <SlidersHorizontal className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Content ── */}
      <div className="max-w-4xl mx-auto px-4 sm:px-6 py-5">

        {/* Pengawas grup ini, diambil dari Piket Guru (modul guru) */}
        {pengawasGrup.length > 0 && (
          <div className="bg-white dark:bg-card border border-slate-200 dark:border-border rounded-2xl px-4 py-3 mb-4">
            <div className="flex items-center justify-between gap-2 mb-2">
              <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 uppercase tracking-wide">
                Pengawas {allTabs.find(t => t.id === activeTab)?.label || getGroupMeta(activeTab, tabConfigs).label}
                <span className="normal-case font-bold tracking-normal">
                  {' · '}{hariStr}, {format(selectedDate, 'd MMM', { locale: idLocale })}
                </span>
              </p>
              {pengawasHadir > 0 && (
                <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400 whitespace-nowrap">
                  {pengawasHadir}/{jumlahPengawas} sudah hadir
                </span>
              )}
            </div>
            <div className="space-y-1">
              {pengawasGrup.map(w => (
                <div key={w.label + w.jam} className="flex flex-wrap items-baseline gap-x-2">
                  <span className="w-[124px] shrink-0 text-[10.5px] font-black uppercase tracking-wide text-slate-600 dark:text-slate-300 tabular-nums">
                    {w.label}{w.jam && <span className="font-bold normal-case tracking-normal text-slate-300"> {w.jam}</span>}
                  </span>
                  <span className="min-w-0 text-[12.5px] font-bold text-slate-800 dark:text-slate-100">
                    {w.orang.map((o, i) => (
                      <span key={o.key}>
                        {i > 0 && <span className="text-slate-300"> · </span>}
                        <span className={o.hadir ? 'text-emerald-700 dark:text-emerald-300' : undefined}>{o.nama}</span>
                      </span>
                    ))}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {loadError && (
          <div className="flex items-start gap-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl p-3 mb-4 text-xs text-amber-700 dark:text-amber-300">
            <Info className="w-4 h-4 flex-shrink-0 mt-0.5" /><span>{loadError}</span>
          </div>
        )}

        {isDirty && !isReadOnly && activeTab !== 'rotasi' && activeTab !== 'petugas' && (
          <div className="flex items-center gap-2 bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 rounded-xl p-3 mb-4 text-xs text-blue-700 dark:text-blue-300">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>Ada perubahan yang belum disimpan. Klik <strong>Simpan</strong> di atas.</span>
          </div>
        )}

        {serverTerisi === 0 && !isReadOnly && !loadingData && !loadError &&
          activeTab !== 'rotasi' && activeTab !== 'petugas' && (
          <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-xl p-3 mb-4 text-xs text-emerald-800 dark:text-emerald-200">
            <p className="font-bold mb-1">
              {hariStr}, {format(selectedDate, 'd MMMM yyyy', { locale: idLocale })} belum punya penugasan santri.
            </p>
            <p className="text-emerald-700 dark:text-emerald-300 mb-2.5">
              Susun otomatis: baris dibuat lengkap untuk hari itu, kelas yang bertugas mengikuti
              rotasi, dan penugasan dari hari yang sama pada minggu lalu ikut dibawa.
            </p>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => susun([selectedDate], hariStr)} disabled={menyusun || isDirty}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold transition-colors disabled:opacity-50">
                {menyusun ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CalendarPlus className="w-3.5 h-3.5" />}
                Susun hari ini
              </button>
              <button onClick={() => susun(hariKerjaSeminggu(selectedDate), 'Minggu ini')} disabled={menyusun || isDirty}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 font-bold hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors disabled:opacity-50">
                <CalendarRange className="w-3.5 h-3.5" />
                Susun Senin–Jumat
              </button>
            </div>
          </div>
        )}

        {loadingData && activeTab !== 'rotasi' && activeTab !== 'petugas' ? (
          <div className="flex flex-col items-center justify-center py-24 gap-3">
            <div className="w-8 h-8 border-4 border-emerald-400 border-t-transparent rounded-full animate-spin" />
            <p className="text-sm text-slate-600 dark:text-slate-300">Memuat jadwal piket…</p>
          </div>
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={activeTab + tanggalStr}
              initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}
            >
              {activeTab === 'rekap' && <RekapTab tugasList={tugasList} />}

              {activeTab === 'rotasi' && (
                <RotasiTab
                  rotasi={rotasi}
                  canSusun={akses.canSusun}
                  canReset={akses.canReset}
                  sumber={rotasiSumber}
                  onSave={handleSaveRotasi}
                  allKelas={allKelas}
                  areaGroups={allAreaGroups}
                />
              )}

              {/* Bagian petugas (dulu Piket Harian): absen GPS + roster, KBM, Sambut, Sholat,
                  termasuk pencatatan pelanggaran & jam sholat. */}
              {activeTab === 'petugas' && (
                <PiketReportPage embedded allowedTabs={['kbm', 'sambut', 'sholat']} />
              )}

              {activeTab !== 'rekap' && activeTab !== 'rotasi' && activeTab !== 'petugas' && (
                <div className="space-y-4">
                  {/* Top Bar Area */}
                  <div className="flex items-center justify-between gap-2 px-1">
                    <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                      {areasForTab.length} Area Piket Terdaftar
                    </p>
                    {!isReadOnly && (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setManageTabsOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-card hover:bg-slate-50 dark:hover:bg-muted/50 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-border hover:border-slate-300 shadow-sm transition-all"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                          <span className="hidden sm:inline">Kelola Tab</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenAddArea(activeTab as PiketAreaGroup)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-white dark:bg-emerald-950/40 hover:bg-slate-50 dark:hover:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:border-emerald-400 dark:hover:border-emerald-700 shadow-sm transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Area Piket
                        </button>
                      </div>
                    )}
                  </div>

                  {areasForTab.length === 0 ? (
                    <div className="bg-white dark:bg-card rounded-2xl border-2 border-dashed border-slate-200 dark:border-border p-8 text-center">
                      <div className="w-12 h-12 rounded-2xl bg-slate-100 dark:bg-muted flex items-center justify-center mx-auto mb-3 text-slate-600 dark:text-slate-300">
                        <MapPin className="w-6 h-6" />
                      </div>
                      <h3 className="text-sm font-bold text-slate-700 dark:text-slate-200">
                        Belum ada area piket di {allTabs.find(t => t.id === activeTab)?.label || getGroupMeta(activeTab, tabConfigs).label}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 max-w-sm mx-auto">
                        Tambahkan lokasi atau ruangan yang perlu dibersihkan oleh santri untuk kategori ini.
                      </p>
                      {!isReadOnly && (
                        <button
                          type="button"
                          onClick={() => handleOpenAddArea(activeTab as PiketAreaGroup)}
                          className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm transition-all"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Tambah Area di {allTabs.find(t => t.id === activeTab)?.label || getGroupMeta(activeTab, tabConfigs).label}
                        </button>
                      )}
                    </div>
                  ) : (
                    areasForTab.map(area => (
                      <AreaCard
                        key={area.id}
                        area={area}
                        tugasList={tugasByAreaId.get(area.id) ?? []}
                        allStudents={allStudentsForPicker as any}
                        kelasList={getKelasHariIni(rotasi, hariStr, area.group)}
                        onUpdateTugas={handleUpdateTugas}
                        readOnly={isReadOnly}
                        onEditArea={handleOpenEditArea}
                        onDeleteArea={handleDeleteArea}
                        tabConfigs={tabConfigs}
                      />
                    ))
                  )}

                  {!isReadOnly && areasForTab.length > 0 && (
                    <button
                      type="button"
                      onClick={() => handleOpenAddArea(activeTab as PiketAreaGroup)}
                      className="w-full py-3.5 rounded-2xl border-2 border-dashed border-slate-200 dark:border-border hover:border-emerald-400 text-slate-600 dark:text-slate-300 hover:text-emerald-700 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40 transition-all flex items-center justify-center gap-2 text-xs font-bold"
                    >
                      <Plus className="w-4 h-4" />
                      + Tambah Area Piket Baru
                    </button>
                  )}

                  {isReadOnly && (
                    <p className="text-center text-xs text-slate-600 dark:text-slate-300 pt-4">{PIKET_AKSES_PUBLIK_PESAN}</p>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </div>

      {/* Modal Tambah / Edit Area */}
      <AreaModal
        open={areaModalOpen}
        onClose={() => setAreaModalOpen(false)}
        area={editingArea}
        defaultGroup={activeTab}
        tabConfigs={tabConfigs}
        onSave={handleSaveAreaModal}
      />

      {/* Modal Kelola Tab Area */}
      <ManageTabsModal
        open={manageTabsOpen}
        onClose={() => setManageTabsOpen(false)}
        tabs={tabConfigs}
        masterAreas={masterAreas}
        onSave={handleSaveTabs}
      />

      {/* Penolakan menimpa: Simpan yang akan mengosongkan seluruh penugasan hari ini */}
      <AlertDialog open={konfirmasiKosong} onOpenChange={setKonfirmasiKosong}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Simpan tanpa satu nama pun?</AlertDialogTitle>
            <AlertDialogDescription>
              {hariStr}, {format(selectedDate, 'd MMMM yyyy', { locale: idLocale })} masih punya{' '}
              {serverTerisi} penugasan di server. Menyimpan sekarang akan menghapus semuanya,
              dan jadwal yang sudah disusun hilang dari halaman ini.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal — muat ulang</AlertDialogCancel>
            <AlertDialogAction onClick={() => handleSave(true)}>
              Ya, kosongkan jadwal hari ini
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
