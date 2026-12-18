/**
 * SpmbJadwalTab — Tab Jadwal Tes SPMB
 * Fitur: Kelola Slot, Assign Santri, Kirim WA, Konfirmasi Hadir,
 *        Konfigurasi Tugas Hafalan & Dokumen Persyaratan
 */
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { SpmbStudent } from '@/services/spmbService';
import { getAuth } from 'firebase/auth';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
  Calendar, Clock, MapPin, Users, Plus, Edit2, Trash2,
  MessageSquare, CheckCircle2, XCircle, Send, RefreshCw,
  BookOpen, FileText, Settings, ChevronDown, ChevronUp,
  AlertCircle, Eye, EyeOff, Copy, UserCheck, UserX, HelpCircle,
  DollarSign, GripVertical, ArrowRightLeft, X, Sparkles,
} from 'lucide-react';
import { QURAN_SURAH_LIST } from '@/utils/quranData';
import { resolveKehadiran, sudahMengikutiTes } from '@/lib/spmbAttendance';
import { TKTA, kelompokLembaga, lembagaKonfigurasi } from '@/lib/spmbLembaga';
import { buildPesanWaJadwalTes, buildWaLink, formatNomorWa } from '@/lib/spmbWaMessage';

const API = (typeof import.meta !== 'undefined' ? (import.meta as any).env?.VITE_SIPAKSA_API_URL : undefined)
  || 'https://sipaksa.azaseradigital.workers.dev';

