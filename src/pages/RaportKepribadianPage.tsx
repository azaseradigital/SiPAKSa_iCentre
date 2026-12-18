import React, { useState, useEffect, useMemo, useRef } from 'react';
import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import {
  FileText,
  Settings,
  Download,
  Upload,
  Save,
  Search,
  Eye,
  Printer,
  RefreshCw,
  ShieldAlert,
  CheckCircle2,
  SlidersHorizontal,
  FileSpreadsheet,
  BookOpen,
  HelpCircle,
  MessageSquare,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { auth } from '@/firebase-config';
import { docsApi } from '@/services/d1/docStore';
import { useStudentData } from '@/hooks/useStudentData';
import { akademikApi } from '@/services/sipaksaApi';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { toast } from '@/components/ui/use-toast';
import {
  ALL_ASPEK_KEPRIBADIAN,
  ASPEK_AKHLAK,
  ASPEK_KEPRIBADIAN,
  calculateKepribadianSummary,
  DEFAULT_KEPRIBADIAN_RUBRIK,
  DEFAULT_KEPRIBADIAN_SETTINGS,
  getItemPredikatLabel,
  KepribadianAspek,
  KepribadianRubrikItem,
  KepribadianScoresMap,
  KepribadianSettings,
  LembagaCode,
  normalizeLembagaCode,
  StudentKepribadianRecord,
} from '@/config/kepribadianConfig';
import { generateSingleRaportKepribadian } from '@/utils/raportKepribadianPdfGenerator';

const COLLECTION_RECORDS = 'raport_kepribadian_records';
const SETTINGS_DOC_PATH = 'raport_kepribadian_settings';
const SETTINGS_DOC_ID = 'global';

const TAHUN_AJARAN_OPTIONS = ['2024/2025', '2025/2026', '2026/2027'];
const LEMBAGA_OPTIONS: Array<{ value: LembagaCode | 'ALL'; label: string }> = [
  { value: 'ALL', label: 'Semua Lembaga' },
  { value: 'MTA', label: 'MTA At-Tauhid' },
  { value: 'SDITA', label: 'SDITA At-Tauhid' },
  { value: 'SMPITA', label: 'SMPITA At-Tauhid' },
  { value: 'SMAITA', label: 'SMAITA At-Tauhid' },
];

const getPredikatBadgeClass = (predikat: string) => {
  switch (predikat) {
    case 'A':
      return 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800';
    case 'B':
      return 'bg-blue-100 dark:bg-blue-950/40 text-blue-800 dark:text-blue-200 border-blue-300 dark:border-blue-800';
    case 'C':
      return 'bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200 border-amber-300 dark:border-amber-800';
    case 'D':
      return 'bg-rose-100 dark:bg-rose-950/40 text-rose-800 dark:text-rose-200 border-rose-300 dark:border-rose-800';
    default:
      return 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 border-slate-300 dark:border-border';
  }
};

export default function RaportKepribadianPage() {
  const { students, loading: loadingStudents } = useStudentData();

  // Filter states
  const [lembagaFilter, setLembagaFilter] = useState<LembagaCode | 'ALL'>('MTA');
  const [kelasFilter, setKelasFilter] = useState<string>('ALL');
  const [tahunAjaran, setTahunAjaran] = useState<string>('2025/2026');
  const [semester, setSemester] = useState<'1' | '2'>('1');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [paperSize, setPaperSize] = useState<'a4' | 'f4'>('a4');

  // Data states
  const [settings, setSettings] = useState<KepribadianSettings>(DEFAULT_KEPRIBADIAN_SETTINGS);
  const [systemWaliKelasMap, setSystemWaliKelasMap] = useState<Record<string, string>>({});
  const [recordsMap, setRecordsMap] = useState<Record<string, StudentKepribadianRecord>>({});
  const [dirtyStudentIds, setDirtyStudentIds] = useState<Set<string>>(new Set());
  const [loadingRecords, setLoadingRecords] = useState<boolean>(false);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  // Settings Modal
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsDraft, setSettingsDraft] = useState<KepribadianSettings>(DEFAULT_KEPRIBADIAN_SETTINGS);
  const [settingsLembagaTab, setSettingsLembagaTab] = useState<LembagaCode>('MTA');
  const [isSavingSettings, setIsSavingSettings] = useState<boolean>(false);

  // PDF Preview & Batch state
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewStudentName, setPreviewStudentName] = useState<string>('');
  const [isPreviewOpen, setIsPreviewOpen] = useState<boolean>(false);
  const [isGeneratingBatch, setIsGeneratingBatch] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number }>({
    current: 0,
    total: 0,
  });

  // Rubric Card Modal state
  const [rubrikStudentIndex, setRubrikStudentIndex] = useState<number | null>(null);
  const [expandedHelpIds, setExpandedHelpIds] = useState<Set<string>>(new Set());
  const [editingRubrikAspekId, setEditingRubrikAspekId] = useState<string | null>(null);
  const [rubrikEditDraft, setRubrikEditDraft] = useState<KepribadianRubrikItem | null>(null);
  const [isSavingRubrikEdit, setIsSavingRubrikEdit] = useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 1. One-time fetch settings & system classrooms (for auto Wali Kelas)
  useEffect(() => {
    let active = true;
    const loadInitial = async () => {
      try {
        const [settingsData, listKelas] = await Promise.all([
          docsApi.get<Partial<KepribadianSettings>>(SETTINGS_DOC_PATH, SETTINGS_DOC_ID),
          akademikApi.listKelas().catch(() => []),
        ]);

        if (!active) return;

        if (settingsData) {
          setSettings((prev) => ({
            ...prev,
            ...settingsData,
            penaltyRule: {
              ...prev.penaltyRule,
              ...(settingsData.penaltyRule || {}),
            },
            lembagaKop: {
              ...prev.lembagaKop,
              ...(settingsData.lembagaKop || {}),
            },
            waliKelasOverride: {
              ...prev.waliKelasOverride,
              ...(settingsData.waliKelasOverride || {}),
            },
          }));
        }

        const autoMap: Record<string, string> = {};
        if (Array.isArray(listKelas)) {
          listKelas.forEach((k) => {
            if (k.name && k.teacherName) {
              // Pertahankan nama & gelar asli guru secara utuh
              autoMap[k.name.trim()] = k.teacherName.trim();
            }
          });
        }
        setSystemWaliKelasMap(autoMap);
      } catch (err) {
        console.warn('[RaportKepribadian] Gagal memuat pengaturan awal:', err);
      }
    };

    loadInitial();
    return () => {
      active = false;
    };
  }, []);

  // 2. One-time fetch records per tahunAjaran & semester dari Cloudflare D1
  const loadRecords = async () => {
    setLoadingRecords(true);
    try {
      const prefix = `${tahunAjaran.replace('/', '-')}_S${semester}_`;
      const rows = await docsApi.list(COLLECTION_RECORDS, { prefix });
      const loaded: Record<string, StudentKepribadianRecord> = {};
      rows.forEach((row) => {
        const data = row as unknown as StudentKepribadianRecord;
        if (data?.studentId) {
          loaded[data.studentId] = data;
        }
      });
      setRecordsMap(loaded);
      setDirtyStudentIds(new Set());
    } catch (err) {
      console.error('[RaportKepribadian] Gagal memuat nilai:', err);
      toast({
        title: 'Gagal memuat data nilai',
        description: 'Periksa koneksi internet Anda lalu coba muat ulang.',
        variant: 'destructive',
      });
    } finally {
      setLoadingRecords(false);
    }
  };

  useEffect(() => {
    loadRecords();
  }, [tahunAjaran, semester]);

  // Daftar kelas tersedia berdasarkan lembagaFilter
  const availableKelas = useMemo(() => {
    const set = new Set<string>();
    students.forEach((s) => {
      if (lembagaFilter !== 'ALL' && normalizeLembagaCode(s.tingkat) !== lembagaFilter) {
        return;
      }
      if (s.kelas) set.add(s.kelas.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [students, lembagaFilter]);

  // Reset kelasFilter when lembaga changes and current class doesn't exist
  useEffect(() => {
    if (kelasFilter !== 'ALL' && !availableKelas.includes(kelasFilter)) {
      setKelasFilter('ALL');
    }
  }, [availableKelas, kelasFilter]);

  // Filtered students
  const filteredStudents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return students
      .filter((s) => {
        if (lembagaFilter !== 'ALL' && normalizeLembagaCode(s.tingkat) !== lembagaFilter) {
          return false;
        }
        if (kelasFilter !== 'ALL' && (s.kelas || '').trim() !== kelasFilter) {
          return false;
        }
        if (q) {
          const matchName = (s.nama || '').toLowerCase().includes(q);
          const matchNis = (s.nis || '').toLowerCase().includes(q);
          if (!matchName && !matchNis) return false;
        }
        return true;
      })
      .sort((a, b) => {
        const kCmp = (a.kelas || '').localeCompare(b.kelas || '', 'id', { numeric: true });
        if (kCmp !== 0) return kCmp;
        return (a.nama || '').localeCompare(b.nama || '', 'id');
      });
  }, [students, lembagaFilter, kelasFilter, searchQuery]);

  // Helper get Wali Kelas for a class (override > system)
  const getWaliKelasForClass = (kelasName: string): string => {
    const key = (kelasName || '').trim();
    const override = settings.waliKelasOverride?.[key];
    if (override && override.trim()) return override.trim();
    return systemWaliKelasMap[key] || '-';
  };

  // Helper get or build record for a student
  const getStudentRecord = (s: (typeof students)[number]): StudentKepribadianRecord => {
    const existing = recordsMap[s.id];
    if (existing) return existing;
    return {
      studentId: s.id,
      nis: s.nis || '',
      nama: s.nama,
      kelas: s.kelas || '',
      lembaga: normalizeLembagaCode(s.tingkat),
      tahunAjaran,
      semester,
      scores: {},
      poinPelanggaranOverride: null,
    };
  };

  // Helper get Poin Pelanggaran (override if set, else system student.points)
  const getEffectivePoinPelanggaran = (
    s: (typeof students)[number],
    rec: StudentKepribadianRecord
  ): number => {
    if (rec.poinPelanggaranOverride !== null && rec.poinPelanggaranOverride !== undefined) {
      return Math.max(0, Number(rec.poinPelanggaranOverride) || 0);
    }
    return Math.max(0, Number(s.points) || 0);
  };

  const handleScoreChange = (
    s: (typeof students)[number],
    aspekId: string,
    rawValue: string
  ) => {
    const parsed = rawValue === '' ? 0 : Math.min(4, Math.max(1, parseInt(rawValue, 10) || 0));
    setRecordsMap((prev) => {
      const current = prev[s.id] || getStudentRecord(s);
      const nextScores: KepribadianScoresMap = {
        ...current.scores,
        [aspekId]: parsed,
      };
      return {
        ...prev,
        [s.id]: {
          ...current,
          nis: s.nis || current.nis || '',
          nama: s.nama,
          kelas: s.kelas || '',
          lembaga: normalizeLembagaCode(s.tingkat),
          scores: nextScores,
        },
      };
    });
    setDirtyStudentIds((prev) => new Set(prev).add(s.id));
  };

  const handlePoinOverrideChange = (s: (typeof students)[number], rawValue: string) => {
    const val = rawValue.trim() === '' ? null : Math.max(0, parseInt(rawValue, 10) || 0);
    setRecordsMap((prev) => {
      const current = prev[s.id] || getStudentRecord(s);
      return {
        ...prev,
        [s.id]: {
          ...current,
          poinPelanggaranOverride: val,
        },
      };
    });
    setDirtyStudentIds((prev) => new Set(prev).add(s.id));
  };

  const handleSaveChanges = async () => {
    if (dirtyStudentIds.size === 0) {
      toast({ title: 'Tidak ada perubahan untuk disimpan' });
      return;
    }

    setIsSaving(true);
    try {
      const ids = Array.from(dirtyStudentIds);
      const userEmail = auth.currentUser?.email || auth.currentUser?.displayName || 'system';
      const nowIso = new Date().toISOString();

      const itemsToSave = ids
        .map((studentId) => {
          const rec = recordsMap[studentId];
          if (!rec) return null;
          const docId = `${tahunAjaran.replace('/', '-')}_S${semester}_${studentId}`;
          return {
            ...rec,
            id: docId,
            tahunAjaran,
            semester,
            updatedAt: nowIso,
            updatedBy: userEmail,
          };
        })
        .filter((item): item is NonNullable<typeof item> => item !== null);

      await docsApi.upsertMany(COLLECTION_RECORDS, itemsToSave);

      setDirtyStudentIds(new Set());
      toast({
        title: 'Berhasil disimpan',
        description: `${ids.length} data rapot kepribadian santri berhasil disimpan.`,
      });
    } catch (err) {
      console.error('[RaportKepribadian] Gagal menyimpan:', err);
      toast({
        title: 'Gagal menyimpan nilai',
        description: 'Terjadi kesalahan saat menyimpan ke database.',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  // Preview single PDF
  const handlePreviewPdf = async (s: (typeof students)[number]) => {
    const rec = getStudentRecord(s);
    const poin = getEffectivePoinPelanggaran(s, rec);
    const wali = getWaliKelasForClass(s.kelas);

    try {
      const docPdf = await generateSingleRaportKepribadian({
        record: rec,
        poinPelanggaran: poin,
        waliKelas: wali,
        settings,
        paperSize,
      });
      const blob = docPdf.output('blob');
      const url = URL.createObjectURL(blob);
      if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl);
      setPreviewPdfUrl(url);
      setPreviewStudentName(s.nama);
      setIsPreviewOpen(true);
    } catch (err) {
      console.error('[RaportKepribadian] Preview PDF gagal:', err);
      toast({
        title: 'Gagal membuat preview PDF',
        variant: 'destructive',
      });
    }
  };

  // Download single PDF
  const handleDownloadSinglePdf = async (s: (typeof students)[number]) => {
    const rec = getStudentRecord(s);
    const poin = getEffectivePoinPelanggaran(s, rec);
    const wali = getWaliKelasForClass(s.kelas);

    try {
      const docPdf = await generateSingleRaportKepribadian({
        record: rec,
        poinPelanggaran: poin,
        waliKelas: wali,
        settings,
        paperSize,
      });
      const safeName = (s.nama || 'Santri').replace(/[^a-zA-Z0-9\s-]/g, '').trim();
      docPdf.save(`Rapot_Kepribadian_${safeName}_S${semester}.pdf`);
    } catch (err) {
      console.error('[RaportKepribadian] Download PDF gagal:', err);
      toast({ title: 'Gagal mengunduh PDF', variant: 'destructive' });
    }
  };

  // Batch Download PDF
  const handleBatchDownloadPdf = async () => {
    if (filteredStudents.length === 0) {
      toast({ title: 'Tidak ada santri pada filter saat ini', variant: 'destructive' });
      return;
    }

    setIsGeneratingBatch(true);
    setBatchProgress({ current: 0, total: filteredStudents.length });

    try {
      const masterDoc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: paperSize === 'f4' ? [215, 330] : 'a4',
      });

      for (let i = 0; i < filteredStudents.length; i++) {
        const s = filteredStudents[i];
        if (i > 0) {
          masterDoc.addPage(paperSize === 'f4' ? [215, 330] : 'a4', 'portrait');
        }
        const rec = getStudentRecord(s);
        const poin = getEffectivePoinPelanggaran(s, rec);
        const wali = getWaliKelasForClass(s.kelas);

        await generateSingleRaportKepribadian({
          doc: masterDoc,
          record: rec,
          poinPelanggaran: poin,
          waliKelas: wali,
          settings,
          paperSize,
        });
        setBatchProgress({ current: i + 1, total: filteredStudents.length });
      }

      const labelKelas = kelasFilter === 'ALL' ? lembagaFilter : kelasFilter;
      masterDoc.save(`Rapot_Kepribadian_${labelKelas}_S${semester}_${tahunAjaran.replace('/', '-')}.pdf`);
      toast({
        title: 'Cetak Massal Selesai',
        description: `${filteredStudents.length} rapot kepribadian berhasil digabungkan ke PDF.`,
      });
    } catch (err) {
      console.error('[RaportKepribadian] Batch PDF gagal:', err);
      toast({ title: 'Gagal mencetak massal PDF', variant: 'destructive' });
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  // Export Excel (format ala Gambar 2)
  const handleExportExcel = () => {
    if (filteredStudents.length === 0) {
      toast({ title: 'Tidak ada data untuk diexport', variant: 'destructive' });
      return;
    }

    const rows = filteredStudents.map((s, idx) => {
      const rec = getStudentRecord(s);
      const poin = getEffectivePoinPelanggaran(s, rec);
      const summary = calculateKepribadianSummary(rec.scores, poin, settings.penaltyRule);

      const row: Record<string, string | number> = {
        'NO. URUT': idx + 1,
        NIS: s.nis || '',
        'NAMA SANTRI': s.nama,
        KELAS: s.kelas || '',
      };

      ALL_ASPEK_KEPRIBADIAN.forEach((a) => {
        row[a.label] = rec.scores?.[a.id] || '';
      });

      row['Skor Awal'] = summary.isComplete ? summary.skorAwal : '';
      row['Poin Pelanggaran'] = poin > 0 ? poin : 0;
      row['Jumlah Skor'] = summary.isComplete ? summary.skorAkhir : '';
      row['Predikat'] = summary.isComplete ? summary.predikatAkhir : '';

      return row;
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Rapot Kepribadian');
    const label = kelasFilter === 'ALL' ? lembagaFilter : kelasFilter;
    XLSX.writeFile(
      workbook,
      `Rekap_Kepribadian_${label}_S${semester}_${tahunAjaran.replace('/', '-')}.xlsx`
    );
  };

  // Import Excel
  const handleImportExcel = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    e.target.value = '';

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const sheetName = workbook.SheetNames[0];
      const sheet = workbook.Sheets[sheetName];
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });

      if (rawRows.length === 0) {
        toast({ title: 'File Excel kosong', variant: 'destructive' });
        return;
      }

      // Build lookup by NIS and normalized nama
      const byNis = new Map<string, (typeof students)[number]>();
      const byName = new Map<string, (typeof students)[number]>();
      students.forEach((s) => {
        if (s.nis) byNis.set(String(s.nis).trim().toLowerCase(), s);
        if (s.nama) byName.set(String(s.nama).trim().toLowerCase(), s);
      });

      let matchedCount = 0;
      const newDirty = new Set(dirtyStudentIds);
      const nextRecords = { ...recordsMap };

      rawRows.forEach((row) => {
        // Normalize column keys
        const normalizedRow: Record<string, unknown> = {};
        Object.entries(row).forEach(([k, v]) => {
          normalizedRow[k.trim().toLowerCase()] = v;
        });

        const nisVal = String(normalizedRow['nis'] || '').trim().toLowerCase();
        const nameVal = String(
          normalizedRow['nama santri'] || normalizedRow['nama'] || ''
        )
          .trim()
          .toLowerCase();

        const student = (nisVal && byNis.get(nisVal)) || (nameVal && byName.get(nameVal));
        if (!student) return;

        const current = nextRecords[student.id] || getStudentRecord(student);
        const updatedScores: KepribadianScoresMap = { ...current.scores };

        ALL_ASPEK_KEPRIBADIAN.forEach((a) => {
          const valRaw = normalizedRow[a.label.toLowerCase()];
          const num = parseInt(String(valRaw), 10);
          if (Number.isFinite(num) && num >= 1 && num <= 4) {
            updatedScores[a.id] = num;
          }
        });

        nextRecords[student.id] = {
          ...current,
          nis: student.nis || current.nis || '',
          nama: student.nama,
          kelas: student.kelas || '',
          lembaga: normalizeLembagaCode(student.tingkat),
          scores: updatedScores,
        };
        newDirty.add(student.id);
        matchedCount++;
      });

      setRecordsMap(nextRecords);
      setDirtyStudentIds(newDirty);

      toast({
        title: 'Import Excel Berhasil',
        description: `${matchedCount} santri cocok dan nilainya dimuat ke tabel. Klik "Simpan Perubahan" untuk menyimpan ke database.`,
      });
    } catch (err) {
      console.error('[RaportKepribadian] Gagal import Excel:', err);
      toast({
        title: 'Gagal membaca file Excel',
        description: 'Pastikan format file .xlsx valid dan memiliki kolom NIS / Nama Santri.',
        variant: 'destructive',
      });
    }
  };

  // Open & Save Settings
  const handleOpenSettings = () => {
    setSettingsDraft(JSON.parse(JSON.stringify(settings)));
    setSettingsLembagaTab(lembagaFilter === 'ALL' ? 'MTA' : lembagaFilter);
    setIsSettingsOpen(true);
  };

  const handleSaveSettings = async () => {
    setIsSavingSettings(true);
    try {
      await docsApi.set(SETTINGS_DOC_PATH, SETTINGS_DOC_ID, settingsDraft);
      setSettings(settingsDraft);
      setIsSettingsOpen(false);
      toast({
        title: 'Pengaturan Disimpan',
        description: 'Pengaturan kop, rumus poin pelanggaran, dan wali kelas berhasil diperbarui.',
      });
    } catch (err) {
      console.error('[RaportKepribadian] Gagal simpan settings:', err);
      toast({ title: 'Gagal menyimpan pengaturan', variant: 'destructive' });
    } finally {
      setIsSavingSettings(false);
    }
  };

  // All distinct classes across all students for Wali Kelas settings
  const allClassesForSettings = useMemo(() => {
    const set = new Set<string>(Object.keys(systemWaliKelasMap));
    students.forEach((s) => {
      if (s.kelas) set.add(s.kelas.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b, 'id', { numeric: true }));
  }, [students, systemWaliKelasMap]);

  return (
    <div className="p-4 md:p-6 space-y-5 max-w-[1600px] mx-auto">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white dark:bg-card p-5 rounded-xl border shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-50 flex items-center gap-2">
            <FileText className="w-6 h-6 text-emerald-700 dark:text-emerald-400" />
            Raport Kepribadian Santri
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Penilaian Akhlak (6 aspek) &amp; Kepribadian (4 aspek) terintegrasi poin pelanggaran kedisiplinan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleOpenSettings}>
            <Settings className="w-4 h-4 mr-1.5" />
            Pengaturan &amp; Wali Kelas
          </Button>
          <Button variant="outline" size="sm" onClick={() => fileInputRef.current?.click()}>
            <Upload className="w-4 h-4 mr-1.5" />
            Import Excel
          </Button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls"
            className="hidden"
            onChange={handleImportExcel}
          />
          <Button variant="outline" size="sm" onClick={handleExportExcel}>
            <FileSpreadsheet className="w-4 h-4 mr-1.5" />
            Export Excel
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={handleBatchDownloadPdf}
            disabled={isGeneratingBatch || filteredStudents.length === 0}
          >
            <Printer className="w-4 h-4 mr-1.5" />
            {isGeneratingBatch
              ? `Mencetak (${batchProgress.current}/${batchProgress.total})...`
              : `Cetak Massal (${filteredStudents.length})`}
          </Button>
          <Button
            size="sm"
            onClick={handleSaveChanges}
            disabled={isSaving || dirtyStudentIds.size === 0}
            className="bg-emerald-700 hover:bg-emerald-800 text-white"
          >
            <Save className="w-4 h-4 mr-1.5" />
            {isSaving
              ? 'Menyimpan...'
              : dirtyStudentIds.size > 0
              ? `Simpan Perubahan (${dirtyStudentIds.size})`
              : 'Tersimpan'}
          </Button>
        </div>
      </div>

      {/* Info Rumus Aktif */}
      <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-4 py-2.5 rounded-lg text-xs text-emerald-900 dark:text-emerald-100">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-emerald-700 dark:text-emerald-300 shrink-0" />
          <span>
            <strong>Rumus Aktif:</strong> Skor 1–4 (1=Kurang, 2=Cukup, 3=Baik, 4=Sangat Baik) •
            Toleransi Pelanggaran: <strong>{settings.penaltyRule.graceThreshold} poin</strong> •
            Pengurang di atas batas: <strong>{settings.penaltyRule.penaltyWeight} nilai/poin</strong>
          </span>
        </div>
        <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
          <span>A: 90–100</span>
          <span>•</span>
          <span>B: 80–89</span>
          <span>•</span>
          <span>C: 70–79</span>
          <span>•</span>
          <span>D: &lt;70</span>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 bg-white dark:bg-card p-4 rounded-xl border shadow-sm">
        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Lembaga</Label>
          <Select
            value={lembagaFilter}
            onValueChange={(val) => setLembagaFilter(val as LembagaCode | 'ALL')}
          >
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {LEMBAGA_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Kelas</Label>
          <Select value={kelasFilter} onValueChange={setKelasFilter}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kelas</SelectItem>
              {availableKelas.map((k) => (
                <SelectItem key={k} value={k}>
                  {k}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Tahun Pelajaran</Label>
          <Select value={tahunAjaran} onValueChange={setTahunAjaran}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {TAHUN_AJARAN_OPTIONS.map((t) => (
                <SelectItem key={t} value={t}>
                  {t}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Semester</Label>
          <Select value={semester} onValueChange={(v) => setSemester(v as '1' | '2')}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Semester 1 (Ganjil)</SelectItem>
              <SelectItem value="2">Semester 2 (Genap)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Ukuran Kertas PDF</Label>
          <Select value={paperSize} onValueChange={(v) => setPaperSize(v as 'a4' | 'f4')}>
            <SelectTrigger className="mt-1">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="a4">A4 (210 × 297 mm)</SelectItem>
              <SelectItem value="f4">F4 (215 × 330 mm)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div>
          <Label className="text-xs text-slate-600 dark:text-slate-300">Cari Santri / NIS</Label>
          <div className="relative mt-1">
            <Search className="w-4 h-4 text-slate-600 dark:text-slate-300 absolute left-2.5 top-2.5" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Nama atau NIS..."
              className="pl-8"
            />
          </div>
        </div>
      </div>

      {/* Main Grid Table */}
      <div className="bg-white dark:bg-card rounded-xl border shadow-sm overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 border-b bg-slate-50 dark:bg-muted/50">
          <div className="text-sm font-medium text-slate-700 dark:text-slate-200">
            Menampilkan <strong>{filteredStudents.length}</strong> santri
            {kelasFilter !== 'ALL' && (
              <span className="ml-2 text-slate-600 dark:text-slate-300">
                • Wali Kelas: <strong>{getWaliKelasForClass(kelasFilter)}</strong>
              </span>
            )}
          </div>
          <Button variant="ghost" size="sm" onClick={loadRecords} disabled={loadingRecords}>
            <RefreshCw className={`w-3.5 h-3.5 mr-1.5 ${loadingRecords ? 'animate-spin' : ''}`} />
            Muat Ulang
          </Button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-slate-100 dark:bg-muted text-slate-700 dark:text-slate-200 border-b">
                <th className="p-2 text-center border-r w-10">No</th>
                <th className="p-2 text-left border-r min-w-[95px]">NIS</th>
                <th className="p-2 text-left border-r min-w-[170px] sticky left-0 bg-slate-100 dark:bg-muted z-10">
                  Nama Santri
                </th>
                <th className="p-2 text-center border-r min-w-[80px]">Kelas</th>
                {ALL_ASPEK_KEPRIBADIAN.map((aspek) => (
                  <th
                    key={aspek.id}
                    className={`p-1.5 text-center border-r min-w-[74px] ${
                      aspek.bagian === 'A' ? 'bg-emerald-50/80 dark:bg-emerald-950/30' : 'bg-sky-50/80 dark:bg-sky-950/30'
                    }`}
                    title={`${aspek.bagian === 'A' ? 'Akhlak' : 'Kepribadian'}: ${aspek.label}`}
                  >
                    <div className="text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                      {aspek.bagian === 'A' ? 'Akhlak' : 'Pribadi'}
                    </div>
                    <div className="leading-tight font-bold text-slate-800 dark:text-slate-100">{aspek.label}</div>
                  </th>
                ))}
                <th className="p-2 text-center border-r min-w-[68px]">Skor Awal</th>
                <th className="p-2 text-center border-r min-w-[88px]" title="Otomatis dari sistem, bisa diubah manual">
                  Poin Pelanggaran
                </th>
                <th className="p-2 text-center border-r min-w-[72px]">Skor Akhir</th>
                <th className="p-2 text-center border-r min-w-[62px]">Predikat</th>
                <th className="p-2 text-center min-w-[92px]">Cetak PDF</th>
              </tr>
            </thead>
            <tbody>
              {loadingStudents || loadingRecords ? (
                <tr>
                  <td colSpan={19} className="p-8 text-center text-slate-600 dark:text-slate-300">
                    Memuat data santri dan nilai kepribadian...
                  </td>
                </tr>
              ) : filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={19} className="p-8 text-center text-slate-600 dark:text-slate-300">
                    Tidak ada santri yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredStudents.map((s, idx) => {
                  const rec = getStudentRecord(s);
                  const poin = getEffectivePoinPelanggaran(s, rec);
                  const summary = calculateKepribadianSummary(
                    rec.scores,
                    poin,
                    settings.penaltyRule
                  );
                  const isDirty = dirtyStudentIds.has(s.id);
                  const hasOverride =
                    rec.poinPelanggaranOverride !== null &&
                    rec.poinPelanggaranOverride !== undefined;

                  return (
                    <tr
                      key={s.id}
                      className={`border-b hover:bg-slate-50/80 dark:hover:bg-muted/50 ${
                        isDirty ? 'bg-amber-50/40 dark:bg-amber-950/30' : ''
                      }`}
                    >
                      <td className="p-2 text-center border-r text-slate-600 dark:text-slate-300">{idx + 1}</td>
                      <td className="p-2 border-r font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        {s.nis || '-'}
                      </td>
                      <td className="p-2 border-r font-medium text-slate-900 dark:text-slate-50 sticky left-0 bg-white dark:bg-card z-10">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRubrikAspekId(null);
                              setRubrikStudentIndex(idx);
                            }}
                            className="truncate max-w-[160px] text-left hover:text-emerald-700 hover:underline focus:outline-none"
                            title={`${s.nama} — Klik untuk buka Mode Kartu Rubrik`}
                          >
                            {s.nama}
                          </button>
                          {isDirty && (
                            <span
                              className="w-2 h-2 rounded-full bg-amber-500 shrink-0"
                              title="Belum disimpan"
                            />
                          )}
                        </div>
                      </td>
                      <td className="p-2 text-center border-r text-slate-700 dark:text-slate-200">{s.kelas || '-'}</td>

                      {ALL_ASPEK_KEPRIBADIAN.map((aspek) => {
                        const val = rec.scores?.[aspek.id] || '';
                        return (
                          <td key={aspek.id} className="p-1 border-r text-center">
                            <input
                              type="number"
                              min={1}
                              max={4}
                              value={val}
                              onChange={(e) => handleScoreChange(s, aspek.id, e.target.value)}
                              className="w-12 h-7 text-center border rounded text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                              placeholder="-"
                            />
                          </td>
                        );
                      })}

                      <td className="p-2 text-center border-r font-medium text-slate-600 dark:text-slate-300">
                        {summary.isComplete ? summary.skorAwal.toFixed(1) : '-'}
                      </td>

                      <td className="p-1 border-r text-center">
                        <div className="flex items-center justify-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={hasOverride ? rec.poinPelanggaranOverride ?? 0 : poin}
                            onChange={(e) => handlePoinOverrideChange(s, e.target.value)}
                            className={`w-14 h-7 text-center border rounded text-xs font-medium focus:outline-none focus:ring-2 focus:ring-amber-500 ${
                              poin > settings.penaltyRule.graceThreshold
                                ? 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-300'
                                : 'border-slate-200 dark:border-border text-slate-700 dark:text-slate-200'
                            }`}
                            title={
                              hasOverride
                                ? 'Nilai override manual (kosongkan untuk kembali ke poin sistem)'
                                : `Otomatis dari sistem (${s.points || 0} poin)`
                            }
                          />
                        </div>
                      </td>

                      <td className="p-2 text-center border-r font-bold text-slate-900 dark:text-slate-50">
                        {summary.isComplete ? summary.skorAkhir.toFixed(1) : '-'}
                      </td>

                      <td className="p-2 text-center border-r">
                        {summary.isComplete ? (
                          <span
                            className={`inline-block px-2 py-0.5 rounded border font-bold ${getPredikatBadgeClass(
                              summary.predikatAkhir
                            )}`}
                          >
                            {summary.predikatAkhir}
                          </span>
                        ) : (
                          <span className="text-slate-600 dark:text-slate-300">-</span>
                        )}
                      </td>

                      <td className="p-1.5 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Isi Nilai via Kartu Rubrik"
                            onClick={() => {
                              setEditingRubrikAspekId(null);
                              setRubrikStudentIndex(idx);
                            }}
                          >
                            <BookOpen className="w-3.5 h-3.5 text-sky-700 dark:text-sky-400" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Preview PDF"
                            onClick={() => handlePreviewPdf(s)}
                          >
                            <Eye className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7"
                            title="Download PDF"
                            onClick={() => handleDownloadSinglePdf(s)}
                          >
                            <Download className="w-3.5 h-3.5 text-emerald-700 dark:text-emerald-400" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Preview PDF */}
      <Dialog open={isPreviewOpen} onOpenChange={setIsPreviewOpen}>
        <DialogContent className="max-w-4xl h-[88vh] flex flex-col">
          <DialogHeader>
            <DialogTitle>Preview Rapot Kepribadian — {previewStudentName}</DialogTitle>
            <DialogDescription>
              Semester {semester} • Tahun Pelajaran {tahunAjaran}
            </DialogDescription>
          </DialogHeader>
          <div className="flex-1 border rounded-lg overflow-hidden bg-slate-100 dark:bg-muted">
            {previewPdfUrl && (
              <iframe
                src={previewPdfUrl}
                title="Preview Rapot Kepribadian"
                className="w-full h-full"
              />
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Pengaturan Rapot Kepribadian */}
      <Dialog open={isSettingsOpen} onOpenChange={setIsSettingsOpen}>
        <DialogContent className="max-w-3xl max-h-[88vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Pengaturan Rapot Kepribadian</DialogTitle>
            <DialogDescription>
              Atur rumus pengurang poin pelanggaran, tanggal rapor, kop per lembaga, serta koreksi nama Wali Kelas.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-6 py-2">
            {/* 1. Rumus Poin Pelanggaran */}
            <div className="p-4 rounded-lg border bg-amber-50/50 dark:bg-amber-950/30 space-y-3">
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-50 flex items-center gap-2">
                <ShieldAlert className="w-4 h-4 text-amber-700 dark:text-amber-400" />
                Rumus Pengurangan Poin Pelanggaran
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                <code>Skor Akhir = Skor Awal - (max(0, Poin - Toleransi) × Bobot)</code>
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label className="text-xs">Batas Toleransi (Poin)</Label>
                  <Input
                    type="number"
                    min={0}
                    value={settingsDraft.penaltyRule.graceThreshold}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        penaltyRule: {
                          ...prev.penaltyRule,
                          graceThreshold: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="mt-1 bg-white dark:bg-card"
                  />
                </div>
                <div>
                  <Label className="text-xs">Bobot Pengurang per Poin di Atas Batas</Label>
                  <Input
                    type="number"
                    min={0}
                    step={0.1}
                    value={settingsDraft.penaltyRule.penaltyWeight}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        penaltyRule: {
                          ...prev.penaltyRule,
                          penaltyWeight: Math.max(0, Number(e.target.value) || 0),
                        },
                      }))
                    }
                    className="mt-1 bg-white dark:bg-card"
                  />
                </div>
              </div>
            </div>

            {/* 2. Tempat & Tanggal Cetak */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <Label className="text-xs">Tempat Cetak</Label>
                <Input
                  value={settingsDraft.tempatDefault}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, tempatDefault: e.target.value }))
                  }
                  className="mt-1"
                />
              </div>
              <div>
                <Label className="text-xs">Tanggal Cetak Rapot</Label>
                <Input
                  value={settingsDraft.tanggalDefault}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({ ...prev, tanggalDefault: e.target.value }))
                  }
                  placeholder="19 Desember 2025"
                  className="mt-1"
                />
              </div>
            </div>

            {/* 3. Kop Surat & Kepala Madrasah per Lembaga */}
            <div className="p-4 rounded-lg border space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-50">Kop Surat &amp; Kepala Lembaga</h3>
                <div className="flex gap-1">
                  {(['MTA', 'SDITA', 'SMPITA', 'SMAITA'] as LembagaCode[]).map((code) => (
                    <Button
                      key={code}
                      type="button"
                      size="sm"
                      variant={settingsLembagaTab === code ? 'default' : 'outline'}
                      onClick={() => setSettingsLembagaTab(code)}
                      className="h-7 text-xs"
                    >
                      {code}
                    </Button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <Label className="text-xs">Nama Lembaga di Kop</Label>
                  <Input
                    value={settingsDraft.lembagaKop[settingsLembagaTab]?.namaLembagaKop || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        lembagaKop: {
                          ...prev.lembagaKop,
                          [settingsLembagaTab]: {
                            ...prev.lembagaKop[settingsLembagaTab],
                            namaLembagaKop: e.target.value,
                          },
                        },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Nama Lembaga di Judul Rapot</Label>
                  <Input
                    value={settingsDraft.lembagaKop[settingsLembagaTab]?.namaLembagaJudul || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        lembagaKop: {
                          ...prev.lembagaKop,
                          [settingsLembagaTab]: {
                            ...prev.lembagaKop[settingsLembagaTab],
                            namaLembagaJudul: e.target.value,
                          },
                        },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Nama Kepala Madrasah / Sekolah</Label>
                  <Input
                    value={settingsDraft.lembagaKop[settingsLembagaTab]?.kepalaMadrasah || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        lembagaKop: {
                          ...prev.lembagaKop,
                          [settingsLembagaTab]: {
                            ...prev.lembagaKop[settingsLembagaTab],
                            kepalaMadrasah: e.target.value,
                          },
                        },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Alamat Kop</Label>
                  <Input
                    value={settingsDraft.lembagaKop[settingsLembagaTab]?.alamat || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        lembagaKop: {
                          ...prev.lembagaKop,
                          [settingsLembagaTab]: {
                            ...prev.lembagaKop[settingsLembagaTab],
                            alamat: e.target.value,
                          },
                        },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label className="text-xs">Telepon &amp; Email Kop</Label>
                  <Input
                    value={settingsDraft.lembagaKop[settingsLembagaTab]?.telpEmail || ''}
                    onChange={(e) =>
                      setSettingsDraft((prev) => ({
                        ...prev,
                        lembagaKop: {
                          ...prev.lembagaKop,
                          [settingsLembagaTab]: {
                            ...prev.lembagaKop[settingsLembagaTab],
                            telpEmail: e.target.value,
                          },
                        },
                      }))
                    }
                    className="mt-1"
                  />
                </div>
              </div>
            </div>

            {/* 4. Wali Kelas per Kelas (Auto dari sistem + Koreksi manual) */}
            <div className="p-4 rounded-lg border space-y-3">
              <div>
                <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-50">
                  Wali Kelas per Kelas (Otomatis dari Sistem &amp; Koreksi Manual)
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Otomatis mengambil Wali Kelas dari Kelola Kelas. Isi kolom koreksi jika nama atau gelar perlu disesuaikan.
                </p>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 max-h-60 overflow-y-auto pr-1">
                {allClassesForSettings.map((cls) => {
                  const autoVal = systemWaliKelasMap[cls] || '';
                  const overrideVal = settingsDraft.waliKelasOverride?.[cls] || '';
                  return (
                    <div key={cls} className="p-2 border rounded-md bg-slate-50/70 dark:bg-muted/50 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-bold text-slate-800 dark:text-slate-100">{cls}</span>
                        <span className="text-[11px] text-slate-600 dark:text-slate-300 truncate max-w-[180px]">
                          Sistem: {autoVal || 'Belum diatur'}
                        </span>
                      </div>
                      <Input
                        value={overrideVal}
                        onChange={(e) =>
                          setSettingsDraft((prev) => ({
                            ...prev,
                            waliKelasOverride: {
                              ...prev.waliKelasOverride,
                              [cls]: e.target.value,
                            },
                          }))
                        }
                        placeholder={autoVal || 'Isi koreksi nama wali kelas...'}
                        className="h-8 text-xs bg-white dark:bg-card"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsSettingsOpen(false)}>
              Batal
            </Button>
            <Button
              onClick={handleSaveSettings}
              disabled={isSavingSettings}
              className="bg-emerald-700 hover:bg-emerald-800 text-white"
            >
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              {isSavingSettings ? 'Menyimpan...' : 'Simpan Pengaturan'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal Mode Kartu Rubrik (Per Santri) */}
      <Dialog
        open={rubrikStudentIndex !== null && Boolean(filteredStudents[rubrikStudentIndex])}
        onOpenChange={(open) => {
          if (!open) {
            setRubrikStudentIndex(null);
            setEditingRubrikAspekId(null);
          }
        }}
      >
        <DialogContent className="max-w-3xl max-h-[92vh] flex flex-col p-0 overflow-hidden">
          {rubrikStudentIndex !== null &&
            filteredStudents[rubrikStudentIndex] &&
            (() => {
              const s = filteredStudents[rubrikStudentIndex];
              const rec = getStudentRecord(s);
              const poin = getEffectivePoinPelanggaran(s, rec);
              const summary = calculateKepribadianSummary(rec.scores, poin, settings.penaltyRule);

              const getRubrik = (aspekId: string): KepribadianRubrikItem =>
                settings.rubrikCustom?.[aspekId] ||
                DEFAULT_KEPRIBADIAN_RUBRIK[aspekId] || {
                  arahan: 'Amati sikap dan perilaku santri sehari-hari.',
                  indikator: {
                    1: 'Perlu pembinaan intensif.',
                    2: 'Cukup baik, perlu bimbingan.',
                    3: 'Baik dan konsisten.',
                    4: 'Sangat baik dan menjadi teladan.',
                  },
                };

              const toggleHelp = (aspekId: string) => {
                setExpandedHelpIds((prev) => {
                  const next = new Set(prev);
                  if (next.has(aspekId)) next.delete(aspekId);
                  else next.add(aspekId);
                  return next;
                });
              };

              const handleSaveInlineRubrik = async (aspekId: string) => {
                if (!rubrikEditDraft) return;
                setIsSavingRubrikEdit(true);
                try {
                  const nextSettings: KepribadianSettings = {
                    ...settings,
                    rubrikCustom: {
                      ...(settings.rubrikCustom || {}),
                      [aspekId]: rubrikEditDraft,
                    },
                  };
                  await docsApi.set(SETTINGS_DOC_PATH, SETTINGS_DOC_ID, nextSettings);
                  setSettings(nextSettings);
                  setEditingRubrikAspekId(null);
                  setRubrikEditDraft(null);
                  toast({ title: 'Rubrik aspek diperbarui' });
                } catch {
                  toast({ title: 'Gagal menyimpan rubrik', variant: 'destructive' });
                } finally {
                  setIsSavingRubrikEdit(false);
                }
              };

              const renderRubrikCard = (aspek: KepribadianAspek, globalNo: number) => {
                const currentScore = Number(rec.scores?.[aspek.id] || 0) as 0 | 1 | 2 | 3 | 4;
                const rubrik = getRubrik(aspek.id);
                const isHelpOpen = expandedHelpIds.has(aspek.id);
                const isEditingThis = editingRubrikAspekId === aspek.id && rubrikEditDraft;

                return (
                  <div
                    key={aspek.id}
                    className="rounded-xl border border-slate-200 dark:border-border bg-white dark:bg-card p-4 space-y-3 shadow-sm"
                  >
                    {/* Card Header: Title + 1..4 Score Buttons + Help */}
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
                      <div className="font-semibold text-slate-900 dark:text-slate-50 text-sm sm:text-base">
                        {globalNo}. {aspek.label}
                        {currentScore > 0 && (
                          <span className="ml-2 text-xs font-medium text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 px-2 py-0.5 rounded-full">
                            {getItemPredikatLabel(currentScore)}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5">
                        {([1, 2, 3, 4] as const).map((scoreNum) => {
                          const isActive = currentScore === scoreNum;
                          return (
                            <button
                              key={scoreNum}
                              type="button"
                              onClick={() => handleScoreChange(s, aspek.id, String(scoreNum))}
                              className={`w-9 h-9 rounded-lg border text-sm font-bold transition-all ${
                                isActive
                                  ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm scale-105'
                                  : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border hover:border-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              }`}
                            >
                              {scoreNum}
                            </button>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => toggleHelp(aspek.id)}
                          title="Lihat semua indikator skor 1–4"
                          className={`ml-1 w-8 h-8 rounded-full flex items-center justify-center border transition-colors ${
                            isHelpOpen
                              ? 'bg-primary text-primary-foreground border-primary'
                              : 'text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'
                          }`}
                        >
                          <HelpCircle className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    {isEditingThis ? (
                      <div className="p-3 rounded-lg border border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/30 space-y-2.5 text-xs">
                        <div>
                          <Label className="text-xs font-semibold">Arahan / Fokus Pengamatan</Label>
                          <Input
                            value={rubrikEditDraft.arahan}
                            onChange={(e) =>
                              setRubrikEditDraft({ ...rubrikEditDraft, arahan: e.target.value })
                            }
                            className="mt-1 bg-white dark:bg-card text-xs"
                          />
                        </div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {([1, 2, 3, 4] as const).map((lvl) => (
                            <div key={lvl}>
                              <Label className="text-[11px]">Indikator Skor {lvl}</Label>
                              <Input
                                value={rubrikEditDraft.indikator[lvl]}
                                onChange={(e) =>
                                  setRubrikEditDraft({
                                    ...rubrikEditDraft,
                                    indikator: {
                                      ...rubrikEditDraft.indikator,
                                      [lvl]: e.target.value,
                                    },
                                  })
                                }
                                className="mt-0.5 bg-white dark:bg-card text-xs h-8"
                              />
                            </div>
                          ))}
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            className="h-7 text-xs"
                            onClick={() => {
                              setEditingRubrikAspekId(null);
                              setRubrikEditDraft(null);
                            }}
                          >
                            Batal
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            className="h-7 text-xs bg-emerald-700 hover:bg-emerald-800 text-white"
                            disabled={isSavingRubrikEdit}
                            onClick={() => handleSaveInlineRubrik(aspek.id)}
                          >
                            {isSavingRubrikEdit ? 'Menyimpan...' : 'Simpan Rubrik'}
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        {/* Arahan / Fokus Pengamatan Box */}
                        <div className="rounded-lg border border-emerald-200 dark:border-emerald-800 bg-emerald-50/50 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs space-y-1">
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5 uppercase tracking-wide text-[11px]">
                              <MessageSquare className="w-3.5 h-3.5" />
                              Arahan / Fokus Pengamatan:
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingRubrikAspekId(aspek.id);
                                setRubrikEditDraft(JSON.parse(JSON.stringify(rubrik)));
                              }}
                              className="text-emerald-700 dark:text-emerald-300 hover:underline font-medium text-[11px]"
                            >
                              edit
                            </button>
                          </div>
                          <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{rubrik.arahan}</p>
                        </div>

                        {/* Indikator Skor Aktif / Semua Skor */}
                        {isHelpOpen ? (
                          <div className="rounded-lg border border-slate-200 dark:border-border bg-slate-50 dark:bg-muted/50 px-3.5 py-2.5 text-xs space-y-1.5">
                            {([4, 3, 2, 1] as const).map((lvl) => (
                              <div
                                key={lvl}
                                className={`${
                                  currentScore === lvl
                                    ? 'font-semibold text-emerald-800 dark:text-emerald-200'
                                    : 'text-slate-600 dark:text-slate-300'
                                }`}
                              >
                                <span className="font-bold">Skor {lvl}:</span> {rubrik.indikator[lvl]}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-lg border border-emerald-100 dark:border-emerald-800 bg-emerald-50/20 dark:bg-emerald-950/30 px-3.5 py-2 text-xs text-slate-700 dark:text-slate-200">
                            {currentScore > 0 ? (
                              <span>
                                <strong className="text-emerald-900 dark:text-emerald-100">
                                  Indikator Skor {currentScore}:
                                </strong>{' '}
                                {rubrik.indikator[currentScore as 1 | 2 | 3 | 4]}
                              </span>
                            ) : (
                              <span className="text-slate-600 dark:text-slate-300 italic">
                                Pilih skor 1–4 di atas untuk melihat indikator penilaian.
                              </span>
                            )}
                          </div>
                        )}
                      </>
                    )}
                  </div>
                );
              };

              return (
                <>
                  {/* Modal Header */}
                  <DialogHeader className="px-6 py-4 border-b bg-slate-50 dark:bg-muted/50 shrink-0">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pr-6">
                      <div>
                        <DialogTitle className="flex items-center gap-2 text-base sm:text-lg text-slate-900 dark:text-slate-50">
                          <BookOpen className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
                          Rubrik Penilaian Kepribadian (10 kriteria aktif)
                        </DialogTitle>
                        <DialogDescription className="mt-1 text-xs sm:text-sm text-slate-600 dark:text-slate-300">
                          <strong>{s.nama}</strong> • NIS: {s.nis || '-'} • Kelas: {s.kelas || '-'}
                        </DialogDescription>
                      </div>
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-300 bg-white dark:bg-card border px-2.5 py-1 rounded-md self-start sm:self-center">
                        Santri {rubrikStudentIndex + 1} dari {filteredStudents.length}
                      </span>
                    </div>
                  </DialogHeader>

                  {/* Scrollable Rubric Cards */}
                  <div className="flex-1 overflow-y-auto px-6 py-4 space-y-5 bg-slate-50/40 dark:bg-muted/50">
                    <div className="space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-200 border-b border-emerald-200 dark:border-emerald-800 pb-1">
                        A. Penilaian Akhlak (6 Aspek)
                      </h4>
                      {ASPEK_AKHLAK.map((aspek, i) => renderRubrikCard(aspek, i + 1))}
                    </div>

                    <div className="space-y-3 pt-2">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-sky-800 dark:text-sky-200 border-b border-sky-200 dark:border-sky-800 pb-1">
                        B. Penilaian Kepribadian (4 Aspek)
                      </h4>
                      {ASPEK_KEPRIBADIAN.map((aspek, i) => renderRubrikCard(aspek, i + 7))}
                    </div>
                  </div>

                  {/* Sticky Summary & Navigation Footer */}
                  <div className="px-6 py-3 border-t bg-white dark:bg-card flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 shrink-0">
                    <div className="flex flex-wrap items-center gap-3 text-xs">
                      <span>
                        Akhlak: <strong>{summary.totalA > 0 ? summary.skorA.toFixed(1) : '-'}</strong>
                      </span>
                      <span>
                        Kepribadian:{' '}
                        <strong>{summary.totalB > 0 ? summary.skorB.toFixed(1) : '-'}</strong>
                      </span>
                      <span>
                        Pelanggaran: <strong className="text-rose-700 dark:text-rose-300">{poin}</strong>
                      </span>
                      <span>
                        Skor Akhir:{' '}
                        <strong className="text-slate-900 dark:text-slate-50">
                          {summary.isComplete ? summary.skorAkhir.toFixed(1) : '-'}
                        </strong>
                      </span>
                      {summary.isComplete && (
                        <span
                          className={`px-2 py-0.5 rounded border font-bold ${getPredikatBadgeClass(
                            summary.predikatAkhir
                          )}`}
                        >
                          Predikat {summary.predikatAkhir}
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2 justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={rubrikStudentIndex <= 0}
                        onClick={() => {
                          setEditingRubrikAspekId(null);
                          setRubrikStudentIndex((prev) => (prev !== null ? prev - 1 : null));
                        }}
                      >
                        <ChevronLeft className="w-4 h-4 mr-1" />
                        Sebelumnya
                      </Button>

                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={async () => {
                          if (dirtyStudentIds.size > 0) await handleSaveChanges();
                          setRubrikStudentIndex(null);
                        }}
                        disabled={isSaving}
                      >
                        Simpan &amp; Tutup
                      </Button>

                      {rubrikStudentIndex < filteredStudents.length - 1 ? (
                        <Button
                          type="button"
                          size="sm"
                          className="bg-emerald-700 hover:bg-emerald-800 text-white"
                          disabled={isSaving}
                          onClick={async () => {
                            if (dirtyStudentIds.size > 0) await handleSaveChanges();
                            setEditingRubrikAspekId(null);
                            setRubrikStudentIndex((prev) => (prev !== null ? prev + 1 : null));
                          }}
                        >
                          Simpan &amp; Lanjut
                          <ChevronRight className="w-4 h-4 ml-1" />
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          size="sm"
                          className="bg-emerald-700 hover:bg-emerald-800 text-white"
                          disabled={isSaving}
                          onClick={async () => {
                            if (dirtyStudentIds.size > 0) await handleSaveChanges();
                            setRubrikStudentIndex(null);
                          }}
                        >
                          <CheckCircle2 className="w-4 h-4 mr-1" />
                          Selesai
                        </Button>
                      )}
                    </div>
                  </div>
                </>
              );
            })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
