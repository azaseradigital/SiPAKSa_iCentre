import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { useStudentData } from '@/hooks/useStudentData';
import { useToast } from '@/components/ui/use-toast';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  ChevronLeft,
  Download,
  Search,
  FileText,
  Users,
  BookOpen,
  TrendingUp,
  CheckCircle,
  XCircle,
  MessageCircle,
  RefreshCw,
  Award,
  AlertTriangle
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import 'jspdf-autotable';
import { resolveEffectiveCurriculumClass } from '@/config/curriculumData';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface KurikulumRecord {
  id: string;
  lembaga: 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA';
  kelas: string;
  periode: 'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2';
  tipe_target: 'Kelas' | 'Sekolah';
  kurikulum_detail: {
    juz: string;
    halaman: number;
    target: number; // juz equivalent
    range: string;
    detail_per_juz: string;
  };
}

interface StudentAnalytics {
  id: string;
  nama: string;
  kelas: string;
  tingkat: string;
  guruHalaqah: string;
  hpOrtu?: string;
  totalHafalan: number;
  targetJuz: number;
  achieved: boolean;
  percentage: number;
}

export default function TahfidzTargetReportPage() {
  const { role } = useAuth();
  const canSeeTkta = useCanSeeTkta();
  const [selectedAcademicYear, setSelectedAcademicYear] = useState('active');
  const { students, loading: loadingStudents } = useStudentData();
  const { toast } = useToast();

  const [periode, setPeriode] = useState<'PTS 1' | 'PAS 1' | 'PTS 2' | 'PAS 2'>('PAS 2');
  const [targetType, setTargetType] = useState<'Sekolah' | 'Kelas'>('Sekolah');
  const [curriculumRecords, setCurriculumRecords] = useState<KurikulumRecord[]>([]);
  const [loadingCurriculum, setLoadingCurriculum] = useState(true);
  const [activeTab, setActiveTab] = useState<'lembaga' | 'kelas' | 'halaqah' | 'santri'>('lembaga');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'achieved' | 'below'>('all');
  const [exporting, setExporting] = useState(false);
  const [selectedLembagas, setSelectedLembagas] = useState<string[]>(['SDITA', 'SMPITA', 'SMAITA', 'MTA']);
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>([]);

  // TKTA ikut terpilih otomatis untuk staf TKTA/admin, dan hilang untuk lembaga lain.
  useEffect(() => {
    setSelectedLembagas(prev => {
      if (canSeeTkta) return prev.includes('TKTA') ? prev : ['TKTA', ...prev];
      return prev.includes('TKTA') ? prev.filter(l => l !== 'TKTA') : prev;
    });
  }, [canSeeTkta]);

  const toggleLembaga = (l: string) => {
    setSelectedLembagas(prev => {
      if (prev.includes(l)) {
        return prev.filter(item => item !== l);
      } else {
        return [...prev, l];
      }
    });
  };

  const toggleTeacher = (name: string) => {
    setSelectedTeachers(prev =>
      prev.includes(name) ? prev.filter(t => t !== name) : [...prev, name]
    );
  };

  const toggleAllTeachers = (allNames: string[]) => {
    if (selectedTeachers.length === allNames.length && allNames.length > 0) {
      setSelectedTeachers([]);
    } else {
      setSelectedTeachers(allNames);
    }
  };

  // OPTIMIZED: Kurikulum - one-time fetch (config jarang berubah)
  useEffect(() => {
    setLoadingCurriculum(true);
    const API_BASE = 'https://sipaksa.azaseradigital.workers.dev';
    fetch(`${API_BASE}/api/raport/kurikulum`)
      .then(r => r.json())
      .then((res: any) => {
        const data: KurikulumRecord[] = [];
        if (res?.ok && Array.isArray(res.data)) {
          res.data.forEach((row: any) => { data.push({ id: row.id, ...row }); });
        }
        setCurriculumRecords(data);
        setLoadingCurriculum(false);
      })
      .catch(error => {
        console.error("Gagal memuat kurikulum:", error);
        toast({ title: 'Gagal memuat target kurikulum', variant: 'destructive' });
        setLoadingCurriculum(false);
      });
  }, [toast]);

  // Helper to normalize student class name to match curriculum target format
  const getTargetKey = (studentKelas: string, tingkat: string): string => {
    if (!studentKelas) return '';
    const clean = studentKelas.trim().toUpperCase();

    if (tingkat === 'MTA') {
      const match = clean.match(/MTA\s*(\d+)/i);
      if (match) return `MTA ${match[1]}`;
      const numMatch = clean.match(/(\d+)/);
      if (numMatch) return `MTA ${numMatch[1]}`;
      return clean;
    }

    const match = clean.match(/(\d+)/);
    if (match) {
      return `Kelas ${match[1]}`;
    }
    return clean;
  };

  // Main Analytics Data Computation
  const analyticsData = useMemo<StudentAnalytics[]>(() => {
    if (loadingStudents || loadingCurriculum || !students) return [];

    const filteredByLembaga = students.filter(s => selectedLembagas.includes(s.tingkat));

    return filteredByLembaga.map(s => {
      const { kelasEfektif } = resolveEffectiveCurriculumClass(s, undefined, s.tingkat);
      const formattedClassKey = getTargetKey(kelasEfektif, s.tingkat);
      
      // Find matching curriculum target record
      const matchedRecord = curriculumRecords.find(r => 
        r.lembaga === s.tingkat && 
        r.kelas === formattedClassKey && 
        r.periode === periode && 
        r.tipe_target === targetType
      );

      // Fallback target if no target is defined for this class
      let targetJuz = matchedRecord?.kurikulum_detail?.target ?? 0;
      if (targetJuz === 0) {
        targetJuz = s.tingkat === 'MTA' ? 30 : 5;
      }

      const totalHafalan = s.totalHafalan || 0;
      const achieved = totalHafalan >= targetJuz;
      const percentage = targetJuz > 0 ? Math.min(100, Math.round((totalHafalan / targetJuz) * 100)) : 100;

      return {
        id: s.id,
        nama: s.nama || 'Santri',
        kelas: s.kelas || '-',
        tingkat: s.tingkat || '-',
        guruHalaqah: s.guruHalaqah || 'Tidak Ada Halaqah',
        hpOrtu: s.hpOrtu,
        totalHafalan,
        targetJuz,
        achieved,
        percentage
      };
    });
  }, [students, curriculumRecords, periode, targetType, loadingStudents, loadingCurriculum, selectedLembagas]);

  // Overall Statistics
  const overallStats = useMemo(() => {
    const total = analyticsData.length;
    if (total === 0) return { total: 0, achieved: 0, below: 0, pct: 0, avgJuz: 0 };
    
    const achieved = analyticsData.filter(s => s.achieved).length;
    const below = total - achieved;
    const pct = Math.round((achieved / total) * 100);
    const avgJuz = Number((analyticsData.reduce((sum, s) => sum + s.totalHafalan, 0) / total).toFixed(2));

    return { total, achieved, below, pct, avgJuz };
  }, [analyticsData]);

  // Institution Group Report
  const institutionReport = useMemo(() => {
    const groups: Record<string, { total: number; achieved: number; sumJuz: number; target: number }> = {
      'TKTA': { total: 0, achieved: 0, sumJuz: 0, target: 5 },
      'SDITA': { total: 0, achieved: 0, sumJuz: 0, target: 5 },
      'SMPITA': { total: 0, achieved: 0, sumJuz: 0, target: 5 },
      'SMAITA': { total: 0, achieved: 0, sumJuz: 0, target: 5 },
      'MTA': { total: 0, achieved: 0, sumJuz: 0, target: 30 }
    };

    analyticsData.forEach(s => {
      const group = groups[s.tingkat];
      if (group) {
        group.total++;
        if (s.achieved) group.achieved++;
        group.sumJuz += s.totalHafalan;
      }
    });

    return Object.entries(groups)
      .filter(([key]) => selectedLembagas.includes(key))
      .map(([key, g]) => {
        const avg = g.total > 0 ? Number((g.sumJuz / g.total).toFixed(2)) : 0;
        const pct = g.total > 0 ? Math.round((g.achieved / g.total) * 100) : 0;
        return { lembaga: key, total: g.total, achieved: g.achieved, below: g.total - g.achieved, pct, avgJuz: avg };
      });
  }, [analyticsData, selectedLembagas]);

  // Class Group Report
  const classReport = useMemo(() => {
    const map: Record<string, { total: number; achieved: number; sumJuz: number; target: number; tingkat: string; kelasNum: string }> = {};

    analyticsData.forEach(s => {
      const key = `${s.tingkat} - ${s.kelas}`;
      if (!map[key]) {
        map[key] = { total: 0, achieved: 0, sumJuz: 0, target: s.targetJuz, tingkat: s.tingkat, kelasNum: s.kelas };
      }
      map[key].total++;
      if (s.achieved) map[key].achieved++;
      map[key].sumJuz += s.totalHafalan;
    });

    return Object.entries(map).map(([key, val]) => {
      const avg = val.total > 0 ? Number((val.sumJuz / val.total).toFixed(2)) : 0;
      const pct = val.total > 0 ? Math.round((val.achieved / val.total) * 100) : 0;
      return { 
        id: key, 
        name: key, 
        tingkat: val.tingkat,
        kelasNum: val.kelasNum,
        total: val.total, 
        achieved: val.achieved, 
        below: val.total - val.achieved, 
        pct, 
        avgJuz: avg,
        target: val.target
      };
    }).sort((a, b) => a.tingkat.localeCompare(b.tingkat) || a.kelasNum.localeCompare(b.kelasNum));
  }, [analyticsData]);

  // Halaqah Group Report
  const halaqahReport = useMemo(() => {
    const map: Record<string, { total: number; achieved: number; sumJuz: number }> = {};

    analyticsData.forEach(s => {
      const key = s.guruHalaqah;
      if (!map[key]) {
        map[key] = { total: 0, achieved: 0, sumJuz: 0 };
      }
      map[key].total++;
      if (s.achieved) map[key].achieved++;
      map[key].sumJuz += s.totalHafalan;
    });

    return Object.entries(map).map(([key, val]) => {
      const avg = val.total > 0 ? Number((val.sumJuz / val.total).toFixed(2)) : 0;
      const pct = val.total > 0 ? Math.round((val.achieved / val.total) * 100) : 0;
      return { id: key, name: key, total: val.total, achieved: val.achieved, below: val.total - val.achieved, pct, avgJuz: avg };
    }).sort((a, b) => b.pct - a.pct || a.name.localeCompare(b.name));
  }, [analyticsData]);

  // Individual Student Table Data (filtered)
  const filteredStudents = useMemo(() => {
    let result = [...analyticsData];

    if (searchQuery.trim() !== '') {
      const q = searchQuery.toLowerCase();
      result = result.filter(s => 
        s.nama.toLowerCase().includes(q) || 
        s.kelas.toLowerCase().includes(q) || 
        s.guruHalaqah.toLowerCase().includes(q)
      );
    }

    if (statusFilter === 'achieved') {
      result = result.filter(s => s.achieved);
    } else if (statusFilter === 'below') {
      result = result.filter(s => !s.achieved);
    }

    return result.sort((a, b) => a.nama.localeCompare(b.nama));
  }, [analyticsData, searchQuery, statusFilter]);

  // Export to Excel handler
  const handleExportExcel = (scope: 'all' | 'active' = 'all') => {
    setExporting(true);
    try {
      const wb = XLSX.utils.book_new();

      if (scope === 'all') {
        // Sheet 1: Overview
        const overviewWS = XLSX.utils.json_to_sheet([
          { Kriteria: 'Periode Laporan', Nilai: periode },
          { Kriteria: 'Tipe Target', Nilai: targetType },
          { Kriteria: 'Total Santri Aktif', Nilai: overallStats.total },
          { Kriteria: 'Santri Mencapai Target', Nilai: `${overallStats.achieved} (${overallStats.pct}%)` },
          { Kriteria: 'Santri Belum Mencapai Target', Nilai: `${overallStats.below} (${100 - overallStats.pct}%)` },
          { Kriteria: 'Rata-rata Hafalan Aktual (Juz)', Nilai: overallStats.avgJuz }
        ]);
        XLSX.utils.book_append_sheet(wb, overviewWS, 'Overview');

        // Sheet 2: Lembaga
        const lembagaWS = XLSX.utils.json_to_sheet(institutionReport.map(r => ({
          'Lembaga': r.lembaga,
          'Total Santri': r.total,
          'Lulus Target': r.achieved,
          'Belum Target': r.below,
          'Persentase Ketercapaian (%)': r.pct,
          'Rata-rata Juz': r.avgJuz
        })));
        XLSX.utils.book_append_sheet(wb, lembagaWS, 'Ketercapaian Lembaga');

        // Sheet 3: Kelas
        const kelasWS = XLSX.utils.json_to_sheet(classReport.map(r => ({
          'Tingkat': r.tingkat,
          'Kelas': r.kelasNum,
          'Target (Juz)': r.target,
          'Total Santri': r.total,
          'Lulus Target': r.achieved,
          'Belum Target': r.below,
          'Persentase (%)': r.pct,
          'Rata-rata Juz': r.avgJuz
        })));
        XLSX.utils.book_append_sheet(wb, kelasWS, 'Ketercapaian Kelas');

        // Sheet 4: Halaqah
        const halaqahWS = XLSX.utils.json_to_sheet(halaqahReport.map(r => ({
          'Guru Halaqah': r.name,
          'Total Santri': r.total,
          'Lulus Target': r.achieved,
          'Belum Target': r.below,
          'Persentase (%)': r.pct,
          'Rata-rata Juz': r.avgJuz
        })));
        XLSX.utils.book_append_sheet(wb, halaqahWS, 'Ketercapaian Halaqah');

        // Sheet 5: Detail Santri
        const santriWS = XLSX.utils.json_to_sheet(analyticsData.map((r, i) => ({
          'No': i + 1,
          'Nama Santri': r.nama,
          'Kelas': r.kelas,
          'Lembaga': r.tingkat,
          'Guru Halaqah': r.guruHalaqah,
          'Target Kurikulum (Juz)': r.targetJuz,
          'Hafalan Aktual (Juz)': r.totalHafalan,
          'Status Ketercapaian': r.achieved ? 'Mencapai Target' : 'Belum Mencapai Target',
          'Persentase Target (%)': r.percentage
        })));
        XLSX.utils.book_append_sheet(wb, santriWS, 'Daftar Santri');

        XLSX.writeFile(wb, `Laporan_Target_Tahfiz_Lengkap_${periode}_${targetType}.xlsx`);
      } else {
        // Active tab export only
        let title = '';
        let headers: string[] = [];
        let rows: any[] = [];
        let sheetName = '';

        if (activeTab === 'lembaga') {
          title = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER LEMBAGA';
          sheetName = 'Rekap Lembaga';
          headers = ['Lembaga', 'Total Santri', 'Lulus Target', 'Belum Target', 'Persentase Ketercapaian (%)', 'Rata-rata Juz'];
          rows = institutionReport.map(r => [r.lembaga, r.total, r.achieved, r.below, r.pct, r.avgJuz]);
        } else if (activeTab === 'kelas') {
          title = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER KELAS';
          sheetName = 'Rekap Kelas';
          headers = ['Tingkat', 'Kelas', 'Target (Juz)', 'Total Santri', 'Lulus Target', 'Belum Target', 'Persentase (%)', 'Rata-rata Juz'];
          rows = classReport.map(r => [r.tingkat, r.kelasNum, r.target, r.total, r.achieved, r.below, r.pct, r.avgJuz]);
        } else if (activeTab === 'halaqah') {
          title = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER HALAQAH';
          sheetName = 'Rekap Halaqah';
          headers = ['Guru Halaqah', 'Total Santri', 'Lulus Target', 'Belum Target', 'Persentase (%)', 'Rata-rata Juz'];
          rows = halaqahReport.map(r => [r.name, r.total, r.achieved, r.below, r.pct, r.avgJuz]);
        } else {
          title = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - DETAIL SANTRI';
          sheetName = 'Detail Santri';
          headers = ['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Target Kurikulum (Juz)', 'Hafalan Aktual (Juz)', 'Status Ketercapaian', 'Persentase Target (%)'];
          rows = filteredStudents.map((r, i) => [
            i + 1,
            r.nama,
            r.kelas,
            r.tingkat,
            r.guruHalaqah,
            r.targetJuz,
            r.totalHafalan,
            r.achieved ? 'Mencapai Target' : 'Belum Mencapai Target',
            r.percentage
          ]);
        }

        // Create styled data structure with header rows
        const wsData = [
          [title],
          [`Periode Laporan: ${periode} | Tipe Target: ${targetType} | Lembaga: ${selectedLembagas.join(', ')}`],
          [`Tanggal Unduh: ${new Date().toLocaleDateString('id-ID')}`],
          [], // Empty spacer row
          headers, // Header row
          ...rows
        ];

        const ws = XLSX.utils.aoa_to_sheet(wsData);
        
        // Merge the title row cells to make it look clean
        ws['!merges'] = [
          { s: { r: 0, c: 0 }, e: { r: 0, c: headers.length - 1 } },
          { s: { r: 1, c: 0 }, e: { r: 1, c: headers.length - 1 } },
          { s: { r: 2, c: 0 }, e: { r: 2, c: headers.length - 1 } }
        ];

        XLSX.utils.book_append_sheet(wb, ws, sheetName);
        XLSX.writeFile(wb, `Laporan_Target_Tahfiz_${sheetName.replace(/\s+/g, '_')}_${periode}.xlsx`);
      }
      toast({ title: 'Berhasil mengekspor data ke Excel', variant: 'success' });
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal mengekspor data', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  // Export to PDF handler
  const handleExportPDF = (scope: 'all' | 'active' | 'ringkas' = 'all') => {
    setExporting(true);
    try {
      const isRingkas = scope === 'ringkas';
      const doc = new jsPDF();
      const pageWidth = doc.internal.pageSize.getWidth();
      const pageHeight = doc.internal.pageSize.getHeight();
      const totalPagesExp = '{total_pages_count_string}';

      // Define header/footer rendering helper
      const addHeaderFooter = (d: any) => {
        const currentPage = doc.getNumberOfPages();
        
        // Top running header
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // Slate 400
        doc.text('iCentre At-Tauhid • Laporan Ketercapaian Target Tahfizh', 14, 10);
        doc.setDrawColor(241, 245, 249); // Slate 100
        doc.line(14, 12, pageWidth - 14, 12);

        // Bottom footer
        let footerText = `Halaman ${currentPage}`;
        if (typeof (doc as any).putTotalPages === 'function') {
          footerText += ` dari ${totalPagesExp}`;
        }
        doc.setFontSize(8);
        doc.setTextColor(148, 163, 184); // Slate 400
        doc.text(footerText, pageWidth - 14 - doc.getTextWidth(footerText), pageHeight - 10);
        doc.text(`Dicetak pada: ${new Date().toLocaleDateString('id-ID')}`, 14, pageHeight - 10);
      };

      if (scope === 'all') {
        // --- PAGE 1: COVER HEADER + RINGKASAN UTAMA + REKAP LEMBAGA ---
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(18);
        doc.setTextColor(6, 78, 59); // Emerald 900
        doc.text('LAPORAN KETERCAPAIAN TARGET TAHFIZH', pageWidth / 2, 22, { align: 'center' });
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(10);
        doc.setTextColor(100);
        doc.text(`Periode Evaluasi: ${periode}   •   Tipe Target: ${targetType}   •   Lembaga: ${selectedLembagas.join(', ')}`, pageWidth / 2, 28, { align: 'center' });
        
        doc.setDrawColor(16, 185, 129); // Emerald 500
        doc.setLineWidth(1);
        doc.line(14, 33, pageWidth - 14, 33);
        doc.setLineWidth(0.2); // reset

        // Executive Summary Title
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42); // Slate 900
        doc.text('I. RINGKASAN UTAMA', 14, 43);

        const summaryHeaders = [['Kriteria Laporan', 'Nilai Evaluasi / Hasil']];
        const summaryRows = [
          ['Periode Evaluasi Akademik', periode],
          ['Basis Acuan Target Kurikulum', targetType === 'Sekolah' ? 'Target Kumulatif (Sekolah)' : 'Target Khusus Semester Ini (Kelas)'],
          ['Total Santri Aktif Dievaluasi', `${overallStats.total} Santri`],
          ['Jumlah Santri Lulus Target', `${overallStats.achieved} Anak (${overallStats.pct}%)`],
          ['Jumlah Santri Belum Mencapai Target', `${overallStats.below} Anak (${100 - overallStats.pct}%)`],
          ['Rata-rata Perolehan Hafalan', `${overallStats.avgJuz} Juz`],
        ];

        (doc as any).autoTable({
          startY: 46,
          head: summaryHeaders,
          body: summaryRows,
          theme: 'striped',
          headStyles: { fillColor: [16, 185, 129], textColor: 255, fontStyle: 'bold', fontSize: 9 }, // Emerald green
          bodyStyles: { fontSize: 9, textColor: 50 },
          columnStyles: { 0: { fontStyle: 'bold', cellWidth: 80 } },
          margin: { top: 15, bottom: 15 }
        });

        // Institution Summary Title
        const currentY = (doc as any).lastAutoTable.finalY + 12;
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.text('II. REKAPITULASI KETERCAPAIAN PER LEMBAGA', 14, currentY);

        const lembagaHeaders = [['Lembaga', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
        const lembagaRows = institutionReport.map(r => [
          r.lembaga,
          String(r.total),
          String(r.achieved),
          String(r.below),
          `${r.pct}%`,
          `${r.avgJuz} Juz`
        ]);

        (doc as any).autoTable({
          startY: currentY + 3,
          head: lembagaHeaders,
          body: lembagaRows,
          theme: 'grid',
          headStyles: { fillColor: [4, 120, 87], textColor: 255, fontStyle: 'bold', fontSize: 9 }, // Dark Emerald
          bodyStyles: { fontSize: 9, textColor: 50 },
          columnStyles: {
            0: { fontStyle: 'bold' },
            4: { fontStyle: 'bold', textColor: [4, 120, 87] }
          },
          margin: { top: 15, bottom: 15 }
        });

        // --- PAGE 2: REKAP KETERCAPAIAN PER KELAS ---
        doc.addPage();
        
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text('III. REKAPITULASI KETERCAPAIAN PER KELAS', 14, 22);

        const kelasHeaders = [['Tingkat', 'Kelas', 'Target (Juz)', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
        const kelasRows = classReport.map(r => [
          r.tingkat,
          r.kelasNum,
          `${r.target} Juz`,
          String(r.total),
          String(r.achieved),
          String(r.below),
          `${r.pct}%`,
          `${r.avgJuz} Juz`
        ]);

        (doc as any).autoTable({
          startY: 25,
          head: kelasHeaders,
          body: kelasRows,
          theme: 'grid',
          headStyles: { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold', fontSize: 9 }, // Indigo Accent
          bodyStyles: { fontSize: 8.5, textColor: 50 },
          columnStyles: {
            1: { fontStyle: 'bold' },
            6: { fontStyle: 'bold', textColor: [79, 70, 229] }
          },
          margin: { top: 15, bottom: 15 }
        });

        // --- PAGE 3: REKAP KETERCAPAIAN PER HALAQAH ---
        doc.addPage();
        
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(12);
        doc.setTextColor(15, 23, 42);
        doc.text('IV. REKAPITULASI KETERCAPAIAN PER HALAQAH', 14, 22);

        const halaqahHeaders = [['Guru Halaqah', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
        const halaqahRows = halaqahReport.map(r => [
          r.name,
          String(r.total),
          String(r.achieved),
          String(r.below),
          `${r.pct}%`,
          `${r.avgJuz} Juz`
        ]);

        (doc as any).autoTable({
          startY: 25,
          head: halaqahHeaders,
          body: halaqahRows,
          theme: 'grid',
          headStyles: { fillColor: [13, 148, 136], textColor: 255, fontStyle: 'bold', fontSize: 9 }, // Teal Accent
          bodyStyles: { fontSize: 8.5, textColor: 50 },
          columnStyles: {
            0: { fontStyle: 'bold' },
            4: { fontStyle: 'bold', textColor: [13, 148, 136] }
          },
          margin: { top: 15, bottom: 15 }
        });

        // --- PAGE 4: DAFTAR SANTRI BELUM MENCAPAI TARGET (PRIORITAS TINDAK LANJUT) ---
        const belowTargetStudents = analyticsData.filter(s => !s.achieved);
        if (belowTargetStudents.length > 0) {
          doc.addPage();
          
          doc.setFont('Helvetica', 'bold');
          doc.setFontSize(12);
          doc.setTextColor(15, 23, 42);
          doc.text('V. DAFTAR SANTRI DI BAWAH TARGET (TINDAK LANJUT PRIORITAS)', 14, 22);
          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100);
          doc.text('*Gunakan daftar ini untuk pendampingan khusus dan menghubungi wali santri via WhatsApp.', 14, 27);

          const studentHeaders = [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Target Kurikulum', 'Hafalan Aktual', 'Kekurangan']];
          const studentRows = belowTargetStudents.map((s, i) => [
            String(i + 1),
            s.nama,
            s.kelas,
            s.tingkat,
            s.guruHalaqah,
            `${s.targetJuz} Juz`,
            `${s.totalHafalan} Juz`,
            `${Number((s.targetJuz - s.totalHafalan).toFixed(2))} Juz`
          ]);

          (doc as any).autoTable({
            startY: 30,
            head: studentHeaders,
            body: studentRows,
            theme: 'striped',
            headStyles: { fillColor: [225, 29, 72], textColor: 255, fontStyle: 'bold', fontSize: 8.5 }, // Rose Red for attention
            bodyStyles: { fontSize: 8, textColor: 50 },
            columnStyles: {
              1: { fontStyle: 'bold', cellWidth: 45 },
              7: { fontStyle: 'bold', textColor: [225, 29, 72] }
            },
            margin: { top: 15, bottom: 15 }
          });
        }

        // --- PAGE 5: DAFTAR SANTRI MENCAPAI TARGET (PRESTASI) ---
        const achievedStudents = analyticsData.filter(s => s.achieved);
        if (achievedStudents.length > 0) {
          doc.addPage();
          
          doc.setFont('Helvetica', 'bold');
          doc.setFontSize(12);
          doc.setTextColor(15, 23, 42);
          doc.text('VI. DAFTAR SANTRI TELAH MENCAPAI TARGET (PRESTASI)', 14, 22);
          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100);
          doc.text('*Daftar santri yang telah memenuhi atau melampaui batas minimum target kurikulum.', 14, 27);

          const studentHeaders = [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Target Kurikulum', 'Hafalan Aktual', 'Persentase (%)']];
          const studentRows = achievedStudents.map((s, i) => [
            String(i + 1),
            s.nama,
            s.kelas,
            s.tingkat,
            s.guruHalaqah,
            `${s.targetJuz} Juz`,
            `${s.totalHafalan} Juz`,
            `${s.percentage}%`
          ]);

          (doc as any).autoTable({
            startY: 30,
            head: studentHeaders,
            body: studentRows,
            theme: 'striped',
            headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold', fontSize: 8.5 }, // Emerald/Green for achievement
            bodyStyles: { fontSize: 8, textColor: 50 },
            columnStyles: {
              1: { fontStyle: 'bold', cellWidth: 45 },
              7: { fontStyle: 'bold', textColor: [5, 150, 105] }
            },
            margin: { top: 15, bottom: 15 }
          });
        }

        // Apply headers & footers dynamically to all pages during generation
        const pagesCount = doc.getNumberOfPages();
        for (let i = 1; i <= pagesCount; i++) {
          doc.setPage(i);
          addHeaderFooter({});
        }

        if (typeof (doc as any).putTotalPages === 'function') {
          doc.putTotalPages(totalPagesExp);
        }

        doc.save(`Laporan_Target_Tahfiz_Lengkap_${periode}.pdf`);
      } else {
        // --- CATEGORY ACTIVE ONLY PDF ---
        doc.setFont('Helvetica', 'bold');
        doc.setFontSize(15);
        doc.setTextColor(15, 23, 42);
        
        let reportTitle = '';
        let headers: string[][] = [];
        let rows: any[][] = [];
        let headerColor = [79, 70, 229]; // Indigo default

        if (activeTab === 'lembaga') {
          reportTitle = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER LEMBAGA';
          headers = [['Lembaga', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
          rows = institutionReport.map(r => [r.lembaga, String(r.total), String(r.achieved), String(r.below), `${r.pct}%`, `${r.avgJuz} Juz`]);
          headerColor = [4, 120, 87]; // Dark Emerald
        } else if (activeTab === 'kelas') {
          reportTitle = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER KELAS';
          headers = [['Tingkat', 'Kelas', 'Target (Juz)', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
          rows = classReport.map(r => [r.tingkat, r.kelasNum, `${r.target} Juz`, String(r.total), String(r.achieved), String(r.below), `${r.pct}%`, `${r.avgJuz} Juz`]);
          headerColor = [79, 70, 229]; // Indigo
        } else if (activeTab === 'halaqah') {
          reportTitle = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - PER HALAQAH';
          headers = [['Guru Halaqah', 'Total Santri', 'Lulus Target', 'Belum Target', 'Ketercapaian (%)', 'Rata-rata (Juz)']];
          rows = halaqahReport.map(r => [r.name, String(r.total), String(r.achieved), String(r.below), `${r.pct}%`, `${r.avgJuz} Juz`]);
          headerColor = [13, 148, 136]; // Teal
        } else {
          if (isRingkas) {
            reportTitle = 'LAPORAN RINGKASAN HAFALAN SANTRI';
            headers = [['No', 'Nama Santri', 'Kelas', 'Guru Halaqah', 'Hafalan Aktual']];
            rows = filteredStudents.map((s, i) => [
              String(i + 1),
              s.nama,
              s.kelas,
              s.guruHalaqah,
              `${s.totalHafalan} Juz`
            ]);
            headerColor = [4, 120, 87]; // Emerald
          } else {
            reportTitle = 'LAPORAN KETERCAPAIAN TARGET TAHFIZH - DETAIL SANTRI';
            headers = [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah', 'Target', 'Hafalan', 'Status', 'Persentase']];
            rows = filteredStudents.map((s, i) => [
              String(i + 1),
              s.nama,
              s.kelas,
              s.tingkat,
              s.guruHalaqah,
              `${s.targetJuz} Juz`,
              `${s.totalHafalan} Juz`,
              s.achieved ? 'Lulus Target' : 'Belum Target',
              `${s.percentage}%`
            ]);
            headerColor = [15, 23, 42]; // Slate
          }
        }

        doc.text(reportTitle, 14, 22);
        
        doc.setFont('Helvetica', 'normal');
        doc.setFontSize(9);
        doc.setTextColor(100);
        doc.text(`Periode Evaluasi: ${periode}  •  Tipe Target: ${targetType}  •  Lembaga: ${selectedLembagas.join(', ')}  •  Unduh: ${new Date().toLocaleDateString('id-ID')}`, 14, 27);
        
        doc.setDrawColor(220, 225, 230);
        doc.line(14, 30, pageWidth - 14, 30);

        (doc as any).autoTable({
          startY: 35,
          head: headers,
          body: rows,
          theme: 'striped',
          headStyles: { fillColor: headerColor, textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
          bodyStyles: { fontSize: 8, textColor: 50 },
          margin: { top: 15, bottom: 15 }
        });

        // Add page numbers
        const pagesCount = doc.getNumberOfPages();
        for (let i = 1; i <= pagesCount; i++) {
          doc.setPage(i);
          addHeaderFooter({});
        }

        if (typeof (doc as any).putTotalPages === 'function') {
          doc.putTotalPages(totalPagesExp);
        }

        const fileLabel = isRingkas ? 'Ringkas' : 'Lengkap';
        doc.save(`Laporan_Target_Tahfiz_${activeTab.toUpperCase()}_${fileLabel}_${periode}.pdf`);
      }

      toast({ title: 'Berhasil mencetak PDF Laporan', variant: 'success' });
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal mengekspor PDF', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };


  // Export laporan detail anggota per halaqah (untuk guru yang dipilih)
  const handleExportPerHalaqahMember = (format: 'pdf' | 'excel') => {
    const teachersToExport = selectedTeachers.length > 0
      ? selectedTeachers
      : halaqahReport.map(r => r.name);

    setExporting(true);
    try {
      if (format === 'excel') {
        const wb = XLSX.utils.book_new();
        teachersToExport.forEach(teacher => {
          const students = analyticsData
            .filter(s => s.guruHalaqah === teacher)
            .sort((a, b) => a.nama.localeCompare(b.nama));
          const halaqahStats = halaqahReport.find(r => r.name === teacher);

          // Header info rows
          const headerRows = [
            [`LAPORAN ANGGOTA HALAQAH - ${teacher.toUpperCase()}`],
            [`Periode: ${periode}  |  Tipe Target: ${targetType}  |  Total: ${students.length} santri  |  Ketercapaian: ${halaqahStats?.pct ?? 0}%  |  Rerata: ${halaqahStats?.avgJuz ?? 0} Juz`],
            [`Tanggal Cetak: ${new Date().toLocaleDateString('id-ID')}`],
            [],
            ['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Target Kurikulum (Juz)', 'Hafalan Aktual (Juz)', 'Status Ketercapaian', 'Persentase (%)']
          ];
          const dataRows = students.map((s, i) => [
            i + 1, s.nama, s.kelas, s.tingkat, s.targetJuz, s.totalHafalan,
            s.achieved ? 'Mencapai Target' : 'Belum Mencapai Target',
            s.percentage
          ]);
          const ws = XLSX.utils.aoa_to_sheet([...headerRows, ...dataRows]);
          ws['!merges'] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } },
            { s: { r: 2, c: 0 }, e: { r: 2, c: 7 } }
          ];
          const sheetName = teacher.replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 31);
          XLSX.utils.book_append_sheet(wb, ws, sheetName);
        });
        XLSX.writeFile(wb, `Laporan_Anggota_Halaqah_${selectedTeachers.length > 0 ? 'Terpilih' : 'Semua'}_${periode}.xlsx`);
      } else {
        const doc = new jsPDF();
        const pageWidth = doc.internal.pageSize.getWidth();
        const pageHeight = doc.internal.pageSize.getHeight();

        teachersToExport.forEach((teacher, idx) => {
          if (idx > 0) doc.addPage();
          const students = analyticsData
            .filter(s => s.guruHalaqah === teacher)
            .sort((a, b) => a.nama.localeCompare(b.nama));
          const halaqahStats = halaqahReport.find(r => r.name === teacher);
          const achievedCount = students.filter(s => s.achieved).length;
          const belowCount = students.filter(s => !s.achieved).length;

          // Title
          doc.setFont('Helvetica', 'bold');
          doc.setFontSize(13);
          doc.setTextColor(15, 23, 42);
          doc.text('LAPORAN ANGGOTA HALAQAH', 14, 20);

          // Teacher name chip
          doc.setFont('Helvetica', 'bold');
          doc.setFontSize(11);
          doc.setTextColor(5, 150, 105);
          doc.text(`Guru Halaqah: ${teacher}`, 14, 28);

          // Stats row
          doc.setFont('Helvetica', 'normal');
          doc.setFontSize(8.5);
          doc.setTextColor(100);
          doc.text(
            `Periode: ${periode}  •  Total Santri: ${students.length}  •  Lulus Target: ${achievedCount}  •  Belum Target: ${belowCount}  •  Ketercapaian: ${halaqahStats?.pct ?? 0}%  •  Rerata: ${halaqahStats?.avgJuz ?? 0} Juz`,
            14, 35
          );
          doc.setDrawColor(220, 225, 230);
          doc.line(14, 38, pageWidth - 14, 38);

          const headers = [['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Target (Juz)', 'Hafalan (Juz)', 'Status', 'Persentase']];
          const rows = students.map((s, i) => [
            String(i + 1),
            s.nama,
            s.kelas,
            s.tingkat,
            `${s.targetJuz} Juz`,
            `${s.totalHafalan} Juz`,
            s.achieved ? 'Lulus Target' : 'Belum Target',
            `${s.percentage}%`
          ]);

          (doc as any).autoTable({
            startY: 42,
            head: headers,
            body: rows,
            theme: 'striped',
            headStyles: { fillColor: [5, 150, 105], textColor: 255, fontStyle: 'bold', fontSize: 8.5 },
            bodyStyles: { fontSize: 8, textColor: 50 },
            columnStyles: { 1: { fontStyle: 'bold', cellWidth: 45 } },
            didParseCell: (data: any) => {
              if (data.section === 'body' && data.column.index === 6) {
                data.cell.styles.textColor = data.cell.raw === 'Belum Target'
                  ? [220, 38, 38] : [5, 150, 105];
                data.cell.styles.fontStyle = 'bold';
              }
            },
            margin: { top: 15, bottom: 20 },
            didDrawPage: () => {
              doc.setFontSize(7.5);
              doc.setTextColor(180);
              doc.text(
                `iCentre At-Tauhid  •  Laporan Anggota Halaqah: ${teacher}  •  ${new Date().toLocaleDateString('id-ID')}`,
                14, pageHeight - 8
              );
            }
          });
        });
        doc.save(`Laporan_Anggota_Halaqah_${selectedTeachers.length > 0 ? 'Terpilih' : 'Semua'}_${periode}.pdf`);
      }
      toast({ title: `Berhasil mengekspor laporan anggota ${selectedTeachers.length > 0 ? selectedTeachers.length + ' halaqah' : 'semua halaqah'}`, variant: 'success' });
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal mengekspor laporan anggota', variant: 'destructive' });
    } finally {
      setExporting(false);
    }
  };

  const loading = loadingStudents || loadingCurriculum;

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[350px] space-y-4">
        <RefreshCw className="h-10 w-10 text-emerald-500 animate-spin" />
        <p className="text-sm font-semibold text-slate-500">Mengkalkulasi Laporan Ketercapaian Target...</p>
      </div>
    );
  }

  return (
    <div className="w-full px-4 md:px-6 py-4 md:py-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-4">
          <button
            onClick={() => window.history.back()}
            className="w-10 h-10 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-600 flex items-center justify-center transition-all shrink-0 active:scale-95"
          >
            <ChevronLeft size={20} />
          </button>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <div>
              <h1 className="text-2xl md:text-3xl font-black text-emerald-900 tracking-tight flex items-center gap-2">
                <Award className="w-7 h-7 text-emerald-600" /> Ketercapaian Target Tahfizh
              </h1>
              <p className="text-slate-500 text-xs md:text-sm">Analisis ketercapaian target hafalan kurikulum sekolah</p>
            </div>
            
            <div className="shrink-0">
              <Select value={selectedAcademicYear} onValueChange={setSelectedAcademicYear}>
                <SelectTrigger className="h-9 w-[190px] bg-white border-slate-200 rounded-xl font-bold text-xs shadow-sm focus:ring-emerald-500">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-full ${selectedAcademicYear === 'active' ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`}></span>
                    <SelectValue placeholder="Pilih Tahun Ajaran" />
                  </span>
                </SelectTrigger>
                <SelectContent className="rounded-xl font-semibold">
                  <SelectItem value="active" className="text-xs">TA 2026/2027 (Aktif)</SelectItem>
                  <SelectItem value="2025_2026" className="text-xs">TA 2025/2026 (Arsip)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Global Action Buttons */}
        <div className="flex flex-wrap gap-2">
          {/* Dropdown Excel */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                disabled={analyticsData.length === 0 || exporting}
                variant="outline"
                className="rounded-xl text-xs font-bold border-slate-200 bg-white hover:bg-slate-50 text-slate-700 h-9"
              >
                <Download className="mr-1.5 h-3.5 w-3.5 text-emerald-600" /> Ekspor Excel
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem onClick={() => handleExportExcel('all')} className="text-xs font-semibold cursor-pointer">
                Laporan Lengkap (Semua Tab - Multi Sheet)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExportExcel('active')} className="text-xs font-semibold cursor-pointer">
                Laporan Tab Aktif ({activeTab === 'lembaga' ? 'Per Lembaga' : activeTab === 'kelas' ? 'Per Kelas' : activeTab === 'halaqah' ? 'Per Halaqah' : 'Detail Santri'})
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExportPerHalaqahMember('excel')} className="text-xs font-semibold cursor-pointer text-emerald-700">
                {selectedTeachers.length > 0
                  ? `Anggota Halaqah Terpilih (${selectedTeachers.length} guru)`
                  : 'Anggota Semua Halaqah (Per Sheet)'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          {/* Dropdown PDF */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                disabled={analyticsData.length === 0 || exporting}
                className="rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white h-9 shadow-md shadow-emerald-100"
              >
                <FileText className="mr-1.5 h-3.5 w-3.5" /> Cetak PDF
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="rounded-xl">
              <DropdownMenuItem onClick={() => handleExportPDF('all')} className="text-xs font-semibold cursor-pointer">
                Cetak Laporan Lengkap (Semua Data)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => handleExportPDF('active')} className="text-xs font-semibold cursor-pointer">
                Cetak Laporan Tab Aktif ({activeTab === 'lembaga' ? 'Per Lembaga' : activeTab === 'kelas' ? 'Per Kelas' : activeTab === 'halaqah' ? 'Per Halaqah' : 'Detail Santri'})
              </DropdownMenuItem>
              {activeTab === 'santri' && (
                <DropdownMenuItem onClick={() => handleExportPDF('ringkas')} className="text-xs font-semibold cursor-pointer">
                  Cetak Ringkasan Hafalan (Portrait)
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => handleExportPerHalaqahMember('pdf')} className="text-xs font-semibold cursor-pointer text-emerald-700">
                {selectedTeachers.length > 0
                  ? `PDF Anggota Halaqah Terpilih (${selectedTeachers.length} guru)`
                  : 'PDF Anggota Semua Halaqah'}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {selectedAcademicYear !== 'active' && (
        <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-2xl text-xs sm:text-sm flex items-start gap-2.5 shadow-sm">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold">Mode Laporan Arsip:</span> Anda sedang melihat laporan target tahfizh historis untuk <strong>Tahun Ajaran {selectedAcademicYear.replace('_', '/') || 'Arsip'}</strong>. Laporan ini bersifat <strong>Read-Only (Hanya Lihat)</strong>.
          </div>
        </div>
      )}

      {/* Configurations Bar */}
      <Card className="rounded-2xl shadow-sm border border-slate-100 bg-white/95 backdrop-blur-xl">
        <CardContent className="p-4 md:p-5 flex flex-wrap gap-4 items-center">
          <div className="flex flex-col space-y-1">
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Periode Evaluasi</span>
            <Select value={periode} onValueChange={(v: any) => setPeriode(v)}>
              <SelectTrigger className="h-9 w-36 rounded-xl text-xs border-slate-200 font-bold bg-slate-50">
                <SelectValue placeholder="Pilih Periode" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="PTS 1">PTS 1</SelectItem>
                <SelectItem value="PAS 1">PAS 1</SelectItem>
                <SelectItem value="PTS 2">PTS 2</SelectItem>
                <SelectItem value="PAS 2">PAS 2</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col space-y-1">
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Tipe Target</span>
            <Select value={targetType} onValueChange={(v: any) => setTargetType(v)}>
              <SelectTrigger className="h-9 w-44 rounded-xl text-xs border-slate-200 font-bold bg-slate-50">
                <SelectValue placeholder="Pilih Tipe Target" />
              </SelectTrigger>
              <SelectContent className="rounded-xl">
                <SelectItem value="Sekolah">Sekolah (Kumulatif)</SelectItem>
                <SelectItem value="Kelas">Kelas (Semester Ini)</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex flex-col space-y-1">
            <span className="text-[9px] font-black uppercase tracking-wider text-slate-400">Filter Lembaga</span>
            <div className="flex items-center gap-1.5 flex-wrap h-9">
              {(canSeeTkta ? ['TKTA', 'SDITA', 'SMPITA', 'SMAITA', 'MTA'] : ['SDITA', 'SMPITA', 'SMAITA', 'MTA']).map(l => {
                const selected = selectedLembagas.includes(l);
                return (
                  <button
                    key={l}
                    onClick={() => toggleLembaga(l)}
                    className={`h-9 px-3.5 rounded-xl text-xs font-bold transition-all active:scale-95 flex items-center ${
                      selected 
                        ? 'bg-emerald-600 text-white shadow-sm border border-emerald-600' 
                        : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {l}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="sm:ml-auto flex items-center gap-3 bg-emerald-50 border border-emerald-100 p-2 px-4 rounded-xl self-end">
            <TrendingUp className="h-5 w-5 text-emerald-600 shrink-0" />
            <div>
              <p className="text-[9px] font-bold text-emerald-600/70 uppercase leading-none">Rerata Ketercapaian</p>
              <p className="text-lg font-black text-emerald-800 leading-tight mt-0.5">{overallStats.pct}%</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Overview Analytics Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="rounded-2xl border-none shadow-sm bg-white">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-slate-100 text-slate-600 p-3 rounded-2xl">
              <Users size={20} />
            </div>
            <div>
              <p className="text-[9px] font-black text-slate-400 uppercase tracking-widest leading-none">Total Santri</p>
              <p className="text-xl font-bold text-slate-800 mt-1.5 leading-none">{overallStats.total}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-white">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-emerald-50 text-emerald-600 p-3 rounded-2xl">
              <CheckCircle size={20} />
            </div>
            <div>
              <p className="text-[9px] font-black text-emerald-600/70 uppercase tracking-widest leading-none">Lulus Target</p>
              <p className="text-xl font-bold text-emerald-800 mt-1.5 leading-none">{overallStats.achieved}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-white">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-rose-50 text-rose-600 p-3 rounded-2xl">
              <AlertTriangle size={20} />
            </div>
            <div>
              <p className="text-[9px] font-black text-rose-600/70 uppercase tracking-widest leading-none">Di Bawah Target</p>
              <p className="text-xl font-bold text-rose-800 mt-1.5 leading-none">{overallStats.below}</p>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-none shadow-sm bg-white">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-indigo-50 text-indigo-600 p-3 rounded-2xl">
              <BookOpen size={20} />
            </div>
            <div>
              <p className="text-[9px] font-black text-indigo-600/70 uppercase tracking-widest leading-none">Rerata Hafalan</p>
              <p className="text-xl font-bold text-indigo-800 mt-1.5 leading-none">{overallStats.avgJuz} Juz</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs Selection */}
      <div className="flex border-b border-slate-200 gap-6">
        {[
          { id: 'lembaga', label: 'Per Lembaga' },
          { id: 'kelas', label: 'Per Kelas' },
          { id: 'halaqah', label: 'Per Halaqah' },
          { id: 'santri', label: 'Detail Santri' }
        ].map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`pb-3 font-bold text-xs uppercase tracking-wider relative transition-all ${
              activeTab === tab.id
                ? 'text-emerald-700 font-extrabold'
                : 'text-slate-400 hover:text-slate-600'
            }`}
          >
            {tab.label}
            {activeTab === tab.id && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-emerald-600 rounded-full" />
            )}
          </button>
        ))}
      </div>

      {/* Tab Contents */}
      <div className="space-y-4">
        {activeTab === 'lembaga' && (
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="font-bold text-xs">Lembaga</TableHead>
                  <TableHead className="font-bold text-xs text-center">Total Santri</TableHead>
                  <TableHead className="font-bold text-xs text-center">Rata-rata Hafalan</TableHead>
                  <TableHead className="font-bold text-xs text-center">Lulus Target</TableHead>
                  <TableHead className="font-bold text-xs text-center">Belum Target</TableHead>
                  <TableHead className="font-bold text-xs w-[250px]">Persentase Lulus Target</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {institutionReport.map(r => (
                  <TableRow key={r.lembaga} className="hover:bg-slate-50/50">
                    <TableCell className="font-bold text-slate-800">{r.lembaga}</TableCell>
                    <TableCell className="text-center font-medium">{r.total}</TableCell>
                    <TableCell className="text-center font-bold text-indigo-700">{r.avgJuz} Juz</TableCell>
                    <TableCell className="text-center font-bold text-emerald-600">{r.achieved}</TableCell>
                    <TableCell className="text-center font-bold text-rose-500">{r.below}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Progress value={r.pct} className="h-2 flex-1" />
                        <span className="text-xs font-black text-slate-700 w-8">{r.pct}%</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {activeTab === 'kelas' && (
          <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden">
            <Table>
              <TableHeader className="bg-slate-50">
                <TableRow>
                  <TableHead className="font-bold text-xs">Lembaga</TableHead>
                  <TableHead className="font-bold text-xs">Kelas</TableHead>
                  <TableHead className="font-bold text-xs text-center">Target (Juz)</TableHead>
                  <TableHead className="font-bold text-xs text-center">Total Santri</TableHead>
                  <TableHead className="font-bold text-xs text-center">Rata-rata Hafalan</TableHead>
                  <TableHead className="font-bold text-xs text-center">Lulus Target</TableHead>
                  <TableHead className="font-bold text-xs text-center">Belum Target</TableHead>
                  <TableHead className="font-bold text-xs w-[250px]">Persentase Ketercapaian</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {classReport.map(r => (
                  <TableRow key={r.id} className="hover:bg-slate-50/50">
                    <TableCell className="font-semibold text-slate-600">{r.tingkat}</TableCell>
                    <TableCell className="font-bold text-slate-800">{r.kelasNum}</TableCell>
                    <TableCell className="text-center font-black text-amber-700">{r.target} Juz</TableCell>
                    <TableCell className="text-center font-medium">{r.total}</TableCell>
                    <TableCell className="text-center font-bold text-indigo-700">{r.avgJuz} Juz</TableCell>
                    <TableCell className="text-center font-bold text-emerald-600">{r.achieved}</TableCell>
                    <TableCell className="text-center font-bold text-rose-500">{r.below}</TableCell>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <Progress value={r.pct} className="h-2 flex-1" />
                        <span className="text-xs font-black text-slate-700 w-8">{r.pct}%</span>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        )}

        {activeTab === 'halaqah' && (() => {
          const allTeacherNames = halaqahReport.map(r => r.name);
          const allSelected = selectedTeachers.length === allTeacherNames.length && allTeacherNames.length > 0;
          const someSelected = selectedTeachers.length > 0 && !allSelected;
          return (
            <div className="space-y-3">
              {/* Selection Action Bar */}
              {selectedTeachers.length > 0 && (
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between bg-emerald-50 border border-emerald-200 rounded-2xl px-4 py-3 gap-3 shadow-sm">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="text-xs font-bold text-emerald-800">
                      {selectedTeachers.length} Guru Halaqah dipilih
                    </span>
                    <button
                      onClick={() => setSelectedTeachers([])}
                      className="text-xs text-emerald-600 underline font-semibold ml-2 hover:text-emerald-800 transition-colors"
                    >
                      Batalkan Pilihan
                    </button>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Button
                      size="sm"
                      variant="outline"
                      className="rounded-xl text-xs font-bold border-emerald-300 text-emerald-800 hover:bg-emerald-100 h-8"
                      onClick={() => handleExportPerHalaqahMember('excel')}
                      disabled={exporting}
                    >
                      <Download className="mr-1.5 h-3 w-3" /> Excel Anggota ({selectedTeachers.length} Halaqah)
                    </Button>
                    <Button
                      size="sm"
                      className="rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white h-8 shadow-sm"
                      onClick={() => handleExportPerHalaqahMember('pdf')}
                      disabled={exporting}
                    >
                      <FileText className="mr-1.5 h-3 w-3" /> PDF Anggota ({selectedTeachers.length} Halaqah)
                    </Button>
                  </div>
                </div>
              )}

              <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead className="w-12 text-center pl-4">
                        <input
                          type="checkbox"
                          checked={allSelected}
                          ref={el => { if (el) el.indeterminate = someSelected; }}
                          onChange={() => toggleAllTeachers(allTeacherNames)}
                          className="h-4 w-4 rounded border-slate-300 cursor-pointer accent-emerald-600"
                          title={allSelected ? 'Batalkan semua' : 'Pilih semua guru'}
                        />
                      </TableHead>
                      <TableHead className="font-bold text-xs">Guru Halaqah</TableHead>
                      <TableHead className="font-bold text-xs text-center">Total Santri</TableHead>
                      <TableHead className="font-bold text-xs text-center">Rata-rata Hafalan</TableHead>
                      <TableHead className="font-bold text-xs text-center">Lulus Target</TableHead>
                      <TableHead className="font-bold text-xs text-center">Belum Target</TableHead>
                      <TableHead className="font-bold text-xs w-[250px]">Persentase Ketercapaian</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {halaqahReport.map(r => {
                      const isChecked = selectedTeachers.includes(r.name);
                      return (
                        <TableRow
                          key={r.id}
                          className={`cursor-pointer transition-colors ${
                            isChecked ? 'bg-emerald-50/80 hover:bg-emerald-50' : 'hover:bg-slate-50/50'
                          }`}
                          onClick={() => toggleTeacher(r.name)}
                        >
                          <TableCell className="text-center pl-4" onClick={e => e.stopPropagation()}>
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => toggleTeacher(r.name)}
                              className="h-4 w-4 rounded border-slate-300 cursor-pointer accent-emerald-600"
                            />
                          </TableCell>
                          <TableCell className={`font-bold ${isChecked ? 'text-emerald-800' : 'text-slate-800'}`}>{r.name}</TableCell>
                          <TableCell className="text-center font-medium">{r.total}</TableCell>
                          <TableCell className="text-center font-bold text-indigo-700">{r.avgJuz} Juz</TableCell>
                          <TableCell className="text-center font-bold text-emerald-600">{r.achieved}</TableCell>
                          <TableCell className="text-center font-bold text-rose-500">{r.below}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <Progress value={r.pct} className="h-2 flex-1 bg-slate-100" />
                              <span className="text-xs font-black text-slate-700 w-8">{r.pct}%</span>
                            </div>
                          </TableCell>
                        </TableRow>
                      );
                    })}
                  </TableBody>
                </Table>
              </Card>
            </div>
          );
        })()}

        {activeTab === 'santri' && (
          <div className="space-y-4">
            {/* Filter and Search inside Santri Tab */}
            <div className="flex flex-col sm:flex-row gap-3 items-center">
              <div className="relative flex-1 w-full">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <Input
                  placeholder="Cari nama santri, kelas, ustadz..."
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="rounded-xl border-slate-200 h-9 text-xs pl-9"
                />
              </div>
              <Select value={statusFilter} onValueChange={(v: any) => setStatusFilter(v)}>
                <SelectTrigger className="h-9 w-48 rounded-xl text-xs border-slate-200 font-bold bg-white w-full sm:w-auto">
                  <SelectValue placeholder="Pilih Filter Status" />
                </SelectTrigger>
                <SelectContent className="rounded-xl">
                  <SelectItem value="all">Semua Status</SelectItem>
                  <SelectItem value="achieved">Mencapai Target</SelectItem>
                  <SelectItem value="below">Belum Target</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Students Table */}
            <Card className="rounded-2xl border-none shadow-sm bg-white overflow-hidden">
              <Table>
                <TableHeader className="bg-slate-50">
                  <TableRow>
                    <TableHead className="w-12 text-center text-xs">No</TableHead>
                    <TableHead className="font-bold text-xs">Nama Santri</TableHead>
                    <TableHead className="font-bold text-xs">Kelas</TableHead>
                    <TableHead className="font-bold text-xs">Lembaga</TableHead>
                    <TableHead className="font-bold text-xs">Guru Halaqah</TableHead>
                    <TableHead className="font-bold text-xs text-center">Target</TableHead>
                    <TableHead className="font-bold text-xs text-center">Hafalan</TableHead>
                    <TableHead className="font-bold text-xs text-center">Status</TableHead>
                    {selectedAcademicYear === 'active' && (
                      <TableHead className="font-bold text-xs w-[120px] text-center">Aksi WA</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredStudents.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={9} className="text-center py-10 text-slate-400 italic">
                        Data santri tidak ditemukan...
                      </TableCell>
                    </TableRow>
                  ) : filteredStudents.map((s, idx) => (
                    <TableRow key={s.id} className="hover:bg-slate-50/50">
                      <TableCell className="text-center font-medium text-slate-400">{idx + 1}</TableCell>
                      <TableCell className="font-bold text-slate-800">{s.nama}</TableCell>
                      <TableCell className="font-medium text-slate-500">{s.kelas}</TableCell>
                      <TableCell className="font-semibold text-slate-500">{s.tingkat}</TableCell>
                      <TableCell className="text-slate-500 text-xs italic">{s.guruHalaqah}</TableCell>
                      <TableCell className="text-center font-bold text-amber-700">{s.targetJuz} Juz</TableCell>
                      <TableCell className="text-center font-black text-indigo-700">{s.totalHafalan} Juz</TableCell>
                      <TableCell className="text-center">
                        {s.achieved ? (
                          <Badge className="bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 rounded-lg text-[10px] font-bold px-2 py-0.5">
                            Lulus Target
                          </Badge>
                        ) : (
                          <Badge className="bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-lg text-[10px] font-bold px-2 py-0.5">
                            Belum Target
                          </Badge>
                        )}
                      </TableCell>
                      {selectedAcademicYear === 'active' && (
                        <TableCell className="text-center">
                          {s.hpOrtu ? (
                            <div className="flex justify-center gap-1">
                              {s.hpOrtu.split(/[\/,\;]/).map((num, i, arr) => {
                                const cleanNum = num.trim().replace(/[\s\-\(\)\+]/g, '').replace(/^0/, '62').replace(/^62/, '62');
                                if (!cleanNum || cleanNum.length < 9) return null;
                                
                                const defaultMessage = `Assalamu'alaikum Wr. Wb. Yth. Orang Tua dari ${s.nama}, kami sampaikan info perkembangan hafalan ananda di iCentre At-Tauhid. Saat ini ananda telah mencapai ${s.totalHafalan} Juz dari target ${s.targetJuz} Juz untuk periode ${periode}. Mohon motivasi ananda di rumah agar target hafalan tercapai dengan baik. Wassalamu'alaikum Wr. Wb.`;

                                return (
                                  <a
                                    key={i}
                                    href={`https://wa.me/${cleanNum}?text=${encodeURIComponent(defaultMessage)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="w-7 h-7 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center transition-all shrink-0 active:scale-90"
                                    title={`Hubungi WA Wali: ${num.trim()}`}
                                  >
                                    <MessageCircle className="h-3.5 w-3.5" />
                                  </a>
                                );
                              })}
                            </div>
                          ) : (
                            <span className="text-slate-400 text-xs">-</span>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