// Helper: fetch dengan Firebase auth token
async function authFetch(url: string, options: RequestInit = {}): Promise<Response> {
  const auth = getAuth();
  const token = await auth.currentUser?.getIdToken().catch(() => null);
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  return fetch(url, { ...options, headers, credentials: 'omit' });
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface JadwalSlot {
  id: string;
  lembaga: string;
  nama_sesi: string;
  tanggal: string;
  jam_mulai: string;
  jam_selesai: string;
  tempat: string;
  kapasitas: number;
  catatan?: string;
  terisi?: number;
}

interface TugasHafalan {
  id: string;
  lembaga: string;
  tipe_santri: 'alumni' | 'non_alumni';
  label: string;
  deskripsi: string;
  surah_from?: number;
  ayat_from?: number;
  surah_to?: number;
  ayat_to?: number;
  aktif: number;
  urutan: number;
}

interface DokumenPersyaratan {
  id: string;
  lembaga: string;
  nama_dokumen: string;
  keterangan?: string;
  wajib: number;
  urutan: number;
  aktif: number;
}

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

interface Props {
  students: SpmbStudent[];
  filterLembaga: string;
  isRestrictedByInstitution?: boolean;
  onStudentsRefresh: () => void;
  /** Role pengawas (mis. Pengurus Yayasan): semua aksi tulis diblokir. */
  readOnly?: boolean;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const LEMBAGA_LIST = ['SMPITA', 'SMAITA', 'MTA', 'SDITA'];
/** Slot tes boleh ber-lembaga 'TKTA' (kolom `lembaga` di spmb_jadwal_tes bebas),
 *  sedangkan daftar di atas dipakai untuk konfigurasi yang TK-nya menumpang SDITA. */
const SLOT_LEMBAGA_LIST = [TKTA, ...LEMBAGA_LIST];
const LEMBAGA_LABEL: Record<string, string> = {
  SMPITA: 'SMP IT At-Tauhid', SMAITA: 'SMA IT At-Tauhid',
  MTA: 'MTA At-Tauhid', SDITA: 'SD IT At-Tauhid',
};

function formatTanggal(iso: string) {
  if (!iso) return '-';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
}

function formatTanggalPendek(iso: string) {
  if (!iso) return '-';
  const d = new Date(iso + 'T00:00:00');
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' });
}

function getSurahName(num?: number) {
  if (!num) return '';
  const s = QURAN_SURAH_LIST.find(s => s.number === num);
  return s ? s.name : String(num);
}

// ─── Generator Pesan WA ───────────────────────────────────────────────────────
// Redaksi pesan tidak lagi didefinisikan di sini: satu-satunya sumbernya adalah
// `buildPesanWaJadwalTes` di src/lib/spmbWaMessage.ts, yang juga dipakai tombol
// "WA" pada kartu peserta di SpmbManagementPage. Dulu keduanya punya salinan teks
// sendiri dan isinya berbeda (lihat catatan di modul tersebut).

// ─── Slot Card ────────────────────────────────────────────────────────────────

/** Maksimal nama peserta yang dirender di kartu slot; sisanya jadi "+N lainnya". */
const MAX_NAMA_SLOT = 8;

interface PesertaSlot {
  id: string;
  nama: string;
  diuji: boolean;
}

function SlotCard({ slot, peserta = [], onEdit, onDelete, onSelect, isSelected, readOnly = false }: {
  slot: JadwalSlot;
  peserta?: PesertaSlot[];
  onEdit: () => void;
  onDelete: () => void;
  onSelect: () => void;
  isSelected: boolean;
  readOnly?: boolean;
}) {
  const pct = slot.kapasitas > 0 ? Math.round(((slot.terisi || 0) / slot.kapasitas) * 100) : 0;
  const penuh = (slot.terisi || 0) >= slot.kapasitas;

  return (
    <div
      onClick={onSelect}
      className={`p-4 rounded-xl border-2 cursor-pointer transition-all ${
        isSelected
          ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
          : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-emerald-300'
      }`}
    >
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="font-bold text-sm text-slate-800 dark:text-slate-100">{slot.nama_sesi}</span>
            <Badge variant="outline" className="text-[10px] px-1.5 py-0 font-bold border-slate-300 dark:border-slate-600 text-slate-600 dark:text-slate-300">
              {slot.lembaga}
            </Badge>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
            <Calendar className="w-3.5 h-3.5" />
            <span>{formatTanggalPendek(slot.tanggal)}</span>
            <Clock className="w-3.5 h-3.5 ml-1" />
            <span>{slot.jam_mulai}–{slot.jam_selesai}</span>
          </div>
          <div className="flex items-center gap-1 text-xs text-slate-400 mt-0.5">
            <MapPin className="w-3.5 h-3.5" />
            <span className="truncate max-w-[200px]">{slot.tempat}</span>
          </div>
        </div>
        <div className="flex flex-col items-end gap-1">
          <Badge variant="outline" className={penuh ? 'border-rose-300 text-rose-600 bg-rose-50' : 'border-emerald-300 text-emerald-600 bg-emerald-50'}>
            {slot.terisi || 0}/{slot.kapasitas}
          </Badge>
          {!readOnly && (
            <div className="flex gap-1">
              <button onClick={e => { e.stopPropagation(); onEdit(); }} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-amber-600"><Edit2 className="w-3.5 h-3.5" /></button>
              <button onClick={e => { e.stopPropagation(); onDelete(); }} className="p-1 rounded hover:bg-slate-100 dark:hover:bg-slate-700 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
            </div>
          )}
        </div>
      </div>
      {/* Progress bar */}
      <div className="w-full bg-slate-100 dark:bg-slate-700 rounded-full h-1.5">
        <div className={`h-1.5 rounded-full transition-all ${penuh ? 'bg-rose-500' : 'bg-emerald-500'}`} style={{ width: `${Math.min(100, pct)}%` }} />
      </div>
      {/* Nama peserta yang sudah dijadwalkan — ✓ = sudah dites */}
      <div className="mt-2.5 flex flex-wrap gap-1">
        {peserta.length === 0 ? (
          <span className="text-[10px] text-slate-400 italic">Belum ada peserta</span>
        ) : (
          <>
            {peserta.slice(0, MAX_NAMA_SLOT).map(p => (
              <span
                key={p.id}
                title={p.diuji ? `${p.nama} — sudah dites` : `${p.nama} — dijadwalkan, belum dites`}
                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md text-[10px] font-semibold border truncate max-w-[150px] ${
                  p.diuji
                    ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                    : 'bg-slate-50 dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                }`}
              >
                {p.diuji && <span className="text-emerald-600 dark:text-emerald-400">✓</span>}
                <span className="truncate">{p.nama}</span>
              </span>
            ))}
            {peserta.length > MAX_NAMA_SLOT && (
              <span className="text-[10px] text-slate-400 font-semibold py-0.5">+{peserta.length - MAX_NAMA_SLOT} lainnya</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function SpmbJadwalTab({
  students,
  filterLembaga,
  isRestrictedByInstitution = false,
  onStudentsRefresh,
  readOnly = false,
}: Props) {
  const { toast } = useToast();
  const confirm = useConfirm();

  // Filter lokal di dalam tab Jadwal & WA
  const [selectedLembagaFilter, setSelectedLembagaFilter] = useState<string>(filterLembaga || 'ALL');
  const [filterTanggal, setFilterTanggal] = useState<string>('');
  const [selaluTampilHariIni, setSelaluTampilHariIni] = useState<boolean>(() => {
    try {
      return localStorage.getItem('spmb_jadwal_selalu_hari_ini') !== 'false';
    } catch {
      return true;
    }
  });

  const todayStr = useMemo(() => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }, []);

  // Sync jika prop filterLembaga dari parent halaman berubah
  useEffect(() => {
    if (filterLembaga) {
      setSelectedLembagaFilter(filterLembaga);
    }
  }, [filterLembaga]);

  // filterLembaga / selectedLembagaFilter bisa bernilai 'TKTA' — kelompok daftar calon, bukan nilai
  // lembaga di tabel konfigurasi. Tugas hafalan, dokumen persyaratan, dan soal
  // TK memakai baris punyanya SDITA, tapi SLOT JADWAL dipisah: TK punya slot
  // ber-lembaga 'TKTA' sendiri (kolom `lembaga` di spmb_jadwal_tes bebas/TEXT).
  const lembagaConfig = lembagaKonfigurasi(selectedLembagaFilter);
  const lembagaDefault = lembagaConfig === 'ALL' ? 'SMPITA' : lembagaConfig;
  const lembagaJadwalDefault = selectedLembagaFilter === 'ALL' ? 'SMPITA' : selectedLembagaFilter;

  // Gerbang tunggal untuk SEMUA aksi tulis di tab ini (slot, penugasan, konfirmasi,
  // WA, tugas hafalan, dokumen, biaya). Tombolnya juga disembunyikan, tapi guard
  // ini yang menjamin tidak ada request tulis keluar.
  const blockIfReadOnly = () => {
    if (!readOnly) return false;
    toast({
      title: 'Khusus Panitia SPMB',
      description: 'Jadwal, penempatan peserta, dokumen, dan biaya dikelola Admin/TU. Role Anda hanya dapat melihat.',
      variant: 'destructive',
    });
    return true;
  };

  // Active sub-tab
  const [subTab, setSubTab] = useState<'jadwal' | 'config' | 'biaya'>('jadwal');
  const [configTab, setConfigTab] = useState<'hafalan' | 'dokumen'>('hafalan');

  // Data
  const [jadwalList, setJadwalList] = useState<JadwalSlot[]>([]);
  const [tugasHafalan, setTugasHafalan] = useState<TugasHafalan[]>([]);
  const [dokumen, setDokumen] = useState<DokumenPersyaratan[]>([]);
  const [loading, setLoading] = useState(false);

  // Selected slot (untuk assign santri)
  const [selectedSlot, setSelectedSlot] = useState<JadwalSlot | null>(null);

  // Checked santri untuk di-assign
  const [checkedIds, setCheckedIds] = useState<Set<string>>(new Set());
  // Checked santri yang akan DIPINDAHKAN dari slot lain
  const [checkedPindahIds, setCheckedPindahIds] = useState<Set<string>>(new Set());

  // WA preview
  const [waPreviewStudent, setWaPreviewStudent] = useState<SpmbStudent | null>(null);
  const [waPreviewMsg, setWaPreviewMsg] = useState('');
  /** Indeks peserta yang sedang dibuka tab WA-nya saat kirim massal (null = idle). */
  const [waBulkIndex, setWaBulkIndex] = useState<number | null>(null);

  // Form slot
  const [slotForm, setSlotForm] = useState<Partial<JadwalSlot> & { lembaga: string }>({
    lembaga: lembagaJadwalDefault,
    nama_sesi: '', tanggal: '', jam_mulai: '08.00', jam_selesai: '10.00',
    tempat: '', kapasitas: 4, catatan: '',
  });
  const [isSlotDialogOpen, setIsSlotDialogOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [savingSlot, setSavingSlot] = useState(false);

  // Form tugas hafalan & dokumen
  const [tugasForm, setTugasForm] = useState<Partial<TugasHafalan> & { lembaga: string }>({
    lembaga: lembagaDefault,
    tipe_santri: 'non_alumni', label: '', deskripsi: '', aktif: 1, urutan: 0,
  });
  const [editingTugasId, setEditingTugasId] = useState<string | null>(null);
  const [isTugasDialogOpen, setIsTugasDialogOpen] = useState(false);

  const [dokForm, setDokForm] = useState<Partial<DokumenPersyaratan> & { lembaga: string }>({
    lembaga: lembagaDefault,
    nama_dokumen: '', keterangan: '', wajib: 1, urutan: 0, aktif: 1,
  });
  const [editingDokId, setEditingDokId] = useState<string | null>(null);
  const [isDokDialogOpen, setIsDokDialogOpen] = useState(false);

  // ─── State biaya pendidikan ────────────────────────────────────────────────
  const [biayaList, setBiayaList] = useState<BiayaItem[]>([]);
  const [biayaLoading, setBiayaLoading] = useState(false);
  const [isBiayaDialogOpen, setIsBiayaDialogOpen] = useState(false);
  const [editingBiayaId, setEditingBiayaId] = useState<string | null>(null);
  const [biayaForm, setBiayaForm] = useState<Partial<BiayaItem>>({
    kategori: '', no: '', label: '', biaya: 0,
    satuan: '', is_highlight: 0, is_sub: 0, urutan: 0, aktif: 1, keterangan: '',
  });
  const [savingBiaya, setSavingBiaya] = useState(false);

  // Daftar kategori unik dari data yang ada + pilihan default
  const KATEGORI_OPTIONS = [
    'Pendaftaran Calon Siswa Baru',
    'Sumbangan Pembinaan Pendidikan (SPP)',
    'Uang Pangkal Siswa Non Asrama',
    'Uang Pangkal Siswa Asrama',
    'Alumni SMP At-Tauhid → SMA At-Tauhid',
    'Alumni MTA SMP → MTA SMA',
    ...Array.from(new Set(biayaList.map(b => b.kategori)))
      .filter(k => !['Pendaftaran Calon Siswa Baru','Sumbangan Pembinaan Pendidikan (SPP)','Uang Pangkal Siswa Non Asrama','Uang Pangkal Siswa Asrama','Alumni SMP At-Tauhid → SMA At-Tauhid','Alumni MTA SMP → MTA SMA'].includes(k)),
  ];

  // Kelompokkan biaya per kategori untuk tampilan
  const biayaGrouped = biayaList.reduce<Record<string, BiayaItem[]>>((acc, item) => {
    if (!acc[item.kategori]) acc[item.kategori] = [];
    acc[item.kategori].push(item);
    return acc;
  }, {});
  const biayaKategoriOrder = Array.from(new Set(biayaList.map(b => b.kategori)));

  // ─── Fetch ────────────────────────────────────────────────────────────────

  const fetchAll = useCallback(async () => {
    setLoading(true);
    try {
      const lembagaJadwalParam = isRestrictedByInstitution && selectedLembagaFilter !== 'ALL'
        ? `?lembaga=${selectedLembagaFilter}`
        : '';
      const lembagaConfigParam = selectedLembagaFilter !== 'ALL'
        ? `?lembaga=${lembagaConfig}`
        : '';
      const [jRes, hRes, dRes] = await Promise.all([
        fetch(`${API}/api/spmb-jadwal${lembagaJadwalParam}`, { credentials: 'omit' }).then(r => r.json()),
        fetch(`${API}/api/spmb-tugas-hafalan${lembagaConfigParam}`, { credentials: 'omit' }).then(r => r.json()),
        fetch(`${API}/api/spmb-dokumen-persyaratan${lembagaConfigParam}`, { credentials: 'omit' }).then(r => r.json()),
      ]);
      if (jRes.ok) setJadwalList(jRes.data || []);
      if (hRes.ok) setTugasHafalan(hRes.data || []);
      if (dRes.ok) setDokumen(dRes.data || []);
    } catch (e) {
      toast({ title: 'Gagal memuat data jadwal', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [selectedLembagaFilter, lembagaConfig, isRestrictedByInstitution]);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  // ─── Derived ──────────────────────────────────────────────────────────────

  // Santri yang belum punya jadwal, sebatas kelompok yang dipilih (TK terpisah
  // dari SD meski keduanya pernah berbagi slot SDITA).
  const santriTanpaJadwal = useMemo(() =>
    students.filter(s => {
      if (s.jadwalId) return false;
      if (selectedLembagaFilter !== 'ALL' && kelompokLembaga(s) !== selectedLembagaFilter) return false;
      // Pada tampilan "Semua Lembaga", slot terpilih tetap hanya menampung
      // kelompok lembaganya sendiri.
      if (selectedSlot && kelompokLembaga(s) !== selectedSlot.lembaga) return false;
      return true;
    }), [students, selectedLembagaFilter, selectedSlot]);

  // Santri yang sudah di-assign ke slot terpilih
  const santriDiSlot = useMemo(() =>
    !selectedSlot ? [] : students.filter(s => s.jadwalId === selectedSlot.id),
    [students, selectedSlot]);

  // Santri kelompok lembaga yang sama tapi sudah duduk di slot LAIN — bisa
  // dipindahkan langsung ke slot terpilih (bulk-assign menimpa jadwal_id).
  const santriSlotLain = useMemo(() =>
    !selectedSlot ? [] : students.filter(s => {
      if (!s.jadwalId || s.jadwalId === selectedSlot.id) return false;
      if (kelompokLembaga(s) !== selectedSlot.lembaga) return false;
      return true;
    }), [students, selectedSlot]);

  const namaSlotDari = (jadwalId: string): string =>
    jadwalList.find(j => j.id === jadwalId)?.nama_sesi || 'slot lain';

  // Berapa peserta slot terpilih yang sudah dites (status/ nilai tersimpan).
  const jumlahDites = useMemo(() =>
    santriDiSlot.filter(s => sudahMengikutiTes(s)).length,
    [santriDiSlot]);

  // Nama peserta tiap slot (dari daftar santri di halaman induk) + penanda
  // sudah dites — dipakai kartu slot agar nama terlihat tanpa klik slotnya.
  const pesertaBySlot = useMemo(() => {
    const map: Record<string, PesertaSlot[]> = {};
    students.forEach(s => {
      if (!s.jadwalId) return;
      if (!map[s.jadwalId]) map[s.jadwalId] = [];
      map[s.jadwalId].push({
        id: s.id,
        nama: s.data?.namaSiswa || s.noTes || 'Tanpa Nama',
        diuji: sudahMengikutiTes(s),
      });
    });
    return map;
  }, [students]);

  // Peserta di slot terpilih yang nomornya layak dipakai (>= 11 digit setelah
  // dinormalisasi ke 62). Angka inilah yang muncul di tombol "Kirim WA ke semua";
  // sisanya sengaja dilewati agar tidak ada chat terkirim ke nomor salah.
  const pesertaSiapWaBulk = useMemo(() =>
    santriDiSlot.filter(s => !!formatNomorWa(s.data?.kontakOrtu)),
    [santriDiSlot]);

  // Langkah yang benar-benar akan dibuka tombol massal: nomor valid DAN belum ditandai
  // terkirim. Kalau kosong, tombol berubah jadi "kirim ulang" dan butuh konfirmasi khusus.
  const rencanaWaBulk = useMemo(() =>
    pesertaSiapWaBulk.filter(s => !(s as any).waSentAt),
    [pesertaSiapWaBulk]);

  const totalBulkWa = rencanaWaBulk.length || pesertaSiapWaBulk.length;
  const labelBulkWa = rencanaWaBulk.length > 0
    ? `Kirim WA ke semua (${rencanaWaBulk.length})`
    : pesertaSiapWaBulk.length > 0
      ? `Kirim ulang WA (${pesertaSiapWaBulk.length})`
      : 'Belum ada nomor valid';

  // ─── Filter Jadwal (Lembaga, Tanggal, Selalu Tampil Hari Ini) ──────────────
  // Slot yang cocok dengan filter lembaga
  const lembagaFilteredSlots = useMemo(() => {
    return jadwalList.filter(slot => {
      if (selectedLembagaFilter !== 'ALL' && slot.lembaga !== selectedLembagaFilter) {
        return false;
      }
      return true;
    });
  }, [jadwalList, selectedLembagaFilter]);

  // Slot khusus hari ini (sesuai filter lembaga)
  const todaySlots = useMemo(() => {
    return lembagaFilteredSlots.filter(slot => slot.tanggal === todayStr);
  }, [lembagaFilteredSlots, todayStr]);

  // Slot yang cocok dengan filter tanggal & lembaga
  const dateFilteredSlots = useMemo(() => {
    return lembagaFilteredSlots.filter(slot => {
      if (filterTanggal !== '' && slot.tanggal !== filterTanggal) {
        return false;
      }
      return true;
    });
  }, [lembagaFilteredSlots, filterTanggal]);

  // Slot non-hari ini (untuk tampilan daftar jika selaluTampilHariIni aktif)
  const otherSlots = useMemo(() => {
    if (!selaluTampilHariIni) return dateFilteredSlots;
    if (filterTanggal === '') {
      return dateFilteredSlots.filter(s => s.tanggal !== todayStr);
    }
    if (filterTanggal === todayStr) {
      return []; // sudah ditampilkan lengkap di seksi hari ini
    }
    return dateFilteredSlots;
  }, [dateFilteredSlots, selaluTampilHariIni, filterTanggal, todayStr]);

  // ─── Slot CRUD ────────────────────────────────────────────────────────────

  const handleSaveSlot = async () => {
    if (blockIfReadOnly()) return;
    if (!slotForm.nama_sesi || !slotForm.tanggal || !slotForm.jam_mulai || !slotForm.jam_selesai || !slotForm.tempat) {
      toast({ title: 'Lengkapi semua field wajib', variant: 'destructive' }); return;
    }
    setSavingSlot(true);
    try {
      const url = editingSlotId ? `${API}/api/spmb-jadwal/${editingSlotId}` : `${API}/api/spmb-jadwal`;
      const res = await authFetch(url, {
        method: editingSlotId ? 'PUT' : 'POST',
        body: JSON.stringify(slotForm),
      });
      const data = await res.json();
      if (data.ok) {
        toast({ title: editingSlotId ? 'Slot diperbarui' : 'Slot dibuat', variant: 'success' });
        setIsSlotDialogOpen(false);
        setEditingSlotId(null);
        fetchAll();
      } else {
        toast({ title: data.error || 'Gagal menyimpan', variant: 'destructive' });
      }
    } finally { setSavingSlot(false); }
  };

  const handleDeleteSlot = async (slotId: string) => {
    if (blockIfReadOnly()) return;
    const confirmed = await confirm({
      title: 'Hapus slot jadwal ini?',
      description: 'Peserta yang sudah ditempatkan pada slot ini akan kehilangan jadwalnya.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const res = await authFetch(`${API}/api/spmb-jadwal/${slotId}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Slot dihapus', variant: 'success' }); fetchAll(); if (selectedSlot?.id === slotId) setSelectedSlot(null); }
    else toast({ title: data.error || 'Gagal menghapus', variant: 'destructive' });
  };

  const openEditSlot = (slot: JadwalSlot) => {
    setSlotForm({ ...slot });
    setEditingSlotId(slot.id);
    setIsSlotDialogOpen(true);
  };

  // ─── Assign ───────────────────────────────────────────────────────────────

  const handleAssignBulk = async (idsArg?: string[]) => {
    if (blockIfReadOnly()) return;
    if (!selectedSlot) return;
    const ids = idsArg ?? Array.from(checkedIds);
    if (ids.length === 0) return;
    const res = await authFetch(`${API}/api/spmb-jadwal/bulk-assign`, {
      method: 'POST',
      body: JSON.stringify({ jadwal_id: selectedSlot.id, santri_ids: ids }),
    });
    const data = await res.json();
    if (data.ok) {
      toast({ title: `${data.count} santri masuk ke slot ini`, variant: 'success' });
      setCheckedIds(new Set());
      setCheckedPindahIds(new Set());
      onStudentsRefresh();
      fetchAll();
    } else toast({ title: data.error || 'Gagal assign', variant: 'destructive' });
  };

  const handleUnassign = async (santriId: string) => {
    if (blockIfReadOnly()) return;
    const res = await authFetch(`${API}/api/spmb/${santriId}/jadwal`, {
      method: 'PATCH',
      body: JSON.stringify({ jadwal_id: null }),
    });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Santri di-unassign', variant: 'success' }); onStudentsRefresh(); fetchAll(); }
    else toast({ title: data.error || 'Gagal unassign', variant: 'destructive' });
  };

  // ─── Konfirmasi ───────────────────────────────────────────────────────────

  const handleSetKonfirmasi = async (santriId: string, status: 'YA' | 'TIDAK' | 'BELUM') => {
    if (blockIfReadOnly()) return;
    const res = await authFetch(`${API}/api/spmb/${santriId}/konfirmasi`, {
      method: 'PATCH',
      body: JSON.stringify({ konfirmasi_hadir: status }),
    });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Status konfirmasi diperbarui', variant: 'success' }); onStudentsRefresh(); }
    else toast({ title: data.error || 'Gagal update', variant: 'destructive' });
  };

  // ─── WA ───────────────────────────────────────────────────────────────────

  /**
   * Siapkan pesan + tautan WA satu peserta.
   * Redaksi selalu dari src/lib/spmbWaMessage.ts (sumber tunggal), jadi pesan yang
   * dikirim langsung di sini identik dengan yang tampil di dialog draf.
   * Mengembalikan null bila peserta belum punya slot (sudah diberi toast).
   */
  const siapkanWa = (student: SpmbStudent, senyap = false): { pesan: string; link: string | null } | null => {
    const slot = jadwalList.find(j => j.id === student.jadwalId);
    if (!slot) {
      if (!senyap) {
        toast({
          title: 'Santri belum memiliki jadwal',
          description: 'Assign peserta ini ke sebuah slot tes lebih dulu agar tanggal, jam, dan tempat ikut terkirim.',
          variant: 'destructive',
        });
      }
      return null;
    }
    const pesan = buildPesanWaJadwalTes({ peserta: student, slot, tugasHafalan, dokumenPersyaratan: dokumen });
    return { pesan, link: buildWaLink(student.data?.kontakOrtu, pesan) };
  };

  const handlePreviewWA = (student: SpmbStudent) => {
    const disiapkan = siapkanWa(student);
    if (!disiapkan) return;
    setWaPreviewStudent(student);
    setWaPreviewMsg(disiapkan.pesan);
  };

  /**
   * Klik langsung: buka WhatsApp orang tua dengan pesan sudah terisi, lalu tandai
   * terkirim. Yang tidak bisa dilakukan browser adalah menekan tombol Kirim di
   * WhatsApp — itu satu ketukan terakhir di aplikasi WA (butuh WhatsApp Business
   * API bila ingin benar-benar otomatis).
   */
  const handleKirimWA = async (student: SpmbStudent) => {
    if (blockIfReadOnly()) return;
    const disiapkan = siapkanWa(student);
    if (!disiapkan) return;
    const { pesan, link } = disiapkan;

    if (!link) {
      // Nomor kosong/kurang dari 11 digit: jangan kirim ke nomor yang salah.
      // Dialog draf tetap dibuka supaya pesan bisa disalin dulu.
      setWaPreviewStudent(student);
      setWaPreviewMsg(pesan);
      toast({
        title: 'Nomor ortu belum bisa dipakai',
        description: `Nomor "${student.data?.kontakOrtu || '(kosong)'}" tidak valid. Perbaiki di kartu peserta — draf di bawah ini tetap bisa disalin.`,
        variant: 'destructive',
      });
      return;
    }

    window.open(link, '_blank', 'noopener,noreferrer');
    const tersimpan = await handleMarkWaSent(student.id, true);
    const siapa = student.data?.namaOrangTua || student.data?.namaSiswa || 'orang tua';
    toast({
      title: tersimpan ? 'WhatsApp terbuka' : 'WhatsApp terbuka, tapi status gagal ditandai',
      description: tersimpan
        ? `Draft untuk ${siapa} sudah terisi — tekan Kirim di WhatsApp.`
        : `Draft untuk ${siapa} sudah terisi, tapi penanda "WA Terkirim" tidak masuk ke data (kemungkinan koneksi/token). Tab WA tetap bisa dipakai — klik ➜ lagi untuk menandai.`,
      variant: tersimpan ? 'success' : 'warning',
    });
  };

  /** Catat wa_sent_at di server tanpa toast/refresh (dipakai jalur satu peserta). */
  const patchWaSent = async (santriId: string): Promise<boolean> => {
    try {
      const res = await authFetch(`${API}/api/spmb/${santriId}/wa-sent`, { method: 'PATCH', body: '{}' });
      const data = await res.json().catch(() => null);
      return !!data?.ok;
    } catch {
      return false;
    }
  };

  /**
   * Tandai banyak peserta sekaligus lewat POST /api/spmb-jadwal/bulk-wa-sent
   * (satu D1 batch di Worker) — bukan PATCH satu per satu sebanyak N permintaan.
   */
  const postWaSentBulk = async (santriIds: string[]): Promise<boolean> => {
    if (santriIds.length === 0) return true;
    try {
      const res = await authFetch(`${API}/api/spmb-jadwal/bulk-wa-sent`, {
        method: 'POST',
        body: JSON.stringify({ santri_ids: santriIds }),
      });
      const data = await res.json().catch(() => null);
      return !!data?.ok;
    } catch {
      return false;
    }
  };

  /** Tandai terkirim + segarkan daftar. Mengembalikan status sukses agar pemanggil bisa
   *  menyesuaikan toast-nya sendiri (jalur sekali klik memakai `senyap`). */
  const handleMarkWaSent = async (santriId: string, senyap = false): Promise<boolean> => {
    if (blockIfReadOnly()) return false;
    const ok = await patchWaSent(santriId);
    if (ok) {
      if (!senyap) toast({ title: 'WA ditandai terkirim', variant: 'success' });
      onStudentsRefresh();
    } else if (!senyap) {
      toast({
        title: 'Gagal menandai WA terkirim',
        description: 'Status tidak tersimpan ke data. Coba klik lagi — pesan di WhatsApp tetap sudah terbuka.',
        variant: 'destructive',
      });
    }
    return ok;
  };

  /**
   * Kirim WA ke SEMUA peserta pada slot terpilih, berurutan (pola yang sama dengan
   * halaman Broadcast WA): tiap langkah membuka tab WhatsApp dengan draf siap, lalu
   * satu permintaan batch menandai wa_sent_at untuk semua yang sudah dibuka.
   *
   * Dilewati: peserta yang nomornya tidak valid (tidak ada chat ke nomor salah) dan
   * yang sudah ditandai terkirim — kecuali semuanya sudah terkirim, maka tombol
   * berubah jadi "kirim ulang" dan butuh konfirmasi khusus.
   */
  const handleKirimWAKeSemua = async () => {
    if (blockIfReadOnly()) return;
    if (waBulkIndex !== null) return;

    const dinilai = santriDiSlot.map(s => ({ s, wa: siapkanWa(s, true) }));
    const siap = dinilai.filter(x => x.wa?.link) as { s: SpmbStudent; wa: { pesan: string; link: string } }[];
    const dilewati = dinilai.length - siap.length;

    if (siap.length === 0) {
      toast({
        title: 'Belum ada yang bisa dikirimi',
        description: 'Nomor orang tua peserta di slot ini belum ada atau tidak valid. Perbaiki lewat kartu peserta.',
        variant: 'destructive',
      });
      return;
    }

    // Peserta yang sudah ditandai terkirim tidak dikirimi lagi secara diam-diam —
    // pesan ganda ke orang tua adalah kesalahan yang tidak bisa ditarik kembali.
    const belum = siap.filter(x => !(x.s as any).waSentAt);
    const sudah = siap.length - belum.length;
    let tujuan = belum;
    if (belum.length === 0) {
      const kirimUlang = await confirm({
        title: `Semua ${siap.length} peserta sudah ditandai WA terkirim`,
        description: `Slot "${selectedSlot?.nama_sesi || selectedSlot?.id}". Kirim ulang pesan yang sama ke semuanya?`,
        confirmLabel: 'Kirim Ulang',
        tone: 'primary',
      });
      if (!kirimUlang) return;
      tujuan = siap;
    }

    const lanjut = await confirm({
      title: `Buka ${tujuan.length} tab WhatsApp?`,
      description:
        `Slot "${selectedSlot?.nama_sesi || selectedSlot?.id}".` +
        (sudah && tujuan === belum ? ` ${sudah} peserta yang sudah ditandai terkirim dilewati.` : '') +
        (dilewati ? ` ${dilewati} peserta dilewati karena nomornya tidak valid.` : '') +
        ' Izinkan pop-up untuk situs ini bila browser meminta.',
      confirmLabel: 'Lanjutkan',
      tone: 'primary',
    });
    if (!lanjut) return;

    const dibuka: string[] = [];
    try {
      for (let i = 0; i < tujuan.length; i++) {
        setWaBulkIndex(i);
        window.open(tujuan[i].wa.link, '_blank', 'noopener,noreferrer');
        dibuka.push(tujuan[i].s.id);
        // Jeda: tanpa ini browser memblokir tab ke-2 dan seterusnya sebagai pop-up.
        await new Promise(r => setTimeout(r, 800));
      }
    } finally {
      setWaBulkIndex(null);
    }

    // Satu permintaan batch ke Worker, bukan N permintaan.
    let tersimpan = await postWaSentBulk(dibuka);
    if (!tersimpan) {
      // Cadangan: jalur satu peserta yang sudah terbukti jalan (tombol hijau di baris).
      const hasil = await Promise.all(dibuka.map(id => patchWaSent(id)));
      tersimpan = hasil.every(Boolean);
    }
    onStudentsRefresh();

    if (!tersimpan) {
      toast({
        title: 'Tab terbuka, tapi penanda terkirim gagal disimpan',
        description: `${dibuka.length} WhatsApp sudah dibuka dan tetap terkirim ke orang tua — hanya tanda "📲 WA Terkirim" di daftar ini belum tercatat. Coba lagi setelah koneksi normal.`,
        variant: 'destructive',
      });
      return;
    }

    toast({
      title: `${dibuka.length} WhatsApp dibuka`,
      description: (dilewati
        ? `Tekan Kirim di tiap tab. ${dilewati} peserta dilewati — perbaiki nomor ortu di kartu peserta. `
        : 'Tekan Kirim di tiap tab WhatsApp yang terbuka. ') +
        'Tidak ada tab yang muncul? Izinkan pop-up untuk situs ini, lalu klik tombol ini lagi.',
      variant: 'success',
    });
  };

  // ─── Tugas Hafalan CRUD ───────────────────────────────────────────────────

  const handleSaveTugas = async () => {
    if (blockIfReadOnly()) return;
    if (!tugasForm.label || !tugasForm.deskripsi) { toast({ title: 'Label & deskripsi wajib diisi', variant: 'destructive' }); return; }
    const url = editingTugasId ? `${API}/api/spmb-tugas-hafalan/${editingTugasId}` : `${API}/api/spmb-tugas-hafalan`;
    const res = await authFetch(url, { method: editingTugasId ? 'PUT' : 'POST', body: JSON.stringify(tugasForm) });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Tugas hafalan disimpan', variant: 'success' }); setIsTugasDialogOpen(false); setEditingTugasId(null); fetchAll(); }
    else toast({ title: data.error || 'Gagal menyimpan', variant: 'destructive' });
  };

  const handleDeleteTugas = async (id: string) => {
    if (blockIfReadOnly()) return;
    const confirmed = await confirm({
      title: 'Hapus tugas hafalan ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const res = await authFetch(`${API}/api/spmb-tugas-hafalan/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Tugas hafalan dihapus', variant: 'success' }); fetchAll(); }
    else toast({ title: data.error || 'Gagal menghapus', variant: 'destructive' });
  };

  // ─── Dokumen CRUD ─────────────────────────────────────────────────────────

  const handleSaveDok = async () => {
    if (blockIfReadOnly()) return;
    if (!dokForm.nama_dokumen) { toast({ title: 'Nama dokumen wajib diisi', variant: 'destructive' }); return; }
    const url = editingDokId ? `${API}/api/spmb-dokumen-persyaratan/${editingDokId}` : `${API}/api/spmb-dokumen-persyaratan`;
    const res = await authFetch(url, { method: editingDokId ? 'PUT' : 'POST', body: JSON.stringify(dokForm) });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Dokumen disimpan', variant: 'success' }); setIsDokDialogOpen(false); setEditingDokId(null); fetchAll(); }
    else toast({ title: data.error || 'Gagal menyimpan', variant: 'destructive' });
  };

  const handleDeleteDok = async (id: string) => {
    if (blockIfReadOnly()) return;
    const confirmed = await confirm({
      title: 'Hapus dokumen persyaratan ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const res = await authFetch(`${API}/api/spmb-dokumen-persyaratan/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Dokumen dihapus', variant: 'success' }); fetchAll(); }
    else toast({ title: data.error || 'Gagal menghapus', variant: 'destructive' });
  };

  // ─── Biaya CRUD ────────────────────────────────────────────────────────────

  const fetchBiaya = useCallback(async () => {
    setBiayaLoading(true);
    try {
      const res = await fetch(`${API}/api/spmb-biaya?all=1`, { credentials: 'omit' });
      const data = await res.json();
      if (data.ok) setBiayaList(data.data || []);
    } catch { /* silent */ } finally { setBiayaLoading(false); }
  }, []);

  useEffect(() => {
    if (subTab === 'biaya' && biayaList.length === 0) fetchBiaya();
  }, [subTab, biayaList.length, fetchBiaya]);

  const openEditBiaya = (item: BiayaItem) => {
    setBiayaForm({ ...item });
    setEditingBiayaId(item.id);
    setIsBiayaDialogOpen(true);
  };

  const handleSaveBiaya = async () => {
    if (blockIfReadOnly()) return;
    if (!biayaForm.label || biayaForm.biaya === undefined) {
      toast({ title: 'Label & biaya wajib diisi', variant: 'destructive' }); return;
    }
    setSavingBiaya(true);
    try {
      const url = editingBiayaId ? `${API}/api/spmb-biaya/${editingBiayaId}` : `${API}/api/spmb-biaya`;
      const res = await authFetch(url, { method: editingBiayaId ? 'PUT' : 'POST', body: JSON.stringify(biayaForm) });
      const data = await res.json();
      if (data.ok) {
        toast({ title: editingBiayaId ? 'Biaya diperbarui' : 'Biaya ditambahkan', variant: 'success' });
        setIsBiayaDialogOpen(false);
        setEditingBiayaId(null);
        fetchBiaya();
      } else toast({ title: data.error || 'Gagal menyimpan', variant: 'destructive' });
    } finally { setSavingBiaya(false); }
  };

  const handleDeleteBiaya = async (id: string) => {
    if (blockIfReadOnly()) return;
    const confirmed = await confirm({
      title: 'Hapus item biaya ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const res = await authFetch(`${API}/api/spmb-biaya/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (data.ok) { toast({ title: 'Item biaya dihapus', variant: 'success' }); fetchBiaya(); }
    else toast({ title: data.error || 'Gagal menghapus', variant: 'destructive' });
  };

  const handleToggleAktifBiaya = async (item: BiayaItem) => {
    if (blockIfReadOnly()) return;
    const res = await authFetch(`${API}/api/spmb-biaya/${item.id}`, {
      method: 'PUT',
      body: JSON.stringify({ aktif: item.aktif === 1 ? 0 : 1 }),
    });
    const data = await res.json();
    if (data.ok) fetchBiaya();
    else toast({ title: 'Gagal update status', variant: 'destructive' });
  };

  // ─── Render ───────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">

      {/* Sub-tab navigation */}
      <div className="flex gap-2 flex-wrap">
        <button
          onClick={() => setSubTab('jadwal')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            subTab === 'jadwal' ? 'bg-emerald-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 hover:border-emerald-400'
          }`}
        >
          <Calendar className="w-4 h-4" /> Jadwal Tes & WA
        </button>
        <button
          onClick={() => setSubTab('config')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            subTab === 'config' ? 'bg-indigo-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 hover:border-indigo-400'
          }`}
        >
          <Settings className="w-4 h-4" /> Konfigurasi Hafalan & Berkas
        </button>
        <button
          onClick={() => setSubTab('biaya' as any)}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold transition-all ${
            (subTab as any) === 'biaya' ? 'bg-amber-600 text-white shadow-md' : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 hover:border-amber-400'
          }`}
        >
          <DollarSign className="w-4 h-4" /> Biaya Pendidikan
        </button>
        <button onClick={fetchAll} className="ml-auto p-2 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500" title="Refresh">
          <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      {/* ─── SUB-TAB: JADWAL TES & WA ─── */}
      {subTab === 'jadwal' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">

          {/* Kolom kiri: Daftar Slot */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-emerald-600" /> Slot Jadwal Tes
              </h3>
              {!readOnly && (
                <Button size="sm" onClick={() => {
                  setSlotForm({
                    lembaga: selectedLembagaFilter === 'ALL' ? lembagaJadwalDefault : selectedLembagaFilter,
                    nama_sesi: '',
                    tanggal: filterTanggal || todayStr,
                    jam_mulai: '08.00',
                    jam_selesai: '10.00',
                    tempat: '',
                    kapasitas: 4,
                    catatan: '',
                  });
                  setEditingSlotId(null);
                  setIsSlotDialogOpen(true);
                }} className="bg-emerald-600 hover:bg-emerald-700 text-white h-8 px-3 text-xs">
                  <Plus className="w-3.5 h-3.5 mr-1" /> Tambah Slot
                </Button>
              )}
            </div>

            {/* ─── FILTER BAR JADWAL: LEMBAGA, TANGGAL & HARI INI ─── */}
            <div className="bg-slate-50 dark:bg-slate-900/60 p-3 rounded-xl border border-slate-200 dark:border-slate-700 space-y-2 mb-3">
              <div className="flex flex-wrap items-center gap-2">
                {/* Filter Lembaga */}
                <div className="flex-1 min-w-[130px]">
                  <label className="text-[10px] font-bold text-slate-500 uppercase block mb-1">Filter Lembaga</label>
                  <Select
                    value={selectedLembagaFilter}
                    onValueChange={setSelectedLembagaFilter}
                    disabled={isRestrictedByInstitution}
                  >
                    <SelectTrigger className="h-8 text-xs font-semibold bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm">
                      <SelectValue placeholder="Pilih Lembaga" />
                    </SelectTrigger>
                    <SelectContent>
                      {!isRestrictedByInstitution && <SelectItem value="ALL">Semua Lembaga</SelectItem>}
                      <SelectItem value="SMAITA">SMAITA</SelectItem>
                      <SelectItem value="SMPITA">SMPITA</SelectItem>
                      <SelectItem value="MTA">MTA</SelectItem>
                      <SelectItem value="SDITA">SDITA</SelectItem>
                      <SelectItem value="TKTA">TKTA</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {/* Filter Tanggal */}
                <div className="flex-1 min-w-[150px]">
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Filter Tanggal</label>
                    {filterTanggal && (
                      <button
                        type="button"
                        onClick={() => setFilterTanggal('')}
                        className="text-[10px] text-slate-400 hover:text-slate-600 flex items-center gap-0.5"
                        title="Tampilkan semua tanggal"
                      >
                        <X className="w-3 h-3" /> Reset
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <Input
                      type="date"
                      value={filterTanggal}
                      onChange={e => setFilterTanggal(e.target.value)}
                      className="h-8 text-xs bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 shadow-sm"
                    />
                  </div>
                </div>
              </div>

              {/* Quick action buttons & Toggle Selalu Tampil Jadwal Hari Ini */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200/60 dark:border-slate-700/60 text-xs">
                <div className="flex items-center gap-1.5">
                  <Button
                    type="button"
                    size="sm"
                    variant={filterTanggal === todayStr ? 'default' : 'outline'}
                    onClick={() => setFilterTanggal(filterTanggal === todayStr ? '' : todayStr)}
                    className={`h-6 px-2 text-[11px] font-semibold rounded-lg ${
                      filterTanggal === todayStr
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                        : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Calendar className="w-3 h-3 mr-1" /> Hari Ini
                  </Button>
                  {filterTanggal !== '' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setFilterTanggal('')}
                      className="h-6 px-2 text-[11px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 font-semibold"
                    >
                      Semua Tanggal
                    </Button>
                  )}
                </div>

                {/* Toggle Selalu Tampil Jadwal Hari Ini */}
                <label className="flex items-center gap-1.5 cursor-pointer text-[11px] font-semibold text-slate-600 dark:text-slate-300 select-none">
                  <input
                    type="checkbox"
                    checked={selaluTampilHariIni}
                    onChange={e => {
                      setSelaluTampilHariIni(e.target.checked);
                      try {
                        localStorage.setItem('spmb_jadwal_selalu_hari_ini', e.target.checked ? 'true' : 'false');
                      } catch {}
                    }}
                    className="w-3.5 h-3.5 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <span>Selalu tampil jadwal hari ini</span>
                </label>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-8 text-slate-400 text-sm">Memuat data...</div>
            ) : (
              <div className="space-y-3 max-h-[60vh] overflow-y-auto pr-1">
                {/* ── SEKSI JADWAL HARI INI (Jika selaluTampilHariIni aktif ATAU filterTanggal === todayStr) ── */}
                {(selaluTampilHariIni || filterTanggal === todayStr) && (
                  todaySlots.length > 0 ? (
                    <div className="bg-emerald-50/70 dark:bg-emerald-950/25 border-2 border-emerald-300 dark:border-emerald-800 rounded-xl p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 dark:text-emerald-300">
                          <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                          <span>Jadwal Hari Ini ({formatTanggal(todayStr)})</span>
                        </div>
                        <Badge className="bg-emerald-600 text-white text-[10px] font-bold px-2 py-0.5">
                          {todaySlots.length} Sesi
                        </Badge>
                      </div>
                      <div className="space-y-2">
                        {todaySlots.map(slot => (
                          <SlotCard
                            key={`today-${slot.id}`}
                            slot={slot}
                            peserta={pesertaBySlot[slot.id] || []}
                            isSelected={selectedSlot?.id === slot.id}
                            onSelect={() => setSelectedSlot(prev => prev?.id === slot.id ? null : slot)}
                            onEdit={() => openEditSlot(slot)}
                            onDelete={() => handleDeleteSlot(slot.id)}
                            readOnly={readOnly}
                          />
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
                      <div className="flex items-center gap-2">
                        <Calendar className="w-4 h-4 text-slate-400" />
                        <span>Hari ini (<strong>{formatTanggalPendek(todayStr)}</strong>): Belum ada jadwal tes</span>
                      </div>
                      {!readOnly && (
                        <button
                          type="button"
                          onClick={() => {
                            setSlotForm({
                              lembaga: selectedLembagaFilter === 'ALL' ? lembagaJadwalDefault : selectedLembagaFilter,
                              nama_sesi: '',
                              tanggal: todayStr,
                              jam_mulai: '08.00',
                              jam_selesai: '10.00',
                              tempat: '',
                              kapasitas: 4,
                              catatan: '',
                            });
                            setEditingSlotId(null);
                            setIsSlotDialogOpen(true);
                          }}
                          className="text-[11px] font-bold text-emerald-600 hover:text-emerald-700 hover:underline"
                        >
                          + Buat Slot Hari Ini
                        </button>
                      )}
                    </div>
                  )
                )}

                {/* ── SEKSI DAFTAR JADWAL LAINNYA / TANGGAL TERPILIH ── */}
                {otherSlots.length > 0 ? (
                  <div className="space-y-2">
                    <div className="text-xs font-bold text-slate-500 px-0.5 flex items-center justify-between">
                      <span>
                        {filterTanggal === ''
                          ? (selaluTampilHariIni && todaySlots.length > 0 ? `Jadwal Lainnya (${otherSlots.length})` : `Semua Jadwal (${otherSlots.length})`)
                          : `Jadwal Tanggal ${formatTanggalPendek(filterTanggal)} (${otherSlots.length})`}
                      </span>
                    </div>
                    {otherSlots.map(slot => (
                      <SlotCard
                        key={slot.id}
                        slot={slot}
                        peserta={pesertaBySlot[slot.id] || []}
                        isSelected={selectedSlot?.id === slot.id}
                        onSelect={() => setSelectedSlot(prev => prev?.id === slot.id ? null : slot)}
                        onEdit={() => openEditSlot(slot)}
                        onDelete={() => handleDeleteSlot(slot.id)}
                        readOnly={readOnly}
                      />
                    ))}
                  </div>
                ) : (
                  /* Jika otherSlots kosong dan saat difilter tanggal tidak ada hasil */
                  ((!selaluTampilHariIni || todaySlots.length === 0) && filterTanggal !== '') ? (
                    <div className="text-center py-8 text-slate-400">
                      <Calendar className="w-8 h-8 mx-auto mb-2 text-slate-300" />
                      <p className="text-xs font-semibold">Tidak ada slot untuk tanggal {formatTanggalPendek(filterTanggal)}</p>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => setFilterTanggal('')}
                        className="mt-2 h-7 text-xs"
                      >
                        Tampilkan Semua Tanggal
                      </Button>
                    </div>
                  ) : (
                    todaySlots.length === 0 && otherSlots.length === 0 && filterTanggal === '' ? (
                      <div className="text-center py-10 text-slate-400">
                        <Calendar className="w-10 h-10 mx-auto mb-2 text-slate-300" />
                        <p className="text-sm font-semibold">Belum ada slot jadwal</p>
                        {!readOnly && (
                          <p className="text-xs mt-1">Klik "Tambah Slot" untuk membuat jadwal tes</p>
                        )}
                      </div>
                    ) : null
                  )
                )}
              </div>
            )}
          </div>

          {/* Kolom kanan: Assign & WA */}
          <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
            {!selectedSlot ? (
              <div className="flex flex-col items-center justify-center h-full min-h-[200px] text-slate-400">
                <Eye className="w-10 h-10 mb-2 text-slate-300" />
                <p className="text-sm font-semibold">Pilih slot jadwal</p>
                <p className="text-xs mt-1">Klik salah satu slot di sebelah kiri</p>
              </div>
            ) : (
              <div className="space-y-4">
                {/* Header slot terpilih */}
                <div className="bg-emerald-50 dark:bg-emerald-950/30 rounded-xl p-3 border border-emerald-200 dark:border-emerald-800">
                  <div className="font-bold text-emerald-800 dark:text-emerald-300 text-sm">{selectedSlot.nama_sesi}</div>
                  <div className="text-xs text-emerald-700 dark:text-emerald-400 mt-0.5">
                    {formatTanggal(selectedSlot.tanggal)} · {selectedSlot.jam_mulai}–{selectedSlot.jam_selesai} · {selectedSlot.tempat}
                  </div>
                  <div className="text-xs text-emerald-600 dark:text-emerald-500 mt-1 font-semibold">
                    Terisi: {selectedSlot.terisi || 0}/{selectedSlot.kapasitas} peserta
                    {jumlahDites > 0 && ` · ${jumlahDites} sudah dites`}
                  </div>
                </div>

                {/* Santri yang sudah di-assign */}
                {santriDiSlot.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                      <UserCheck className="w-3.5 h-3.5" /> Peserta Terdaftar ({santriDiSlot.length})
                      {/* Kirim massal per slot — pola sama dengan halaman Broadcast WA:
                          browser membuka tab satu per satu, tombol Kirim tetap di tangan
                          user. Nomor tidak valid dilewati, bukan dikirim asal. */}
                      {!readOnly && santriDiSlot.length > 1 && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleKirimWAKeSemua}
                          disabled={waBulkIndex !== null || pesertaSiapWaBulk.length === 0}
                          className={
                            'ml-auto h-6 px-2 gap-1 text-[10px] font-bold normal-case rounded-lg border-emerald-300 text-emerald-700 bg-white hover:bg-emerald-50 ' +
                            'dark:border-emerald-700 dark:text-emerald-300 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/40'
                          }
                          title={pesertaSiapWaBulk.length === 0
                            ? 'Belum ada nomor orang tua yang valid di slot ini. Perbaiki lewat kartu peserta.'
                            : rencanaWaBulk.length === 0
                              ? `Semua ${pesertaSiapWaBulk.length} peserta di slot ini sudah ditandai WA terkirim. Klik untuk mengirim ulang pesan yang sama (tetap ada konfirmasi).`
                              : `Klik langsung: membuka ${rencanaWaBulk.length} tab WhatsApp berurutan dengan draf sudah terisi, lalu tandai terkirim. Yang sudah terkirim (${pesertaSiapWaBulk.length - rencanaWaBulk.length}) dan yang nomornya tidak valid (${santriDiSlot.length - pesertaSiapWaBulk.length}) dilewati.`}
                        >
                          {waBulkIndex === null ? (
                            <><Send className="w-3 h-3" /> {labelBulkWa}</>
                          ) : (
                            <><RefreshCw className="w-3 h-3 animate-spin" /> Membuka {waBulkIndex + 1}/{totalBulkWa}</>
                          )}
                        </Button>
                      )}
                    </div>
                    <div className="space-y-2 max-h-[250px] overflow-y-auto">
                      {santriDiSlot.map(s => {
                        const konfirmasi = (s as any).konfirmasiHadir;
                        const kehadiran = resolveKehadiran(s);
                        // Kehadiran terbukti dari tes: anak sudah diuji, jadi tombol
                        // konfirmasi tidak boleh lagi mengubahnya (Worker juga menolak,
                        // lihat routes/spmb-jadwal.ts).
                        const kehadiranDariTes = kehadiran.state === 'HADIR' && kehadiran.alasan === 'TES';
                        const waSent = !!(s as any).waSentAt;
                        const sudahDites = sudahMengikutiTes(s);
                        return (
                          <div key={s.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                            <div className="flex-1 min-w-0">
                              <div className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate">{s.data?.namaSiswa || s.noTes || 'Tanpa Nama'}</div>
                              <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5">
                                <span>{s.noTes}</span>
                                {sudahDites && (
                                  <span
                                    className="text-emerald-600 dark:text-emerald-400 font-bold"
                                    title="Peserta sudah mengikuti tes — nilai/status tersimpan"
                                  >✓ Sudah Dites</span>
                                )}
                                {waSent && <span className="text-emerald-600 font-bold">📲 WA Terkirim</span>}
                              </div>
                            </div>
                            {/* Kehadiran — aturan di src/lib/spmbAttendance.ts:
                                tanda ✅/❌ panitia, dikalahkan oleh bukti "sudah diuji". */}
                            <div className="flex items-center gap-1">
                              {readOnly && (
                                <span
                                  title={kehadiran.hint}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                                    kehadiran.state === 'HADIR'
                                      ? 'bg-emerald-100 text-emerald-700 border-emerald-300'
                                      : kehadiran.state === 'TIDAK_HADIR'
                                      ? 'bg-rose-100 text-rose-700 border-rose-300'
                                      : 'bg-slate-100 text-slate-500 border-slate-200'
                                  }`}
                                >
                                  {kehadiran.label}
                                </span>
                              )}
                              {!readOnly && (
                                <>
                                  <button
                                    onClick={() => handleSetKonfirmasi(s.id, konfirmasi === 'YA' ? 'BELUM' : 'YA')}
                                    disabled={kehadiranDariTes}
                                    className={`p-1 rounded-lg text-[10px] font-bold transition-all ${kehadiran.state === 'HADIR' ? 'bg-emerald-100 text-emerald-700 border border-emerald-300' : 'bg-slate-100 text-slate-500 border border-slate-200 hover:border-emerald-300'} ${kehadiranDariTes ? 'cursor-not-allowed opacity-70' : ''}`}
                                    title={kehadiranDariTes
                                      ? 'Hadir tercatat otomatis — peserta sudah mengikuti tes'
                                      : 'Tandai hadir'}
                                  >✅</button>
                                  <button
                                    onClick={() => handleSetKonfirmasi(s.id, konfirmasi === 'TIDAK' ? 'BELUM' : 'TIDAK')}
                                    disabled={kehadiranDariTes}
                                    className={`p-1 rounded-lg text-[10px] font-bold transition-all ${konfirmasi === 'TIDAK' && kehadiran.state !== 'HADIR' ? 'bg-rose-100 text-rose-700 border border-rose-300' : 'bg-slate-100 text-slate-500 border border-slate-200 hover:border-rose-300'} ${kehadiranDariTes ? 'cursor-not-allowed opacity-70' : ''}`}
                                    title={kehadiranDariTes
                                      ? 'Peserta ini sudah mengikuti tes, jadi tetap tercatat hadir'
                                      : 'Tandai tidak hadir'}
                                  >❌</button>
                                </>
                              )}
                              {!readOnly && (
                                <button
                                  onClick={() => handleKirimWA(s)}
                                  className="p-1 rounded-lg bg-emerald-500 text-white border border-emerald-600 hover:bg-emerald-600 transition-all shadow-sm"
                                  title="Klik langsung: buka WhatsApp orang tua dengan pesan sudah terisi, lalu tandai terkirim"
                                ><Send className="w-3.5 h-3.5" /></button>
                              )}
                              <button
                                onClick={() => handlePreviewWA(s)}
                                className="p-1 rounded-lg bg-green-50 text-green-700 border border-green-200 hover:bg-green-100 transition-all"
                                title="Lihat / salin draf pesan WA"
                              ><MessageSquare className="w-3.5 h-3.5" /></button>
                              {!readOnly && (
                                <button
                                  onClick={() => handleUnassign(s.id)}
                                  className="p-1 rounded-lg bg-rose-50 text-rose-600 border border-rose-200 hover:bg-rose-100 transition-all"
                                  title="Lepas dari slot ini"
                                ><UserX className="w-3.5 h-3.5" /></button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Assign santri baru */}
                {!readOnly && (selectedSlot.terisi || 0) < selectedSlot.kapasitas && santriTanpaJadwal.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                      <Plus className="w-3.5 h-3.5" /> Assign Santri ke Slot Ini
                    </div>
                    <div className="space-y-1.5 max-h-[200px] overflow-y-auto mb-2">
                      {santriTanpaJadwal.map(s => (
                        <label key={s.id} className="flex items-center gap-2.5 p-2 rounded-lg cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-900 transition-all">
                          <input
                            type="checkbox"
                            checked={checkedIds.has(s.id)}
                            onChange={e => setCheckedIds(prev => {
                              const n = new Set(prev);
                              e.target.checked ? n.add(s.id) : n.delete(s.id);
                              return n;
                            })}
                            className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold truncate">{s.data?.namaSiswa}</div>
                            <div className="text-[10px] text-slate-400">{s.noTes} · {(s.data?.alumni || 'TIDAK').toUpperCase() === 'YA' ? '🎓 Alumni' : 'Umum'}</div>
                          </div>
                        </label>
                      ))}
                    </div>
                    {checkedIds.size > 0 && (
                      <Button size="sm" onClick={() => handleAssignBulk()} className="w-full bg-emerald-600 hover:bg-emerald-700 text-white h-8 text-xs">
                        <UserCheck className="w-3.5 h-3.5 mr-1" /> Assign {checkedIds.size} Santri ke Slot Ini
                      </Button>
                    )}
                  </div>
                )}

                {/* Pindahkan santri yang sudah duduk di slot lain — semua santri
                    lembaga ini sudah dijadwalkan, jadi satu-satunya cara mengisi
                    slot adalah memindahkan dari slot lain (bulk-assign menimpa). */}
                {!readOnly && (selectedSlot.terisi || 0) < selectedSlot.kapasitas && santriSlotLain.length > 0 && (
                  <div>
                    <div className="text-xs font-bold text-slate-500 uppercase mb-2 flex items-center gap-1.5">
                      <ArrowRightLeft className="w-3.5 h-3.5" /> Pindahkan dari Slot Lain
                    </div>
                    <div className="space-y-1.5 max-h-[200px] overflow-y-auto mb-2">
                      {santriSlotLain.map(s => (
                        <label key={s.id} className="flex items-center gap-2.5 p-2 rounded-lg cursor-pointer hover:bg-amber-50 dark:hover:bg-amber-950/20 transition-all">
                          <input
                            type="checkbox"
                            checked={checkedPindahIds.has(s.id)}
                            onChange={e => setCheckedPindahIds(prev => {
                              const n = new Set(prev);
                              e.target.checked ? n.add(s.id) : n.delete(s.id);
                              return n;
                            })}
                            className="w-4 h-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                          />
                          <div className="flex-1 min-w-0">
                            <div className="text-xs font-semibold truncate">{s.data?.namaSiswa || s.noTes || 'Tanpa Nama'}</div>
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 mt-0.5 flex-wrap">
                              <span>{s.noTes}</span>
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800 font-semibold">
                                <Calendar className="w-2.5 h-2.5" /> {namaSlotDari(s.jadwalId!)}
                              </span>
                            </div>
                          </div>
                        </label>
                      ))}
                    </div>
                    {checkedPindahIds.size > 0 && (
                      <Button size="sm" onClick={() => handleAssignBulk(Array.from(checkedPindahIds))} className="w-full bg-amber-600 hover:bg-amber-700 text-white h-8 text-xs">
                        <ArrowRightLeft className="w-3.5 h-3.5 mr-1" /> Pindahkan {checkedPindahIds.size} Santri ke Slot Ini
                      </Button>
                    )}
                  </div>
                )}

                {/* Tidak ada yang bisa ditambahkan: kasih tahu, jangan diam saja. */}
                {!readOnly && (selectedSlot.terisi || 0) < selectedSlot.kapasitas && santriTanpaJadwal.length === 0 && santriSlotLain.length === 0 && (
                  <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    Semua santri {selectedSlot.lembaga} sudah dijadwalkan — tidak ada yang tersisa untuk ditambahkan ke slot ini.
                  </div>
                )}

                {readOnly && santriTanpaJadwal.length > 0 && (
                  <div className="text-xs text-slate-500 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl p-3">
                    {santriTanpaJadwal.length} santri belum memiliki jadwal. Penjadwalan dilakukan oleh Admin/TU.
                  </div>
                )}

                {santriTanpaJadwal.length === 0 && santriDiSlot.length === 0 && santriSlotLain.length === 0 && (
                  <div className="text-center py-6 text-slate-400 text-sm">
                    <CheckCircle2 className="w-8 h-8 mx-auto mb-2 text-emerald-400" />
                    Semua santri sudah memiliki jadwal
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─── SUB-TAB: KONFIGURASI ─── */}
      {subTab === 'config' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4">
          {/* Config sub-nav */}
          <div className="flex gap-2 mb-4">
            <button onClick={() => setConfigTab('hafalan')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${configTab === 'hafalan' ? 'bg-indigo-600 text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-400'}`}>
              <BookOpen className="w-3.5 h-3.5" /> Tugas Hafalan
            </button>
            <button onClick={() => setConfigTab('dokumen')} className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${configTab === 'dokumen' ? 'bg-indigo-600 text-white' : 'border border-slate-200 dark:border-slate-700 text-slate-500 hover:border-indigo-400'}`}>
              <FileText className="w-3.5 h-3.5" /> Berkas Persyaratan
            </button>
          </div>

          {/* ─── Tugas Hafalan ─── */}
          {configTab === 'hafalan' && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-slate-400">Tugas hafalan yang akan dikirim di pesan WA. SD/TK tidak perlu diisi.</p>
                {!readOnly && (
                  <Button size="sm" onClick={() => { setTugasForm({ lembaga: lembagaDefault, tipe_santri: 'non_alumni', label: '', deskripsi: '', aktif: 1, urutan: 0 }); setEditingTugasId(null); setIsTugasDialogOpen(true); }} className="bg-indigo-600 hover:bg-indigo-700 text-white h-7 px-3 text-xs">
                    <Plus className="w-3 h-3 mr-1" /> Tambah
                  </Button>
                )}
              </div>
              {['SMPITA', 'SMAITA', 'MTA'].map(lem => {
                const items = tugasHafalan.filter(t => t.lembaga === lem);
                if (items.length === 0 && lembagaConfig !== 'ALL' && lembagaConfig !== lem) return null;
                return (
                  <div key={lem} className="mb-4">
                    <div className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase mb-2 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-indigo-500 inline-block" />{lem}
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400 italic pl-3">Belum ada tugas hafalan untuk {lem}</p>
                    ) : (
                      <div className="space-y-1.5 pl-3">
                        {items.map(t => (
                          <div key={t.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{t.label}</span>
                                <Badge variant="outline" className={`text-[9px] px-1.5 h-4 ${t.tipe_santri === 'alumni' ? 'border-amber-300 text-amber-700 bg-amber-50' : 'border-blue-300 text-blue-700 bg-blue-50'}`}>
                                  {t.tipe_santri === 'alumni' ? '🎓 Alumni' : 'Non-Alumni'}
                                </Badge>
                                {t.aktif === 0 && <Badge variant="outline" className="text-[9px] px-1.5 h-4 border-slate-300 text-slate-400">Nonaktif</Badge>}
                              </div>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.deskripsi}</p>
                            </div>
                            {!readOnly && (
                              <div className="flex gap-1 shrink-0">
                                <button onClick={() => { setTugasForm({ ...t }); setEditingTugasId(t.id); setIsTugasDialogOpen(true); }} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-amber-600"><Edit2 className="w-3.5 h-3.5" /></button>
                                <button onClick={() => handleDeleteTugas(t.id)} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* ─── Dokumen Persyaratan ─── */}
          {configTab === 'dokumen' && (
            <div>
              <div className="flex items-center justify-between mb-3">
                <p className="text-xs text-slate-400">Daftar berkas yang harus dibawa saat tes. Berbeda per lembaga.</p>
                {!readOnly && (
                  <Button size="sm" onClick={() => { setDokForm({ lembaga: lembagaDefault, nama_dokumen: '', keterangan: '', wajib: 1, urutan: 0, aktif: 1 }); setEditingDokId(null); setIsDokDialogOpen(true); }} className="bg-indigo-600 hover:bg-indigo-700 text-white h-7 px-3 text-xs">
                    <Plus className="w-3 h-3 mr-1" /> Tambah
                  </Button>
                )}
              </div>
              {LEMBAGA_LIST.map(lem => {
                const items = dokumen.filter(d => d.lembaga === lem);
                if (items.length === 0 && lembagaConfig !== 'ALL' && lembagaConfig !== lem) return null;
                return (
                  <div key={lem} className="mb-4">
                    <div className="text-xs font-black text-slate-600 dark:text-slate-300 uppercase mb-2 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 inline-block" />{lem}
                    </div>
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400 italic pl-3">Belum ada dokumen persyaratan</p>
                    ) : (
                      <div className="space-y-1.5 pl-3">
                        {items.map(d => (
                          <div key={d.id} className="flex items-center gap-2 p-2.5 rounded-lg bg-slate-50 dark:bg-slate-900 border border-slate-100 dark:border-slate-700">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-bold text-slate-700 dark:text-slate-300">{d.nama_dokumen}</span>
                                {d.wajib === 1 && <Badge variant="outline" className="text-[9px] px-1.5 h-4 border-rose-300 text-rose-600 bg-rose-50">Wajib</Badge>}
                                {d.aktif === 0 && <Badge variant="outline" className="text-[9px] px-1.5 h-4 border-slate-300 text-slate-400">Nonaktif</Badge>}
                              </div>
                              {d.keterangan && <p className="text-[11px] text-slate-400 mt-0.5">{d.keterangan}</p>}
                            </div>
                            {!readOnly && (
                              <div className="flex gap-1 shrink-0">
                                <button onClick={() => { setDokForm({ ...d }); setEditingDokId(d.id); setIsDokDialogOpen(true); }} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-amber-600"><Edit2 className="w-3.5 h-3.5" /></button>
                                <button onClick={() => handleDeleteDok(d.id)} className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-rose-600"><Trash2 className="w-3.5 h-3.5" /></button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ─── DIALOG: Form Slot Jadwal ─── */}
      <Dialog open={isSlotDialogOpen} onOpenChange={setIsSlotDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calendar className="w-5 h-5 text-emerald-600" />
              {editingSlotId ? 'Edit Slot Jadwal' : 'Tambah Slot Jadwal'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Lembaga *</label>
                <Select value={slotForm.lembaga} onValueChange={v => setSlotForm(p => ({ ...p, lembaga: v }))}>
                  <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{SLOT_LEMBAGA_LIST.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Kapasitas *</label>
                <Input type="number" min={1} max={20} value={slotForm.kapasitas} onChange={e => setSlotForm(p => ({ ...p, kapasitas: Number(e.target.value) }))} className="h-9 rounded-xl" />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Nama Sesi *</label>
              <Input placeholder="e.g. Sesi Pagi Gelombang 1" value={slotForm.nama_sesi || ''} onChange={e => setSlotForm(p => ({ ...p, nama_sesi: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Tanggal *</label>
              <Input type="date" value={slotForm.tanggal || ''} onChange={e => setSlotForm(p => ({ ...p, tanggal: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Jam Mulai *</label>
                <Input placeholder="08.00" value={slotForm.jam_mulai || ''} onChange={e => setSlotForm(p => ({ ...p, jam_mulai: e.target.value }))} className="h-9 rounded-xl" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Jam Selesai *</label>
                <Input placeholder="10.00" value={slotForm.jam_selesai || ''} onChange={e => setSlotForm(p => ({ ...p, jam_selesai: e.target.value }))} className="h-9 rounded-xl" />
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Tempat *</label>
              <Input placeholder="e.g. Gedung SMPITA Lt.1 Ruang A" value={slotForm.tempat || ''} onChange={e => setSlotForm(p => ({ ...p, tempat: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Catatan (opsional)</label>
              <Textarea placeholder="Catatan tambahan untuk orang tua..." value={slotForm.catatan || ''} onChange={e => setSlotForm(p => ({ ...p, catatan: e.target.value }))} className="rounded-xl text-sm" rows={2} />
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsSlotDialogOpen(false)} className="rounded-xl">Batal</Button>
            <Button onClick={handleSaveSlot} disabled={savingSlot} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl">
              {savingSlot ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG: Tugas Hafalan ─── */}
      <Dialog open={isTugasDialogOpen} onOpenChange={setIsTugasDialogOpen}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-indigo-600" />
              {editingTugasId ? 'Edit Tugas Hafalan' : 'Tambah Tugas Hafalan'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Lembaga *</label>
                <Select value={tugasForm.lembaga} onValueChange={v => setTugasForm(p => ({ ...p, lembaga: v }))}>
                  <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>{['SMPITA','SMAITA','MTA'].map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Tipe Santri *</label>
                <Select value={tugasForm.tipe_santri} onValueChange={v => setTugasForm(p => ({ ...p, tipe_santri: v as any }))}>
                  <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="non_alumni">Non-Alumni</SelectItem>
                    <SelectItem value="alumni">Alumni</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Label *</label>
              <Input placeholder="e.g. Hafalan Wajib Minimal" value={tugasForm.label || ''} onChange={e => setTugasForm(p => ({ ...p, label: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Deskripsi Tugas *</label>
              <Textarea placeholder="e.g. Minimal 5 surah dari Juz 30 (An-Nas s.d. Al-A'la)" value={tugasForm.deskripsi || ''} onChange={e => setTugasForm(p => ({ ...p, deskripsi: e.target.value }))} className="rounded-xl text-sm" rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Surah Awal</label>
                <Select value={String(tugasForm.surah_from || 'none')} onValueChange={v => setTugasForm(p => ({ ...p, surah_from: v !== 'none' ? Number(v) : undefined }))}>
                  <SelectTrigger className="h-9 rounded-xl text-xs"><SelectValue placeholder="Pilih surah" /></SelectTrigger>
                  <SelectContent className="max-h-48">
                    <SelectItem value="none">— Tidak dipilih —</SelectItem>
                    {QURAN_SURAH_LIST.map(s => <SelectItem key={s.number} value={String(s.number)}>{s.number}. {s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Surah Akhir</label>
                <Select value={String(tugasForm.surah_to || 'none')} onValueChange={v => setTugasForm(p => ({ ...p, surah_to: v !== 'none' ? Number(v) : undefined }))}>
                  <SelectTrigger className="h-9 rounded-xl text-xs"><SelectValue placeholder="Pilih surah" /></SelectTrigger>
                  <SelectContent className="max-h-48">
                    <SelectItem value="none">— Tidak dipilih —</SelectItem>
                    {QURAN_SURAH_LIST.map(s => <SelectItem key={s.number} value={String(s.number)}>{s.number}. {s.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <input type="checkbox" id="tugasAktif" checked={tugasForm.aktif === 1} onChange={e => setTugasForm(p => ({ ...p, aktif: e.target.checked ? 1 : 0 }))} className="w-4 h-4 rounded border-slate-300 text-indigo-600" />
              <label htmlFor="tugasAktif" className="text-sm text-slate-700 dark:text-slate-300">Aktif (tampil di pesan WA)</label>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsTugasDialogOpen(false)} className="rounded-xl">Batal</Button>
            <Button onClick={handleSaveTugas} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG: Dokumen Persyaratan ─── */}
      <Dialog open={isDokDialogOpen} onOpenChange={setIsDokDialogOpen}>
        <DialogContent className="max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-indigo-600" />
              {editingDokId ? 'Edit Dokumen' : 'Tambah Dokumen Persyaratan'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Lembaga *</label>
              <Select value={dokForm.lembaga} onValueChange={v => setDokForm(p => ({ ...p, lembaga: v }))}>
                <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue /></SelectTrigger>
                <SelectContent>{LEMBAGA_LIST.map(l => <SelectItem key={l} value={l}>{l}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Nama Dokumen *</label>
              <Input placeholder="e.g. Fotokopi KK & Akte Lahir" value={dokForm.nama_dokumen || ''} onChange={e => setDokForm(p => ({ ...p, nama_dokumen: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Keterangan (opsional)</label>
              <Input placeholder="e.g. 2 lembar masing-masing" value={dokForm.keterangan || ''} onChange={e => setDokForm(p => ({ ...p, keterangan: e.target.value }))} className="h-9 rounded-xl" />
            </div>
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={dokForm.wajib === 1} onChange={e => setDokForm(p => ({ ...p, wajib: e.target.checked ? 1 : 0 }))} className="w-4 h-4 rounded border-slate-300 text-rose-600" />
                <span className="text-sm text-slate-700 dark:text-slate-300">Wajib</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={dokForm.aktif === 1} onChange={e => setDokForm(p => ({ ...p, aktif: e.target.checked ? 1 : 0 }))} className="w-4 h-4 rounded border-slate-300 text-indigo-600" />
                <span className="text-sm text-slate-700 dark:text-slate-300">Aktif</span>
              </label>
            </div>
          </div>
          <DialogFooter className="gap-2">
            <Button variant="outline" onClick={() => setIsDokDialogOpen(false)} className="rounded-xl">Batal</Button>
            <Button onClick={handleSaveDok} className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl">Simpan</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* ─── DIALOG: Preview WA ─── */}
      <Dialog open={!!waPreviewStudent} onOpenChange={open => { if (!open) setWaPreviewStudent(null); }}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-green-700">
              <MessageSquare className="w-5 h-5" /> Preview Pesan WA
            </DialogTitle>
          </DialogHeader>
          {waPreviewStudent && (
            <div className="space-y-3">
              <div className="bg-slate-50 dark:bg-slate-900 rounded-xl p-3 border border-slate-200 dark:border-slate-700">
                <div className="text-xs font-bold text-slate-500 mb-1">Penerima:</div>
                <div className="text-sm font-semibold">{waPreviewStudent.data?.namaOrangTua || 'Ortu/Wali'}</div>
                <div className="text-xs text-slate-400">{waPreviewStudent.data?.kontakOrtu || '-'}</div>
              </div>
              <div className="bg-green-50 dark:bg-green-950/30 rounded-xl p-3 border border-green-200 dark:border-green-800 max-h-64 overflow-y-auto">
                <pre className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap font-sans">{waPreviewMsg}</pre>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1 rounded-xl text-xs"
                  onClick={() => { navigator.clipboard.writeText(waPreviewMsg); toast({ title: 'Pesan disalin ke clipboard', variant: 'success' }); }}
                >
                  <Copy className="w-3.5 h-3.5 mr-1" /> Salin Pesan
                </Button>
                {!readOnly && (() => {
                  // buildWaLink mengembalikan null bila nomor ortu tidak bisa dipakai.
                  const waLink = buildWaLink(waPreviewStudent.data?.kontakOrtu, waPreviewMsg);
                  return waLink ? (
                    <a
                      href={waLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1"
                      onClick={() => { setTimeout(() => handleMarkWaSent(waPreviewStudent.id), 500); }}
                    >
                      <Button className="w-full bg-green-600 hover:bg-green-700 text-white rounded-xl text-xs">
                        <Send className="w-3.5 h-3.5 mr-1" /> Kirim via WA
                      </Button>
                    </a>
                  ) : (
                    <Button disabled className="flex-1 rounded-xl text-xs" title="Perbaiki nomor kontak ortu/wali pada data pendaftar">
                      <Send className="w-3.5 h-3.5 mr-1" /> Nomor ortu tidak valid
                    </Button>
                  );
                })()}
              </div>
              {readOnly && (
                <p className="text-[10px] text-slate-500 bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg p-2">
                  Mode baca-saja: draf pesan dapat disalin, tetapi pengiriman dan penandaan status WA tidak tersedia untuk role ini.
                </p>
              )}
              {!readOnly && (
                <p className="text-[10px] text-slate-400 text-center">
                  Klik "Kirim via WA" → WA akan terbuka dengan pesan siap kirim → Status otomatis ditandai terkirim
                </p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>

      {/* ─── SUB-TAB: BIAYA PENDIDIKAN ─── */}
      {(subTab as any) === 'biaya' && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-amber-600" /> Manajemen Biaya Pendidikan
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">Perubahan langsung tampil di tab Biaya Pendidikan untuk semua user</p>
            </div>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={fetchBiaya} disabled={biayaLoading} className="h-8 text-xs gap-1">
                <RefreshCw className={`w-3.5 h-3.5 ${biayaLoading ? 'animate-spin' : ''}`} /> Refresh
              </Button>
              {!readOnly && (
                <Button size="sm" onClick={() => {
                  setBiayaForm({ kategori: biayaKategoriOrder[0] || '', no: '', label: '', biaya: 0, satuan: null, is_highlight: 0, is_sub: 0, urutan: 0, aktif: 1 });
                  setEditingBiayaId(null);
                  setIsBiayaDialogOpen(true);
                }} className="bg-amber-600 hover:bg-amber-700 text-white h-8 px-3 text-xs gap-1">
                  <Plus className="w-3.5 h-3.5" /> + Tambah Kategori / Item Baru
                </Button>
              )}
            </div>
          </div>

          {biayaLoading ? (
            <div className="text-center py-8 text-slate-400 text-sm">Memuat data biaya...</div>
          ) : biayaList.length === 0 ? (
            <div className="text-center py-8 text-slate-400 text-sm italic">Belum ada data biaya</div>
          ) : (
            <div className="space-y-3">
              {biayaKategoriOrder.map(kat => (
                <div key={kat} className="border border-slate-100 dark:border-slate-700 rounded-xl overflow-hidden">
                  {/* Header kategori */}
                  <div className="flex items-center justify-between px-3 py-2 bg-amber-50 dark:bg-amber-950/20 border-b border-amber-100 dark:border-amber-900/40">
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" />
                      <span className="text-xs font-black text-amber-800 dark:text-amber-400 truncate">{kat}</span>
                      <Badge className="text-[9px] bg-amber-100 text-amber-700 border-amber-200 shrink-0">
                        {(biayaGrouped[kat] || []).length} item
                      </Badge>
                    </div>
                    {/* Tombol tambah item di kategori ini */}
                    {!readOnly && (
                      <button
                        onClick={() => {
                          setBiayaForm({
                            kategori: kat,
                            no: String((biayaGrouped[kat] || []).length + 1),
                            label: '', biaya: 0, satuan: null,
                            is_highlight: 0, is_sub: 0,
                            urutan: ((biayaGrouped[kat] || []).at(-1)?.urutan ?? 0) + 10,
                            aktif: 1,
                          });
                          setEditingBiayaId(null);
                          setIsBiayaDialogOpen(true);
                        }}
                        className="flex items-center gap-1 text-[10px] font-bold text-amber-700 hover:text-amber-900 hover:bg-amber-100 dark:hover:bg-amber-900/30 px-2 py-1 rounded-lg transition-colors shrink-0"
                      >
                        <Plus className="w-3 h-3" /> Tambah item
                      </button>
                    )}
                  </div>

                  {/* Baris item */}
                  <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
                    {(biayaGrouped[kat] || []).map(item => (
                      <div
                        key={item.id}
                        className={`flex items-center gap-2 px-3 py-2.5 transition-colors ${
                          item.aktif === 0
                            ? 'opacity-40 bg-slate-50/50 dark:bg-slate-900/30'
                            : item.is_highlight
                            ? 'bg-amber-50/60 dark:bg-amber-950/10'
                            : 'bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700/30'
                        }`}
                      >
                        {/* No */}
                        {item.no && (
                          <span className="text-[10px] font-bold text-slate-300 w-4 text-center shrink-0">{item.no}</span>
                        )}

                        {/* Label + nominal */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={`text-xs ${item.is_sub ? 'pl-3 italic' : ''} ${item.is_highlight ? 'font-bold text-amber-700 dark:text-amber-400' : 'font-medium text-slate-700 dark:text-slate-300'}`}>
                              {item.label}
                            </span>
                            {item.is_highlight === 1 && (
                              <Badge className="text-[8px] px-1.5 h-3.5 bg-amber-100 text-amber-700 border-amber-200">angsuran</Badge>
                            )}
                            {item.aktif === 0 && (
                              <Badge variant="outline" className="text-[8px] px-1.5 h-3.5 border-slate-200 text-slate-400">nonaktif</Badge>
                            )}
                          </div>
                          <div className="text-[11px] font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                            Rp {item.biaya.toLocaleString('id-ID')},-
                            {item.satuan && <span className="text-[10px] text-slate-400 font-normal ml-0.5">{item.satuan}</span>}
                          </div>
                        </div>

                        {/* Actions */}
                        {!readOnly && (
                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={() => handleToggleAktifBiaya(item)}
                              title={item.aktif ? 'Sembunyikan dari tampilan' : 'Tampilkan kembali'}
                              className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-300 hover:text-slate-500 transition-colors"
                            >
                              {item.aktif ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => openEditBiaya(item)}
                              title="Edit item ini"
                              className="p-1.5 rounded-lg hover:bg-amber-50 dark:hover:bg-amber-900/30 text-amber-500 hover:text-amber-700 transition-colors"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => handleDeleteBiaya(item.id)}
                              title="Hapus item ini"
                              className="p-1.5 rounded-lg hover:bg-rose-50 dark:hover:bg-rose-900/20 text-slate-300 hover:text-rose-600 transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Tips */}
          {!readOnly && (
            <div className="flex items-start gap-2 text-[11px] text-slate-400 bg-slate-50 dark:bg-slate-900/40 rounded-xl p-3 border border-slate-100 dark:border-slate-700">
              <AlertCircle className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
              <span>
                Klik <strong className="text-amber-600">+ Tambah item</strong> di header kategori untuk menambah baris baru di kategori tersebut.
                Gunakan <strong>Tambah Kategori / Item Baru</strong> di atas untuk kategori yang belum ada.
                Ikon <Eye className="w-3 h-3 inline" /> = sembunyikan tanpa hapus data.
              </span>
            </div>
          )}
        </div>
      )}

      {/* ─── DIALOG: Form Biaya ─── */}
      <Dialog open={isBiayaDialogOpen} onOpenChange={setIsBiayaDialogOpen}>
        <DialogContent className="max-w-lg rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-amber-600" />
              {editingBiayaId ? 'Edit Item Biaya' : 'Tambah Item Biaya'}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Kategori *</label>
              <Select value={biayaForm.kategori || ''} onValueChange={v => setBiayaForm(p => ({ ...p, kategori: v }))}>
                <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue placeholder="Pilih kategori" /></SelectTrigger>
                <SelectContent>
                  {KATEGORI_OPTIONS.map(k => <SelectItem key={k} value={k}>{k}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input
                className="mt-1.5 h-8 text-xs rounded-lg"
                placeholder="Atau ketik kategori baru..."
                value={biayaForm.kategori || ''}
                onChange={e => setBiayaForm(p => ({ ...p, kategori: e.target.value }))}
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Nama / Rincian Biaya *</label>
              <Input value={biayaForm.label || ''} onChange={e => setBiayaForm(p => ({ ...p, label: e.target.value }))} className="h-9 rounded-xl" placeholder="contoh: SPP siswa/i TK" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">No (tampilan)</label>
                <Input value={biayaForm.no || ''} onChange={e => setBiayaForm(p => ({ ...p, no: e.target.value }))} className="h-9 rounded-xl" placeholder="1, 2, ↳" />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">Satuan</label>
                <Select value={biayaForm.satuan || 'none'} onValueChange={v => setBiayaForm(p => ({ ...p, satuan: v === 'none' ? null : v }))}>
                  <SelectTrigger className="h-9 rounded-xl text-sm"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">– Tidak ada –</SelectItem>
                    <SelectItem value="/bln">/bln</SelectItem>
                    <SelectItem value="/smt">/smt</SelectItem>
                    <SelectItem value="/thn">/thn</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Nominal Biaya (Rp) *</label>
              <Input
                type="number" min={0} step={50000}
                value={biayaForm.biaya ?? 0}
                onChange={e => setBiayaForm(p => ({ ...p, biaya: Number(e.target.value) }))}
                className="h-9 rounded-xl font-mono"
              />
              {(biayaForm.biaya ?? 0) > 0 && (
                <p className="text-xs text-amber-700 mt-1 font-semibold">
                  = Rp {(biayaForm.biaya ?? 0).toLocaleString('id-ID')},-
                </p>
              )}
            </div>
            {/* Keterangan */}
            <div>
              <label className="text-xs font-bold text-slate-500 mb-1 block">Keterangan</label>
              <Input
                value={biayaForm.keterangan || ''}
                onChange={e => setBiayaForm(p => ({ ...p, keterangan: e.target.value }))}
                className="h-9 rounded-xl text-xs"
                placeholder="contoh: Satu kali di awal masuk, Per bulan, dll."
              />
            </div>
            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input type="checkbox" checked={biayaForm.is_highlight === 1}
                  onChange={e => setBiayaForm(p => ({ ...p, is_highlight: e.target.checked ? 1 : 0 }))}
                  className="w-4 h-4 rounded accent-amber-500"
                />
                Sorot (angsuran)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input type="checkbox" checked={biayaForm.is_sub === 1}
                  onChange={e => setBiayaForm(p => ({ ...p, is_sub: e.target.checked ? 1 : 0 }))}
                  className="w-4 h-4 rounded accent-slate-500"
                />
                Sub-item (indent)
              </label>
              <label className="flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                <input type="checkbox" checked={biayaForm.aktif === 1}
                  onChange={e => setBiayaForm(p => ({ ...p, aktif: e.target.checked ? 1 : 0 }))}
                  className="w-4 h-4 rounded accent-emerald-500"
                />
                Tampilkan
              </label>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setIsBiayaDialogOpen(false)}>Batal</Button>
            <Button onClick={handleSaveBiaya} disabled={savingBiaya} className="bg-amber-600 hover:bg-amber-700 text-white">
              {savingBiaya ? 'Menyimpan...' : 'Simpan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

    </div>
  );
}
