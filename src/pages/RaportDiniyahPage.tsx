import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { auth } from '../firebase-config';
import { useStudentData } from '@/hooks/useStudentData';
import { jsPDF } from 'jspdf';
import { 
  FileText, 
  Settings, 
  Download, 
  Layers, 
  User, 
  Calendar, 
  Trophy, 
  Search, 
  RefreshCw, 
  Info,
  ChevronRight,
  BookOpen,
  Edit,
  Eye,
  CheckCircle2,
  Save,
  Plus,
  Trash2,
  ArrowUpDown,
  FileCheck,
  ClipboardList,
  ExternalLink,
  Sparkles,
  Printer
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Label } from '@/components/ui/label';

import { 
  DiniyahMapel, 
  StudentDiniyahRaport, 
  getDefaultMapelForLembaga,
  calculatePredikat,
  calculateKeterangan,
  calculateRataRataSummary,
  DINIYAH_CATATAN_TEMPLATES
} from '@/config/diniyahCurriculumConfig';
import { generateSingleRaportDiniyah } from '@/utils/raportDiniyahPdfGenerator';
import { timeoutSignal } from '@/utils/fetchTimeout';

interface Student {
  id: string;
  nama: string;
  nis?: string;
  nisn?: string;
  kelas: string;
  tingkat: string;
  guruHalaqah?: string;
  dormitory?: string;
  status?: string;
}

const safeKey = (str: string) => {
  return String(str || '')
    .replace(/\./g, '_')
    .replace(/\//g, '-')
    .replace(/\s+/g, '_')
    .replace(/[#$\[\]]/g, '_');
};

const API_BASE = import.meta.env.VITE_SIPAKSA_API_URL
  || 'https://sipaksa.azaseradigital.workers.dev';

/** Worker menuntut login (ID token Firebase) untuk setiap mutasi diniyah. */
async function authHeaders(): Promise<Record<string, string>> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  const user = auth.currentUser;
  if (user) headers.Authorization = `Bearer ${await user.getIdToken()}`;
  return headers;
}

async function postDiniyah(path: string, body: unknown): Promise<Response> {
  return fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers: await authHeaders(),
    body: JSON.stringify(body),
  });
}

/** Ubah pesan error worker menjadi pesan yang dimengerti guru/admin. */
async function pesanGagalDiniyah(res: Response): Promise<Error> {
  let detail = '';
  try {
    const json = await res.json();
    detail = json?.error || json?.message || '';
  } catch (_) {}
  if (res.status === 401) return new Error('Login diperlukan. Masuk dulu dengan akun Google, lalu simpan lagi.');
  if (res.status === 403) return new Error(detail || 'Akun Anda tidak memiliki hak menyimpan data diniyah.');
  return new Error(detail || `Server menolak permintaan (HTTP ${res.status}).`);
}

/** Peta mapel disimpan sebagai { lembaga: { kelas: [mapel] } } — bentuk yang dibaca GET /settings. */
function petaMapelKustom(
  prev: Record<string, any>,
  lembaga: string,
  classKey: string,
  list: DiniyahMapel[]
): Record<string, DiniyahMapel[]> {
  const untukLembaga = { ...(prev?.[lembaga] || {}), [classKey]: list };
  return { ...prev, [lembaga]: untukLembaga } as Record<string, DiniyahMapel[]>;
}

