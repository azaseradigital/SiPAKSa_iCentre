import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { getStudents } from '@/services/globalStudentCache';
// Profil pengguna (termasuk santriId untuk orang tua) dibaca dari tabel D1 `users`
// lewat userProfileService — bukan lagi dari node RTDB `users/{uid}`.
import { getUserProfile } from '@/services/userProfileService';
import { cacheService } from '@/services/cacheService';
import { useAuth } from '@/contexts/AuthContext';
import * as XLSX from 'xlsx';
import { 
  BookOpen, 
  LayoutGrid, 
  Table, 
  Download, 
  Edit3, 
  X, 
  PenTool,
  CheckCircle2,
  GraduationCap,
  Sliders,
  Calculator,
  RefreshCw,
  Save,
  Info,
  AlertTriangle
} from 'lucide-react';

import { DEFAULT_CURRICULUM_DATA as DEFAULT_DATA, LEMBAGA_CONFIG, LembagaType, KurikulumRow } from '@/config/curriculumData';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Table as UITable, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

const JUZ_MAPPING = [
  { juz: 1, start_page: 1, end_page: 21, total_pages: 21, start_surah: "Al-Fatihah", end_surah: "Al-Baqarah" },
  { juz: 2, start_page: 22, end_page: 41, total_pages: 20, start_surah: "Al-Baqarah", end_surah: "Al-Baqarah" },
  { juz: 3, start_page: 42, end_page: 61, total_pages: 20, start_surah: "Al-Baqarah", end_surah: "Ali 'Imran" },
  { juz: 4, start_page: 62, end_page: 81, total_pages: 20, start_surah: "Ali 'Imran", end_surah: "An-Nisa'" },
  { juz: 5, start_page: 82, end_page: 101, total_pages: 20, start_surah: "An-Nisa'", end_surah: "An-Nisa'" },
  { juz: 6, start_page: 102, end_page: 121, total_pages: 20, start_surah: "An-Nisa'", end_surah: "Al-Ma'idah" },
  { juz: 7, start_page: 122, end_page: 141, total_pages: 20, start_surah: "Al-Ma'idah", end_surah: "Al-An'am" },
  { juz: 8, start_page: 142, end_page: 161, total_pages: 20, start_surah: "Al-An'am", end_surah: "Al-A'raf" },
  { juz: 9, start_page: 162, end_page: 181, total_pages: 20, start_surah: "Al-A'raf", end_surah: "Al-Anfal" },
  { juz: 10, start_page: 182, end_page: 201, total_pages: 20, start_surah: "Al-Anfal", end_surah: "At-Tawbah" },
  { juz: 11, start_page: 202, end_page: 221, total_pages: 20, start_surah: "At-Tawbah", end_surah: "Hud" },
  { juz: 12, start_page: 222, end_page: 241, total_pages: 20, start_surah: "Hud", end_surah: "Yusuf" },
  { juz: 13, start_page: 242, end_page: 261, total_pages: 20, start_surah: "Yusuf", end_surah: "Ibrahim" },
  { juz: 14, start_page: 262, end_page: 281, total_pages: 20, start_surah: "Al-Hijr", end_surah: "An-Nahl" },
  { juz: 15, start_page: 282, end_page: 301, total_pages: 20, start_surah: "Al-Isra'", end_surah: "Al-Kahf" },
  { juz: 16, start_page: 302, end_page: 321, total_pages: 20, start_surah: "Al-Kahf", end_surah: "Ta-Ha" },
  { juz: 17, start_page: 322, end_page: 341, total_pages: 20, start_surah: "Al-Anbiya'", end_surah: "Al-Hajj" },
  { juz: 18, start_page: 342, end_page: 361, total_pages: 20, start_surah: "Al-Mu'minun", end_surah: "Al-Furqan" },
  { juz: 19, start_page: 362, end_page: 381, total_pages: 20, start_surah: "Al-Furqan", end_surah: "An-Naml" },
  { juz: 20, start_page: 382, end_page: 401, total_pages: 20, start_surah: "An-Naml", end_surah: "Al-Ankabut" },
  { juz: 21, start_page: 402, end_page: 421, total_pages: 20, start_surah: "Al-Ankabut", end_surah: "Al-Ahzab" },
  { juz: 22, start_page: 422, end_page: 441, total_pages: 20, start_surah: "Al-Ahzab", end_surah: "Yasin" },
  { juz: 23, start_page: 442, end_page: 461, total_pages: 20, start_surah: "Yasin", end_surah: "Az-Zumar" },
  { juz: 24, start_page: 462, end_page: 481, total_pages: 20, start_surah: "Az-Zumar", end_surah: "Fussilat" },
  { juz: 25, start_page: 482, end_page: 501, total_pages: 20, start_surah: "Ash-Shura", end_surah: "Al-Jathiyah" },
  { juz: 26, start_page: 502, end_page: 521, total_pages: 20, start_surah: "Al-Ahqaf", end_surah: "Adh-Dhariyat" },
  { juz: 27, start_page: 522, end_page: 541, total_pages: 20, start_surah: "Adh-Dhariyat", end_surah: "Al-Hadid" },
  { juz: 28, start_page: 542, end_page: 561, total_pages: 20, start_surah: "Al-Mujadilah", end_surah: "At-Tahrim" },
  { juz: 29, start_page: 562, end_page: 581, total_pages: 20, start_surah: "Al-Mulk", end_surah: "Al-Mursalat" },
  { juz: 30, start_page: 582, end_page: 604, total_pages: 23, start_surah: "An-Naba'", end_surah: "An-Nas" }
];

