import React, { useState, useEffect } from 'react';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogFooter 
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { 
  fetchSpmbTestConfig, 
  saveSpmbRubrikConfig, 
  saveSpmbMathQuestions, 
  saveSpmbHafalanQuestions, 
  resetSpmbConfigToDefault,
  pindahIndex,
  gabungRubrik,
  gabungMath,
  gabungHafalan,
  saringRubrik,
  saringMath,
  saringHafalan,
  kunciSalin,
  kunciKriteria,
  kunciSoalMath,
  kunciPaketHafalan,
  HAFALAN_MAX_RUJUKAN,
  LembagaRubrikConfig,
  RubrikItem,
  SpmbMathQuestion,
  SpmbHafalanQuestion
} from '@/services/spmbTestConfigService';
import { generateSpmbMathQuestionsAI } from '@/services/spmbMathAiGenerator';
import { TKTA } from '@/lib/spmbLembaga';
import { downloadSpmbHafalanExamPdf } from '@/utils/spmbHafalanExamPdf';
import { downloadSpmbRubrikExamPdf, type ModeRubrikPdf } from '@/utils/spmbRubrikExamPdf';
import { downloadSpmbMathExamPdf } from '@/utils/spmbMathExamPdf';
import { QURAN_SURAH_LIST } from '@/utils/quranData';
import { 
  BookOpen, 
  Calculator, 
  Sparkles,
  Download, 
  Plus, 
  Trash2, 
  Copy, 
  Save, 
  RotateCcw, 
  ChevronDown, 
  ChevronUp, 
  Check, 
  FileText,
  Sliders,
  AlertCircle,
  HelpCircle,
  MessageSquare
} from 'lucide-react';

/** 'tambah' = hanya item yang belum ada di tujuan yang dipasang; 'ganti' = menimpa seluruh daftar. */
type ModeSalin = 'tambah' | 'ganti';

interface SpmbTestConfigModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultLembaga?: string;
  onConfigUpdated?: () => void;
}

/** Kendung naik/turun — urutan array di layar inilah yang jadi `order_no` saat disimpan. */
function TombolPindahPosisi({ idx, total, onMove }: {
  idx: number;
  total: number;
  onMove: (delta: -1 | 1) => void;
}) {
  const palingAtas = idx === 0;
  const palingBawah = idx === total - 1;
  const gaya = 'flex h-[15px] w-6 items-center justify-center rounded-md border bg-white dark:bg-card text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-white';
  return (
    <div className="flex flex-shrink-0 flex-col gap-0.5">
      <button
        type="button"
        onClick={() => onMove(-1)}
        disabled={palingAtas}
        title={palingAtas ? 'Sudah di posisi paling atas' : `Naikkan ke posisi ${idx}`}
        aria-label={`Naikkan ke posisi ${idx}`}
        className={gaya}
      >
        <ChevronUp className="w-3 h-3" />
      </button>
      <button
        type="button"
        onClick={() => onMove(1)}
        disabled={palingBawah}
        title={palingBawah ? 'Sudah di posisi paling bawah' : `Turunkan ke posisi ${idx + 2}`}
        aria-label={`Turunkan ke posisi ${idx + 2}`}
        className={gaya}
      >
        <ChevronDown className="w-3 h-3" />
      </button>
    </div>
  );
}