export const RaportDiniyahPage: React.FC = () => {
  const { students: rawStudents, loading: studentsLoading } = useStudentData();
  const confirm = useConfirm();

  // Filters State
  const [lembagaFilter, setLembagaFilter] = useState<'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('MTA');
  const [selectedKelas, setSelectedKelas] = useState<string>('ALL');
  const [tahunAjaran, setTahunAjaran] = useState<string>('2025/2026');
  const [semester, setSemester] = useState<'1' | '2'>('1');
  const [periode, setPeriode] = useState<'PTS' | 'PAS'>('PAS');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Active Tab
  const [activeTab, setActiveTab] = useState<'daftar' | 'grid' | 'mapel' | 'massal' | 'pengaturan'>('daftar');

  // Stored Data from Firebase
  const [customMapelsMap, setCustomMapelsMap] = useState<Record<string, DiniyahMapel[]>>({});
  const [raportRecords, setRaportRecords] = useState<Record<string, StudentDiniyahRaport>>({});
  const [loadingRaport, setLoadingRaport] = useState<boolean>(true);

  // Settings
  const [raportSettings, setRaportSettings] = useState<Record<string, any>>({
    MTA: {
      nama_sekolah_kop: "MANZHUMAH TAKHOSHUSH AL - QUR'AN",
      nama_sekolah: "MTA At-Tauhid",
      alamat_sekolah: "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang",
      telp_email: "Telp: 0852-6868-0049 E-mail: mtaattauhid@gmail.com",
      kepala_sekolah: "Azali",
      tempat_default: "Pangkalpinang",
      tanggal_default: "19 Desember 2025",
      catatan_default: "Terus semangat dalam menghafal dan murojaah tingkatkan terus prestasi belajar"
    },
    SDITA: {
      nama_sekolah_kop: "SD ISLAM TAHFIZH AL QUR'AN AT TAUHID",
      nama_sekolah: "SDITA At-Tauhid",
      alamat_sekolah: "Jl. Jebung Dalam Kel. Jerambah Gantung Kec. Gabek Pangkal Pinang",
      telp_email: "Telp: 0852-6868-0049 E-mail: sdita.attauhid@gmail.com",
      kepala_sekolah: "Kepala Sekolah SDITA",
      tempat_default: "Pangkalpinang",
      tanggal_default: "19 Desember 2025",
      catatan_default: "Terus semangat belajar, menghafal Al-Qur'an dan berakhlak mulia"
    },
    SMPITA: {
      nama_sekolah_kop: "SMP ISLAM TAHFIZH AL-QUR'AN AT-TAUHID",
      nama_sekolah: "SMPITA At-Tauhid",
      alamat_sekolah: "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang",
      telp_email: "Telp: 0852-6868-0049 E-mail: smpita.attauhid@gmail.com",
      kepala_sekolah: "Kepala Sekolah SMPITA",
      tempat_default: "Pangkalpinang",
      tanggal_default: "19 Desember 2025",
      catatan_default: "Tingkatkan kedisiplinan dan fokus dalam mempelajari ilmu-ilmu syar'i"
    },
    SMAITA: {
      nama_sekolah_kop: "SMA ISLAM TAHFIZH AL QUR'AN AT-TAUHID",
      nama_sekolah: "SMAITA At-Tauhid",
      alamat_sekolah: "Jl. Gerunggang dalam RT 09/RW 03, Kel. Air Kepala Tujuh, Kec. Gerunggang",
      telp_email: "Telp: 0852-6868-0049 E-mail: smaita.attauhid@gmail.com",
      kepala_sekolah: "Kepala Sekolah SMAITA",
      tempat_default: "Pangkalpinang",
      tanggal_default: "19 Desember 2025",
      catatan_default: "Jadilah teladan dalam akhlak, ilmu, dan semangat berdakwah"
    }
  });

  // Wali Kelas Mapping per Rombel / Kelas
  const [waliKelasMap, setWaliKelasMap] = useState<Record<string, string>>({
    'MTA 1': 'Alim Ansori',
    'MTA 2': 'Alim Ansori',
    'MTA 3': 'Ust. Pembimbing',
    'MTA I': 'Alim Ansori',
    'MTA II': 'Alim Ansori',
    'MTA III': 'Alim Ansori',
  });

  // Modals State
  const [selectedStudentForEdit, setSelectedStudentForEdit] = useState<Student | null>(null);
  const [editFormData, setEditFormData] = useState<Partial<StudentDiniyahRaport>>({});
  const [isEditModalOpen, setIsEditModalOpen] = useState<boolean>(false);

  // PDF Preview State
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);
  const [previewStudentName, setPreviewStudentName] = useState<string>('');
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState<boolean>(false);

  // Mapel Edit Modal State
  const [isAddMapelModalOpen, setIsAddMapelModalOpen] = useState<boolean>(false);
  const [mapelForm, setMapelForm] = useState<DiniyahMapel>({
    id: '',
    nama: '',
    kategori: 'MUATAN DINIYAH',
    kkm: 70,
    urutan: 1
  });
  const [editingMapelId, setEditingMapelId] = useState<string | null>(null);

  // Batch Generation State
  const [isGeneratingBatch, setIsGeneratingBatch] = useState<boolean>(false);
  const [batchProgress, setBatchProgress] = useState<{ current: number; total: number }>({ current: 0, total: 0 });

  // OPTIMIZED: Settings - one-time fetch dari Cloudflare D1
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const res = await fetch(`${API_BASE}/api/diniyah/settings`, {
          signal: timeoutSignal(5000)
        });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && json.data) {
            if (json.data.raport_diniyah_settings) setRaportSettings(prev => ({ ...prev, ...json.data.raport_diniyah_settings }));
            if (json.data.raport_diniyah_walikelas) setWaliKelasMap(prev => ({ ...prev, ...json.data.raport_diniyah_walikelas }));
            if (json.data.raport_diniyah_mapel) setCustomMapelsMap(json.data.raport_diniyah_mapel);
          }
        }
      } catch (err) {
        console.warn('[RaportDiniyah] Gagal memuat settings D1:', err);
      }
    };

    fetchSettings();
  }, []);

  // 2. OPTIMIZED: Fetch Raport Records dari Cloudflare D1
  useEffect(() => {
    let isCancelled = false;
    setLoadingRaport(true);

    const loadRecords = async () => {
      try {
        const d1Url = `${API_BASE}/api/diniyah/raport?tahun_ajaran=${encodeURIComponent(tahunAjaran)}&semester=${semester}&periode=${periode}&lembaga=${lembagaFilter}`;
        const res = await fetch(d1Url, { signal: timeoutSignal(6000) });
        const json = res.ok ? await res.json() : null;
        const flatRecords: Record<string, StudentDiniyahRaport> = {};
        if (json?.ok && Array.isArray(json.data)) {
          json.data.forEach((item: any) => {
            if (item && item.student_id) {
              flatRecords[item.student_id] = item;
            }
          });
        }
        if (!isCancelled) setRaportRecords(flatRecords);
      } catch (err) {
        console.warn('[RaportDiniyah] D1 fetch failed:', err);
        if (!isCancelled) setRaportRecords({});
      } finally {
        if (!isCancelled) setLoadingRaport(false);
      }
    };

    loadRecords();

    // Safety timeout: max 6.5s loadingRaport MUST be false
    const safetyTimer = setTimeout(() => {
      if (!isCancelled) setLoadingRaport(false);
    }, 6500);

    return () => {
      isCancelled = true;
      clearTimeout(safetyTimer);
    };
  }, [tahunAjaran, semester, periode, lembagaFilter]);

  // Filter students based on Lembaga & Class
  const filteredStudents = useMemo(() => {
    if (!rawStudents) return [];
    return rawStudents
      .filter((s: Student) => {
        if (s.status && s.status.toLowerCase() !== 'aktif') return false;
        
        const k = (s.kelas || '').toUpperCase();
        const t = (s.tingkat || '').toUpperCase();
        
        let matchLembaga = false;
        if (lembagaFilter === 'MTA') {
          matchLembaga = k.includes('MTA') || t.includes('MTA');
        } else if (lembagaFilter === 'SDITA') {
          matchLembaga = k.includes('SDITA') || t.includes('SDITA') || t === 'SD' || /^[1-6]/.test(k);
        } else if (lembagaFilter === 'SMPITA') {
          matchLembaga = k.includes('SMPITA') || t.includes('SMPITA') || t === 'SMP' || /^[7-9]/.test(k);
        } else if (lembagaFilter === 'SMAITA') {
          matchLembaga = k.includes('SMAITA') || t.includes('SMAITA') || t === 'SMA' || /^(10|11|12|X|XI|XII)/.test(k);
        }

        if (!matchLembaga) return false;

        if (selectedKelas !== 'ALL' && s.kelas !== selectedKelas) {
          return false;
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchNama = (s.nama || '').toLowerCase().includes(q);
          const matchNis = (s.nis || '').toLowerCase().includes(q) || (s.nisn || '').toLowerCase().includes(q);
          if (!matchNama && !matchNis) return false;
        }

        return true;
      })
      .sort((a, b) => (a.nama || '').localeCompare(b.nama || '', 'id'));
  }, [rawStudents, lembagaFilter, selectedKelas, searchQuery]);

  // Available classes for dropdown
  const availableClasses = useMemo(() => {
    if (!rawStudents) return [];
    const setClasses = new Set<string>();
    rawStudents.forEach((s: Student) => {
      const k = (s.kelas || '').trim();
      const t = (s.tingkat || '').toUpperCase();
      let match = false;
      if (lembagaFilter === 'MTA' && (k.toUpperCase().includes('MTA') || t.includes('MTA'))) match = true;
      if (lembagaFilter === 'SDITA' && (k.toUpperCase().includes('SDITA') || t.includes('SDITA') || t === 'SD' || /^[1-6]/.test(k))) match = true;
      if (lembagaFilter === 'SMPITA' && (k.toUpperCase().includes('SMPITA') || t.includes('SMPITA') || t === 'SMP' || /^[7-9]/.test(k))) match = true;
      if (lembagaFilter === 'SMAITA' && (k.toUpperCase().includes('SMAITA') || t.includes('SMAITA') || t === 'SMA' || /^(10|11|12|X|XI|XII)/.test(k))) match = true;
      if (match && k) setClasses.add(k);
    });
    return Array.from(setClasses).sort();
  }, [rawStudents, lembagaFilter]);

  // Get active subjects for current selected class / lembaga
  const currentMapels: DiniyahMapel[] = useMemo(() => {
    const classKey = selectedKelas !== 'ALL' ? safeKey(selectedKelas) : 'DEFAULT';
    const customForClass = customMapelsMap?.[lembagaFilter]?.[classKey];
    if (customForClass && customForClass.length > 0) {
      return [...customForClass].sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
    }
    const defaultForLembaga = customMapelsMap?.[lembagaFilter]?.['DEFAULT'];
    if (defaultForLembaga && defaultForLembaga.length > 0) {
      return [...defaultForLembaga].sort((a, b) => (a.urutan || 0) - (b.urutan || 0));
    }
    return getDefaultMapelForLembaga(lembagaFilter);
  }, [customMapelsMap, lembagaFilter, selectedKelas]);

  // Calculate Auto Rankings for Current Class List
  const studentsWithRankings = useMemo(() => {
    const classAverages: { studentId: string; avg: number }[] = [];

    filteredStudents.forEach(s => {
      const rec = raportRecords[s.id];
      if (rec && rec.scores) {
        let sum = 0;
        let count = 0;
        currentMapels.forEach(m => {
          const sc = rec.scores[m.id]?.nilai;
          if (sc !== undefined && sc !== null && !isNaN(Number(sc))) {
            sum += Number(sc);
            count++;
          }
        });
        const avg = count > 0 ? (sum / count) : 0;
        classAverages.push({ studentId: s.id, avg });
      } else {
        classAverages.push({ studentId: s.id, avg: 0 });
      }
    });

    // Sort descending by average
    classAverages.sort((a, b) => b.avg - a.avg);

    // Assign ranking
    const rankMap: Record<string, number> = {};
    classAverages.forEach((item, idx) => {
      if (item.avg > 0) {
        rankMap[item.studentId] = idx + 1;
      }
    });

    return { rankMap, classAverages };
  }, [filteredStudents, raportRecords, currentMapels]);

  // Helper pencocokan nama mapel
  const isMapelMatch = (sourceKeyOrName: string, targetMapel: DiniyahMapel): boolean => {
    const s = (sourceKeyOrName || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const t = (targetMapel.nama || '').toLowerCase().replace(/[^a-z0-9]/g, '');
    const tid = (targetMapel.id || '').toLowerCase().replace(/[^a-z0-9]/g, '');

    if (s === t || s === tid) return true;
    if (s.includes(t) || t.includes(s)) return true;

    // Kata kunci spesifik
    if (s.includes('adab') && (t.includes('adab') || tid.includes('adab'))) return true;
    if ((s.includes('aqidah') || s.includes('akidah') || s.includes('tauhid')) && (t.includes('aqidah') || t.includes('akidah') || t.includes('tauhid'))) return true;
    if ((s.includes('fiqih') || s.includes('fikih')) && (t.includes('fiqih') || t.includes('fikih'))) return true;
    if ((s.includes('tahfizh') || s.includes('tahfidz')) && (t.includes('tahfizh') || t.includes('tahfidz'))) return true;
    if (s.includes('tuhfah') && t.includes('tuhfah')) return true;
    if (s.includes('tajwid') && t.includes('tajwid') && !s.includes('tuhfah') && !t.includes('tuhfah')) return true;
    if ((s.includes('hadits') || s.includes('hadis')) && (t.includes('hadits') || t.includes('hadis'))) return true;
    if ((s.includes('muhadatsah') || s.includes('percakapan') || s.includes('arab')) && (t.includes('muhadatsah') || t.includes('percakapan') || t.includes('arab')) && !s.includes('nahwu') && !t.includes('nahwu')) return true;
    if ((s.includes('nahwu') || s.includes('sharaf') || s.includes('shorof')) && (t.includes('nahwu') || t.includes('sharaf') || t.includes('shorof'))) return true;
    if ((s.includes('ekskul') || s.includes('ekstrakurikuler')) && (t.includes('ekskul') || t.includes('ekstrakurikuler'))) return true;

    return false;
  };

  // Pull scores dari tabel `nilai_diniyah` di Cloudflare D1 (tipe /nilai & /draft)
  const handlePullFromNilaiDiniyah = async () => {
    if (selectedKelas === 'ALL') {
      toast({
        title: "Pilih Kelas Terlebih Dahulu",
        description: "Silakan pilih kelas tertentu untuk menarik nilai diniyah santri.",
        variant: "destructive"
      });
      return;
    }

    try {
      toast({ title: "Menghubungkan ke Database...", description: "Memindai nilai dan draft yang diinput pengajar..." });

      // Ambil nilai & draft dari Cloudflare D1
      let d1Records: any[] = [];
      try {
        const d1Url = `${API_BASE}/api/diniyah/nilai?tahun_ajaran=${encodeURIComponent(tahunAjaran)}&semester=${semester}&tingkat=${encodeURIComponent(lembagaFilter)}&kelas=${encodeURIComponent(selectedKelas)}`;
        const res = await fetch(d1Url, { signal: timeoutSignal(6000) });
        if (res.ok) {
          const json = await res.json();
          if (json.ok && Array.isArray(json.data)) {
            d1Records = json.data;
          }
        }
      } catch (err) {
        console.warn('[RaportDiniyah] Gagal memuat nilai D1:', err);
      }

      if (d1Records.length === 0) {
        toast({
          title: "Data Belum Tersedia",
          description: "Belum ada data nilai diniyah yang tersimpan di server.",
          variant: "destructive"
        });
        return;
      }

      let updatedStudentsCount = 0;
      let totalScoresPulled = 0;

      // Kumpulkan semua record santri di kelas yang sedang aktif
      const targetLembaga = lembagaFilter;

      // Mapping update per student ID
      const updatesPerStudent: Record<string, StudentDiniyahRaport> = {};

      // Inisialisasi rapot untuk semua santri yang terfilter dari raportRecords lokal
      for (const s of filteredStudents) {
        const existing = raportRecords[s.id];
        const currentRec: StudentDiniyahRaport = existing ? { ...existing, scores: { ...(existing.scores || {}) } } : {
          student_id: s.id,
          nis: s.nis || '',
          nisn: s.nisn || '',
          nama: s.nama,
          kelas: s.kelas,
          lembaga: targetLembaga,
          tahun_ajaran: tahunAjaran,
          semester: semester,
          periode: periode,
          scores: {}
        };
        if (!currentRec.scores) currentRec.scores = {};
        updatesPerStudent[s.id] = currentRec;
      }

      // Proses data dari Cloudflare D1
      if (d1Records && d1Records.length > 0) {
        d1Records.forEach(rec => {
          const mapelKeyOrName = rec.mapel || '';
          const matchedTargetMapel = currentMapels.find(m => isMapelMatch(mapelKeyOrName, m));
          if (!matchedTargetMapel) return;

          const kkmVal = matchedTargetMapel.kkm || 70;

          // Jika format data { [key]: { nr, ... } }
          if (rec.data && typeof rec.data === 'object' && rec.type === 'nilai') {
            Object.values(rec.data).forEach((row: any) => {
              if (!row || typeof row !== 'object') return;
              const finalScore = parseFloat(row.nr);
              if (isNaN(finalScore)) return;

              const matchedStudent = filteredStudents.find(s => {
                if (row.student_id && s.id === row.student_id) return true;
                const sName = (s.nama || '').trim().toLowerCase();
                const rName = (row.nama || '').trim().toLowerCase();
                if (sName && rName && (sName === rName || sName.includes(rName) || rName.includes(sName))) return true;
                if (row.nisn && (s.nisn === row.nisn || s.nis === row.nisn)) return true;
                return false;
              });

              if (matchedStudent && updatesPerStudent[matchedStudent.id]) {
                updatesPerStudent[matchedStudent.id].scores[matchedTargetMapel.id] = {
                  mapelId: matchedTargetMapel.id,
                  mapelNama: matchedTargetMapel.nama,
                  kategori: matchedTargetMapel.kategori,
                  kkm: kkmVal,
                  nilai: finalScore,
                  predikat: calculatePredikat(finalScore, kkmVal),
                  keterangan: calculateKeterangan(finalScore, kkmVal)
                };
                totalScoresPulled++;
              }
            });
          } else if (rec.data && typeof rec.data === 'object') {
            // format draft state
            const stateRows = Array.isArray(rec.data) ? rec.data : Object.values(rec.data);
            stateRows.forEach((row: any, rIdx: number) => {
              if (!row || typeof row !== 'object') return;
              const nrth = parseFloat(row.nrth) || 0;
              const nruh = parseFloat(row.nruh) || 0;
              const pts = parseFloat(row.pts) || 0;
              const pas = parseFloat(row.pas) || 0;
              const nrskk = parseFloat(row.nrskk) || 0;
              let finalScore: number | null = null;
              if (row.nr !== undefined && row.nr !== null && row.nr !== '') {
                finalScore = parseFloat(row.nr);
              } else if (row.nrth !== '' || row.nruh !== '' || row.pts !== '' || row.pas !== '' || row.nrskk !== '') {
                finalScore = Math.round(((2 * nrth + 2 * nruh + pts + 2 * pas + 3 * nrskk) / 10) * 10) / 10;
              }
              if (finalScore !== null && !isNaN(finalScore)) {
                const matchedStudent = filteredStudents.find((s, idx) => {
                  if (idx === rIdx && filteredStudents.length === stateRows.length) return true;
                  const sName = (s.nama || '').trim().toLowerCase();
                  const rName = (row.nama || '').trim().toLowerCase();
                  if (sName && rName && (sName === rName || sName.includes(rName) || rName.includes(sName))) return true;
                  return false;
                });
                if (matchedStudent && updatesPerStudent[matchedStudent.id]) {
                  updatesPerStudent[matchedStudent.id].scores[matchedTargetMapel.id] = {
                    mapelId: matchedTargetMapel.id,
                    mapelNama: matchedTargetMapel.nama,
                    kategori: matchedTargetMapel.kategori,
                    kkm: kkmVal,
                    nilai: finalScore,
                    predikat: calculatePredikat(finalScore, kkmVal),
                    keterangan: calculateKeterangan(finalScore, kkmVal)
                  };
                  totalScoresPulled++;
                }
              }
            });
          }
        });
      }

      // Simpan semua pembaruan ke Cloudflare D1
      const toSaveBatch: StudentDiniyahRaport[] = [];
      for (const studentId of Object.keys(updatesPerStudent)) {
        const studentRec = updatesPerStudent[studentId];
        const studentScoreCount = Object.keys(studentRec.scores || {}).length;

        if (studentScoreCount > 0) {
          let sum = 0;
          let count = 0;
          currentMapels.forEach(m => {
            const sc = studentRec.scores[m.id]?.nilai;
            if (sc !== undefined && sc !== null && !isNaN(Number(sc))) {
              sum += Number(sc);
              count++;
            }
          });
          const avg = count > 0 ? (sum / count) : 0;
          const avgSummary = calculateRataRataSummary(avg);

          studentRec.rataRata = avg;
          studentRec.predikatRataRata = avgSummary.predikat;
          studentRec.keteranganRataRata = avgSummary.keterangan;
          studentRec.updated_at = new Date().toISOString();

          toSaveBatch.push(studentRec);
          updatedStudentsCount++;
        }
      }

      // Simpan batch ke Cloudflare D1
      if (toSaveBatch.length > 0) {
        try {
          const res = await postDiniyah('/api/diniyah/raport', toSaveBatch);
          if (!res.ok) {
            const msg = res.status === 401 ? 'Login diperlukan untuk menyimpan raport.'
              : res.status === 403 ? 'Akun Anda tidak punya hak simpan data diniyah.'
              : `Server menolak (HTTP ${res.status}).`;
            toast({ title: "Gagal Menyimpan ke Server", description: msg, variant: "destructive" });
          }
        } catch (err) {
          console.warn('D1 batch save error:', err);
          toast({ title: "Gagal Menyimpan ke Server", description: "Tidak dapat menghubungi server Cloudflare.", variant: "destructive" });
        }
      }

      // Update state React langsung agar UI terupdate instan
      setRaportRecords(prev => ({
        ...prev,
        ...updatesPerStudent
      }));

      if (totalScoresPulled > 0) {
        toast({
          title: "Tarik Nilai Berhasil!",
          description: `Berhasil menarik ${totalScoresPulled} nilai untuk ${updatedStudentsCount} santri dari form guru.`,
        });
      } else {
        toast({
          title: "Tidak Ada Nilai yang Cocok",
          description: "Data nilai pengajar ditemukan tetapi nama mapel/santri belum cocok dengan daftar kelas ini. Anda tetap dapat menginput nilai secara langsung melalui tombol Edit Nilai.",
          variant: "destructive"
        });
      }
    } catch (e: any) {
      console.error('Error pulling diniyah scores:', e);
      toast({
        title: "Gagal Menarik Nilai",
        description: e.message || "Terjadi kesalahan saat memproses data.",
        variant: "destructive"
      });
    }
  };

  // Open Edit Modal for Single Student
  const handleOpenEditModal = (student: Student) => {
    setSelectedStudentForEdit(student);
    const existing = raportRecords[student.id];
    const autoRank = studentsWithRankings.rankMap[student.id];
    const defaultWali = waliKelasMap[student.kelas] || waliKelasMap[selectedKelas] || 'Alim Ansori';
    const settings = raportSettings[lembagaFilter] || {};

    if (existing) {
      setEditFormData({
        ...existing,
        peringkat: existing.peringkat !== undefined && existing.peringkat !== '' ? existing.peringkat : (autoRank || ''),
        wali_kelas: existing.wali_kelas || defaultWali,
        kepala_sekolah: existing.kepala_sekolah || settings.kepala_sekolah || 'Azali',
        tempat: existing.tempat || settings.tempat_default || 'Pangkalpinang',
        tanggal: existing.tanggal || settings.tanggal_default || '19 Desember 2025',
        catatan: existing.catatan || settings.catatan_default || DINIYAH_CATATAN_TEMPLATES[0],
        sikap: existing.sikap || 'BAIK',
        kerajinan: existing.kerajinan || 'CUKUP',
        kesungguhan: existing.kesungguhan || 'CUKUP',
        sakit: existing.sakit !== undefined ? existing.sakit : '-',
        izin: existing.izin !== undefined ? existing.izin : '-',
        alpa: existing.alpa !== undefined ? existing.alpa : '-',
        keputusan: existing.keputusan || '-'
      });
    } else {
      // Initialize with empty scores for all current subjects
      const initialScores: Record<string, any> = {};
      currentMapels.forEach(m => {
        initialScores[m.id] = {
          mapelId: m.id,
          mapelNama: m.nama,
          kategori: m.kategori,
          kkm: m.kkm,
          nilai: null,
          predikat: '-',
          keterangan: '-'
        };
      });

      setEditFormData({
        student_id: student.id,
        nis: student.nis || '',
        nisn: student.nisn || '',
        nama: student.nama,
        kelas: student.kelas,
        lembaga: lembagaFilter,
        tahun_ajaran: tahunAjaran,
        semester: semester,
        periode: periode,
        scores: initialScores,
        sikap: 'BAIK',
        kerajinan: 'CUKUP',
        kesungguhan: 'CUKUP',
        sakit: '-',
        izin: '-',
        alpa: '-',
        peringkat: autoRank || '',
        catatan: settings.catatan_default || DINIYAH_CATATAN_TEMPLATES[0],
        keputusan: '-',
        wali_kelas: defaultWali,
        kepala_sekolah: settings.kepala_sekolah || 'Azali',
        tempat: settings.tempat_default || 'Pangkalpinang',
        tanggal: settings.tanggal_default || '19 Desember 2025'
      });
    }

    setIsEditModalOpen(true);
  };

  // Save Single Student Raport
  const handleSaveSingleRaport = async () => {
    if (!selectedStudentForEdit) return;

    try {
      const studentId = selectedStudentForEdit.id;

      // Calculate Average & Summary
      let sum = 0;
      let count = 0;
      const scores = editFormData.scores || {};
      currentMapels.forEach(m => {
        const val = scores[m.id]?.nilai;
        if (val !== undefined && val !== null && !isNaN(Number(val))) {
          sum += Number(val);
          count++;
        }
      });
      const computedAvg = count > 0 ? (sum / count) : 0;
      const avgSummary = calculateRataRataSummary(computedAvg);

      const finalRecord: StudentDiniyahRaport = {
        student_id: studentId,
        nis: editFormData.nis || selectedStudentForEdit.nis || '',
        nisn: editFormData.nisn || selectedStudentForEdit.nisn || '',
        nama: selectedStudentForEdit.nama,
        kelas: selectedStudentForEdit.kelas,
        lembaga: lembagaFilter,
        tahun_ajaran: tahunAjaran,
        semester: semester,
        periode: periode,
        scores: scores,
        customMapels: currentMapels,
        rataRata: computedAvg,
        predikatRataRata: avgSummary.predikat,
        keteranganRataRata: avgSummary.keterangan,
        peringkat: editFormData.peringkat !== undefined ? editFormData.peringkat : '',
        sikap: editFormData.sikap || 'BAIK',
        kerajinan: editFormData.kerajinan || 'CUKUP',
        kesungguhan: editFormData.kesungguhan || 'CUKUP',
        sakit: editFormData.sakit !== undefined ? editFormData.sakit : '-',
        izin: editFormData.izin !== undefined ? editFormData.izin : '-',
        alpa: editFormData.alpa !== undefined ? editFormData.alpa : '-',
        catatan: editFormData.catatan || '',
        keputusan: editFormData.keputusan || '-',
        wali_kelas: editFormData.wali_kelas || '',
        kepala_sekolah: editFormData.kepala_sekolah || '',
        tempat: editFormData.tempat || 'Pangkalpinang',
        tanggal: editFormData.tanggal || '19 Desember 2025',
        updated_at: new Date().toISOString()
      };

      // Simpan ke Cloudflare D1 — satu-satunya penyimpan data raport diniyah
      const res = await postDiniyah('/api/diniyah/raport', finalRecord);
      if (!res.ok) {
        const msg = res.status === 401 ? 'Login diperlukan untuk menyimpan raport.'
          : res.status === 403 ? 'Akun Anda tidak punya hak simpan data diniyah.'
          : `Server menolak (HTTP ${res.status}).`;
        throw new Error(msg);
      }

      // Update state React langsung agar UI instan
      setRaportRecords(prev => ({
        ...prev,
        [studentId]: finalRecord
      }));

      toast({
        title: "Raport Berhasil Disimpan",
        description: `Data rapot santri ${selectedStudentForEdit.nama} telah tersimpan.`,
      });

      setIsEditModalOpen(false);
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Gagal Menyimpan",
        description: e.message || "Terjadi kesalahan saat menyimpan data.",
        variant: "destructive"
      });
    }
  };

  // Preview Single PDF
  const handlePreviewPdf = async (student: Student) => {
    try {
      const rec = raportRecords[student.id];
      const autoRank = studentsWithRankings.rankMap[student.id];
      const defaultWali = waliKelasMap[student.kelas] || waliKelasMap[selectedKelas] || 'Alim Ansori';
      const settings = raportSettings[lembagaFilter] || {};

      const raportData: StudentDiniyahRaport = rec || {
        student_id: student.id,
        nis: student.nis || '',
        nisn: student.nisn || '',
        nama: student.nama,
        kelas: student.kelas,
        lembaga: lembagaFilter,
        tahun_ajaran: tahunAjaran,
        semester: semester,
        periode: periode,
        scores: {},
        peringkat: autoRank || 1,
        sikap: 'BAIK',
        kerajinan: 'CUKUP',
        kesungguhan: 'CUKUP',
        sakit: 1,
        izin: '-',
        alpa: '-',
        catatan: settings.catatan_default || DINIYAH_CATATAN_TEMPLATES[0],
        keputusan: '-',
        wali_kelas: defaultWali,
        kepala_sekolah: settings.kepala_sekolah || 'Azali',
        tempat: settings.tempat_default || 'Pangkalpinang',
        tanggal: settings.tanggal_default || '19 Desember 2025'
      };

      const doc = await generateSingleRaportDiniyah({
        raport: raportData,
        mapelList: currentMapels,
        settings: settings
      });

      const pdfBlob = doc.output('blob');
      const url = URL.createObjectURL(pdfBlob);
      setPreviewPdfUrl(url);
      setPreviewStudentName(student.nama);
      setIsPreviewModalOpen(true);
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Gagal Membuat Preview",
        description: e.message || "Gagal memuat pratinjau PDF.",
        variant: "destructive"
      });
    }
  };

  // Download Single PDF
  const handleDownloadPdf = async (student: Student) => {
    try {
      const rec = raportRecords[student.id];
      const autoRank = studentsWithRankings.rankMap[student.id];
      const defaultWali = waliKelasMap[student.kelas] || waliKelasMap[selectedKelas] || 'Alim Ansori';
      const settings = raportSettings[lembagaFilter] || {};

      const raportData: StudentDiniyahRaport = rec || {
        student_id: student.id,
        nis: student.nis || '',
        nisn: student.nisn || '',
        nama: student.nama,
        kelas: student.kelas,
        lembaga: lembagaFilter,
        tahun_ajaran: tahunAjaran,
        semester: semester,
        periode: periode,
        scores: {},
        peringkat: autoRank || 1,
        sikap: 'BAIK',
        kerajinan: 'CUKUP',
        kesungguhan: 'CUKUP',
        sakit: '-',
        izin: '-',
        alpa: '-',
        catatan: settings.catatan_default || DINIYAH_CATATAN_TEMPLATES[0],
        keputusan: '-',
        wali_kelas: defaultWali,
        kepala_sekolah: settings.kepala_sekolah || 'Azali',
        tempat: settings.tempat_default || 'Pangkalpinang',
        tanggal: settings.tanggal_default || '19 Desember 2025'
      };

      const doc = await generateSingleRaportDiniyah({
        raport: raportData,
        mapelList: currentMapels,
        settings: settings
      });

      const cleanFileName = `Raport_Diniyah_${safeKey(student.nama)}_${safeKey(student.kelas)}_${periode}_${semester}.pdf`;
      doc.save(cleanFileName);

      toast({
        title: "Download Berhasil",
        description: `File ${cleanFileName} berhasil diunduh.`,
      });
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Gagal Mengunduh",
        description: e.message || "Gagal mengunduh file PDF.",
        variant: "destructive"
      });
    }
  };

  // Batch Print / Download All Students in Current Filter
  const handleBatchDownloadPdf = async () => {
    if (filteredStudents.length === 0) {
      toast({
        title: "Tidak Ada Santri",
        description: "Tidak ada data santri pada filter yang dipilih.",
        variant: "destructive"
      });
      return;
    }

    setIsGeneratingBatch(true);
    setBatchProgress({ current: 0, total: filteredStudents.length });

    try {
      const isMTA = lembagaFilter === 'MTA';
      const masterDoc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: isMTA ? [215, 330] : 'a4'
      });

      const settings = raportSettings[lembagaFilter] || {};

      for (let i = 0; i < filteredStudents.length; i++) {
        const student = filteredStudents[i];
        setBatchProgress({ current: i + 1, total: filteredStudents.length });

        if (i > 0) {
          masterDoc.addPage(isMTA ? [215, 330] : 'a4', 'portrait');
        }

        const rec = raportRecords[student.id];
        const autoRank = studentsWithRankings.rankMap[student.id];
        const defaultWali = waliKelasMap[student.kelas] || waliKelasMap[selectedKelas] || 'Alim Ansori';

        const raportData: StudentDiniyahRaport = rec || {
          student_id: student.id,
          nis: student.nis || '',
          nisn: student.nisn || '',
          nama: student.nama,
          kelas: student.kelas,
          lembaga: lembagaFilter,
          tahun_ajaran: tahunAjaran,
          semester: semester,
          periode: periode,
          scores: {},
          peringkat: autoRank || (i + 1),
          sikap: 'BAIK',
          kerajinan: 'CUKUP',
          kesungguhan: 'CUKUP',
          sakit: '-',
          izin: '-',
          alpa: '-',
          catatan: settings.catatan_default || DINIYAH_CATATAN_TEMPLATES[0],
          keputusan: '-',
          wali_kelas: defaultWali,
          kepala_sekolah: settings.kepala_sekolah || 'Azali',
          tempat: settings.tempat_default || 'Pangkalpinang',
          tanggal: settings.tanggal_default || '19 Desember 2025'
        };

        await generateSingleRaportDiniyah({
          doc: masterDoc,
          raport: raportData,
          mapelList: currentMapels,
          settings: settings
        });
      }

      const fileName = `Raport_Diniyah_Massal_${lembagaFilter}_${safeKey(selectedKelas)}_${periode}_Sem${semester}.pdf`;
      masterDoc.save(fileName);

      toast({
        title: "Download Massal Selesai",
        description: `Berhasil mengunduh ${filteredStudents.length} rapot santri dalam 1 file PDF gabungan.`,
      });
    } catch (e: any) {
      console.error(e);
      toast({
        title: "Gagal Cetak Massal",
        description: e.message || "Terjadi kesalahan saat memproses batch PDF.",
        variant: "destructive"
      });
    } finally {
      setIsGeneratingBatch(false);
    }
  };

  // --- TAB 3: CUSTOM MAPEL ACTIONS ---
  const handleOpenAddMapelModal = () => {
    setMapelForm({
      id: `mapel_${Date.now()}`,
      nama: '',
      kategori: 'MUATAN DINIYAH',
      kkm: 70,
      urutan: currentMapels.length + 1
    });
    setEditingMapelId(null);
    setIsAddMapelModalOpen(true);
  };

  const handleOpenEditMapelModal = (m: DiniyahMapel) => {
    setMapelForm({ ...m });
    setEditingMapelId(m.id);
    setIsAddMapelModalOpen(true);
  };

  const handleSaveMapel = async () => {
    if (!mapelForm.nama.trim()) {
      toast({ title: "Nama Mapel Wajib Diisi", variant: "destructive" });
      return;
    }

    const classKey = selectedKelas !== 'ALL' ? safeKey(selectedKelas) : 'DEFAULT';
    let updatedList: DiniyahMapel[] = [...currentMapels];

    if (editingMapelId) {
      updatedList = updatedList.map(m => m.id === editingMapelId ? mapelForm : m);
    } else {
      updatedList.push({
        ...mapelForm,
        id: mapelForm.id || `mapel_${Date.now()}`
      });
    }

    try {
      const newMap = petaMapelKustom(customMapelsMap, lembagaFilter, classKey, updatedList);
      setCustomMapelsMap(newMap);

      const res = await postDiniyah('/api/diniyah/settings', { key: 'raport_diniyah_mapel', value: newMap });
      if (!res.ok) throw await pesanGagalDiniyah(res);

      toast({
        title: "Mata Pelajaran Disimpan",
        description: `Mata pelajaran ${mapelForm.nama} berhasil disimpan untuk ${selectedKelas !== 'ALL' ? selectedKelas : lembagaFilter}.`
      });

      setIsAddMapelModalOpen(false);
    } catch (e: any) {
      console.error(e);
      toast({ title: "Gagal Menyimpan Mapel", description: e.message, variant: "destructive" });
    }
  };

  const handleDeleteMapel = async (id: string, nama: string) => {
    const lanjut = await confirm({
      title: `Hapus mata pelajaran "${nama}" dari daftar?`,
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!lanjut) return;

    const classKey = selectedKelas !== 'ALL' ? safeKey(selectedKelas) : 'DEFAULT';
    const updatedList = currentMapels.filter(m => m.id !== id);

    try {
      const newMap = petaMapelKustom(customMapelsMap, lembagaFilter, classKey, updatedList);
      setCustomMapelsMap(newMap);

      const res = await postDiniyah('/api/diniyah/settings', { key: 'raport_diniyah_mapel', value: newMap });
      if (!res.ok) throw await pesanGagalDiniyah(res);

      toast({
        title: "Mata Pelajaran Dihapus",
        description: `Mata pelajaran "${nama}" telah dihapus.`
      });
    } catch (e: any) {
      console.error(e);
      toast({ title: "Gagal Menghapus Mapel", description: e.message, variant: "destructive" });
    }
  };

  const handleResetMapelToDefault = async () => {
    const lanjut = await confirm({
      title: `Kembalikan mata pelajaran ke preset bawaan untuk ${lembagaFilter}?`,
      description: 'Tindakan ini akan menimpa kustomisasi saat ini.',
      confirmLabel: 'Kembalikan',
      tone: 'danger',
    });
    if (!lanjut) return;

    const classKey = selectedKelas !== 'ALL' ? safeKey(selectedKelas) : 'DEFAULT';
    const defaultPreset = getDefaultMapelForLembaga(lembagaFilter);

    try {
      const newMap = petaMapelKustom(customMapelsMap, lembagaFilter, classKey, defaultPreset);
      setCustomMapelsMap(newMap);

      const res = await postDiniyah('/api/diniyah/settings', { key: 'raport_diniyah_mapel', value: newMap });
      if (!res.ok) throw await pesanGagalDiniyah(res);

      toast({
        title: "Preset Dipulihkan",
        description: `Daftar mata pelajaran telah dikembalikan ke format bawaan resmi.`
      });
    } catch (e: any) {
      console.error(e);
      toast({ title: "Gagal Reset Mapel", description: e.message, variant: "destructive" });
    }
  };

  // --- TAB 5: SAVE SETTINGS ---
  const handleSaveSettings = async () => {
    try {
      for (const [key, value] of Object.entries({
        raport_diniyah_settings: raportSettings,
        raport_diniyah_walikelas: waliKelasMap,
      })) {
        const res = await postDiniyah('/api/diniyah/settings', { key, value });
        if (!res.ok) throw await pesanGagalDiniyah(res);
      }

      toast({
        title: "Pengaturan Disimpan",
        description: "Pengaturan Kop, Kepala Sekolah, dan Wali Kelas berhasil diperbarui."
      });
    } catch (e: any) {
      console.error(e);
      toast({ title: "Gagal Menyimpan Pengaturan", description: e.message, variant: "destructive" });
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 p-3 md:p-6 space-y-5">
      {/* Top Header Card */}
      <div className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="bg-emerald-100 text-emerald-800 text-xs px-2.5 py-0.5 rounded-full font-bold uppercase tracking-wider flex items-center gap-1">
              <Sparkles className="w-3 h-3" /> Raport Diniyah & Mulok
            </span>
            <span className="text-xs text-slate-400 font-medium">• Format Resmi Ponpes</span>
          </div>
          <h1 className="text-xl md:text-2xl font-bold text-slate-800">
            Laporan Hasil Penilaian Diniyah
          </h1>
          <p className="text-xs md:text-sm text-slate-500 mt-0.5">
            Kelola nilai mata pelajaran syar'i, muatan lokal custom, kepribadian, kehadiran & cetak rapot resmi.
          </p>
        </div>

        {/* Quick Nav Switcher */}
        <div className="flex items-center gap-2 flex-wrap">
          <Button
            variant="outline"
            size="sm"
            onClick={() => window.location.href = '/raport'}
            className="text-xs border-indigo-200 text-indigo-700 hover:bg-indigo-50 flex items-center gap-1.5"
          >
            <BookOpen className="w-3.5 h-3.5" /> Beralih ke Raport Tahfizh
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={() => window.open('/nilai-diniyah/input_nilai_diniyah.html', '_blank')}
            className="text-xs border-teal-200 text-teal-700 hover:bg-teal-50 flex items-center gap-1.5"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Form Input Guru Diniyah
          </Button>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white rounded-xl p-4 shadow-sm border border-slate-200 grid grid-cols-2 md:grid-cols-5 gap-3 items-end">
        {/* Lembaga */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-600">Lembaga</Label>
          <Select 
            value={lembagaFilter} 
            onValueChange={(val: any) => {
              setLembagaFilter(val);
              setSelectedKelas('ALL');
            }}
          >
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Pilih Lembaga" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="MTA">MTA (Manzhumah Takhoshush)</SelectItem>
              <SelectItem value="SDITA">SDITA At-Tauhid</SelectItem>
              <SelectItem value="SMPITA">SMPITA At-Tauhid</SelectItem>
              <SelectItem value="SMAITA">SMAITA At-Tauhid</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Kelas */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-600">Kelas / Rombel</Label>
          <Select value={selectedKelas} onValueChange={setSelectedKelas}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Semua Kelas" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="ALL">Semua Kelas</SelectItem>
              {availableClasses.map(c => (
                <SelectItem key={c} value={c}>{c}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {/* Tahun Ajaran */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-600">Tahun Ajaran</Label>
          <Select value={tahunAjaran} onValueChange={setTahunAjaran}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Tahun Ajaran" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="2024/2025">2024/2025</SelectItem>
              <SelectItem value="2025/2026">2025/2026</SelectItem>
              <SelectItem value="2026/2027">2026/2027</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Semester */}
        <div className="space-y-1">
          <Label className="text-xs font-semibold text-slate-600">Semester</Label>
          <Select value={semester} onValueChange={(val: any) => setSemester(val)}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Semester" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="1">Semester 1 (Ganjil)</SelectItem>
              <SelectItem value="2">Semester 2 (Genap)</SelectItem>
            </SelectContent>
          </Select>
        </div>

        {/* Periode Ujian */}
        <div className="space-y-1 col-span-2 md:col-span-1">
          <Label className="text-xs font-semibold text-slate-600">Periode Ujian</Label>
          <Select value={periode} onValueChange={(val: any) => setPeriode(val)}>
            <SelectTrigger className="h-9 text-xs">
              <SelectValue placeholder="Periode" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="PAS">PAS (Penilaian Akhir Semester)</SelectItem>
              <SelectItem value="PTS">PTS (Penilaian Tengah Semester)</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Main Tabs Navigation */}
      <div className="flex border-b border-slate-200 bg-white rounded-t-xl px-2 pt-2 gap-1 overflow-x-auto shadow-sm">
        <button
          onClick={() => setActiveTab('daftar')}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${
            activeTab === 'daftar' 
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' 
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Layers className="w-4 h-4" /> Daftar Raport Santri ({filteredStudents.length})
        </button>

        <button
          onClick={() => setActiveTab('mapel')}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${
            activeTab === 'mapel' 
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' 
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
          }`}
        >
          <BookOpen className="w-4 h-4" /> Kelola Mata Pelajaran ({currentMapels.length})
        </button>

        <button
          onClick={() => setActiveTab('massal')}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${
            activeTab === 'massal' 
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' 
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Printer className="w-4 h-4" /> Cetak Massal PDF
        </button>

        <button
          onClick={() => setActiveTab('pengaturan')}
          className={`px-4 py-2.5 text-xs md:text-sm font-semibold border-b-2 transition-all flex items-center gap-1.5 rounded-t-lg whitespace-nowrap ${
            activeTab === 'pengaturan' 
              ? 'border-emerald-600 text-emerald-700 bg-emerald-50/50' 
              : 'border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50'
          }`}
        >
          <Settings className="w-4 h-4" /> Pengaturan Raport
        </button>
      </div>

      {/* TAB CONTENT 1: DAFTAR RAPORT SANTRI */}
      {activeTab === 'daftar' && (
        <div className="bg-white rounded-b-xl p-4 md:p-6 shadow-sm border border-slate-200 border-t-0 space-y-4">
          {/* Action Bar */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
              <Input
                placeholder="Cari nama atau NIS santri..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9 h-9 text-xs"
              />
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto justify-end flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePullFromNilaiDiniyah}
                className="text-xs border-teal-300 text-teal-700 hover:bg-teal-50 flex items-center gap-1.5"
                title="Tarik nilai yang telah diinput guru dari modul Input Nilai Diniyah"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Tarik Nilai dari Guru
              </Button>

              <Button
                size="sm"
                onClick={handleBatchDownloadPdf}
                disabled={isGeneratingBatch || filteredStudents.length === 0}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" /> 
                {isGeneratingBatch ? `Memproses ${batchProgress.current}/${batchProgress.total}...` : 'Download Semua (1 PDF)'}
              </Button>
            </div>
          </div>

          {/* Table of Students */}
          {studentsLoading || loadingRaport ? (
            <div className="p-12 text-center text-slate-400 space-y-2">
              <RefreshCw className="w-8 h-8 animate-spin mx-auto text-emerald-500" />
              <p className="text-xs">Memuat data santri dan nilai rapot...</p>
            </div>
          ) : filteredStudents.length === 0 ? (
            <div className="p-12 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl space-y-2">
              <Info className="w-8 h-8 mx-auto text-slate-300" />
              <p className="text-sm font-medium text-slate-600">Tidak ada santri ditemukan</p>
              <p className="text-xs text-slate-400">Silakan sesuaikan filter lembaga atau kelas di atas.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <th className="p-2.5 font-bold w-10 text-center">No</th>
                    <th className="p-2.5 font-bold">Nama Santri</th>
                    <th className="p-2.5 font-bold">NIS / NISN</th>
                    <th className="p-2.5 font-bold text-center">Kelas</th>
                    <th className="p-2.5 font-bold text-center">Rata-rata</th>
                    <th className="p-2.5 font-bold text-center">Predikat</th>
                    <th className="p-2.5 font-bold text-center">Peringkat</th>
                    <th className="p-2.5 font-bold text-center">Status Input</th>
                    <th className="p-2.5 font-bold text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredStudents.map((s, idx) => {
                    const rec = raportRecords[s.id];
                    let totalNilai = 0;
                    let countNilai = 0;
                    
                    currentMapels.forEach(m => {
                      const sc = rec?.scores?.[m.id]?.nilai;
                      if (sc !== undefined && sc !== null && !isNaN(Number(sc))) {
                        totalNilai += Number(sc);
                        countNilai++;
                      }
                    });

                    const computedAvg = countNilai > 0 ? (totalNilai / countNilai) : (rec?.rataRata || 0);
                    const avgSummary = calculateRataRataSummary(computedAvg);
                    const autoRank = studentsWithRankings.rankMap[s.id] || '-';
                    const isFullyFilled = countNilai === currentMapels.length && currentMapels.length > 0;

                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="p-2.5 text-center text-slate-500 font-medium">{idx + 1}</td>
                        <td className="p-2.5 font-semibold text-slate-800">
                          {s.nama}
                        </td>
                        <td className="p-2.5 text-slate-500 font-mono">
                          {s.nis || s.nisn || '-'}
                        </td>
                        <td className="p-2.5 text-center">
                          <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 font-medium">
                            {s.kelas}
                          </span>
                        </td>
                        <td className="p-2.5 text-center font-bold text-slate-700 font-mono">
                          {computedAvg > 0 ? computedAvg.toFixed(1) : '-'}
                        </td>
                        <td className="p-2.5 text-center">
                          {computedAvg > 0 ? (
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                              avgSummary.predikat === 'A' ? 'bg-emerald-100 text-emerald-700' :
                              avgSummary.predikat === 'B' ? 'bg-blue-100 text-blue-700' :
                              avgSummary.predikat === 'C' ? 'bg-amber-100 text-amber-700' :
                              'bg-rose-100 text-rose-700'
                            }`}>
                              {avgSummary.predikat} ({avgSummary.keterangan})
                            </span>
                          ) : (
                            <span className="text-slate-400">-</span>
                          )}
                        </td>
                        <td className="p-2.5 text-center font-bold text-indigo-700">
                          {rec?.peringkat ? rec.peringkat : (autoRank !== '-' ? autoRank : '-')}
                        </td>
                        <td className="p-2.5 text-center">
                          {isFullyFilled ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" /> Lengkap ({countNilai}/{currentMapels.length})
                            </span>
                          ) : countNilai > 0 ? (
                            <span className="inline-flex items-center gap-1 text-[11px] text-amber-600 font-medium">
                              <Info className="w-3.5 h-3.5" /> Sebagian ({countNilai}/{currentMapels.length})
                            </span>
                          ) : (
                            <span className="text-[11px] text-slate-400">Belum diisi</span>
                          )}
                        </td>
                        <td className="p-2.5 text-right space-x-1 whitespace-nowrap">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleOpenEditModal(s)}
                            className="h-7 text-xs px-2.5 border-emerald-300 text-emerald-700 hover:bg-emerald-50"
                            title="Input / Edit Nilai Diniyah Santri"
                          >
                            <Edit className="w-3 h-3 mr-1" /> Edit Nilai
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handlePreviewPdf(s)}
                            className="h-7 text-xs px-2 text-slate-600 hover:text-indigo-600 hover:bg-indigo-50"
                            title="Pratinjau PDF"
                          >
                            <Eye className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDownloadPdf(s)}
                            className="h-7 text-xs px-2 text-slate-600 hover:text-emerald-600 hover:bg-emerald-50"
                            title="Download Raport PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* TAB CONTENT 2: KELOLA MATA PELAJARAN (CUSTOM MAPEL) */}
      {activeTab === 'mapel' && (
        <div className="bg-white rounded-b-xl p-4 md:p-6 shadow-sm border border-slate-200 border-t-0 space-y-5">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
            <div>
              <h2 className="text-base font-bold text-slate-800">
                Kustomisasi Mata Pelajaran ({selectedKelas !== 'ALL' ? `Khusus Kelas ${selectedKelas}` : `Lembaga ${lembagaFilter}`})
              </h2>
              <p className="text-xs text-slate-500">
                Atur mata pelajaran, muatan lokal, KKM, dan urutan tampilan pada rapot santri.
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Button
                variant="outline"
                size="sm"
                onClick={handleResetMapelToDefault}
                className="text-xs text-slate-600 hover:text-rose-600"
              >
                Reset ke Preset Bawaan
              </Button>

              <Button
                size="sm"
                onClick={handleOpenAddMapelModal}
                className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5"
              >
                <Plus className="w-3.5 h-3.5" /> Tambah Mata Pelajaran
              </Button>
            </div>
          </div>

          {/* Mapels List Grouped by Category */}
          <div className="space-y-4">
            {currentMapels.length === 0 ? (
              <div className="p-8 text-center text-slate-400 border border-dashed rounded-xl">
                Belum ada mata pelajaran yang ditentukan. Klik "Tambah Mata Pelajaran" atau "Reset ke Preset Bawaan".
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <th className="p-2.5 font-bold w-12 text-center">Urutan</th>
                      <th className="p-2.5 font-bold">Kategori</th>
                      <th className="p-2.5 font-bold">Nama Mata Pelajaran</th>
                      <th className="p-2.5 font-bold text-center w-20">KKM</th>
                      <th className="p-2.5 font-bold text-right w-24">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentMapels.map((m, idx) => (
                      <tr key={m.id || idx} className="hover:bg-slate-50/70">
                        <td className="p-2.5 text-center text-slate-500 font-mono font-bold">
                          {m.urutan || (idx + 1)}
                        </td>
                        <td className="p-2.5 font-semibold text-emerald-800">
                          <span className="px-2 py-0.5 rounded bg-emerald-50 border border-emerald-200 text-[11px]">
                            {m.kategori || 'MUATAN DINIYAH'}
                          </span>
                        </td>
                        <td className="p-2.5 font-medium text-slate-800">
                          {m.nama}
                        </td>
                        <td className="p-2.5 text-center font-bold text-slate-700 font-mono">
                          {m.kkm}
                        </td>
                        <td className="p-2.5 text-right space-x-1">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleOpenEditMapelModal(m)}
                            className="h-7 text-xs px-2 text-slate-600 hover:text-emerald-600"
                          >
                            <Edit className="w-3.5 h-3.5" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteMapel(m.id, m.nama)}
                            className="h-7 text-xs px-2 text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB CONTENT 3: CETAK MASSAL */}
      {activeTab === 'massal' && (
        <div className="bg-white rounded-b-xl p-6 shadow-sm border border-slate-200 border-t-0 space-y-6">
          <div className="max-w-xl mx-auto text-center space-y-3 py-4">
            <div className="w-14 h-14 bg-emerald-100 text-emerald-700 rounded-full flex items-center justify-center mx-auto">
              <Printer className="w-7 h-7" />
            </div>
            <h2 className="text-lg font-bold text-slate-800">Cetak Massal Raport Diniyah</h2>
            <p className="text-xs text-slate-500">
              Unduh seluruh rapot santri dalam satu file PDF gabungan yang siap dicetak langsung di atas kertas F4 / A4.
            </p>

            <div className="bg-slate-50 p-4 rounded-xl text-left border border-slate-200 text-xs space-y-2 my-4">
              <div className="flex justify-between">
                <span className="text-slate-500">Lembaga:</span>
                <span className="font-bold text-slate-800">{lembagaFilter}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Kelas / Rombel:</span>
                <span className="font-bold text-slate-800">{selectedKelas}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Tahun Ajaran / Semester:</span>
                <span className="font-bold text-slate-800">{tahunAjaran} • Semester {semester} ({periode})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah Santri:</span>
                <span className="font-bold text-emerald-700">{filteredStudents.length} Santri</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Jumlah Mata Pelajaran:</span>
                <span className="font-bold text-slate-800">{currentMapels.length} Mapel</span>
              </div>
            </div>

            <Button
              onClick={handleBatchDownloadPdf}
              disabled={isGeneratingBatch || filteredStudents.length === 0}
              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-3 text-sm font-semibold flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4" />
              {isGeneratingBatch 
                ? `Sedang Membuat PDF (${batchProgress.current}/${batchProgress.total})...` 
                : `Unduh Raport Gabungan (${filteredStudents.length} Santri)`}
            </Button>
          </div>
        </div>
      )}

      {/* TAB CONTENT 4: PENGATURAN RAPORT */}
      {activeTab === 'pengaturan' && (
        <div className="bg-white rounded-b-xl p-4 md:p-6 shadow-sm border border-slate-200 border-t-0 space-y-6">
          <div>
            <h2 className="text-base font-bold text-slate-800">
              Pengaturan Identitas & Pejabat Penandatangan ({lembagaFilter})
            </h2>
            <p className="text-xs text-slate-500">
              Sesuaikan nama kop, alamat sekolah, nama kepala sekolah, wali kelas, dan catatan default.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Nama Sekolah di Kop</Label>
              <Input
                value={raportSettings[lembagaFilter]?.nama_sekolah_kop || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], nama_sekolah_kop: val }
                  }));
                }}
                className="text-xs"
                placeholder="Contoh: MANZHUMAH TAKHOSHUSH AL - QUR'AN"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Nama Sekolah Singkat / Resmi</Label>
              <Input
                value={raportSettings[lembagaFilter]?.nama_sekolah || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], nama_sekolah: val }
                  }));
                }}
                className="text-xs"
                placeholder="Contoh: MTA At-Tauhid"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs font-semibold text-slate-600">Alamat Sekolah</Label>
              <Input
                value={raportSettings[lembagaFilter]?.alamat_sekolah || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], alamat_sekolah: val }
                  }));
                }}
                className="text-xs"
              />
            </div>

            <div className="space-y-1 md:col-span-2">
              <Label className="text-xs font-semibold text-slate-600">Telepon & Email</Label>
              <Input
                value={raportSettings[lembagaFilter]?.telp_email || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], telp_email: val }
                  }));
                }}
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Nama Kepala Sekolah</Label>
              <Input
                value={raportSettings[lembagaFilter]?.kepala_sekolah || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], kepala_sekolah: val }
                  }));
                }}
                className="text-xs"
                placeholder="Contoh: Azali"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Tempat Penerbitan Raport</Label>
              <Input
                value={raportSettings[lembagaFilter]?.tempat_default || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], tempat_default: val }
                  }));
                }}
                className="text-xs"
                placeholder="Pangkalpinang"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Tanggal Penerbitan Raport Default</Label>
              <Input
                value={raportSettings[lembagaFilter]?.tanggal_default || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], tanggal_default: val }
                  }));
                }}
                className="text-xs"
                placeholder="19 Desember 2025"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-600">Catatan Umum Default</Label>
              <Input
                value={raportSettings[lembagaFilter]?.catatan_default || ''}
                onChange={e => {
                  const val = e.target.value;
                  setRaportSettings(prev => ({
                    ...prev,
                    [lembagaFilter]: { ...prev[lembagaFilter], catatan_default: val }
                  }));
                }}
                className="text-xs"
              />
            </div>
          </div>

          {/* Wali Kelas Mapping */}
          <div className="pt-4 border-t border-slate-100 space-y-3">
            <h3 className="text-sm font-bold text-slate-800">Daftar Wali Kelas per Rombel</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {availableClasses.map(cls => (
                <div key={cls} className="space-y-1 bg-slate-50 p-2.5 rounded-lg border border-slate-200">
                  <Label className="text-[11px] font-semibold text-slate-700">Wali Kelas: {cls}</Label>
                  <Input
                    value={waliKelasMap[cls] || ''}
                    onChange={e => {
                      const val = e.target.value;
                      setWaliKelasMap(prev => ({ ...prev, [cls]: val }));
                    }}
                    placeholder="Nama Wali Kelas..."
                    className="h-8 text-xs"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end pt-3">
            <Button
              onClick={handleSaveSettings}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold flex items-center gap-1.5"
            >
              <Save className="w-4 h-4" /> Simpan Seluruh Pengaturan
            </Button>
          </div>
        </div>
      )}

      {/* MODAL: INPUT / EDIT RAPORT SANTRI */}
      <Dialog open={isEditModalOpen} onOpenChange={setIsEditModalOpen}>
        <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-800 flex items-center gap-2">
              <Edit className="w-4 h-4 text-emerald-600" />
              Edit Raport Diniyah: {selectedStudentForEdit?.nama}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Kelas: {selectedStudentForEdit?.kelas} • NIS: {selectedStudentForEdit?.nis || selectedStudentForEdit?.nisn || '-'} • Periode: {periode} Sem {semester} ({tahunAjaran})
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-5 py-2">
            {/* 1. Nilai Mata Pelajaran */}
            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 text-emerald-600" /> 1. Nilai Mata Pelajaran & Mulok
              </h4>
              <div className="border border-slate-200 rounded-lg overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                    <tr>
                      <th className="p-2 w-10 text-center">No</th>
                      <th className="p-2">Mata Pelajaran</th>
                      <th className="p-2">Kategori</th>
                      <th className="p-2 text-center w-16">KKM</th>
                      <th className="p-2 text-center w-24">Nilai</th>
                      <th className="p-2 text-center w-20">Predikat</th>
                      <th className="p-2 text-center w-28">Keterangan</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentMapels.map((m, idx) => {
                      const scoreObj = editFormData.scores?.[m.id];
                      const rawVal = scoreObj?.nilai;
                      const hasVal = rawVal !== undefined && rawVal !== null && rawVal !== ('' as any);
                      const numVal = hasVal ? Number(rawVal) : null;
                      const predikat = calculatePredikat(numVal, m.kkm);
                      const keterangan = calculateKeterangan(numVal, m.kkm);

                      return (
                        <tr key={m.id || idx} className="hover:bg-slate-50/50">
                          <td className="p-2 text-center text-slate-400">{idx + 1}</td>
                          <td className="p-2 font-medium text-slate-800">{m.nama}</td>
                          <td className="p-2 text-slate-500 text-[11px]">{m.kategori}</td>
                          <td className="p-2 text-center font-bold text-slate-600">{m.kkm}</td>
                          <td className="p-1 text-center">
                            <Input
                              type="number"
                              min="0"
                              max="100"
                              step="0.1"
                              value={rawVal !== undefined && rawVal !== null ? rawVal : ''}
                              onChange={e => {
                                const v = e.target.value === '' ? null : Number(e.target.value);
                                setEditFormData(prev => {
                                  const scores = { ...(prev.scores || {}) };
                                  scores[m.id] = {
                                    mapelId: m.id,
                                    mapelNama: m.nama,
                                    kategori: m.kategori,
                                    kkm: m.kkm,
                                    nilai: v,
                                    predikat: calculatePredikat(v, m.kkm),
                                    keterangan: calculateKeterangan(v, m.kkm)
                                  };
                                  return { ...prev, scores };
                                });
                              }}
                              className="h-8 text-xs text-center font-bold"
                              placeholder="0-100"
                            />
                          </td>
                          <td className="p-2 text-center font-bold text-slate-700">
                            {predikat}
                          </td>
                          <td className="p-2 text-center text-[11px] text-slate-600">
                            {keterangan}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 2. Nilai Kepribadian & Ketidakhadiran */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {/* Kepribadian */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  2. Nilai Kepribadian
                </h4>
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-slate-600">1. Sikap</Label>
                    <Select
                      value={editFormData.sikap || 'BAIK'}
                      onValueChange={val => setEditFormData(prev => ({ ...prev, sikap: val }))}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SANGAT BAIK">SANGAT BAIK</SelectItem>
                        <SelectItem value="BAIK">BAIK</SelectItem>
                        <SelectItem value="CUKUP">CUKUP</SelectItem>
                        <SelectItem value="KURANG">KURANG</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-slate-600">2. Kerajinan</Label>
                    <Select
                      value={editFormData.kerajinan || 'CUKUP'}
                      onValueChange={val => setEditFormData(prev => ({ ...prev, kerajinan: val }))}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SANGAT BAIK">SANGAT BAIK</SelectItem>
                        <SelectItem value="BAIK">BAIK</SelectItem>
                        <SelectItem value="CUKUP">CUKUP</SelectItem>
                        <SelectItem value="KURANG">KURANG</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs text-slate-600">3. Kesungguhan</Label>
                    <Select
                      value={editFormData.kesungguhan || 'CUKUP'}
                      onValueChange={val => setEditFormData(prev => ({ ...prev, kesungguhan: val }))}
                    >
                      <SelectTrigger className="h-8 w-36 text-xs">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="SANGAT BAIK">SANGAT BAIK</SelectItem>
                        <SelectItem value="BAIK">BAIK</SelectItem>
                        <SelectItem value="CUKUP">CUKUP</SelectItem>
                        <SelectItem value="KURANG">KURANG</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </div>

              {/* Ketidakhadiran */}
              <div className="p-3 bg-slate-50 rounded-lg border border-slate-200 space-y-2">
                <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                  3. Ketidakhadiran (Hari)
                </h4>
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <div className="space-y-1 text-center">
                    <Label className="text-[11px] text-slate-600 font-medium">Sakit</Label>
                    <Input
                      value={editFormData.sakit !== undefined ? editFormData.sakit : '-'}
                      onChange={e => setEditFormData(prev => ({ ...prev, sakit: e.target.value }))}
                      className="h-8 text-center text-xs font-bold"
                      placeholder="-"
                    />
                  </div>

                  <div className="space-y-1 text-center">
                    <Label className="text-[11px] text-slate-600 font-medium">Izin</Label>
                    <Input
                      value={editFormData.izin !== undefined ? editFormData.izin : '-'}
                      onChange={e => setEditFormData(prev => ({ ...prev, izin: e.target.value }))}
                      className="h-8 text-center text-xs font-bold"
                      placeholder="-"
                    />
                  </div>

                  <div className="space-y-1 text-center">
                    <Label className="text-[11px] text-slate-600 font-medium">Alpa</Label>
                    <Input
                      value={editFormData.alpa !== undefined ? editFormData.alpa : '-'}
                      onChange={e => setEditFormData(prev => ({ ...prev, alpa: e.target.value }))}
                      className="h-8 text-center text-xs font-bold"
                      placeholder="-"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* 3. Catatan, Keputusan, Peringkat */}
            <div className="space-y-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Label className="text-xs font-bold text-slate-700 uppercase">Catatan Wali Kelas / Pembimbing</Label>
                  <Select
                    onValueChange={val => setEditFormData(prev => ({ ...prev, catatan: val }))}
                  >
                    <SelectTrigger className="h-7 text-[11px] w-56 border-emerald-300">
                      <SelectValue placeholder="Pilih Template Catatan..." />
                    </SelectTrigger>
                    <SelectContent>
                      {DINIYAH_CATATAN_TEMPLATES.map((t, idx) => (
                        <SelectItem key={idx} value={t} className="text-xs">{t.slice(0, 45)}...</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <textarea
                  value={editFormData.catatan || ''}
                  onChange={e => setEditFormData(prev => ({ ...prev, catatan: e.target.value }))}
                  rows={2}
                  className="w-full p-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-1 focus:ring-emerald-500 font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700">Keputusan (Kelulusan / Kenaikan)</Label>
                  <Input
                    value={editFormData.keputusan || '-'}
                    onChange={e => setEditFormData(prev => ({ ...prev, keputusan: e.target.value }))}
                    className="h-8 text-xs"
                    placeholder="Contoh: Naik ke Kelas MTA III / Lulus / -"
                  />
                </div>

                <div className="space-y-1">
                  <Label className="text-xs font-bold text-slate-700">Peringkat Kelas</Label>
                  <Input
                    value={editFormData.peringkat !== undefined ? editFormData.peringkat : ''}
                    onChange={e => setEditFormData(prev => ({ ...prev, peringkat: e.target.value }))}
                    className="h-8 text-xs font-bold text-indigo-700"
                    placeholder="Contoh: 1"
                  />
                </div>
              </div>
            </div>

            {/* 4. Tanda Tangan Info */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 bg-slate-50 rounded-lg border border-slate-200">
              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-600">Nama Wali Kelas</Label>
                <Input
                  value={editFormData.wali_kelas || ''}
                  onChange={e => setEditFormData(prev => ({ ...prev, wali_kelas: e.target.value }))}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-600">Kepala Sekolah</Label>
                <Input
                  value={editFormData.kepala_sekolah || ''}
                  onChange={e => setEditFormData(prev => ({ ...prev, kepala_sekolah: e.target.value }))}
                  className="h-8 text-xs font-bold"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-[11px] font-semibold text-slate-600">Tanggal Raport</Label>
                <Input
                  value={editFormData.tanggal || ''}
                  onChange={e => setEditFormData(prev => ({ ...prev, tanggal: e.target.value }))}
                  className="h-8 text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsEditModalOpen(false)}
              className="text-xs"
            >
              Batal
            </Button>
            <Button
              size="sm"
              onClick={handleSaveSingleRaport}
              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1"
            >
              <Save className="w-3.5 h-3.5" /> Simpan Data Raport
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* MODAL: PREVIEW PDF */}
      <Dialog open={isPreviewModalOpen} onOpenChange={setIsPreviewModalOpen}>
        <DialogContent className="max-w-4xl h-[90vh] flex flex-col p-4">
          <DialogHeader className="flex-shrink-0">
            <DialogTitle className="text-base font-bold text-slate-800 flex items-center justify-between">
              <span>Pratinjau Raport: {previewStudentName}</span>
              {previewPdfUrl && (
                <Button
                  size="sm"
                  onClick={() => {
                    const a = document.createElement('a');
                    a.href = previewPdfUrl;
                    a.download = `Raport_Diniyah_${safeKey(previewStudentName)}.pdf`;
                    a.click();
                  }}
                  className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1 mr-6"
                >
                  <Download className="w-3.5 h-3.5" /> Unduh PDF
                </Button>
              )}
            </DialogTitle>
          </DialogHeader>

          <div className="flex-1 bg-slate-100 rounded-lg overflow-hidden border border-slate-300 my-2">
            {previewPdfUrl ? (
              <iframe
                src={previewPdfUrl}
                className="w-full h-full border-0"
                title="Raport PDF Preview"
              />
            ) : (
              <div className="flex items-center justify-center h-full text-slate-400">
                Memuat pratinjau PDF...
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* MODAL: ADD / EDIT CUSTOM MAPEL */}
      <Dialog open={isAddMapelModalOpen} onOpenChange={setIsAddMapelModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle className="text-base font-bold text-slate-800">
              {editingMapelId ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran Baru'}
            </DialogTitle>
            <DialogDescription className="text-xs text-slate-500">
              Mata pelajaran akan diterapkan untuk {selectedKelas !== 'ALL' ? `Kelas ${selectedKelas}` : `Lembaga ${lembagaFilter}`}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Nama Mata Pelajaran</Label>
              <Input
                value={mapelForm.nama}
                onChange={e => setMapelForm(prev => ({ ...prev, nama: e.target.value }))}
                placeholder="Contoh: Adab Penuntut Ilmu / Fiqih / Hadits..."
                className="text-xs"
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs font-semibold text-slate-700">Kategori</Label>
              <Select
                value={mapelForm.kategori}
                onValueChange={val => setMapelForm(prev => ({ ...prev, kategori: val }))}
              >
                <SelectTrigger className="text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="MUATAN DINIYAH">MUATAN DINIYAH</SelectItem>
                  <SelectItem value="MUATAN LOKAL">MUATAN LOKAL</SelectItem>
                  <SelectItem value="MUATAN UMUM">MUATAN UMUM</SelectItem>
                  <SelectItem value="EKSTRAKURIKULER">EKSTRAKURIKULER</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Nilai KKM</Label>
                <Input
                  type="number"
                  min="50"
                  max="100"
                  value={mapelForm.kkm}
                  onChange={e => setMapelForm(prev => ({ ...prev, kkm: Number(e.target.value) || 70 }))}
                  className="text-xs"
                />
              </div>

              <div className="space-y-1">
                <Label className="text-xs font-semibold text-slate-700">Urutan Tampilan</Label>
                <Input
                  type="number"
                  min="1"
                  max="50"
                  value={mapelForm.urutan || 1}
                  onChange={e => setMapelForm(prev => ({ ...prev, urutan: Number(e.target.value) || 1 }))}
                  className="text-xs"
                />
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsAddMapelModalOpen(false)}
              className="text-xs"
            >
              Batal
            </Button>
            <Button
              size="sm"
              onClick={handleSaveMapel}
              className="text-xs bg-emerald-600 hover:bg-emerald-700 text-white"
            >
              Simpan Mata Pelajaran
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default RaportDiniyahPage;