const CurriculumPage: React.FC = () => {
  const { role, currentUser } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const isSuperAdmin = role === 'super_admin';
  const isAdmin = role === 'admin' || role === 'super_admin';
  const isOrtu = role === 'ortu';

  // Navigation View: 'viewer' | 'calculator'
  const [activeTabMode, setActiveTabMode] = useState<'viewer' | 'calculator'>('viewer');

  // Navigation State in Viewer
  const [activeLembaga, setActiveLembaga] = useState<LembagaType>('SDITA');
  const [activeKelas, setActiveKelas] = useState<string>('all');
  const [activeView, setActiveView] = useState<'grid' | 'table'>('grid');

  // Live Data State (merged with RTDB)
  const [dataset, setDataset] = useState<Record<LembagaType, KurikulumRow[]>>(DEFAULT_DATA);
  const [saving, setSaving] = useState(false);

  // ==================== KALKULATOR STATE ====================
  const [calcLembaga, setCalcLembaga] = useState<LembagaType>('SDITA');
  const [calcYears, setCalcYears] = useState<number>(6);
  const [calcTargetJuz, setCalcTargetJuz] = useState<number>(5);
  const [calcDaysPerWeek, setCalcDaysPerWeek] = useState<number>(5);
  const [calcPagesPerJuz, setCalcPagesPerJuz] = useState<number>(20);
  const [calcDistribution, setCalcDistribution] = useState<'equal' | 'progressive' | 'frontload' | 'backload' | 'custom_min'>('equal');
  const [calcStartJuz, setCalcStartJuz] = useState<number>(30);
  const [calcDirection, setCalcDirection] = useState<'maju' | 'mundur'>('mundur');
  const [calcSequenceType, setCalcSequenceType] = useState<'sdita_pattern' | 'mundur_penuh' | 'maju_penuh'>('sdita_pattern');
  const [calcCustomMin, setCalcCustomMin] = useState<number>(0.15);
  const [previewTargets, setPreviewTargets] = useState<any[]>([]);
  const [applyingCalc, setApplyingCalc] = useState(false);

  // Sync calculator parameters dynamically when calcLembaga changes
  useEffect(() => {
    if (calcLembaga === 'SDITA') {
      setCalcYears(6);
      setCalcTargetJuz(5);
      setCalcStartJuz(30);
      setCalcDirection('mundur');
      setCalcSequenceType('sdita_pattern');
    } else if (calcLembaga === 'SMPITA') {
      setCalcYears(3);
      setCalcTargetJuz(5);
      setCalcStartJuz(30);
      setCalcDirection('mundur');
      setCalcSequenceType('sdita_pattern');
    } else if (calcLembaga === 'SMAITA') {
      setCalcYears(3);
      setCalcTargetJuz(5);
      setCalcStartJuz(30);
      setCalcDirection('mundur');
      setCalcSequenceType('sdita_pattern');
    } else if (calcLembaga === 'MTA') {
      setCalcYears(6);
      setCalcTargetJuz(30);
      setCalcStartJuz(30);
      setCalcDirection('mundur');
      setCalcSequenceType('mundur_penuh');
    }
  }, [calcLembaga]);

  // Modal Edit State
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    lembaga: LembagaType;
    kelas: string;
    periode: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2';
    tkHal: number;
    tkJuz: number;
    materi: string;
    tsHal: number;
    tsJuz: number;
    ujian: string;
  }>({
    lembaga: 'SDITA',
    kelas: '1',
    periode: 'PTS 1',
    tkHal: 0,
    tkJuz: 0,
    materi: '',
    tsHal: 0,
    tsJuz: 0,
    ujian: ''
  });

  // Auto-select Lembaga if User is Parent
  useEffect(() => {
    if (!isOrtu || !currentUser) return;
    getUserProfile(currentUser.uid)
      .then(async (profile) => {
        const studentId = profile?.santriId;
        if (!studentId) return;
        const allStuds = await getStudents({ includeInactive: true });
        const sData = allStuds.find((s: any) => s.id === studentId) as any;
        if (sData) {
          let tingkat = sData.tingkat || sData.lembaga || '';
          if (tingkat === 'SMP') tingkat = 'SMPITA';
          if (tingkat === 'SMA') tingkat = 'SMAITA';
          if (['SDITA', 'SMPITA', 'SMAITA', 'MTA'].includes(tingkat)) {
            setActiveLembaga(tingkat as LembagaType);
          }
        }
      })
      .catch((err) => console.warn('[CurriculumPage] Gagal membaca profil santri:', err));
  }, [isOrtu, currentUser]);

  // Load Overrides dari D1 (`kurikulum_raport` lewat /api/raport/kurikulum)
  // Menggunakan get + cache 30 menit karena data kurikulum jarang berubah
  const loadKurikulumData = useCallback(async () => {
    const CACHE_KEY = 'kurikulum_raport';
    const CACHE_TTL = 30 * 60 * 1000; // 30 menit

    const processSnapshot = (rawData: any) => {
      const updatedData: Record<LembagaType, KurikulumRow[]> = JSON.parse(JSON.stringify(DEFAULT_DATA));
      const normKelas = (k: any) => String(k || '').replace(/^(Kelas|MTA)\s+/i, '').trim();
      const normPeriode = (p: any) => String(p || '').replace(/^Target\s+/i, '').trim() as any;

      Object.values(rawData).forEach((row: any) => {
        const lembaga = row.lembaga as LembagaType;
        if (!updatedData[lembaga]) return;

        const kStr = normKelas(row.kelas);
        const pStr = normPeriode(row.periode);
        const det = row.kurikulum_detail || {};
        const hal = Number(det.halaman) || 0;
        const juzVal = Number(det.target) || 0;
        const range = det.range || det.detail_per_juz || '';

        const targetRow = updatedData[lembaga].find(r => r.kelas === kStr && r.periode === pStr);
        if (!targetRow) return;

        if (row.tipe_target === 'Kelas') {
          if (det.halaman !== undefined && det.halaman !== null) targetRow.tkHal = hal;
          if (det.target !== undefined && det.target !== null) targetRow.tkJuz = juzVal;
          if (range) targetRow.materi = range;
        } else if (row.tipe_target === 'Sekolah') {
          if (det.halaman !== undefined && det.halaman !== null) targetRow.tsHal = hal;
          if (det.target !== undefined && det.target !== null) targetRow.tsJuz = juzVal;
          if (range) targetRow.ujian = range;
        }
      });
      return updatedData;
    };

    try {
      // Cek cache dulu
      const cached = cacheService.get<any>(CACHE_KEY, CACHE_TTL);
      if (cached) {
        setDataset(processSnapshot(cached));
        return;
      }

      // Fetch dari Worker API (D1)
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
      const res = await fetch(`${API_BASE}/api/raport/kurikulum`);
      const json = await res.json() as any;
      if (!json?.ok || !Array.isArray(json.data) || json.data.length === 0) return;

      // Konversi array ke object keyed by id (sama dgn format RTDB)
      const rawData: any = {};
      json.data.forEach((row: any) => {
        rawData[row.id] = {
          ...row,
          kurikulum_detail: row.kurikulum_detail || {}
        };
      });
      cacheService.set(CACHE_KEY, rawData);
      setDataset(processSnapshot(rawData));
    } catch (err) {
      console.error('[CurriculumPage] Error loading kurikulum_raport:', err);
    }
  }, []);

  useEffect(() => {
    loadKurikulumData();
  }, [loadKurikulumData]);

  // Filtered rows
  const currentLembagaConfig = LEMBAGA_CONFIG[activeLembaga] || LEMBAGA_CONFIG['SMPITA'];
  const activeRows = useMemo(() => {
    const rows = dataset[activeLembaga] || [];
    return activeKelas === 'all' ? rows : rows.filter(r => r.kelas === activeKelas);
  }, [dataset, activeLembaga, activeKelas]);

  // KPI / Stats Calculation
  const stats = useMemo(() => {
    const rows = activeRows;
    const nonUjian = rows.filter(r => r.materi !== 'UJIAN AKHIR');
    const lastRow = nonUjian[nonUjian.length - 1];
    const uniqueKelas = Array.from(new Set(rows.map(r => r.kelas)));
    
    // Parse max harian
    const maxBaris = Math.max(...nonUjian.map(r => {
      const match = r.harian.match(/(\d+)/);
      return match ? parseInt(match[1]) : 0;
    }), 0);

    const fullLembagaRows = dataset[activeLembaga] || [];
    const fullNonUjian = fullLembagaRows.filter(r => r.materi !== 'UJIAN AKHIR');
    const fullLast = fullNonUjian[fullNonUjian.length - 1];

    return {
      totalPeriode: rows.length,
      totalKelas: uniqueKelas.length,
      targetAkhirJuz: lastRow ? lastRow.tsJuz.toFixed(2) : '—',
      targetAkhirHal: lastRow ? lastRow.tsHal : '—',
      maxHarian: maxBaris > 0 ? `${maxBaris} baris` : '—',
      cakupanJuz: fullLast ? `${fullLast.tsJuz.toFixed(2)} Juz` : '—'
    };
  }, [activeRows, dataset, activeLembaga]);

  // Open Edit Modal
  const handleOpenEdit = (row: KurikulumRow) => {
    setEditForm({
      lembaga: activeLembaga,
      kelas: row.kelas,
      periode: row.periode,
      tkHal: row.tkHal,
      tkJuz: row.tkJuz,
      materi: row.materi,
      tsHal: row.tsHal,
      tsJuz: row.tsJuz,
      ujian: row.ujian
    });
    setIsEditModalOpen(true);
  };

  // Save changes to Firebase RTDB
  const handleSaveEdit = async () => {
    try {
      setSaving(true);
      const { lembaga, kelas, periode, tkHal, tkJuz, materi, tsHal, tsJuz, ujian } = editForm;

      const kelasDB = lembaga === 'MTA' ? `MTA ${kelas}` : `Kelas ${kelas}`;

      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';

      // Baca data existing dari D1 untuk cari ID yang sudah ada
      const existing = await fetch(`${API_BASE}/api/raport/kurikulum?lembaga=${encodeURIComponent(lembaga)}`).then(r => r.json()) as any;
      const rows: any[] = existing?.data || [];

      const normKelas = (k: string) => String(k || '').replace(/^(Kelas|MTA)\s+/i, '').trim();
      const normPeriode = (p: string) => String(p || '').replace(/^Target\s+/i, '').trim();

      const findId = (tipe: string) => {
        const found = rows.find(r =>
          r.lembaga === lembaga &&
          normKelas(r.kelas) === kelas &&
          normPeriode(r.periode) === periode &&
          r.tipe_target === tipe
        );
        return found?.id || crypto.randomUUID();
      };

      const payloadKelas = {
        id: findId('Kelas'),
        lembaga,
        kelas: kelasDB,
        periode,
        tipe_target: 'Kelas',
        kurikulum_detail: {
          juz: tkJuz, halaman: tkHal, target: tkJuz,
          range: materi, detail_per_juz: materi
        },
        durasi_hari: 90, bulan_ke: 1, hari_aktif: 60,
        updated_at: new Date().toISOString()
      };

      const payloadSekolah = {
        id: findId('Sekolah'),
        lembaga,
        kelas: kelasDB,
        periode,
        tipe_target: 'Sekolah',
        kurikulum_detail: {
          juz: tsJuz, halaman: tsHal, target: tsJuz,
          range: ujian, detail_per_juz: ujian
        },
        durasi_hari: 90, bulan_ke: 1, hari_aktif: 60,
        updated_at: new Date().toISOString()
      };

      await fetch(`${API_BASE}/api/raport/kurikulum`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify([payloadKelas, payloadSekolah])
      });

      // Update local state directly for instant feedback
      setDataset(prev => {
        const next = JSON.parse(JSON.stringify(prev));
        const row = (next[lembaga] || []).find((r: KurikulumRow) => r.kelas === kelas && r.periode === periode);
        if (row) {
          row.tkHal = tkHal;
          row.tkJuz = tkJuz;
          row.materi = materi;
          row.tsHal = tsHal;
          row.tsJuz = tsJuz;
          row.ujian = ujian;
        }
        return next;
      });

      // Invalidate cache setelah save agar data fresh saat reload
      cacheService.clear('kurikulum_raport');

      setIsEditModalOpen(false);
      toast({ title: 'Target kurikulum diperbarui', variant: 'success' });
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Gagal menyimpan target kurikulum',
        description: String(err?.message || err),
        variant: 'destructive',
      });
    } finally {
      setSaving(false);
    }
  };

  // ==================== AUTO CALCULATOR ALGORITHM ====================
  const getRangeTextForJuzs = (juzs: number[], direction: 'maju' | 'mundur', sequenceType?: string) => {
    if (juzs.length === 0) return '';
    let startJuz = juzs[0];
    let endJuz = juzs[juzs.length - 1];

    if (sequenceType !== 'sdita_pattern') {
      const sorted = [...juzs].sort((a, b) => direction === 'mundur' ? b - a : a - b);
      startJuz = sorted[0];
      endJuz = sorted[sorted.length - 1];
    }

    const startItem = JUZ_MAPPING.find(j => j.juz === startJuz);
    const endItem = JUZ_MAPPING.find(j => j.juz === endJuz);

    if (!startItem || !endItem) return `Juz ${juzs.join(', ')}`;

    if (sequenceType === 'sdita_pattern') {
      if (startJuz === 30 && endJuz === 30) return `QS. ${startItem.end_surah} - QS. ${endItem.start_surah}`;
      if (startJuz === 30 && endJuz === 29) return `QS. ${startItem.end_surah} - QS. ${endItem.start_surah}`;
      if (startJuz === 30 && endJuz <= 28) return `QS. ${startItem.end_surah} - QS. ${endItem.end_surah}`;
      return `QS. ${startItem.start_surah} - QS. ${endItem.end_surah}`;
    }

    return direction === 'mundur'
      ? `QS. ${startItem.end_surah} - QS. ${endItem.start_surah}`
      : `QS. ${startItem.start_surah} - QS. ${endItem.end_surah}`;
  };

  const handleCalculate = () => {
    const totalPeriods = calcYears * 4;
    if (totalPeriods <= 0) {
      toast({ title: 'Total periode harus lebih dari 0', variant: 'destructive' });
      return;
    }

    let seqJuz: number[] = [];
    if (calcSequenceType === 'sdita_pattern') {
      seqJuz.push(30, 29);
      for (let j = 1; j <= 28; j++) seqJuz.push(j);
    } else if (calcSequenceType === 'mundur_penuh') {
      for (let j = calcStartJuz; j >= 1; j--) seqJuz.push(j);
      for (let j = 30; j > calcStartJuz; j--) seqJuz.push(j);
    } else {
      for (let j = calcStartJuz; j <= 30; j++) seqJuz.push(j);
      for (let j = 1; j < calcStartJuz; j++) seqJuz.push(j);
    }

    const targetSequence = seqJuz.slice(0, calcTargetJuz);

    // Distribute Juz
    const distributedJuzVals: number[] = [];
    if (calcDistribution === 'equal') {
      const perPeriod = calcTargetJuz / totalPeriods;
      for (let p = 0; p < totalPeriods; p++) distributedJuzVals.push(perPeriod);
    } else if (calcDistribution === 'progressive') {
      const sum = (totalPeriods * (totalPeriods + 1)) / 2;
      for (let p = 0; p < totalPeriods; p++) distributedJuzVals.push((calcTargetJuz * (p + 1)) / sum);
    } else if (calcDistribution === 'frontload') {
      const sum = (totalPeriods * (totalPeriods + 1)) / 2;
      for (let p = 0; p < totalPeriods; p++) distributedJuzVals.push((calcTargetJuz * (totalPeriods - p)) / sum);
    } else if (calcDistribution === 'backload') {
      let sum = 0;
      for (let p = 1; p <= totalPeriods; p++) sum += p * p;
      for (let p = 0; p < totalPeriods; p++) distributedJuzVals.push((calcTargetJuz * (p + 1) * (p + 1)) / sum);
    } else if (calcDistribution === 'custom_min') {
      const a = calcCustomMin;
      const d = (2 * (calcTargetJuz - totalPeriods * a)) / (totalPeriods * (totalPeriods - 1));
      for (let p = 0; p < totalPeriods; p++) distributedJuzVals.push(a + p * d);
    }

    const calculatedTargets: any[] = [];
    let cumulativePages = 0;
    let cumulativeJuzVal = 0;

    const classNames = LEMBAGA_CONFIG[calcLembaga]?.kelas || [];
    let periodIndex = 0;

    for (let y = 1; y <= calcYears; y++) {
      const clsName = classNames[y - 1] || `${y}`;

      for (let p = 1; p <= 4; p++) {
        if (periodIndex >= totalPeriods) break;

        const periodName: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2' = 
          p === 1 ? 'PTS 1' : p === 2 ? 'PAS 1' : p === 3 ? 'PTS 2' : 'PAS 2';

        const periodJuzVal = distributedJuzVals[periodIndex];
        const periodPages = Math.round(periodJuzVal * calcPagesPerJuz);

        const startVal = cumulativeJuzVal;
        cumulativePages += periodPages;
        cumulativeJuzVal += periodJuzVal;
        const endVal = cumulativeJuzVal;

        const startIndex = Math.floor(startVal);
        const endIndex = Math.ceil(endVal);
        const periodJuzList: number[] = [];
        for (let idx = startIndex; idx < endIndex; idx++) {
          const currentJuz = targetSequence[idx % targetSequence.length];
          periodJuzList.push(currentJuz);
        }

        const cumulativeJuzList: number[] = targetSequence.slice(0, Math.ceil(cumulativeJuzVal));
        const rangeKelasText = getRangeTextForJuzs(periodJuzList, calcDirection, calcSequenceType);
        const rangeSekolahText = getRangeTextForJuzs(cumulativeJuzList, calcDirection, calcSequenceType);

        // Kelas
        calculatedTargets.push({
          lembaga: calcLembaga,
          kelas: clsName,
          periode: periodName,
          tipe_target: 'Kelas',
          juz: periodJuzList.join(', '),
          halaman: periodPages,
          target: Math.round(periodJuzVal * 100) / 100,
          range: rangeKelasText
        });

        // Sekolah
        calculatedTargets.push({
          lembaga: calcLembaga,
          kelas: clsName,
          periode: periodName,
          tipe_target: 'Sekolah',
          juz: cumulativeJuzList.join(', '),
          halaman: cumulativePages,
          target: Math.round(cumulativeJuzVal * 100) / 100,
          range: rangeSekolahText
        });

        periodIndex++;
      }
    }

    setPreviewTargets(calculatedTargets);
  };

  const handleApplyTargetsToDB = async () => {
    if (previewTargets.length === 0) {
      toast({ title: 'Hitung target terlebih dahulu', variant: 'destructive' });
      return;
    }

    const ok = await confirm({
      title: `Terapkan ${previewTargets.length} target?`,
      description: `Target kurikulum untuk lembaga ${calcLembaga} akan menggantikan data kurikulum lama di database.`,
      confirmLabel: 'Terapkan',
      tone: 'danger',
    });
    if (!ok) return;

    try {
      setApplyingCalc(true);
      const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';

      // Hapus data lama lembaga terpilih dari D1
      await fetch(`${API_BASE}/api/raport/kurikulum?lembaga=${encodeURIComponent(calcLembaga)}`, {
        method: 'DELETE'
      });

      // Masukkan data baru
      const newItems = previewTargets.map(item => {
        const kelasDB = item.lembaga === 'MTA' ? `MTA ${item.kelas}` : `Kelas ${item.kelas}`;
        return {
          id: crypto.randomUUID(),
          lembaga: item.lembaga,
          kelas: kelasDB,
          periode: item.periode,
          tipe_target: item.tipe_target,
          kurikulum_detail: {
            juz: item.juz, halaman: item.halaman, target: item.target,
            range: item.range, detail_per_juz: item.range
          },
          durasi_hari: 90, bulan_ke: 1, hari_aktif: 60,
          created_at: new Date().toISOString()
        };
      });

      await fetch(`${API_BASE}/api/raport/kurikulum`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newItems)
      });

      // Invalidate cache setelah bulk apply agar data fresh saat reload
      cacheService.clear('kurikulum_raport');
      // Reload data dari D1
      await loadKurikulumData();

      toast({
        title: 'Target kurikulum diterapkan',
        description: `Kurikulum ${calcLembaga} sudah diperbarui di database.`,
        variant: 'success',
      });
      setActiveTabMode('viewer');
      setActiveLembaga(calcLembaga);
      setPreviewTargets([]);
    } catch (err: any) {
      console.error(err);
      toast({
        title: 'Gagal menerapkan target kurikulum',
        description: String(err?.message || err),
        variant: 'destructive',
      });
    } finally {
      setApplyingCalc(false);
    }
  };

  // Export Excel
  const handleExportExcel = () => {
    const exportData = (dataset[activeLembaga] || []).map(r => ({
      'Lembaga': activeLembaga,
      'Kelas': `${currentLembagaConfig.label} ${r.kelas}`,
      'Periode': r.periode,
      'Bulan': r.bulan,
      'Target Harian': r.harian,
      'Materi Baru': r.materi,
      'Target Kelas (Hal)': r.tkHal,
      'Target Kelas (Juz)': r.tkJuz,
      'Target Sekolah (Hal)': r.tsHal,
      'Target Sekolah (Juz)': r.tsJuz,
      'Materi Ujian': r.ujian
    }));

    const ws = XLSX.utils.json_to_sheet(exportData);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, `Kurikulum ${activeLembaga}`);
    XLSX.writeFile(wb, `Kurikulum_Hafalan_${activeLembaga}_${new Date().toISOString().split('T')[0]}.xlsx`);
  };

  return (
    <div className="bg-slate-50 dark:bg-[#0f1117] text-slate-800 dark:text-slate-100 font-sans">
      
      {/* ── HEADER BANNER ── */}
      <div className="bg-gradient-to-r from-[#1a3a5c] to-[#2471a3] text-white shadow-md sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-11 h-11 rounded-xl bg-white/15 backdrop-blur-md flex items-center justify-center text-2xl shadow-inner border border-white/20">
              📖
            </div>
            <div>
              <h1 className="text-lg sm:text-xl font-black tracking-tight leading-none uppercase">Kurikulum Hafalan Al-Qur'an</h1>
              <p className="text-xs text-sky-100 font-medium mt-1">
                {currentLembagaConfig.nama} • {currentLembagaConfig.tahun} • Target {currentLembagaConfig.targetAkhir}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Super Admin Mode Switcher: Viewer vs Kalkulator */}
            {isSuperAdmin && (
              <div className="flex p-1 bg-white/15 rounded-xl border border-white/20 backdrop-blur-md">
                <button
                  onClick={() => setActiveTabMode('viewer')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                    activeTabMode === 'viewer'
                      ? 'bg-amber-300 text-slate-900 shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" /> Viewer Kurikulum
                </button>
                <button
                  onClick={() => setActiveTabMode('calculator')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1.5 ${
                    activeTabMode === 'calculator'
                      ? 'bg-amber-300 text-slate-900 shadow-sm'
                      : 'text-white hover:bg-white/10'
                  }`}
                >
                  <Sliders className="w-3.5 h-3.5" /> Kalkulator Target
                </button>
              </div>
            )}

            {activeTabMode === 'viewer' && (
              <button 
                onClick={handleExportExcel}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white/15 hover:bg-white/25 text-white rounded-xl text-xs font-bold transition-all border border-white/20 active:scale-95 shadow-sm"
                title="Ekspor ke Excel"
              >
                <Download className="w-4 h-4 text-amber-300" /> Ekspor Excel
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── MODE 1: VIEWER KURIKULUM ── */}
      {activeTabMode === 'viewer' && (
        <>
          {/* ── LEMBAGA HORIZONTAL TABS ── */}
          <div className="bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-white/5 shadow-xs sticky top-[calc(var(--app-header-h,57px)+16px)] z-20">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1 overflow-x-auto no-scrollbar">
              {(['SDITA', 'SMPITA', 'SMAITA', 'MTA'] as LembagaType[]).map(lem => {
                const cfg = LEMBAGA_CONFIG[lem];
                const isActive = activeLembaga === lem;
                return (
                  <button
                    key={lem}
                    onClick={() => {
                      setActiveLembaga(lem);
                      setActiveKelas('all');
                    }}
                    className={`py-3.5 px-5 text-xs sm:text-sm font-black transition-all flex items-center gap-2 border-b-2 whitespace-nowrap ${
                      isActive 
                        ? 'text-[#1a3a5c] dark:text-sky-400 border-[#1a3a5c] dark:border-sky-400 bg-slate-50/80 dark:bg-white/5' 
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white border-transparent'
                    }`}
                  >
                    <span 
                      className="w-2.5 h-2.5 rounded-full inline-block" 
                      style={{ backgroundColor: cfg.dot }}
                    />
                    {lem}
                  </button>
                );
              })}
            </div>
          </div>

          {/* ── KELAS SUB-TABS ── */}
          <div className="bg-slate-100/70 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-white/5">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 flex gap-1.5 py-2 overflow-x-auto no-scrollbar">
              <button
                onClick={() => setActiveKelas('all')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                  activeKelas === 'all'
                    ? 'bg-foreground text-background shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                Semua Kelas
              </button>
              {currentLembagaConfig.kelas.map(k => (
                <button
                  key={k}
                  onClick={() => setActiveKelas(k)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all whitespace-nowrap ${
                    activeKelas === k
                      ? 'bg-foreground text-background shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-white dark:hover:bg-slate-800'
                  }`}
                >
                  {currentLembagaConfig.label} {k}
                </button>
              ))}
            </div>
          </div>

          {/* ── MAIN CONTENT WRAPPER ── */}
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6">

            {/* ── CONTROLS & LEGEND BAR ── */}
            <div className="bg-white dark:bg-slate-900 p-4 rounded-2xl border border-slate-200/80 dark:border-white/5 shadow-xs flex flex-wrap items-center justify-between gap-4">
              
              {/* View Toggler */}
              <div className="flex items-center gap-3">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400">Tampilan:</span>
                <div className="flex p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-white/5 rounded-xl">
                  <button
                    onClick={() => setActiveView('grid')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeView === 'grid'
                        ? 'bg-white dark:bg-slate-800 text-[#1a3a5c] dark:text-sky-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5" /> Kartu
                  </button>
                  <button
                    onClick={() => setActiveView('table')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                      activeView === 'table'
                        ? 'bg-white dark:bg-slate-800 text-[#1a3a5c] dark:text-sky-400 shadow-xs'
                        : 'text-slate-500 hover:text-slate-700 dark:text-slate-400'
                    }`}
                  >
                    <Table className="w-3.5 h-3.5" /> Tabel
                  </button>
                </div>
              </div>

              {/* Color Legend */}
              <div className="flex flex-wrap items-center gap-4 text-xs font-semibold text-slate-500 dark:text-slate-400">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                  <span>Target Kelas (Per-Periode)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-purple-600" />
                  <span>Target Sekolah (Kumulatif)</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-blue-100 text-blue-800 dark:bg-blue-950/50 dark:text-blue-300">PTS</span>
                  <span>Tengah Semester</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950/50 dark:text-emerald-300">PAS</span>
                  <span>Akhir Semester</span>
                </div>
              </div>

            </div>

            {/* ── STATS SUMMARY BAR ── */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
              
              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-[#1a3a5c] dark:text-sky-400">{stats.totalPeriode}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Total Periode</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-emerald-600 dark:text-emerald-400">{stats.totalKelas}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Kelas</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-blue-600 dark:text-blue-400">{stats.targetAkhirJuz} <span className="text-xs font-bold">Juz</span></p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Target Akhir</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-purple-600 dark:text-purple-400">{stats.targetAkhirHal} <span className="text-xs font-bold">Hal</span></p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Hal. Kumulatif</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-amber-600 dark:text-amber-400">{stats.maxHarian}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Target Harian</p>
              </div>

              <div className="bg-white dark:bg-slate-900 rounded-2xl p-4 border border-slate-200/80 dark:border-white/5 shadow-xs text-center">
                <p className="text-xl sm:text-2xl font-black text-teal-600 dark:text-teal-400">{stats.cakupanJuz}</p>
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-0.5">Cakupan Total</p>
              </div>

            </div>

            {/* ── VIEW 1: GRID VIEW (KARTU PER-KELAS) ── */}
            {activeView === 'grid' && (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-in fade-in duration-200">
                {Object.entries(
                  activeRows.reduce((acc, row) => {
                    if (!acc[row.kelas]) acc[row.kelas] = [];
                    acc[row.kelas].push(row);
                    return acc;
                  }, {} as Record<string, KurikulumRow[]>)
                ).map(([k, rows]) => {
                  const kIdx = currentLembagaConfig?.kelas?.indexOf(k) ?? -1;
                  const gradColor = (kIdx >= 0 && currentLembagaConfig?.colors?.[kIdx]) ? currentLembagaConfig.colors[kIdx] : 'from-slate-600 to-slate-800';
                  const lastRow = rows[rows.length - 1];

                  return (
                    <div 
                      key={k} 
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/5 shadow-xs overflow-hidden flex flex-col justify-between hover:shadow-md transition-shadow"
                    >
                      {/* Card Header with Class Color */}
                      <div className={`p-4 bg-gradient-to-r ${gradColor} text-white flex items-center justify-between shadow-inner`}>
                        <div className="flex items-center gap-2 font-black text-base">
                          <BookOpen className="w-5 h-5 text-white/90" />
                          <span>{currentLembagaConfig.label} {k}</span>
                        </div>
                        <span className="px-2.5 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-bold tracking-wide border border-white/20">
                          Total {lastRow?.tsJuz.toFixed(2)} Juz
                        </span>
                      </div>

                      {/* Card Rows for Periods */}
                      <div className="divide-y divide-slate-100 dark:divide-white/5 flex-grow">
                        {rows.map((r, idx) => {
                          const isUjian = r.materi === 'UJIAN AKHIR';
                          const isPTS = r.periode.startsWith('PTS');

                          return (
                            <div key={idx} className="p-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors space-y-3">
                              
                              {/* Row Top: Periode + Target Box */}
                              <div className="flex items-start justify-between gap-3">
                                <div>
                                  <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-black ${
                                    isPTS 
                                      ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' 
                                      : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                  }`}>
                                    {isPTS ? <PenTool className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                                    {r.periode}
                                  </span>
                                  <div className="text-[11px] font-medium text-slate-400 mt-1">📅 {r.bulan}</div>
                                  <div className="text-[10px] font-bold text-slate-500 mt-0.5">Target: {r.harian}</div>
                                </div>

                                {/* Targets metrics */}
                                {!isUjian ? (
                                  <div className="flex items-center gap-3">
                                    {/* Target Kelas */}
                                    <div className="text-right">
                                      <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400 block">Kelas</span>
                                      <p className="text-sm font-black text-blue-600 dark:text-blue-400 leading-tight">
                                        {r.tkHal} <span className="text-[10px] font-bold text-slate-400">hal</span>
                                      </p>
                                      <span className="text-[10px] font-bold text-slate-500">({r.tkJuz.toFixed(2)} Juz)</span>
                                    </div>
                                    
                                    <div className="h-7 w-[1px] bg-slate-200 dark:bg-slate-800" />

                                    {/* Target Sekolah */}
                                    <div className="text-right">
                                      <span className="text-[9px] font-bold uppercase tracking-wider text-purple-500 block">Sekolah</span>
                                      <p className="text-sm font-black text-purple-600 dark:text-purple-400 leading-tight">
                                        {r.tsHal} <span className="text-[10px] font-bold text-slate-400">hal</span>
                                      </p>
                                      <span className="text-[10px] font-bold text-slate-500">({r.tsJuz.toFixed(2)} Juz)</span>
                                    </div>
                                  </div>
                                ) : null}
                              </div>

                              {/* Ujian Akhir Special Box */}
                              {isUjian ? (
                                <div className="p-3 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900/40 rounded-xl text-center space-y-1.5">
                                  <div className="flex items-center justify-center gap-1.5 text-xs font-black text-amber-800 dark:text-amber-300 uppercase">
                                    <GraduationCap className="w-4 h-4" />
                                    {activeLembaga === 'MTA' ? 'UJIAN AKHIR — 30 JUZ' : 'UJIAN AKHIR — JUZ 29, 30, 1, 2, 3'}
                                  </div>
                                  <div className="flex justify-center gap-6 pt-1 text-xs font-black text-amber-900 dark:text-amber-200">
                                    <div><span className="text-[10px] font-medium text-amber-600 block">Target Kelas</span>{r.tkHal} Hal ({r.tkJuz.toFixed(2)} Juz)</div>
                                    <div><span className="text-[10px] font-medium text-amber-600 block">Target Sekolah</span>{r.tsHal} Hal ({r.tsJuz.toFixed(2)} Juz)</div>
                                  </div>
                                </div>
                              ) : (
                                /* Materials details */
                                <div className="bg-slate-50 dark:bg-slate-950/40 p-2.5 rounded-xl border border-slate-100 dark:border-white/5 text-[11px] space-y-1">
                                  <div>
                                    <span className="font-bold text-slate-700 dark:text-slate-300">Materi Baru: </span>
                                    <span className="text-slate-600 dark:text-slate-400">{r.materi}</span>
                                  </div>
                                  <div>
                                    <span className="font-bold text-purple-700 dark:text-purple-300">Materi Ujian: </span>
                                    <span className="text-slate-600 dark:text-slate-400">{r.ujian}</span>
                                  </div>
                                </div>
                              )}

                              {/* Admin Edit Button */}
                              {isAdmin && (
                                <div className="flex justify-end pt-1">
                                  <button
                                    onClick={() => handleOpenEdit(r)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border border-amber-200/60 dark:border-amber-800/40 rounded-lg text-[10px] font-black transition-all active:scale-95"
                                  >
                                    <Edit3 className="w-3 h-3" /> Edit Target
                                  </button>
                                </div>
                              )}

                            </div>
                          );
                        })}
                      </div>

                    </div>
                  );
                })}
              </div>
            )}

            {/* ── VIEW 2: TABLE VIEW (TABEL DETAIL) ── */}
            {activeView === 'table' && (
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/5 shadow-xs overflow-hidden animate-in fade-in duration-200">
                <div className="overflow-x-auto">
                  <UITable className="w-full text-left text-xs font-semibold">
                    <TableHeader className="bg-muted text-muted-foreground font-bold uppercase tracking-wider text-[11px]">
                      <TableRow className="border-b-0 hover:bg-transparent">
                        <TableHead className="h-auto px-4 py-3.5 font-bold">Kelas</TableHead>
                        <TableHead className="h-auto px-4 py-3.5 text-center font-bold">Periode</TableHead>
                        <TableHead className="h-auto px-4 py-3.5 text-center font-bold">Bulan</TableHead>
                        <TableHead className="h-auto px-4 py-3.5 text-center font-bold">Target Harian</TableHead>
                        <TableHead className="h-auto px-4 py-3.5 font-bold">Materi Baru</TableHead>
                        <TableHead className="h-auto px-3 py-3.5 text-center text-sky-200 font-bold">TK Hal</TableHead>
                        <TableHead className="h-auto px-3 py-3.5 text-center text-sky-200 font-bold">TK Juz</TableHead>
                        <TableHead className="h-auto px-3 py-3.5 text-center text-purple-200 font-bold">TS Hal</TableHead>
                        <TableHead className="h-auto px-3 py-3.5 text-center text-purple-200 font-bold">TS Juz</TableHead>
                        <TableHead className="h-auto px-4 py-3.5 font-bold">Materi Ujian</TableHead>
                        {isAdmin && <TableHead className="h-auto px-4 py-3.5 text-right font-bold">Aksi</TableHead>}
                      </TableRow>
                    </TableHeader>
                    <TableBody className="divide-y divide-slate-100 dark:divide-white/5 text-slate-700 dark:text-slate-300">
                      {activeRows.map((r, idx) => {
                        const isUjian = r.materi === 'UJIAN AKHIR';
                        const isPTS = r.periode.startsWith('PTS');

                        return (
                          <TableRow key={idx} className="border-b-0 hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                            <TableCell className="px-4 py-3 font-bold whitespace-nowrap">
                              <span 
                                className="w-2.5 h-2.5 rounded-full inline-block mr-2" 
                                style={{ backgroundColor: currentLembagaConfig.dot }} 
                              />
                              {currentLembagaConfig.label} {r.kelas}
                            </TableCell>
                            <TableCell className="px-4 py-3 text-center whitespace-nowrap">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                isPTS 
                                  ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' 
                                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                              }`}>
                                {r.periode}
                              </span>
                            </TableCell>
                            <TableCell className="px-4 py-3 text-center text-slate-500 dark:text-slate-400 whitespace-nowrap text-[11px]">{r.bulan}</TableCell>
                            <TableCell className="px-4 py-3 text-center whitespace-nowrap text-[11px]">{r.harian}</TableCell>
                            <TableCell className="px-4 py-3 max-w-[200px] truncate text-[11px]" title={r.materi}>{r.materi}</TableCell>
                            
                            {isUjian ? (
                              <TableCell colSpan={4} className="px-4 py-3 text-center bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 font-bold text-[11px]">
                                🎓 UJIAN AKHIR ({r.tsJuz.toFixed(2)} Juz)
                              </TableCell>
                            ) : (
                              <>
                                <TableCell className="px-3 py-3 text-center font-bold text-blue-600 dark:text-blue-400">{r.tkHal}</TableCell>
                                <TableCell className="px-3 py-3 text-center font-bold text-blue-600 dark:text-blue-400">{r.tkJuz.toFixed(2)}</TableCell>
                                <TableCell className="px-3 py-3 text-center font-bold text-purple-600 dark:text-purple-400">{r.tsHal}</TableCell>
                                <TableCell className="px-3 py-3 text-center font-bold text-purple-600 dark:text-purple-400">{r.tsJuz.toFixed(2)}</TableCell>
                              </>
                            )}

                            <TableCell className="px-4 py-3 max-w-[220px] truncate text-slate-500 dark:text-slate-400 text-[11px]" title={r.ujian}>{r.ujian}</TableCell>
                            
                            {isAdmin && (
                              <TableCell className="px-4 py-3 text-right whitespace-nowrap">
                                <button
                                  onClick={() => handleOpenEdit(r)}
                                  className="p-1.5 hover:bg-amber-100 text-amber-700 dark:hover:bg-amber-950/50 dark:text-amber-300 rounded-lg transition-colors"
                                  title="Edit Target"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                              </TableCell>
                            )}
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </UITable>
                </div>
              </div>
            )}

          </div>
        </>
      )}

      {/* ── MODE 2: KALKULATOR KURIKULUM (KHUSUS SUPER ADMIN) ── */}
      {activeTabMode === 'calculator' && isSuperAdmin && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 space-y-6 animate-in fade-in duration-200">
          
          {/* Super Admin Info Banner */}
          <div className="bg-amber-500/10 border border-amber-500/30 rounded-2xl p-4 flex items-start gap-3 text-amber-800 dark:text-amber-300 text-xs">
            <Info className="w-5 h-5 flex-shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
            <div>
              <span className="font-bold text-sm block">Mode Kalkulator Kurikulum (Khusus Super Admin)</span>
              <p className="mt-0.5 text-slate-600 dark:text-slate-400">
                Gunakan alat ini untuk merancang & mendistribusikan target juz/halaman kurikulum secara otomatis berdasarkan model matematis. Klik "Hitung Preview" untuk memeriksa hasil, lalu "Terapkan ke Database" untuk memperbarui data kurikulum lembaga terpilih.
              </p>
            </div>
          </div>

          {/* Calculator Parameters Form */}
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/5 shadow-xs p-6 space-y-6">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/5 pb-4">
              <div className="flex items-center gap-2">
                <Calculator className="w-5 h-5 text-[#1a3a5c] dark:text-sky-400" />
                <h2 className="text-base font-black text-slate-800 dark:text-white">Parameter Kalkulasi Target</h2>
              </div>
              <span className="text-xs font-bold px-2.5 py-1 bg-blue-100 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300 rounded-lg">
                {calcYears * 4} Periode Target
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs font-semibold">
              
              {/* Lembaga */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Lembaga Target</label>
                <select
                  value={calcLembaga}
                  onChange={e => setCalcLembaga(e.target.value as LembagaType)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                >
                  <option value="SDITA">SDITA (SD Islam Tahfizh)</option>
                  <option value="SMPITA">SMPITA (SMP Islam Tahfizh)</option>
                  <option value="SMAITA">SMAITA (SMA Islam Tahfizh)</option>
                  <option value="MTA">MTA (Manzhumah Takhoshush)</option>
                </select>
              </div>

              {/* Total Tahun */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Durasi Program (Tahun)</label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  value={calcYears}
                  onChange={e => setCalcYears(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                />
              </div>

              {/* Target Total Juz */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Target Total Juz</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={calcTargetJuz}
                  onChange={e => setCalcTargetJuz(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                />
              </div>

              {/* Mode Distribusi */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Model Distribusi Target</label>
                <select
                  value={calcDistribution}
                  onChange={e => setCalcDistribution(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                >
                  <option value="equal">Equal (Sama Rata Tiap Periode)</option>
                  <option value="progressive">Progressive (Makin Naik Bertahap)</option>
                  <option value="frontload">Frontload (Tinggi di Awal)</option>
                  <option value="backload">Backload (Eksponensial Akhir)</option>
                  <option value="custom_min">Custom Min (Progresif Linier Min)</option>
                </select>
              </div>

              {/* Urutan Sequence Juz */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Pola Urutan Juz Al-Qur'an</label>
                <select
                  value={calcSequenceType}
                  onChange={e => setCalcSequenceType(e.target.value as any)}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                >
                  <option value="sdita_pattern">Standar Ponpes (Juz 30, 29, lalu 1 → 28)</option>
                  <option value="mundur_penuh">Mundur Penuh (Juz 30 → Juz 1)</option>
                  <option value="maju_penuh">Maju Penuh (Juz 1 → Juz 30)</option>
                </select>
              </div>

              {/* Juz Awal */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Mulai dari Juz</label>
                <input
                  type="number"
                  min="1"
                  max="30"
                  value={calcStartJuz}
                  onChange={e => setCalcStartJuz(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                />
              </div>

              {/* Halaman per Juz */}
              <div>
                <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Halaman per Juz (Mushaf)</label>
                <input
                  type="number"
                  value={calcPagesPerJuz}
                  onChange={e => setCalcPagesPerJuz(Number(e.target.value))}
                  className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                />
              </div>

              {/* Custom Min jika custom_min */}
              {calcDistribution === 'custom_min' && (
                <div>
                  <label className="block text-[11px] font-black uppercase text-slate-400 mb-1.5">Target Minimal Periode 1 (Juz)</label>
                  <input
                    type="number"
                    step="0.05"
                    value={calcCustomMin}
                    onChange={e => setCalcCustomMin(Number(e.target.value))}
                    className="w-full bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-xl px-3 py-2.5 text-xs font-bold outline-none focus:ring-2 focus:ring-[#1a3a5c]"
                  />
                </div>
              )}

            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100 dark:border-white/5">
              <button
                onClick={handleCalculate}
                className="inline-flex items-center gap-2 px-6 py-2.5 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold transition-all shadow-sm active:scale-95"
              >
                <Calculator className="w-4 h-4 text-amber-300" /> Hitung Preview Target
              </button>

              {previewTargets.length > 0 && (
                <button
                  onClick={handleApplyTargetsToDB}
                  disabled={applyingCalc}
                  className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  <Save className="w-4 h-4" /> {applyingCalc ? 'Menerapkan...' : `Terapkan ke Database (${calcLembaga})`}
                </button>
              )}
            </div>

          </div>

          {/* Preview Results Table */}
          {previewTargets.length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200/80 dark:border-white/5 shadow-xs overflow-hidden space-y-3">
              <div className="p-4 bg-slate-50 dark:bg-slate-950/40 border-b border-slate-200/80 dark:border-white/5 flex items-center justify-between">
                <span className="text-xs font-black text-slate-700 dark:text-slate-200">
                  Pratinjau Hasil Distribusi Kurikulum ({previewTargets.length / 2} Periode × 2 Tipe)
                </span>
                <span className="text-xs font-bold text-emerald-600 dark:text-emerald-400">
                  Total Target Akhir: {previewTargets[previewTargets.length - 1]?.target} Juz ({previewTargets[previewTargets.length - 1]?.halaman} Hal)
                </span>
              </div>

              <div className="overflow-x-auto">
                <UITable className="w-full text-left text-xs font-semibold">
                  <TableHeader className="bg-muted text-muted-foreground font-bold uppercase tracking-wider text-[11px]">
                    <TableRow className="border-b-0 hover:bg-transparent">
                      <TableHead className="h-auto px-4 py-3 font-bold">Lembaga</TableHead>
                      <TableHead className="h-auto px-4 py-3 font-bold">Kelas</TableHead>
                      <TableHead className="h-auto px-4 py-3 text-center font-bold">Periode</TableHead>
                      <TableHead className="h-auto px-4 py-3 text-center font-bold">Tipe Target</TableHead>
                      <TableHead className="h-auto px-4 py-3 text-center text-sky-200 font-bold">Target Hal</TableHead>
                      <TableHead className="h-auto px-4 py-3 text-center text-sky-200 font-bold">Target Juz</TableHead>
                      <TableHead className="h-auto px-4 py-3 font-bold">Rangkaian Juz</TableHead>
                      <TableHead className="h-auto px-4 py-3 font-bold">Perkiraan Surah</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody className="divide-y divide-slate-100 dark:divide-white/5 text-slate-700 dark:text-slate-300">
                    {previewTargets.map((row, idx) => (
                      <TableRow key={idx} className={`border-b-0 ${row.tipe_target === 'Sekolah' ? 'bg-purple-50/30 dark:bg-purple-950/10' : ''}`}>
                        <TableCell className="px-4 py-2.5 font-bold">{row.lembaga}</TableCell>
                        <TableCell className="px-4 py-2.5 font-bold">{row.kelas}</TableCell>
                        <TableCell className="px-4 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            row.periode.startsWith('PTS') ? 'bg-blue-100 text-blue-800 dark:bg-blue-950/60 dark:text-blue-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          }`}>
                            {row.periode}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-center">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            row.tipe_target === 'Kelas' ? 'bg-blue-600 text-white' : 'bg-purple-600 text-white'
                          }`}>
                            {row.tipe_target}
                          </span>
                        </TableCell>
                        <TableCell className="px-4 py-2.5 text-center font-bold">{row.halaman} Hal</TableCell>
                        <TableCell className="px-4 py-2.5 text-center font-bold">{row.target} Juz</TableCell>
                        <TableCell className="px-4 py-2.5 text-slate-500 dark:text-slate-400">Juz {row.juz}</TableCell>
                        <TableCell className="px-4 py-2.5 text-slate-600 dark:text-slate-300 text-[11px]">{row.range}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </UITable>
              </div>
            </div>
          )}

        </div>
      )}

      {/* ── MODAL EDIT TARGET KURIKULUM ── */}
      {isEditModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-white/10 shadow-2xl w-full max-w-lg overflow-hidden animate-in zoom-in-95 duration-150">
            
            {/* Modal Header */}
            <div className="flex items-center justify-between p-5 bg-gradient-to-r from-[#1a3a5c] to-[#2471a3] text-white">
              <div>
                <h3 className="font-black text-base leading-tight">Edit Target Kurikulum</h3>
                <p className="text-xs text-sky-200 mt-0.5">{editForm.lembaga} • {currentLembagaConfig.label} {editForm.kelas} • {editForm.periode}</p>
              </div>
              <button
                onClick={() => setIsEditModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-white/20 text-white/80 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Form */}
            <form 
              onSubmit={(e) => {
                e.preventDefault();
                handleSaveEdit();
              }} 
              className="p-5 space-y-4 max-h-[75vh] overflow-y-auto text-xs"
            >
              {/* Target Kelas Section */}
              <div className="p-3.5 bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200/60 dark:border-blue-900/30 rounded-xl space-y-3">
                <div className="font-black text-blue-800 dark:text-blue-300 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  🎯 Target Kelas (Per-Periode)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Target Halaman</label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.tkHal}
                      onChange={e => setEditForm(prev => ({ ...prev, tkHal: Number(e.target.value) }))}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Target Juz</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.tkJuz}
                      onChange={e => setEditForm(prev => ({ ...prev, tkJuz: Number(e.target.value) }))}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-blue-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Materi Baru / Range</label>
                  <input
                    type="text"
                    value={editForm.materi}
                    onChange={e => setEditForm(prev => ({ ...prev, materi: e.target.value }))}
                    placeholder="Contoh: Juz 30: An-Nas → Al-Maun"
                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Target Sekolah Section */}
              <div className="p-3.5 bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200/60 dark:border-purple-900/30 rounded-xl space-y-3">
                <div className="font-black text-purple-800 dark:text-purple-300 text-xs uppercase tracking-wider flex items-center gap-1.5">
                  🏫 Target Sekolah (Kumulatif)
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Halaman Kumulatif</label>
                    <input
                      type="number"
                      min="0"
                      value={editForm.tsHal}
                      onChange={e => setEditForm(prev => ({ ...prev, tsHal: Number(e.target.value) }))}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Juz Kumulatif</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={editForm.tsJuz}
                      onChange={e => setEditForm(prev => ({ ...prev, tsJuz: Number(e.target.value) }))}
                      className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-bold outline-none focus:ring-2 focus:ring-purple-500"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-bold text-slate-500 uppercase mb-1">Materi Ujian (Kumulatif)</label>
                  <input
                    type="text"
                    value={editForm.ujian}
                    onChange={e => setEditForm(prev => ({ ...prev, ujian: e.target.value }))}
                    placeholder="Contoh: Juz 30 (An-Nas – Al-Maun)"
                    className="w-full bg-white dark:bg-slate-950 border border-slate-200 dark:border-white/10 rounded-lg px-3 py-2 text-xs font-semibold outline-none focus:ring-2 focus:ring-purple-500"
                  />
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-white/5">
                <button
                  type="button"
                  onClick={() => setIsEditModalOpen(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-xl text-xs font-bold transition-all"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-xs font-bold transition-all shadow-md active:scale-95 disabled:opacity-50"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>

            </form>

          </div>
        </div>
      )}

    </div>
  );
};

export default CurriculumPage;