export default function SpmbTestConfigModal({
  isOpen,
  onClose,
  defaultLembaga = 'SMPITA',
  onConfigUpdated
}: SpmbTestConfigModalProps) {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [activeTab, setActiveTab] = useState<'rubrik' | 'matematika' | 'hafalan'>('rubrik');
  const [selectedLembaga, setSelectedLembaga] = useState<string>(defaultLembaga);
  const [rubrikCategory, setRubrikCategory] = useState<'anak' | 'ortu'>('anak');
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [aiGenerating, setAiGenerating] = useState<boolean>(false);

  // States
  const [rubrikConfig, setRubrikConfig] = useState<Record<string, LembagaRubrikConfig>>({});
  const [mathQuestions, setMathQuestions] = useState<Record<string, SpmbMathQuestion[]>>({});
  const [hafalanQuestions, setHafalanQuestions] = useState<Record<string, SpmbHafalanQuestion[]>>({});
  const [expandedItemIds, setExpandedItemIds] = useState<Set<string>>(new Set());

  // Panel "salin antar lembaga": sumber + butir yang dicentang
  const [salinBuka, setSalinBuka] = useState<boolean>(false);
  const [salinSumber, setSalinSumber] = useState<string>('SMPITA');
  const [salinMode, setSalinMode] = useState<ModeSalin>('tambah');
  // butir yang dicentang untuk disalin (kunci dari kunciSalin.*), + grup yang dibuka
  const [salinTerpilih, setSalinTerpilih] = useState<Set<string>>(new Set());
  const [salinGrup, setSalinGrup] = useState<'rubrik' | 'math' | 'hafalan' | null>(null);
  const [menyalin, setMenyalin] = useState<boolean>(false);

  // AI generator options
  const [aiDifficulty, setAiDifficulty] = useState<'Standar' | 'Sedang' | 'Tinggi'>('Standar');
  const [aiTopics, setAiTopics] = useState<string>('');

  useEffect(() => {
    if (isOpen) {
      // Ikuti filter lembaga di halaman SPMB — termasuk TK, yang tidak lagi
      // menumpang rubrik SDITA.
      setSelectedLembaga(defaultLembaga);
      setActiveTab('rubrik');
      loadAllConfig();
    }
  }, [isOpen]);

  const loadAllConfig = async () => {
    setLoading(true);
    try {
      const config = await fetchSpmbTestConfig();
      setRubrikConfig(config.rubrik);
      setMathQuestions(config.mathQuestions);
      setHafalanQuestions(config.hafalanQuestions);
    } catch (err) {
      toast({
        title: 'Gagal Memuat Konfigurasi',
        description: 'Menggunakan konfigurasi standar SPMB.',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
  };

  const toggleExpandItem = (id: string) => {
    setExpandedItemIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  // ─── RUBRIK MANAGEMENT ───
  // TK hanya dinilai wawancara: tidak ada tab matematika/hafalan dan tidak ada
  // penulisan baris soal untuk lembaga ini.
  const tanpaTesTulis = selectedLembaga === TKTA;
  const currentLembagaRubrik = rubrikConfig[selectedLembaga] || { anak: [], ortu: [] };
  const currentItems = currentLembagaRubrik[rubrikCategory] || [];

  const handleUpdateItemName = (id: string, newName: string) => {
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      const list = [...(lembagaObj[rubrikCategory] || [])];
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], name: newName };
        lembagaObj[rubrikCategory] = list;
      }
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleUpdateItemPoint = (id: string, point: 1 | 2 | 3 | 4 | 5, text: string) => {
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      const list = [...(lembagaObj[rubrikCategory] || [])];
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        list[idx] = {
          ...list[idx],
          criteria: {
            ...(list[idx].criteria || {}),
            [point]: text
          }
        };
        lembagaObj[rubrikCategory] = list;
      }
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleUpdateItemPanduan = (id: string, panduan: string) => {
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      const list = [...(lembagaObj[rubrikCategory] || [])];
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], panduan };
        lembagaObj[rubrikCategory] = list;
      }
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleToggleItemActive = (id: string) => {
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      const list = [...(lembagaObj[rubrikCategory] || [])];
      const idx = list.findIndex(item => item.id === id);
      if (idx !== -1) {
        list[idx] = { ...list[idx], active: !list[idx].active };
        lembagaObj[rubrikCategory] = list;
      }
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleMoveItem = (id: string, delta: -1 | 1) => {
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      const list = [...(lembagaObj[rubrikCategory] || [])];
      const idx = list.findIndex(item => item.id === id);
      const tujuan = idx + delta;
      if (idx === -1 || tujuan < 0 || tujuan >= list.length) return prev;
      lembagaObj[rubrikCategory] = pindahIndex(list, idx, tujuan).map((item, i) => ({ ...item, order: i + 1 }));
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleAddItem = () => {
    const newItemId = `${rubrikCategory}_${Date.now()}`;
    const newItem: RubrikItem = {
      id: newItemId,
      name: `Kriteria Baru ${currentItems.length + 1}`,
      category: rubrikCategory,
      active: true,
      order: currentItems.length + 1,
      panduan: '',
      criteria: {
        1: 'Sangat kurang / belum mampu menunjukkan indikator yang diharapkan.',
        2: 'Kurang / perlu banyak arahan dan bimbingan.',
        3: 'Cukup / memenuhi standar dasar.',
        4: 'Baik / konsisten dan memahami dengan baik.',
        5: 'Sangat baik / istiqomah, mandiri, dan melebihi standar minimal.'
      }
    };

    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      lembagaObj[rubrikCategory] = [...(lembagaObj[rubrikCategory] || []), newItem];
      return { ...prev, [selectedLembaga]: lembagaObj };
    });

    toggleExpandItem(newItemId);
  };

  const handleDeleteItem = async (id: string) => {
    const okHapus = await confirm({
      title: 'Hapus kriteria ini?',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!okHapus) return;
    setRubrikConfig(prev => {
      const lembagaObj = { ...(prev[selectedLembaga] || { anak: [], ortu: [] }) };
      lembagaObj[rubrikCategory] = (lembagaObj[rubrikCategory] || []).filter(i => i.id !== id);
      return { ...prev, [selectedLembaga]: lembagaObj };
    });
  };

  const handleSaveRubrik = async () => {
    setSaving(true);
    try {
      await saveSpmbRubrikConfig(selectedLembaga, currentLembagaRubrik);
      toast({
        title: 'Rubrik Berhasil Disimpan',
        description: `Kriteria & rubrik ${selectedLembaga} tersinkron ke database.`,
      });
      onConfigUpdated?.();
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan Rubrik',
        description: err?.message ? String(err.message) : 'Periksa koneksi internet Anda.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleUnduhRubrikPDF = async (mode: ModeRubrikPdf) => {
    try {
      const filename = await downloadSpmbRubrikExamPdf(selectedLembaga, currentLembagaRubrik, mode);
      toast({ title: 'PDF rubrik tersimpan', description: filename });
    } catch (err: any) {
      toast({
        title: 'Gagal membuat PDF rubrik',
        description: err?.message ? String(err.message) : 'Periksa kriteria rubrik lembaga ini.',
        variant: 'destructive',
      });
    }
  };

  const handleResetRubrik = async () => {
    const okReset = await confirm({
      title: `Reset kriteria & rubrik ${selectedLembaga}?`,
      description: 'Seluruh kriteria dan rubrik akan dikembalikan ke standar default.',
      confirmLabel: 'Reset',
      tone: 'danger',
    });
    if (!okReset) return;
    setSaving(true);
    try {
      await resetSpmbConfigToDefault(selectedLembaga);
      await loadAllConfig();
      toast({
        title: 'Berhasil Reset ke Standar Default',
        description: `Konfigurasi ${selectedLembaga} telah dipulihkan.`,
      });
      onConfigUpdated?.();
    } catch (err: any) {
      toast({
        title: 'Gagal Reset',
        description: err?.message ? String(err.message) : 'Periksa koneksi internet Anda.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── MATH QUESTIONS MANAGEMENT ───
  const currentMathList = mathQuestions[selectedLembaga] || [];

  const handleGenerateMathAI = async () => {
    setAiGenerating(true);
    try {
      const generated = await generateSpmbMathQuestionsAI({
        lembaga: selectedLembaga,
        count: 5,
        difficulty: aiDifficulty,
        topics: aiTopics
      });
      setMathQuestions(prev => ({
        ...prev,
        [selectedLembaga]: generated
      }));
      toast({
        title: 'Soal Matematika Berhasil Dibuat AI',
        description: `5 butir soal matematika ${selectedLembaga} siap ditinjau dan dicetak.`,
      });
    } catch (err) {
      toast({
        title: 'Gagal Membuat Soal dengan AI',
        description: 'Terjadi kendala jaringan ke AI provider.',
        variant: 'destructive',
      });
    } finally {
      setAiGenerating(false);
    }
  };

  const handleUpdateMathQuestion = (index: number, field: keyof SpmbMathQuestion, value: any) => {
    setMathQuestions(prev => {
      const list = [...(prev[selectedLembaga] || [])];
      list[index] = { ...list[index], [field]: value };
      return { ...prev, [selectedLembaga]: list };
    });
  };

  const handleUpdateMathOption = (index: number, letter: 'A' | 'B' | 'C' | 'D', value: string) => {
    setMathQuestions(prev => {
      const list = [...(prev[selectedLembaga] || [])];
      list[index] = {
        ...list[index],
        pilihan: {
          ...list[index].pilihan,
          [letter]: value
        }
      };
      return { ...prev, [selectedLembaga]: list };
    });
  };

  const handleAddMathQuestion = () => {
    const newNo = currentMathList.length + 1;
    const newQ: SpmbMathQuestion = {
      id: `m_${Date.now()}_${newNo}`,
      no: newNo,
      soal: 'Pertanyaan baru...',
      pilihan: { A: '', B: '', C: '', D: '' },
      kunci: 'A',
      pembahasan: 'Langkah penyelesaian...',
      bagian: 'B'
    };
    setMathQuestions(prev => ({
      ...prev,
      [selectedLembaga]: [...(prev[selectedLembaga] || []), newQ]
    }));
  };

  const handleMoveMathQuestion = (index: number, delta: -1 | 1) => {
    setMathQuestions(prev => {
      const list = [...(prev[selectedLembaga] || [])];
      const tujuan = index + delta;
      if (tujuan < 0 || tujuan >= list.length) return prev;
      const diurutkan = pindahIndex(list, index, tujuan).map((q, i) => ({ ...q, no: i + 1 }));
      return { ...prev, [selectedLembaga]: diurutkan };
    });
  };

  const handleDeleteMathQuestion = (index: number) => {
    setMathQuestions(prev => {
      const list = (prev[selectedLembaga] || []).filter((_, i) => i !== index);
      return { ...prev, [selectedLembaga]: list };
    });
  };

  const handleUnduhMathPDF = async (mode: 'peserta' | 'penguji') => {
    try {
      const filename = await downloadSpmbMathExamPdf(selectedLembaga, currentMathList, mode);
      toast({ title: 'PDF soal tersimpan', description: filename });
    } catch (err: any) {
      toast({
        title: 'Gagal membuat PDF soal',
        description: err?.message ? String(err.message) : 'Periksa bank soal matematika lembaga ini.',
        variant: 'destructive',
      });
    }
  };

  const handleSaveMath = async () => {
    setSaving(true);
    try {
      await saveSpmbMathQuestions(selectedLembaga, currentMathList);
      toast({
        title: 'Soal Matematika Disimpan',
        description: `Bank soal tes matematika ${selectedLembaga} tersimpan.`,
      });
      onConfigUpdated?.();
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan Soal Matematika',
        description: err?.message ? String(err.message) : 'Periksa koneksi internet Anda.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── HAFALAN QUESTIONS MANAGEMENT ───
  const currentHafalanList = hafalanQuestions[selectedLembaga] || [];

  const handleUnduhHafalanPDF = async () => {
    try {
      const filename = await downloadSpmbHafalanExamPdf(selectedLembaga, currentHafalanList);
      toast({ title: 'PDF lembar hafalan tersimpan', description: filename });
    } catch (err: any) {
      toast({
        title: 'Gagal membuat PDF lembar hafalan',
        description: err?.message ? String(err.message) : 'Periksa bank soal hafalan lembaga ini.',
        variant: 'destructive',
      });
    }
  };

  const handleUpdateHafalan = (index: number, field: keyof SpmbHafalanQuestion, value: any) => {
    setHafalanQuestions(prev => {
      const list = [...(prev[selectedLembaga] || [])];
      list[index] = { ...list[index], [field]: value };

      // If surahNumber changes, auto-update surahName
      if (field === 'surahNumber') {
        const surah = QURAN_SURAH_LIST.find(s => s.number === Number(value));
        if (surah) {
          list[index].surahName = surah.name;
        }
      }

      return { ...prev, [selectedLembaga]: list };
    });
  };

  const handleAddHafalan = () => {
    const newH: SpmbHafalanQuestion = {
      id: `h_${Date.now()}`,
      paketName: `Paket ${String.fromCharCode(65 + currentHafalanList.length)}`,
      surahNumber: 78,
      surahName: "An-Naba'",
      halaman: 582,
      ayatMulai: 1,
      ayatAkhir: 15,
      // Paket baru bisa jadi paket #1 lewat tombol urutan, jadi batas barisnya ikut
      // rujukan SPMB lembaga ini (SMP/SMA 10, MTA 15), bukan selalu 15.
      targetBaris: HAFALAN_MAX_RUJUKAN[selectedLembaga] ?? 15,
      catatanPenguji: 'Simak kelancaran makharijul huruf, tajwid, dan waqaf.',
      urutan: currentHafalanList.length + 1,
    };
    setHafalanQuestions(prev => ({
      ...prev,
      [selectedLembaga]: [...(prev[selectedLembaga] || []), newH]
    }));
  };

  const handleMoveHafalan = (index: number, delta: -1 | 1) => {
    setHafalanQuestions(prev => {
      const list = [...(prev[selectedLembaga] || [])];
      const tujuan = index + delta;
      if (tujuan < 0 || tujuan >= list.length) return prev;
      const diurutkan = pindahIndex(list, index, tujuan).map((h, i) => ({ ...h, urutan: i + 1 }));
      return { ...prev, [selectedLembaga]: diurutkan };
    });
  };

  const handleDeleteHafalan = (index: number) => {
    setHafalanQuestions(prev => {
      const list = (prev[selectedLembaga] || []).filter((_, i) => i !== index);
      return { ...prev, [selectedLembaga]: list };
    });
  };

  const handleSaveHafalan = async () => {
    setSaving(true);
    try {
      await saveSpmbHafalanQuestions(selectedLembaga, currentHafalanList);
      toast({
        title: 'Soal Hafalan Disimpan',
        description: `Paket tes hafalan ${selectedLembaga} tersimpan ke database.`,
      });
      onConfigUpdated?.();
    } catch (err: any) {
      toast({
        title: 'Gagal Menyimpan Soal Hafalan',
        description: err?.message ? String(err.message) : 'Periksa koneksi internet Anda.',
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // ─── SALIN KONFIGURASI ANTAR LEMBAGA ───
  const DAFTAR_LEMBAGA = [TKTA, 'SDITA', 'SMPITA', 'SMAITA', 'MTA'];

  const jumlahBagian = (lembaga: string) => ({
    rubrik: (rubrikConfig[lembaga]?.anak?.length || 0) + (rubrikConfig[lembaga]?.ortu?.length || 0),
    math: mathQuestions[lembaga]?.length || 0,
    hafalan: hafalanQuestions[lembaga]?.length || 0,
  });

  /** Kunci centangan memuat id butir milik lembaga sumber, jadi ganti sumber =
   *  mulai lagi dari kosong; kalau tidak, butir tak terlihat bisa ikut tersalin. */
  const pilihSalinSumber = (sumber: string) => {
    setSalinSumber(sumber);
    setSalinTerpilih(new Set());
    setSalinGrup(null);
  };

  /** Isi lembaga tujuan setelah menyalin. Dipakai tombol Salin DAN pratinjau di panel,
   *  jadi angka yang dilihat user sama persis dengan angka yang ditulis. */
  const susunSalinan = (mode: ModeSalin) => {
    // hanya butir yang dicentang user yang ikut; sisanya tidak pernah disentuh
    const rSumber = saringRubrik(rubrikConfig[salinSumber] || { anak: [], ortu: [] }, salinTerpilih);
    const mSumber = saringMath(mathQuestions[salinSumber] || [], salinTerpilih);
    const hSumber = saringHafalan(hafalanQuestions[salinSumber] || [], salinTerpilih);
    const rTujuan = rubrikConfig[selectedLembaga] || { anak: [], ortu: [] };
    const mTujuan = mathQuestions[selectedLembaga] || [];
    const hTujuan = hafalanQuestions[selectedLembaga] || [];

    if (mode === 'ganti') {
      // Salinan utuh. id rubrik & math sah dipakai dua lembaga (kunci mereka
      // id + lembaga); hanya id hafalan yang wajib berganti karena kuncinya id saja.
      return {
        rubrik: {
          config: {
            anak: rSumber.anak.map(item => ({ ...item, category: 'anak' as const })),
            ortu: rSumber.ortu.map(item => ({ ...item, category: 'ortu' as const })),
          },
          baru: rSumber.anak.length + rSumber.ortu.length,
          dilewati: 0,
        },
        math: { items: mSumber.map(q => ({ ...q })), baru: mSumber.length, dilewati: 0 },
        hafalan: {
          items: hSumber.map((h, i) => ({ ...h, id: `hafalan_${selectedLembaga.toLowerCase()}_${i + 1}` })),
          baru: hSumber.length,
          dilewati: 0,
        },
      };
    }

    return {
      rubrik: gabungRubrik(rSumber, rTujuan),
      math: gabungMath(mSumber, mTujuan),
      hafalan: gabungHafalan(hSumber, hTujuan, selectedLembaga),
    };
  };

  const handleSalinDariLembaga = async () => {
    if (salinSumber === selectedLembaga) {
      toast({ title: 'Pilih lembaga sumber yang berbeda', variant: 'destructive' });
      return;
    }
    const target = selectedLembaga;
    const hasil = susunSalinan(salinMode);
    const lama = jumlahBagian(target);
    // Bagian yang tidak menyisakan item baru tidak dikirim: PUT bulk-replace menolak
    // daftar kosong, dan mengirim ulang daftar lama hanya menulis apa yang sudah ada.
    const ambil = (key: 'rubrik' | 'math' | 'hafalan') => !tanpaTesTulis && hasil[key].baru > 0;
    const bagianTerpilih = [
      ambil('rubrik') && `${hasil.rubrik.baru} kriteria rubrik`,
      ambil('math') && `${hasil.math.baru} soal matematika`,
      ambil('hafalan') && `${hasil.hafalan.baru} paket hafalan`,
    ].filter(Boolean) as string[];

    if (salinTerpilih.size === 0) {
      toast({ title: 'Centang dulu butir yang mau diambil', description: `Klik "Ambil dari ${salinSumber}" lalu pilih soalnya satu-satu atau per kelompok.`, variant: 'destructive' });
      return;
    }

    if (bagianTerpilih.length === 0) {
      toast({
        title: 'Tidak ada yang baru untuk disalin',
        description: `Semua butir ${salinSumber} yang dicentang sudah ada di ${target}.`,
        variant: 'destructive',
      });
      return;
    }

    const dilewati = salinMode === 'tambah'
      ? hasil.rubrik.dilewati + hasil.math.dilewati + hasil.hafalan.dilewati
      : 0;
    const peringatan = salinMode === 'ganti'
      ? `Seluruh konfigurasi ${target} yang sekarang (${lama.rubrik} kriteria, ${lama.math} soal, ${lama.hafalan} paket) AKAN DIGANTI.`
      : `Konfigurasi ${target} yang sekarang (${lama.rubrik} kriteria, ${lama.math} soal, ${lama.hafalan} paket) tetap ada; item baru dipasang paling belakang.` +
        (dilewati > 0 ? ` ${dilewati} item yang sama akan DILEWATI.` : '');

    const okSalin = await confirm({
      title: `${salinMode === 'ganti' ? 'Salin' : 'Tambah'} ${bagianTerpilih.join(' + ')}?`,
      description: `Dari ${salinSumber} ke ${target}. ${peringatan}`,
      confirmLabel: 'Lanjutkan',
      tone: salinMode === 'ganti' ? 'danger' : 'primary',
    });
    if (!okSalin) return;

    setMenyalin(true);
    try {
      const simpan: Promise<void>[] = [];

      if (ambil('rubrik')) {
        const rubrikBaru = {
          anak: hasil.rubrik.config.anak.map((item, i) => ({ ...item, category: 'anak' as const, order: i + 1 })),
          ortu: hasil.rubrik.config.ortu.map((item, i) => ({ ...item, category: 'ortu' as const, order: i + 1 })),
        };
        setRubrikConfig(prev => ({ ...prev, [target]: rubrikBaru }));
        simpan.push(saveSpmbRubrikConfig(target, rubrikBaru));
      }

      if (ambil('math')) {
        // `no` = posisi array, jadi daftar gabungan dinomori ulang dari 1.
        const soalBaru = hasil.math.items.map((q, i) => ({ ...q, no: i + 1 }));
        setMathQuestions(prev => ({ ...prev, [target]: soalBaru }));
        simpan.push(saveSpmbMathQuestions(target, soalBaru));
      }

      if (ambil('hafalan')) {
        // id sudah aman: yang lama punya tujuan tidak disentuh, yang baru diberi id
        // lembaga tujuan oleh gabungHafalan / remap mode ganti.
        const paketBaru = hasil.hafalan.items.map((h, i) => ({ ...h, urutan: i + 1 }));
        setHafalanQuestions(prev => ({ ...prev, [target]: paketBaru }));
        simpan.push(saveSpmbHafalanQuestions(target, paketBaru));
      }

      await Promise.all(simpan);
      await loadAllConfig();
      setSalinBuka(false);
      onConfigUpdated?.();
      toast({
        title: salinMode === 'ganti' ? `Berhasil disalin dari ${salinSumber}` : `Berhasil menambah dari ${salinSumber}`,
        description: salinMode === 'ganti'
          ? `${bagianTerpilih.join(' • ')} kini menjadi milik ${target}.`
          : `${bagianTerpilih.join(' • ')} ditambahkan ke ${target}${dilewati > 0 ? `, ${dilewati} item dilewati karena sudah ada` : ''}.`,
      });
    } catch (err: any) {
      toast({
        title: 'Menyalin gagal',
        description: err?.message ? String(err.message) : 'Muat ulang halaman lalu periksa kembali daftar tiap lembaga.',
        variant: 'destructive',
      });
      await loadAllConfig();
    } finally {
      setMenyalin(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent 
        className="max-w-5xl max-h-[92vh] flex flex-col p-6 rounded-3xl overflow-hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onInteractOutside={(e) => e.preventDefault()}
      >
        <DialogHeader className="pb-3 border-b flex-shrink-0">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <DialogTitle className="text-xl font-extrabold flex items-center gap-2 text-foreground">
                <Sliders className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                Manajemen &amp; Editor Soal Tes SPMB
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground mt-0.5">
                Konfigurasi butir rubrik wawancara (skor 1–5), generator soal matematika AI, dan paket ujian hafalan Al-Qur'an.
              </DialogDescription>
            </div>
            
            {/* Lembaga Selector */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-muted-foreground">Lembaga:</span>
              <Select value={selectedLembaga} onValueChange={(v) => {
                setSelectedLembaga(v);
                // lembaga sumber tidak boleh sama dengan lembaga tujuan
                if (salinSumber === v) pilihSalinSumber(DAFTAR_LEMBAGA.find(l => l !== v) || 'SMPITA');
              }}>
                <SelectTrigger className="w-36 h-9 font-extrabold rounded-xl border-2">
                  <SelectValue placeholder="Pilih Lembaga" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={TKTA}>TKTA</SelectItem>
                  <SelectItem value="SDITA">SDITA</SelectItem>
                  <SelectItem value="SMPITA">SMPITA</SelectItem>
                  <SelectItem value="SMAITA">SMAITA</SelectItem>
                  <SelectItem value="MTA">MTA</SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                onClick={() => { pilihSalinSumber(selectedLembaga === 'SMPITA' ? 'SDITA' : 'SMPITA'); setSalinBuka(v => !v); }}
                className="h-9 rounded-xl text-xs font-bold text-indigo-700 dark:text-indigo-300 border-indigo-300 dark:border-indigo-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                title="Ambil kriteria, indikator, soal, dan paket dari lembaga lain — butir per butir bisa dipilih, boleh ditambah tanpa menimpa"
              >
                <Copy className="w-3.5 h-3.5 mr-1" />
                Salin dari lembaga lain
              </Button>
            </div>
          </div>

          {/* Navigation Tabs */}
          <div className="flex bg-slate-100 dark:bg-slate-900 p-1 rounded-xl gap-1 mt-3">
            <button
              onClick={() => setActiveTab('rubrik')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'rubrik' 
                  ? 'bg-white dark:bg-slate-800 text-emerald-700 dark:text-emerald-400 shadow-sm' 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              1. Rubrik Wawancara &amp; Poin 1-5
            </button>
            {!tanpaTesTulis && (<>
            <button
              onClick={() => setActiveTab('matematika')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'matematika' 
                  ? 'bg-white dark:bg-slate-800 text-blue-700 dark:text-blue-400 shadow-sm' 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <Calculator className="w-3.5 h-3.5" />
              2. Soal Matematika (AI &amp; PDF)
            </button>
            <button
              onClick={() => setActiveTab('hafalan')}
              className={`flex-1 py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                activeTab === 'hafalan' 
                  ? 'bg-white dark:bg-slate-800 text-purple-700 dark:text-purple-400 shadow-sm' 
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900'
              }`}
            >
              <BookOpen className="w-3.5 h-3.5" />
              3. Soal Hafalan (QS, Hal, Ayat)
            </button>
            </>)}
          </div>

          {/* Panel salin antar lembaga */}
          {salinBuka && (() => {
            // Angka pratinjau dihitung oleh fungsi yang sama dengan tombol di bawah,
            // jadi "n baru" yang dilihat user benar-benar jumlah yang akan ditulis.
            const pratinjau = susunSalinan(salinMode);
            const GRUP_AKTIF = (['rubrik', 'math', 'hafalan'] as const).filter(k => !tanpaTesTulis || k === 'rubrik');
            const bagianAktif = GRUP_AKTIF.filter(k => pratinjau[k].baru > 0);
            const totalBaru = bagianAktif.reduce((t, k) => t + pratinjau[k].baru, 0);
            const totalDilewati = GRUP_AKTIF.reduce((t, k) => t + pratinjau[k].dilewati, 0);

            // Penanda "sudah ada di tujuan" memakai fungsi kunci yang sama dengan
            // gabungan, jadi butir yang ditandai memang persis yang akan dilewati.
            const sudahAnak = new Set((rubrikConfig[selectedLembaga]?.anak || []).map(kunciKriteria));
            const sudahOrtu = new Set((rubrikConfig[selectedLembaga]?.ortu || []).map(kunciKriteria));
            const sudahMath = new Set((mathQuestions[selectedLembaga] || []).map(kunciSoalMath));
            const sudahHafalan = new Set((hafalanQuestions[selectedLembaga] || []).map(kunciPaketHafalan));
            const rSumber = rubrikConfig[salinSumber] || { anak: [], ortu: [] };

            type Butir = { kunci: string; judul: string; ket?: string; sudahAda: boolean };
            const GRUP_SEMUA: { key: 'rubrik' | 'math' | 'hafalan'; label: string; butir: Butir[] }[] = [
              {
                key: 'rubrik',
                label: 'Kriteria rubrik + indikator poin 1-5',
                butir: [
                  ...(rSumber.anak || []).map(i => ({
                    kunci: kunciSalin.rubrik(i), judul: i.name,
                    ket: `Anak #${i.order}${i.active ? '' : ' · sedang nonaktif'}`,
                    sudahAda: sudahAnak.has(kunciKriteria(i)),
                  })),
                  ...(rSumber.ortu || []).map(i => ({
                    kunci: kunciSalin.rubrik(i), judul: i.name,
                    ket: `Orang tua #${i.order}${i.active ? '' : ' · sedang nonaktif'}`,
                    sudahAda: sudahOrtu.has(kunciKriteria(i)),
                  })),
                ],
              },
              {
                key: 'math',
                label: 'Soal matematika',
                butir: (mathQuestions[salinSumber] || []).map(q => ({
                  kunci: kunciSalin.math(q), judul: q.soal, ket: `Soal #${q.no} · kunci ${q.kunci}`,
                  sudahAda: sudahMath.has(kunciSoalMath(q)),
                })),
              },
              {
                key: 'hafalan',
                label: 'Paket hafalan',
                butir: (hafalanQuestions[salinSumber] || []).map(h => ({
                  kunci: kunciSalin.hafalan(h), judul: h.paketName,
                  ket: `QS ${h.surahName} ${h.ayatMulai}-${h.ayatAkhir} · ${h.targetBaris} baris`,
                  sudahAda: sudahHafalan.has(kunciPaketHafalan(h)),
                })),
              },
            ];
            // TK tidak punya soal tulis: panel salin hanya menawarkan rubrik wawancara.
            const GRUP = tanpaTesTulis ? GRUP_SEMUA.filter(g => g.key === 'rubrik') : GRUP_SEMUA;

            /** Semua butir lembaga sumber — bawaan maupun hasil tambahan user,
             *  karena yang tersimpan di D1-lah yang akan diambil. */
            const butirSumber = GRUP.flatMap(g => g.butir);

            const toggleButir = (kunci: string) => setSalinTerpilih(prev => {
              const next = new Set(prev);
              if (next.has(kunci)) next.delete(kunci); else next.add(kunci);
              return next;
            });
            const toggleSemua = (daftar: Butir[]) => setSalinTerpilih(prev => {
              const next = new Set(prev);
              const keys = daftar.map(b => b.kunci);
              const semuaSudah = keys.length > 0 && keys.every(k => next.has(k));
              keys.forEach(k => { if (semuaSudah) next.delete(k); else next.add(k); });
              return next;
            });

            return (
            <div className="mt-3 p-3 rounded-2xl border-2 border-indigo-200 bg-indigo-50/60 dark:bg-indigo-950/20 space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-3">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200">Ambil dari:</span>
                  <Select value={salinSumber} onValueChange={pilihSalinSumber}>
                    <SelectTrigger className="w-32 h-8 text-xs font-extrabold rounded-xl bg-white dark:bg-card">
                      <SelectValue placeholder="Lembaga sumber" />
                    </SelectTrigger>
                    <SelectContent>
                      {DAFTAR_LEMBAGA.filter(l => l !== selectedLembaga).map(l => (
                        <SelectItem key={l} value={l}>{l}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <span className="text-[11px] text-muted-foreground">
                    → ke <span className="font-extrabold text-foreground">{selectedLembaga}</span>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="sm" variant="ghost" onClick={() => setSalinBuka(false)} className="rounded-xl text-xs font-bold">
                    Batal
                  </Button>
                  <Button
                    size="sm"
                    onClick={handleSalinDariLembaga}
                    disabled={menyalin || totalBaru === 0}
                    className={`rounded-xl text-xs font-extrabold text-white ${
                      salinMode === 'ganti' ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                    }`}
                  >
                    <Copy className="w-3.5 h-3.5 mr-1" />
                    {menyalin
                      ? 'Menyalin...'
                      : salinMode === 'ganti'
                        ? `Ganti ${selectedLembaga}`
                        : `Tambah ${totalBaru} item ke ${selectedLembaga}`}
                  </Button>
                </div>
              </div>

              <div className="flex items-center flex-wrap gap-2">
                <span className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200">Caranya:</span>
                {([
                  { key: 'tambah' as ModeSalin, label: 'Tambah yang belum ada', hint: 'aman, konfigurasi lama tetap ada' },
                  { key: 'ganti' as ModeSalin, label: 'Ganti semua', hint: 'menimpa konfigurasi tujuan' },
                ]).map(m => (
                  <button
                    key={m.key}
                    type="button"
                    onClick={() => setSalinMode(m.key)}
                    title={m.hint}
                    className={`px-2.5 py-1 rounded-xl border text-xs font-bold transition-colors ${
                      salinMode === m.key
                        ? (m.key === 'ganti' ? 'bg-rose-600 border-rose-600 text-white' : 'bg-indigo-600 border-indigo-600 text-white')
                        : 'bg-white dark:bg-card text-indigo-700 dark:text-indigo-300 border-indigo-200 dark:border-indigo-800 hover:border-indigo-400'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-indigo-900 dark:text-indigo-200">
                    Butir yang diambil dari {salinSumber}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {salinMode === 'tambah' && (
                      <button
                        type="button"
                        onClick={() => setSalinTerpilih(new Set(butirSumber.filter(b => !b.sudahAda).map(b => b.kunci)))}
                        disabled={butirSumber.every(b => b.sudahAda)}
                        className="px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-card text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:border-indigo-400 disabled:opacity-50"
                        title={`Hanya butir ${salinSumber} yang namanya belum ada di ${selectedLembaga}`}
                      >
                        Hanya yang belum ada
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setSalinTerpilih(new Set(butirSumber.map(b => b.kunci)))}
                      disabled={butirSumber.length === 0}
                      className="px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-card text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:border-indigo-400 disabled:opacity-50"
                    >
                      Pilih semua
                    </button>
                    <button
                      type="button"
                      onClick={() => setSalinTerpilih(new Set())}
                      disabled={salinTerpilih.size === 0}
                      className="px-2 py-0.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-card text-[11px] font-bold text-indigo-700 dark:text-indigo-300 hover:border-indigo-400 disabled:opacity-50"
                    >
                      Kosongkan
                    </button>
                  </div>
                </div>

                {GRUP.map(g => {
                  const total = g.butir.length;
                  const dipilih = g.butir.filter(b => salinTerpilih.has(b.kunci)).length;
                  // di mode tambah, sebagian yang dicentang bisa jadi sudah ada di tujuan
                  const dilewatiCentang = salinMode === 'tambah'
                    ? g.butir.filter(b => salinTerpilih.has(b.kunci) && b.sudahAda).length
                    : 0;
                  const buka = salinGrup === g.key;
                  return (
                    <div key={g.key} className={`rounded-xl border bg-white dark:bg-card ${total === 0 ? 'opacity-60' : 'border-indigo-200 dark:border-indigo-800'}`}>
                      <div className="flex items-center gap-2 px-2.5 py-1.5">
                        <input
                          type="checkbox"
                          className="w-3.5 h-3.5 accent-indigo-600 shrink-0"
                          disabled={total === 0}
                          checked={total > 0 && dipilih === total}
                          ref={el => { if (el) el.indeterminate = dipilih > 0 && dipilih < total; }}
                          onChange={() => toggleSemua(g.butir)}
                          title={total === 0 ? `Belum ada butir tersimpan di ${salinSumber}` : 'Centang/kosongkan seluruh butir di kelompok ini'}
                        />
                        <button
                          type="button"
                          onClick={() => setSalinGrup(buka ? null : g.key)}
                          className="flex-1 flex items-center gap-2 text-left min-w-0"
                        >
                          <span className="text-xs font-bold text-indigo-900 dark:text-indigo-200 shrink-0">{g.label}</span>
                          <span className="font-mono text-[10px] text-muted-foreground truncate">
                            {total === 0
                              ? '(kosong)'
                              : salinMode === 'ganti'
                                ? `${dipilih}/${total} dipilih`
                                : `${dipilih}/${total} dipilih${dilewatiCentang > 0 ? ` · ${dilewatiCentang} sudah ada, dilewati` : ''}`}
                          </span>
                          {buka
                            ? <ChevronUp className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0 ml-auto" />
                            : <ChevronDown className="w-3.5 h-3.5 text-indigo-500 dark:text-indigo-400 shrink-0 ml-auto" />}
                        </button>
                      </div>

                      {buka && (
                        <div className="max-h-52 overflow-y-auto border-t border-indigo-100 dark:border-indigo-800 px-1.5 py-1 space-y-0.5">
                          {g.butir.map(b => {
                            const aktif = salinTerpilih.has(b.kunci);
                            return (
                              <label
                                key={b.kunci}
                                className={`flex items-start gap-2 px-1.5 py-1 rounded-lg cursor-pointer ${aktif ? 'bg-indigo-50 dark:bg-indigo-950/30' : 'hover:bg-slate-50 dark:hover:bg-muted/50'}`}
                              >
                                <input
                                  type="checkbox"
                                  className="mt-0.5 w-3.5 h-3.5 accent-indigo-600 shrink-0"
                                  checked={aktif}
                                  onChange={() => toggleButir(b.kunci)}
                                />
                                <span className="min-w-0 flex-1">
                                  <span className={`block text-[11px] font-semibold leading-tight ${aktif ? 'text-indigo-900 dark:text-indigo-100' : 'text-foreground'}`}>
                                    {b.judul || '(tanpa nama)'}
                                  </span>
                                  {b.ket && <span className="block text-[10px] text-muted-foreground mt-0.5">{b.ket}</span>}
                                </span>
                                {salinMode === 'tambah' && b.sudahAda && (
                                  <span className="shrink-0 text-[9px] font-bold text-amber-800 dark:text-amber-200 bg-amber-100 dark:bg-amber-950/40 px-1.5 py-0.5 rounded-md">
                                    sudah ada
                                  </span>
                                )}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {salinTerpilih.size === 0 ? (
                <p className="text-[11px] text-indigo-800 dark:text-indigo-300 font-semibold">
                  Centang dulu minimal satu butir di atas. Yang tersalin hanya yang dicentang —
                  klik nama kelompok untuk melihat daftar butirnya, atau pakai "Pilih semua".
                </p>
              ) : salinMode === 'ganti' ? (
                <p className="text-[11px] text-rose-700 dark:text-rose-300 font-semibold">
                  {salinTerpilih.size} butir terpilih dari {salinSumber} ({pratinjau.rubrik.baru} kriteria,{' '}
                  {pratinjau.math.baru} soal, {pratinjau.hafalan.baru} paket) akan MENGGANTI seluruh konfigurasi{' '}
                  {selectedLembaga} yang sekarang ({jumlahBagian(selectedLembaga).rubrik} kriteria,{' '}
                  {jumlahBagian(selectedLembaga).math} soal, {jumlahBagian(selectedLembaga).hafalan} paket).
                  Nilai peserta yang sudah masuk tidak ikut berubah karena penilaian tersimpan berdasarkan nama kriteria.
                </p>
              ) : (
                <p className="text-[11px] text-emerald-800 dark:text-emerald-300 font-semibold">
                  Dari {salinTerpilih.size} butir terpilih, {totalBaru} akan dipasang paling belakang di{' '}
                  {selectedLembaga}; {jumlahBagian(selectedLembaga).rubrik} kriteria,{' '}
                  {jumlahBagian(selectedLembaga).math} soal dan {jumlahBagian(selectedLembaga).hafalan} paket
                  yang sudah ada tetap dipertahankan
                  {totalDilewati > 0 ? `, ${totalDilewati} butir dilewati karena namanya sudah ada` : ''}.
                  Paket hafalan #1 — yang menjadi pembagi nilai setor — tidak bergeser.
                </p>
              )}
            </div>
            );
          })()}
        </DialogHeader>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto pr-1 py-3 space-y-4">
          {loading ? (
            <div className="py-20 text-center text-sm font-semibold text-muted-foreground animate-pulse">
              Memuat konfigurasi soal dan rubrik tes SPMB...
            </div>
          ) : (
            <>
              {/* ═════════ TAB 1: RUBRIK WAWANCARA & POIN 1-5 ═════════ */}
              {activeTab === 'rubrik' && (
                <div className="space-y-4">
                  {/* Category Switcher & Action Bar */}
                  <div className="bg-slate-50 dark:bg-slate-900/40 p-3 rounded-2xl border space-y-2.5">
                    {/* Baris 1: Pilihan Kategori & Aksi Simpan Utama */}
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant={rubrikCategory === 'anak' ? 'default' : 'outline'}
                          onClick={() => setRubrikCategory('anak')}
                          className={`rounded-xl text-xs font-bold ${
                            rubrikCategory === 'anak' ? 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm' : ''
                          }`}
                        >
                          Santri / Anak ({currentLembagaRubrik.anak.length})
                        </Button>
                        <Button
                          size="sm"
                          variant={rubrikCategory === 'ortu' ? 'default' : 'outline'}
                          onClick={() => setRubrikCategory('ortu')}
                          className={`rounded-xl text-xs font-bold ${
                            rubrikCategory === 'ortu' ? 'bg-teal-600 hover:bg-teal-700 text-white shadow-sm' : ''
                          }`}
                        >
                          Wali / Orang Tua ({currentLembagaRubrik.ortu.length})
                        </Button>
                      </div>

                      <div className="flex items-center gap-2">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={handleResetRubrik}
                          disabled={saving}
                          className="rounded-xl text-xs font-semibold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" />
                          Reset Default
                        </Button>
                        <Button
                          size="sm"
                          onClick={handleSaveRubrik}
                          disabled={saving}
                          className="rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm px-4 h-9"
                        >
                          <Save className="w-3.5 h-3.5 mr-1.5" />
                          {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                        </Button>
                      </div>
                    </div>

                    {/* Baris 2: Alat Kelola Kriteria & Cetak PDF */}
                    <div className="flex items-center justify-between flex-wrap gap-2 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={handleAddItem}
                          className="rounded-xl text-xs font-bold text-emerald-700 border-emerald-300 hover:bg-emerald-50 bg-white dark:bg-slate-900"
                        >
                          <Plus className="w-3.5 h-3.5 mr-1" />
                          Tambah Kriteria
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (expandedItemIds.size === currentItems.length) {
                              setExpandedItemIds(new Set());
                            } else {
                              setExpandedItemIds(new Set(currentItems.map(i => i.id)));
                            }
                          }}
                          className="rounded-xl text-xs font-bold text-slate-700 hover:bg-slate-100 bg-white dark:bg-slate-900"
                        >
                          {expandedItemIds.size === currentItems.length ? 'Tutup Semua Detail' : 'Buka Semua Detail & Panduan'}
                        </Button>
                      </div>

                      <div className="flex items-center gap-2 flex-wrap">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleUnduhRubrikPDF('penilaian')}
                          className="rounded-xl text-xs font-bold text-sky-700 border-sky-300 hover:bg-sky-50 bg-white dark:bg-slate-900"
                        >
                          <Download className="w-3.5 h-3.5 mr-1" />
                          Unduh Lembar Penilaian (PDF)
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleUnduhRubrikPDF('kriteria')}
                          className="rounded-xl text-xs font-bold text-amber-700 border-amber-300 hover:bg-amber-50 bg-white dark:bg-slate-900"
                        >
                          <Download className="w-3.5 h-3.5 mr-1" />
                          Unduh Kunci Kriteria (PDF)
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* List of Criteria with Detail Point Editor */}
                  <div className="space-y-3">
                    {currentItems.map((item, idx) => {
                      const isExpanded = expandedItemIds.has(item.id);
                      return (
                        <div 
                          key={item.id} 
                          className={`border rounded-2xl transition-all ${
                            item.active ? 'bg-card' : 'bg-slate-50/50 dark:bg-muted/50 opacity-60'
                          }`}
                        >
                          <div className="p-3.5 flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2 flex-1 min-w-0">
                              <TombolPindahPosisi
                                idx={idx}
                                total={currentItems.length}
                                onMove={(delta) => handleMoveItem(item.id, delta)}
                              />
                              <Badge variant="outline" className="font-mono text-xs font-extrabold bg-slate-100 dark:bg-muted">
                                #{idx + 1}
                              </Badge>
                              <Input
                                value={item.name}
                                onChange={(e) => handleUpdateItemName(item.id, e.target.value)}
                                className="h-9 text-xs font-bold rounded-xl flex-1"
                                placeholder="Nama kriteria penilaian..."
                              />
                            </div>

                            <div className="flex items-center gap-1.5 flex-shrink-0">
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleToggleItemActive(item.id)}
                                className={`h-8 px-2 text-[11px] font-bold rounded-lg ${
                                  item.active ? 'text-emerald-700 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/30' : 'text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-muted'
                                }`}
                              >
                                {item.active ? 'Aktif' : 'Nonaktif'}
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => toggleExpandItem(item.id)}
                                className="h-8 px-2.5 text-xs font-bold rounded-lg flex items-center gap-1"
                              >
                                <span>Poin 1-5</span>
                                {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                              </Button>
                              <Button
                                size="icon"
                                variant="ghost"
                                onClick={() => handleDeleteItem(item.id)}
                                className="h-8 w-8 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </div>

                          {/* Expanded Point Criteria 1 to 5 Editor */}
                          {isExpanded && (
                            <div className="px-4 pb-4 pt-2 border-t bg-slate-50/60 dark:bg-slate-900/30 rounded-b-2xl space-y-3">
                              {/* Editor Pertanyaan / Arahan Panduan Penguji */}
                              <div className="p-3 bg-sky-50/70 dark:bg-sky-950/40 border border-sky-200 dark:border-sky-800 rounded-xl space-y-1.5">
                                <div className="text-[11px] font-extrabold text-sky-800 dark:text-sky-300 flex items-center justify-between">
                                  <div className="flex items-center gap-1.5">
                                    <MessageSquare className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                                    <span>Pertanyaan / Arahan Panduan Penguji (Muncul di Lembar Wawancara):</span>
                                  </div>
                                  <span className="text-[10px] text-sky-700 dark:text-sky-400 font-semibold">
                                    Bebas diedit & tidak hilang saat nama kriteria diubah
                                  </span>
                                </div>
                                <Textarea
                                  value={item.panduan || ''}
                                  onChange={(e) => handleUpdateItemPanduan(item.id, e.target.value)}
                                  className="text-xs leading-relaxed rounded-xl min-h-[55px] resize-y p-2.5 bg-white dark:bg-slate-900 border-sky-300 dark:border-sky-700 shadow-sm"
                                  placeholder="Tuliskan arahan penguji atau pertanyaan pemantik wawancara untuk butir kriteria ini..."
                                />
                              </div>

                              <div className="text-[11px] font-extrabold text-muted-foreground flex items-center gap-1">
                                <HelpCircle className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                                Panduan Indikator Penguji untuk Setiap Poin Skor (1 sampai 5):
                              </div>

                              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                                {([1, 2, 3, 4, 5] as const).map((score) => {
                                  const label = score === 1 ? 'Sangat Kurang'
                                    : score === 2 ? 'Kurang'
                                    : score === 3 ? 'Cukup'
                                    : score === 4 ? 'Baik' : 'Sangat Baik';
                                  const color = score === 1 ? 'border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 bg-rose-50/50 dark:bg-rose-950/30'
                                    : score === 2 ? 'border-amber-300 dark:border-amber-800 text-amber-700 dark:text-amber-300 bg-amber-50/50 dark:bg-amber-950/30'
                                    : score === 3 ? 'border-yellow-300 dark:border-yellow-800 text-yellow-800 dark:text-yellow-200 bg-yellow-50/50 dark:bg-yellow-950/30'
                                    : score === 4 ? 'border-sky-300 dark:border-sky-800 text-sky-700 dark:text-sky-300 bg-sky-50/50 dark:bg-sky-950/30'
                                    : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50/50 dark:bg-emerald-950/30';

                                  return (
                                    <div key={score} className="space-y-1">
                                      <div className={`px-2 py-0.5 text-[10px] font-black rounded-md border inline-block ${color}`}>
                                        Skor {score} — {label}
                                      </div>
                                      <Textarea
                                        value={item.criteria?.[score] || ''}
                                        onChange={(e) => handleUpdateItemPoint(item.id, score, e.target.value)}
                                        className="text-[11px] leading-relaxed rounded-xl min-h-[70px] resize-none p-2 bg-white dark:bg-slate-900"
                                        placeholder={`Indikator skor ${score}...`}
                                      />
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* ═════════ TAB 2: SOAL MATEMATIKA (AI GENERATOR & CETAK) ═════════ */}
              {activeTab === 'matematika' && (
                <div className="space-y-4">
                  {/* AI Generator Box */}
                  <div className="p-4 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-900 to-slate-900 text-white shadow-md space-y-3">
                    <div className="flex items-center justify-between flex-wrap gap-2">
                      <div className="flex items-center gap-2">
                        <div className="p-2 bg-blue-500/20 rounded-xl text-blue-300">
                          <Sparkles className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="font-black text-sm text-blue-100">Generator Soal Matematika AI</h3>
                          <p className="text-[11px] text-blue-200/80">
                            Membuat 5 paket soal otomatis sesuai kurikulum masuk {selectedLembaga} menggunakan Gemini AI.
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <Select 
                          value={aiDifficulty} 
                          onValueChange={(v: any) => setAiDifficulty(v)}
                        >
                          <SelectTrigger className="h-8 w-28 text-xs font-bold rounded-xl bg-white/10 text-white border-white/20">
                            <SelectValue placeholder="Tingkat" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Standar">Standar</SelectItem>
                            <SelectItem value="Sedang">Sedang</SelectItem>
                            <SelectItem value="Tinggi">Tantangan</SelectItem>
                          </SelectContent>
                        </Select>

                        <Button
                          size="sm"
                          onClick={handleGenerateMathAI}
                          disabled={aiGenerating}
                          className="h-8 rounded-xl font-extrabold text-xs bg-blue-500 hover:bg-blue-600 text-white shadow"
                        >
                          <Sparkles className="w-3.5 h-3.5 mr-1" />
                          {aiGenerating ? 'Menyusun Soal...' : 'Generate 5 Soal AI'}
                        </Button>
                      </div>
                    </div>
                  </div>

                  {/* Action Bar: Cetak & Simpan */}
                  <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-2xl border">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground">
                        Bank Soal ({currentMathList.length} Soal Pilihan Ganda)
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnduhMathPDF('peserta')}
                        className="rounded-xl text-xs font-bold text-sky-700 dark:text-sky-300 border-sky-300 dark:border-sky-800 hover:bg-sky-50 dark:hover:bg-sky-950/40"
                      >
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Unduh Lembar Santri (PDF)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => handleUnduhMathPDF('penguji')}
                        className="rounded-xl text-xs font-bold text-amber-700 dark:text-amber-300 border-amber-300 dark:border-amber-800 hover:bg-amber-50 dark:hover:bg-amber-950/40"
                      >
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Unduh Kunci Penguji (PDF)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleAddMathQuestion}
                        className="rounded-xl text-xs font-bold"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Tambah Soal
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveMath}
                        disabled={saving}
                        className="rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" />
                        Simpan Soal
                      </Button>
                    </div>
                  </div>

                  {/* List of Math Questions */}
                  <div className="space-y-4">
                    {currentMathList.map((q, qIdx) => (
                      <div key={q.id || qIdx} className="p-4 rounded-2xl border bg-card space-y-3 shadow-sm">
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2">
                            <TombolPindahPosisi
                              idx={qIdx}
                              total={currentMathList.length}
                              onMove={(delta) => handleMoveMathQuestion(qIdx, delta)}
                            />
                            <Badge className="font-black bg-blue-600 text-white text-xs px-2.5 py-1 rounded-lg">
                              Soal #{qIdx + 1}
                            </Badge>
                            <div
                              className="flex items-center gap-0.5 rounded-lg border bg-muted/30 p-0.5"
                              title="A = peserta cukup kerjakan satu soal pada bagian ini. B = wajib dikerjakan semua."
                            >
                              {(['A', 'B'] as const).map((huruf) => (
                                <button
                                  key={huruf}
                                  type="button"
                                  onClick={() => handleUpdateMathQuestion(qIdx, 'bagian', huruf)}
                                  className={`px-2 py-1 rounded-md text-[10.5px] font-black leading-none transition-colors ${
                                    (q.bagian || 'B') === huruf
                                      ? 'bg-blue-600 text-white'
                                      : 'text-muted-foreground hover:bg-slate-200 dark:hover:bg-slate-700'
                                  }`}
                                >
                                  {huruf}
                                </button>
                              ))}
                            </div>
                          </div>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteMathQuestion(qIdx)}
                            className="h-7 w-7 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>

                        <div>
                          <label className="text-[11px] font-bold text-muted-foreground block mb-1">Teks Pertanyaan / Soal:</label>
                          <Textarea
                            value={q.soal}
                            onChange={(e) => handleUpdateMathQuestion(qIdx, 'soal', e.target.value)}
                            className="text-xs font-medium rounded-xl min-h-[60px]"
                            placeholder="Tuliskan soal cerita atau operasi matematika..."
                          />
                        </div>

                        {/* Options A, B, C, D */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {(['A', 'B', 'C', 'D'] as const).map((letter) => (
                            <div key={letter} className="flex items-center gap-2">
                              <span className={`w-7 h-7 rounded-lg text-xs font-black flex items-center justify-center border ${
                                q.kunci === letter ? 'bg-emerald-600 text-white border-emerald-600' : 'bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200'
                              }`}>
                                {letter}
                              </span>
                              <Input
                                value={q.pilihan[letter] || ''}
                                onChange={(e) => handleUpdateMathOption(qIdx, letter, e.target.value)}
                                className="h-8 text-xs rounded-xl flex-1"
                                placeholder={`Pilihan ${letter}...`}
                              />
                            </div>
                          ))}
                        </div>

                        {/* Key & Discussion */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t">
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Kunci Jawaban Benar:</label>
                            <Select 
                              value={q.kunci} 
                              onValueChange={(val: any) => handleUpdateMathQuestion(qIdx, 'kunci', val)}
                            >
                              <SelectTrigger className="h-8 text-xs font-extrabold rounded-xl">
                                <SelectValue placeholder="Kunci" />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="A">A</SelectItem>
                                <SelectItem value="B">B</SelectItem>
                                <SelectItem value="C">C</SelectItem>
                                <SelectItem value="D">D</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Pembahasan / Catatan Penguji:</label>
                            <Input
                              value={q.pembahasan || ''}
                              onChange={(e) => handleUpdateMathQuestion(qIdx, 'pembahasan', e.target.value)}
                              className="h-8 text-xs rounded-xl"
                              placeholder="Langkah penyelesaian..."
                            />
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* ═════════ TAB 3: SOAL HAFALAN (QS, HALAMAN, AYAT) ═════════ */}
              {activeTab === 'hafalan' && (
                <div className="space-y-4">
                  {/* Action Bar */}
                  <div className="flex items-center justify-between flex-wrap gap-2 bg-slate-50 dark:bg-slate-900/40 p-2.5 rounded-2xl border">
                    <div>
                      <h4 className="font-extrabold text-xs text-foreground">
                        Tugas Setoran Hafalan Calon Santri ({currentHafalanList.length} Paket)
                      </h4>
                      <p className="text-[11px] text-muted-foreground">
                        Diberikan sebelumnya untuk dihafal santri • Saat ujian, santri setor lisan di depan penguji tanpa membawa kertas soal
                        • Paket <span className="font-bold">#1</span> menentukan batas baris yang dinilai penguji
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleUnduhHafalanPDF}
                        className="rounded-xl text-xs font-bold text-purple-700 dark:text-purple-300 border-purple-300 dark:border-purple-800 hover:bg-purple-50 dark:hover:bg-purple-950/40"
                      >
                        <Download className="w-3.5 h-3.5 mr-1" />
                        Unduh Lembar Tugas & Penilaian (PDF)
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleAddHafalan}
                        className="rounded-xl text-xs font-bold"
                      >
                        <Plus className="w-3.5 h-3.5 mr-1" />
                        Tambah Paket
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveHafalan}
                        disabled={saving}
                        className="rounded-xl text-xs font-extrabold bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        <Save className="w-3.5 h-3.5 mr-1" />
                        Simpan Paket
                      </Button>
                    </div>
                  </div>

                  {/* List of Hafalan Packages */}
                  <div className="space-y-4">
                    {currentHafalanList.map((h, hIdx) => (
                      <div key={h.id || hIdx} className="p-4 rounded-2xl border bg-card space-y-3 shadow-sm">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <TombolPindahPosisi
                              idx={hIdx}
                              total={currentHafalanList.length}
                              onMove={(delta) => handleMoveHafalan(hIdx, delta)}
                            />
                            <Input
                              value={h.paketName}
                              onChange={(e) => handleUpdateHafalan(hIdx, 'paketName', e.target.value)}
                              className="h-8 font-black text-xs w-48 rounded-xl bg-purple-50 dark:bg-purple-950/30 text-purple-900 dark:text-purple-100 border-purple-200 dark:border-purple-800"
                              placeholder="Nama Paket (mis: Paket A)..."
                            />
                            <Badge variant="outline" className="font-mono text-[11px] font-extrabold bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300">
                              #{hIdx + 1}
                            </Badge>
                          </div>

                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleDeleteHafalan(hIdx)}
                            className="h-7 w-7 text-rose-500 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 rounded-lg"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>

                        {/* Surat, Halaman, Ayat Mulai - Akhir */}
                        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                          <div className="sm:col-span-2">
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Pilih Surat Al-Qur'an:</label>
                            <Select
                              value={String(h.surahNumber)}
                              onValueChange={(val) => handleUpdateHafalan(hIdx, 'surahNumber', Number(val))}
                            >
                              <SelectTrigger className="h-9 text-xs font-bold rounded-xl">
                                <SelectValue placeholder="Pilih Surat" />
                              </SelectTrigger>
                              <SelectContent className="max-h-64">
                                {QURAN_SURAH_LIST.map((s) => (
                                  <SelectItem key={s.number} value={String(s.number)}>
                                    {s.number}. {s.name} ({s.totalVerses} Ayat)
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Halaman Mushaf (1-604):</label>
                            <Input
                              type="number"
                              min={1}
                              max={604}
                              value={h.halaman}
                              onChange={(e) => handleUpdateHafalan(hIdx, 'halaman', Number(e.target.value))}
                              className="h-9 text-xs font-bold text-center rounded-xl"
                            />
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Target Baris:</label>
                            <Input
                              type="number"
                              min={1}
                              max={30}
                              value={h.targetBaris || 15}
                              onChange={(e) => handleUpdateHafalan(hIdx, 'targetBaris', Number(e.target.value))}
                              className="h-9 text-xs font-bold text-center rounded-xl"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Rentang Ayat Mulai s.d Akhir:</label>
                            <div className="flex items-center gap-2">
                              <Input
                                type="number"
                                min={1}
                                value={h.ayatMulai}
                                onChange={(e) => handleUpdateHafalan(hIdx, 'ayatMulai', Number(e.target.value))}
                                className="h-9 text-xs font-bold text-center rounded-xl"
                                placeholder="Mulai"
                              />
                              <span className="text-xs font-bold text-muted-foreground">s.d</span>
                              <Input
                                type="number"
                                min={1}
                                value={h.ayatAkhir}
                                onChange={(e) => handleUpdateHafalan(hIdx, 'ayatAkhir', Number(e.target.value))}
                                className="h-9 text-xs font-bold text-center rounded-xl"
                                placeholder="Akhir"
                              />
                            </div>
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-muted-foreground block mb-1">Catatan / Fokus Penguji:</label>
                            <Input
                              value={h.catatanPenguji || ''}
                              onChange={(e) => handleUpdateHafalan(hIdx, 'catatanPenguji', e.target.value)}
                              className="h-9 text-xs rounded-xl"
                              placeholder="Fokus tajwid, waqaf, makhraj..."
                            />
                          </div>
                        </div>

                        {/* Preview Banner for Candidates */}
                        <div className="p-3 rounded-xl bg-gradient-to-r from-emerald-950 to-slate-900 border border-emerald-500/30 text-white flex items-center justify-between flex-wrap gap-2">
                          <div>
                            <span className="text-[10px] text-emerald-300 font-bold uppercase tracking-wider block">
                              Teks Naskah Ujian Santri:
                            </span>
                            <span className="text-sm font-black text-emerald-400">
                              QS. {h.surahName} (Surat Ke-{h.surahNumber}) • Hal: {h.halaman} • Ayat: {h.ayatMulai} - {h.ayatAkhir}
                            </span>
                          </div>
                          <Badge className="bg-emerald-500/20 text-emerald-300 border-emerald-400/40 text-xs font-bold">
                            Target: {h.targetBaris || 15} Baris
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        <DialogFooter className="pt-3 border-t flex-shrink-0 flex items-center justify-between gap-3">
          <div className="text-[11px] text-muted-foreground flex-1 hidden sm:block">
            * Seluruh perubahan kriteria dan soal tes langsung tersinkron secara realtime ke database Ponpes.
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={onClose} className="rounded-xl text-xs font-bold">
              Tutup
            </Button>
            {activeTab === 'rubrik' && (
              <Button
                onClick={handleSaveRubrik}
                disabled={saving}
                className="rounded-xl text-xs font-extrabold bg-emerald-600 hover:bg-emerald-700 text-white shadow-sm px-4"
              >
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
              </Button>
            )}
            {activeTab === 'matematika' && (
              <Button
                onClick={handleSaveMath}
                disabled={saving}
                className="rounded-xl text-xs font-extrabold bg-blue-600 hover:bg-blue-700 text-white shadow-sm px-4"
              >
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {saving ? 'Menyimpan...' : 'Simpan Soal'}
              </Button>
            )}
            {activeTab === 'hafalan' && (
              <Button
                onClick={handleSaveHafalan}
                disabled={saving}
                className="rounded-xl text-xs font-extrabold bg-purple-600 hover:bg-purple-700 text-white shadow-sm px-4"
              >
                <Save className="w-3.5 h-3.5 mr-1.5" />
                {saving ? 'Menyimpan...' : 'Simpan Paket'}
              </Button>
            )}
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
