/**
 * GuruCleanupToolPage.tsx
 * Alat Admin TERPUSAT: Standarisasi Guru + Audit Integritas Ujian
 *
 * SUMBER DATA: Cloudflare D1 API (bukan lagi Firebase RTDB/Firestore).
 *
 * Tab:
 * 1. STANDARISASI — Menyamakan ejaan/variasi nama guru di data santri agar persis sama dengan Staf Resmi Terotorisasi.
 * 2. ORPHAN TEACHERS — Menemukan nama guru yang sudah dihapus dari Staf Resmi (tidak ada di authorizedStaff).
 * 3. AUDIT INTEGRITAS UJIAN — Cek mismatch ID sesi_ujian vs profil santri, fuzzy name match, auto-relink.
 * 4. REFERENSI — Daftar nama Musyrif & catatan teknis.
 */

import React, { useState, useMemo, useEffect } from 'react';
import { useAuthorizedStaff } from '@/hooks/useAuthorizedStaff';
import { stripTeacherPrefix, isSameTeacher } from '@/hooks/useStudentData';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useNavigate, Link } from 'react-router-dom';
import { getAuth } from 'firebase/auth';
import {
  AlertTriangle, CheckCircle2, RefreshCw, Trash2, Search,
  Users, UserX, ShieldAlert, ChevronDown, ChevronRight, ArrowLeft,
  Wand2, CheckCheck, Sparkles, Filter, Link2, AlertCircle,
  Check, Building2, Info, FileText, Download, Copy, CheckCircle
} from 'lucide-react';

const D1_BASE_URL = (typeof import.meta !== 'undefined'
  ? (import.meta as any).env?.VITE_SIPAKSA_API_URL
  : undefined) || 'https://sipaksa.azaseradigital.workers.dev';

async function getAuthHeader(): Promise<Record<string, string>> {
  try {
    const token = await getAuth().currentUser?.getIdToken();
    if (token) return { 'Authorization': `Bearer ${token}` };
  } catch { /* ignore */ }
  return {};
}

// ─── TYPES ───────────────────────────────────────────────────────────────────

interface StudentRecord {
  id: string;
  nama: string;
  guruHalaqah: string;
  kelas?: string;
  tingkat?: string;
  status?: string;
}

interface SesiUjianItem {
  id: string;
  santri_id: string;
  santri_name: string;
  juz?: number;
  tipe_ujian?: string;
  locked_at?: string;
  status?: string;
  ustadz?: string;
  penguji?: string;
}

type IssueType = 'mismatch' | 'orphaned' | 'noguru' | 'clean';

interface AuditedSession extends SesiUjianItem {
  currentStudent?: StudentRecord;
  candidateStudent?: StudentRecord;
  issueType: IssueType;
  issueDescription: string;
  isAutoFixable: boolean;
}

// ─── CONSTANTS ───────────────────────────────────────────────────────────────

const MUSYRIF_NAMES = [
  'Ustadz Wahyudi Abu Amr',
  'Ustadz Ibrohim',
  'Ustadz Wahyudi',
  'Davin',
  'Akh Ahmad Subhi',
  'Dzaky Akmal',
  'Imam',
  'Septian'
];

const isMusyrif = (name: string | undefined): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase().trim();
  return MUSYRIF_NAMES.some(musyrif =>
    nameLower.includes(musyrif.toLowerCase()) ||
    musyrif.toLowerCase().includes(nameLower)
  );
};

const normalize = (str: string) =>
  (str || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// ─── MAIN COMPONENT ──────────────────────────────────────────────────────────

export default function GuruCleanupToolPage() {
  const { authorizedStaffList } = useAuthorizedStaff();
  const { toast } = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [sesiUjianList, setSesiUjianList] = useState<SesiUjianItem[]>([]);
  const [loadingStudents, setLoadingStudents] = useState(false);
  const [loadingSessions, setLoadingSessions] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [activeTab, setActiveTab] = useState<'standardize' | 'orphan' | 'audit' | 'ref'>('standardize');

  const [selectedMismatches, setSelectedMismatches] = useState<Set<string>>(new Set());
  const [selectedOrphans, setSelectedOrphans] = useState<Set<string>>(new Set());
  const [expandedMismatches, setExpandedMismatches] = useState<Set<string>>(new Set());
  const [expandedOrphans, setExpandedOrphans] = useState<Set<string>>(new Set());

  const [searchQ, setSearchQ] = useState('');
  const [lastActionAt, setLastActionAt] = useState<string | null>(null);

  // Audit Ujian state
  const [auditFilter, setAuditFilter] = useState<'all' | 'mismatch' | 'orphaned' | 'noguru' | 'clean'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [showAuditConfirmDialog, setShowAuditConfirmDialog] = useState(false);
  const [showSingleFixDialog, setShowSingleFixDialog] = useState(false);
  const [pendingFix, setPendingFix] = useState<{ sessionId: string; studentId: string; studentName: string; sessionName: string } | null>(null);

  // ─── DATA LOADERS ──────────────────────────────────────────────────────────

  const loadStudents = async () => {
    setLoadingStudents(true);
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/students?limit=10000`, { headers: authHeader });
      const json = await res.json().catch(() => ({}));
      const list: any[] = json?.data || json?.students || (Array.isArray(json) ? json : []) || [];
      const normalized: StudentRecord[] = list.map((d: any) => ({
        id: String(d.id || d.santri_id || d.id_santri || ''),
        nama: String(d.nama || d.name || ''),
        guruHalaqah: String(d.guruHalaqah || d.guru_halaqah || d.guru || ''),
        kelas: String(d.kelas || ''),
        tingkat: String(d.tingkat || d.lembaga || d.institution || ''),
        status: String(d.status || 'aktif'),
      })).filter(s => s.id);
      setStudents(normalized);
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal memuat data santri dari D1', variant: 'destructive' });
    } finally {
      setLoadingStudents(false);
    }
  };

  const loadSessions = async () => {
    setLoadingSessions(true);
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/sesi-ujian?limit=20000&include_soal=0&include_deleted=1`, { headers: authHeader });
      const json = await res.json().catch(() => ({}));
      const list: any[] = json?.data || json?.sessions || (Array.isArray(json) ? json : []) || [];
      const normalized: SesiUjianItem[] = list.map((d: any) => ({
        id: String(d.id || ''),
        santri_id: String(d.santri_id || ''),
        santri_name: String(d.santri_name || ''),
        juz: typeof d.juz === 'number' ? d.juz : parseInt(d.juz, 10) || undefined,
        tipe_ujian: String(d.tipe_ujian || 'Juz'),
        locked_at: String(d.locked_at || d.generated_at || ''),
        status: String(d.status || 'aktif'),
        ustadz: String(d.ustadz || ''),
        penguji: String(d.penguji || d.examiner_name || ''),
      })).filter(s => s.id);
      setSesiUjianList(normalized);
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal memuat data sesi ujian dari D1', variant: 'destructive' });
    } finally {
      setLoadingSessions(false);
    }
  };

  useEffect(() => {
    loadStudents();
  }, []);

  useEffect(() => {
    if (activeTab === 'audit') loadSessions();
  }, [activeTab]);

  // ─── WRITE HELPERS ─────────────────────────────────────────────────────────

  async function updateStudentGuru(studentId: string, guruHalaqah: string): Promise<boolean> {
    try {
      const authHeader = await getAuthHeader();
      const res = await fetch(`${D1_BASE_URL}/api/students/${encodeURIComponent(studentId)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...authHeader },
        body: JSON.stringify({ guruHalaqah }),
      });
      return res.ok;
    } catch {
      return false;
    }
  }

  async function updateSessionSantriId(sessionId: string, santri_id: string): Promise<boolean> {
    try {
      const authHeader = await getAuthHeader();
      const headers = { 'Content-Type': 'application/json', ...authHeader };
      let marhalahExisting: any = null;
      try {
        const getRes = await fetch(`${D1_BASE_URL}/api/sesi-ujian/${encodeURIComponent(sessionId)}`, { headers: authHeader });
        if (getRes.ok) {
          const getJson = await getRes.json().catch(() => ({}));
          const existing = (getJson?.ok && getJson?.data) ? getJson.data : (Array.isArray(getJson) ? getJson[0] : getJson);
          if (existing && typeof existing === 'object') {
            marhalahExisting = existing.marhalah ?? null;
          }
        }
      } catch {}
      const payloads = [
        { marhalah: marhalahExisting, santri_id },
        { marhalah: marhalahExisting, santri_id, id_santri: santri_id },
        { marhalah: marhalahExisting ?? '', santri_id },
        { santri_id },
        { id_santri: santri_id },
      ];
      for (const body of payloads) {
        try {
          const res = await fetch(`${D1_BASE_URL}/api/sesi-ujian/${encodeURIComponent(sessionId)}`, {
            method: 'PATCH',
            headers,
            body: JSON.stringify(body),
          });
          if (res.ok) {
            const text = await res.text();
            try {
              const j = JSON.parse(text);
              if (j && typeof j === 'object' && (j.ok === false || j.error)) continue;
            } catch {}
            return true;
          }
        } catch {}
      }
      return false;
    } catch {
      return false;
    }
  }

  // ─── TEACHER ANALYSIS (TAB 1 & 2) ──────────────────────────────────────────

  const officialStaffList = useMemo(() => {
    return (authorizedStaffList || []).map(s => (s.name || '').trim()).filter(Boolean);
  }, [authorizedStaffList]);

  const mismatchedTeachers = useMemo(() => {
    if (!students.length || !officialStaffList.length) return [];
    const map = new Map<string, { rawName: string; officialName: string; studentIds: string[]; studentNames: string[] }>();

    students.forEach(s => {
      if (!s.guruHalaqah) return;
      const rawName = s.guruHalaqah.trim();
      if (!rawName) return;
      if (officialStaffList.includes(rawName)) return;
      const matchedOfficial = officialStaffList.find((official: string) => isSameTeacher(official, rawName));
      if (matchedOfficial && matchedOfficial !== rawName) {
        const key = `${rawName}__${matchedOfficial}`;
        const existing = map.get(key);
        if (existing) {
          existing.studentIds.push(s.id);
          existing.studentNames.push(s.nama);
        } else {
          map.set(key, { rawName, officialName: matchedOfficial, studentIds: [s.id], studentNames: [s.nama] });
        }
      }
    });

    return Array.from(map.values()).sort((a, b) => b.studentIds.length - a.studentIds.length);
  }, [students, officialStaffList]);

  const orphanedTeachers = useMemo(() => {
    if (!students.length || !officialStaffList.length) return [];
    const orphanMap = new Map<string, { rawName: string; cleanName: string; studentIds: string[]; studentNames: string[] }>();

    students.forEach((s: StudentRecord) => {
      if (!s.guruHalaqah) return;
      const rawName = s.guruHalaqah.trim();
      const cleanName = stripTeacherPrefix(rawName);
      if (!cleanName) return;
      const hasMatch = officialStaffList.some((official: string) => isSameTeacher(official, rawName));
      if (hasMatch) return;

      const cleanKey = cleanName.toLowerCase();
      const existing = orphanMap.get(cleanKey);
      if (existing) {
        existing.studentIds.push(s.id);
        existing.studentNames.push(s.nama);
      } else {
        const sameKey = Array.from(orphanMap.keys()).find(k =>
          isSameTeacher(orphanMap.get(k)!.cleanName, cleanName)
        );
        if (sameKey) {
          orphanMap.get(sameKey)!.studentIds.push(s.id);
          orphanMap.get(sameKey)!.studentNames.push(s.nama);
        } else {
          orphanMap.set(cleanKey, { rawName, cleanName, studentIds: [s.id], studentNames: [s.nama] });
        }
      }
    });

    return Array.from(orphanMap.values()).sort((a, b) => b.studentIds.length - a.studentIds.length);
  }, [students, officialStaffList]);

  // ─── AUDIT SESSIONS (TAB 3) ────────────────────────────────────────────────

  const studentMap = useMemo(() => {
    const map = new Map<string, StudentRecord>();
    students.forEach(st => map.set(st.id, st));
    return map;
  }, [students]);

  const auditedSessions = useMemo((): AuditedSession[] => {
    return sesiUjianList.map(session => {
      const currentStudent = studentMap.get(session.santri_id);
      const sessionNameNorm = normalize(session.santri_name);

      let issueType: IssueType = 'clean';
      let issueDescription = 'Data sinkron dan valid';
      let candidateStudent: StudentRecord | undefined = undefined;

      if (!session.santri_id || !currentStudent) {
        issueType = 'orphaned';
        issueDescription = 'ID Santri tidak ditemukan di database profil';
      } else {
        const studentNameNorm = normalize(currentStudent.nama);
        const isExact = studentNameNorm === sessionNameNorm;
        const isPartial = studentNameNorm.includes(sessionNameNorm) || sessionNameNorm.includes(studentNameNorm);

        if (!isExact && !isPartial) {
          issueType = 'mismatch';
          issueDescription = `ID mengarah ke santri lain (${currentStudent.nama})`;
        } else if (!currentStudent.guruHalaqah || isMusyrif(currentStudent.guruHalaqah)) {
          issueType = 'noguru';
          issueDescription = !currentStudent.guruHalaqah
            ? 'Guru Halaqah di profil santri masih kosong'
            : `Guru Halaqah diisi Musyrif (${currentStudent.guruHalaqah})`;
        }
      }

      if (issueType === 'orphaned' || issueType === 'mismatch') {
        candidateStudent = students.find(st => normalize(st.nama) === sessionNameNorm);
        if (!candidateStudent) {
          candidateStudent = students.find(st => {
            const stNorm = normalize(st.nama);
            return stNorm.length > 3 && (stNorm.includes(sessionNameNorm) || sessionNameNorm.includes(stNorm));
          });
        }
      } else if (currentStudent) {
        candidateStudent = currentStudent;
      }

      return {
        ...session,
        currentStudent,
        candidateStudent,
        issueType,
        issueDescription,
        isAutoFixable: (issueType === 'orphaned' || issueType === 'mismatch') && !!candidateStudent && candidateStudent.id !== session.santri_id
      };
    });
  }, [sesiUjianList, studentMap, students]);

  const auditStats = useMemo(() => {
    const total = auditedSessions.length;
    const mismatch = auditedSessions.filter(s => s.issueType === 'mismatch').length;
    const orphaned = auditedSessions.filter(s => s.issueType === 'orphaned').length;
    const noguru = auditedSessions.filter(s => s.issueType === 'noguru').length;
    const clean = auditedSessions.filter(s => s.issueType === 'clean').length;
    const autoFixable = auditedSessions.filter(s => s.isAutoFixable).length;
    return { total, mismatch, orphaned, noguru, clean, autoFixable };
  }, [auditedSessions]);

  const filteredAuditedSessions = useMemo(() => {
    return auditedSessions.filter(s => {
      if (auditFilter === 'mismatch' && s.issueType !== 'mismatch') return false;
      if (auditFilter === 'orphaned' && s.issueType !== 'orphaned') return false;
      if (auditFilter === 'noguru' && s.issueType !== 'noguru') return false;
      if (auditFilter === 'clean' && s.issueType !== 'clean') return false;

      if (auditSearch.trim()) {
        const q = auditSearch.toLowerCase();
        return (
          (s.santri_name || '').toLowerCase().includes(q) ||
          (s.santri_id || '').toLowerCase().includes(q) ||
          (s.currentStudent?.nama || '').toLowerCase().includes(q) ||
          (s.candidateStudent?.nama || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [auditedSessions, auditFilter, auditSearch]);

  // ─── FILTERING (TAB 1 & 2) ─────────────────────────────────────────────────

  const filteredMismatches = useMemo(() => {
    if (!searchQ) return mismatchedTeachers;
    const q = searchQ.toLowerCase();
    return mismatchedTeachers.filter(m =>
      m.rawName.toLowerCase().includes(q) ||
      m.officialName.toLowerCase().includes(q) ||
      m.studentNames.some(n => n.toLowerCase().includes(q))
    );
  }, [mismatchedTeachers, searchQ]);

  const filteredOrphans = useMemo(() => {
    if (!searchQ) return orphanedTeachers;
    const q = searchQ.toLowerCase();
    return orphanedTeachers.filter(o =>
      o.cleanName.toLowerCase().includes(q) ||
      o.studentNames.some(n => n.toLowerCase().includes(q))
    );
  }, [orphanedTeachers, searchQ]);

  const totalAffectedMismatchStudents = mismatchedTeachers.reduce((s, m) => s + m.studentIds.length, 0);
  const totalAffectedOrphanStudents = orphanedTeachers.reduce((s, o) => s + o.studentIds.length, 0);

  // ─── TOGGLES ───────────────────────────────────────────────────────────────

  const toggleSelectMismatch = (key: string) =>
    setSelectedMismatches(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const toggleSelectOrphan = (key: string) =>
    setSelectedOrphans(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const selectAllMismatch = () =>
    setSelectedMismatches(new Set(filteredMismatches.map(m => `${m.rawName}__${m.officialName}`)));
  const deselectAllMismatch = () => setSelectedMismatches(new Set());

  const selectAllOrphan = () =>
    setSelectedOrphans(new Set(filteredOrphans.map(o => o.cleanName.toLowerCase())));
  const deselectAllOrphan = () => setSelectedOrphans(new Set());

  const toggleExpandMismatch = (key: string) =>
    setExpandedMismatches(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  const toggleExpandOrphan = (key: string) =>
    setExpandedOrphans(prev => {
      const next = new Set(prev);
      next.has(key) ? next.delete(key) : next.add(key);
      return next;
    });

  // ─── EXPORT AUDIT CSV ──────────────────────────────────────────────────────

  const handleExportAuditCSV = () => {
    const headers = ['No', 'ID Sesi', 'Nama di Ujian', 'Juz', 'ID Saat Ini', 'Status', 'Pemilik ID', 'ID Rekomendasi', 'Nama Rekomendasi', 'Guru Rekomendasi'];
    const rows = auditedSessions.map((s, i) => [
      i + 1, s.id, s.santri_name || '-', s.juz || '-', s.santri_id || '-',
      s.issueType, s.currentStudent?.nama || '(Tidak Ditemukan)',
      s.candidateStudent?.id || '-', s.candidateStudent?.nama || '-',
      s.candidateStudent?.guruHalaqah || '-'
    ]);
    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(','))
    ].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `audit_integritas_ujian_${new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast({ title: '📥 Export Berhasil', description: 'Laporan Audit Integritas Ujian telah diunduh.', variant: 'default' });
  };

  // ─── ACTIONS: STANDARISASI GURU ────────────────────────────────────────────

  const handleStandardize = async () => {
    if (selectedMismatches.size === 0) return;
    const targetItems = filteredMismatches
      .filter(m => selectedMismatches.has(`${m.rawName}__${m.officialName}`));
    const countStudents = targetItems.reduce((s, m) => s + m.studentIds.length, 0);

    const confirmed = await confirm({
      title: `Standarkan nama guru untuk ${selectedMismatches.size} variasi (${countStudents} santri)?`,
      description: 'Semua perubahan ditulis langsung ke Cloudflare D1 via PATCH /api/students/:id.',
      confirmLabel: 'Standarkan',
    });
    if (!confirmed) return;

    setProcessing(true);
    let ok = 0;
    let fail = 0;
    try {
      for (const m of targetItems) {
        for (const sid of m.studentIds) {
          const r = await updateStudentGuru(sid, m.officialName);
          if (r) ok++; else fail++;
        }
      }
      setLastActionAt(new Date().toLocaleString('id-ID'));
      toast({
        title: ok > 0 ? '✨ Standarisasi Berhasil' : '⚠️ Tidak Ada Perubahan',
        description: `${ok} santri diperbarui${fail > 0 ? `, ${fail} gagal` : ''} (D1 Cloudflare).`,
        variant: fail > 0 ? 'destructive' : 'default',
        duration: 8000,
      });
      setSelectedMismatches(new Set());
      await loadStudents();
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal melakukan standarisasi ke D1', variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: CLEANUP ORPHAN GURU ──────────────────────────────────────────

  const handleCleanupOrphans = async () => {
    if (selectedOrphans.size === 0) return;
    const targetItems = filteredOrphans.filter(o => selectedOrphans.has(o.cleanName.toLowerCase()));
    const countStudents = targetItems.reduce((s, o) => s + o.studentIds.length, 0);

    const confirmed = await confirm({
      title: `Bersihkan ${selectedOrphans.size} guru terhapus dari ${countStudents} santri?`,
      description: 'Field guruHalaqah akan dikosongkan (string kosong).',
      confirmLabel: 'Bersihkan',
      tone: 'danger',
    });
    if (!confirmed) return;

    setProcessing(true);
    let ok = 0;
    let fail = 0;
    try {
      for (const o of targetItems) {
        for (const sid of o.studentIds) {
          const r = await updateStudentGuru(sid, '');
          if (r) ok++; else fail++;
        }
      }
      setLastActionAt(new Date().toLocaleString('id-ID'));
      toast({
        title: ok > 0 ? '✅ Cleanup Orphan Berhasil' : '⚠️ Tidak Ada Perubahan',
        description: `${ok} santri berhasil dikosongkan${fail > 0 ? `, ${fail} gagal` : ''} (D1 Cloudflare).`,
        variant: fail > 0 ? 'destructive' : 'default',
        duration: 8000,
      });
      setSelectedOrphans(new Set());
      await loadStudents();
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal membersihkan data di D1', variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: AUDIT FIX SESSIONS ───────────────────────────────────────────

  const handleFixSingleSession = async (sessionId: string, targetStudentId: string) => {
    const session = auditedSessions.find(s => s.id === sessionId);
    const target = students.find(s => s.id === targetStudentId);
    setPendingFix({ sessionId, studentId: targetStudentId, studentName: target?.nama || '', sessionName: session?.santri_name || '' });
    setShowSingleFixDialog(true);
  };

  const copyCandidateMapping = async (sessionId: string, studentId: string, studentName: string) => {
    const text = `${sessionId} -> ${studentId}`;
    try {
      await navigator.clipboard.writeText(text);
      toast({
        title: '📋 ID Kandidat Disalin',
        description: `${text} (${studentName}) — siap ditempel untuk bulk update backend.`,
        variant: 'default',
      });
    } catch {
      toast({ title: 'Gagal menyalin ke clipboard', variant: 'destructive' });
    }
  };

  const executeSingleFix = async () => {
    if (!pendingFix) return;
    setProcessing(true);
    try {
      const ok = await updateSessionSantriId(pendingFix.sessionId, pendingFix.studentId);
      if (!ok) throw new Error('Gagal PATCH sesi ujian');
      toast({
        title: '✅ Sesi Berhasil Diperbarui (D1)',
        description: `Sesi "${pendingFix.sessionName}" kini terhubung ke profil "${pendingFix.studentName}".`,
        variant: 'default',
      });
      setShowSingleFixDialog(false);
      setPendingFix(null);
      await loadSessions();
    } catch (err) {
      console.error(err);
      if (pendingFix) {
        copyCandidateMapping(pendingFix.sessionId, pendingFix.studentId, pendingFix.studentName);
      }
      toast({
        title: '❌ Gagal Memperbarui Sesi',
        description: 'Gagal memperbarui sesi di Cloudflare D1. Mapping kandidat sudah disalin ke clipboard — periksa koneksi, muat ulang daftar sesi, lalu ulangi.',
        variant: 'destructive',
        duration: 10000,
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleAutoFixAllAudit = async () => {
    const fixableSessions = auditedSessions.filter(s => s.isAutoFixable && s.candidateStudent);
    if (fixableSessions.length === 0) {
      toast({ title: 'ℹ️ Tidak Ada Sesi yang Perlu Diperbaiki', variant: 'default' });
      return;
    }
    setShowAuditConfirmDialog(true);
  };

  const executeAutoFixAll = async () => {
    const fixableSessions = auditedSessions.filter(s => s.isAutoFixable && s.candidateStudent);
    setProcessing(true);
    let ok = 0;
    let failed = 0;
    for (const s of fixableSessions) {
      if (!s.candidateStudent) continue;
      const r = await updateSessionSantriId(s.id, s.candidateStudent.id);
      if (r) ok++; else failed++;
      await new Promise(rq => setTimeout(rq, 60));
    }
    setProcessing(false);
    setShowAuditConfirmDialog(false);
    if (failed === 0) {
      toast({
        title: `✅ ${ok} sesi berhasil dihubungkan ke ID profil santri`,
        variant: 'default',
      });
    } else {
      toast({
        title: `⚠️ ${ok} berhasil, ${failed} gagal`,
        description: failed > 0 ? 'Kegagalan biasanya karena sesi sudah tidak ada atau datanya berubah saat proses berjalan. Jalankan Audit ulang, lalu perbaiki sisa yang gagal satu per satu.' : '',
        variant: 'destructive',
        duration: 10000,
      });
    }
    await loadSessions();
  };

  // ─── RENDER HELPERS ─────────────────────────────────────────────────────────

  const isAuditLoading = loadingStudents || loadingSessions;

  return (
    <div className="bg-gradient-to-br from-slate-50 via-teal-50/20 to-emerald-50/20">
      <div className="max-w-6xl mx-auto p-4 md:p-8 space-y-6">

        {/* HEADER */}
        <div className="flex items-center gap-3">
          <button onClick={() => navigate(-1)} className="p-2 rounded-xl hover:bg-slate-100 text-slate-500 transition-colors">
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-teal-500 to-emerald-600 flex items-center justify-center shadow-sm">
                <ShieldAlert className="w-5 h-5 text-white" />
              </div>
              <div>
                <h1 className="text-xl font-black text-slate-800">Audit & Sanitasi Data Santri</h1>
                <p className="text-xs text-slate-500 font-medium">Cloudflare D1 SSOT — Guru Standardization + Session Integrity Audit</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className="rounded-full border-slate-200 bg-white text-[10px] font-black text-slate-500">
              {students.length} Santri
            </Badge>
            {activeTab === 'audit' && (
              <Badge variant="outline" className="rounded-full border-purple-200 bg-purple-50 text-[10px] font-black text-purple-700">
                {sesiUjianList.length} Sesi Ujian
              </Badge>
            )}
            <button
              onClick={() => { loadStudents(); if (activeTab === 'audit') loadSessions(); }}
              disabled={loadingStudents || loadingSessions}
              className="flex items-center gap-1.5 px-4 py-2 bg-white border border-slate-200 rounded-xl text-sm font-bold text-slate-600 hover:bg-slate-50 transition-all shadow-sm"
            >
              <RefreshCw className={`w-4 h-4 ${loadingStudents || loadingSessions ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
            <div className="text-2xl font-black text-slate-800">{students.length}</div>
            <div className="text-xs text-slate-500 font-medium mt-0.5">Total Santri (D1)</div>
          </div>
          <div
            className="bg-amber-50 rounded-2xl p-4 border border-amber-100 shadow-sm cursor-pointer hover:border-amber-300 transition-all"
            onClick={() => setActiveTab('standardize')}
          >
            <div className="flex items-center justify-between">
              <div className="text-2xl font-black text-amber-700">{mismatchedTeachers.length}</div>
              <Sparkles className="w-4 h-4 text-amber-500" />
            </div>
            <div className="text-xs text-amber-600 font-bold mt-0.5">Beda Ejaan / Gelar</div>
            <div className="text-[10px] text-amber-500 font-semibold">{totalAffectedMismatchStudents} santri terdampak</div>
          </div>
          <div
            className="bg-red-50 rounded-2xl p-4 border border-red-100 shadow-sm cursor-pointer hover:border-red-300 transition-all"
            onClick={() => setActiveTab('orphan')}
          >
            <div className="flex items-center justify-between">
              <div className="text-2xl font-black text-red-600">{orphanedTeachers.length}</div>
              <UserX className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-xs text-red-600 font-bold mt-0.5">Guru Terhapus</div>
            <div className="text-[10px] text-red-500 font-semibold">{totalAffectedOrphanStudents} santri terdampak</div>
          </div>
          <div
            className="bg-purple-50 rounded-2xl p-4 border border-purple-100 shadow-sm cursor-pointer hover:border-purple-300 transition-all"
            onClick={() => setActiveTab('audit')}
          >
            <div className="flex items-center justify-between">
              <div className="text-2xl font-black text-purple-700">{auditStats.mismatch + auditStats.orphaned}</div>
              <Link2 className="w-4 h-4 text-purple-500" />
            </div>
            <div className="text-xs text-purple-600 font-bold mt-0.5">Sesi Masalah</div>
            <div className="text-[10px] text-purple-500 font-semibold">
              {auditStats.total === 0 ? 'Belum dimuat' : `${auditStats.autoFixable} bisa di-autofix`}
            </div>
          </div>
        </div>

        {lastActionAt && (
          <div className="flex items-center gap-2 px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-700 font-medium">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            Proses terakhir berhasil dilakukan pada {lastActionAt}
          </div>
        )}

        {/* TABS NAVIGATION */}
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)} className="w-full">
          <TabsList className="w-full">
            <TabsTrigger value="standardize" >
              <Sparkles className="w-4 h-4 text-amber-500" />
              <span className="hidden sm:inline">Standarisasi</span>
              <Badge className="bg-amber-100 text-amber-800 border-none text-[10px] font-black px-1.5 py-0.5 rounded-full">
                {mismatchedTeachers.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="orphan" >
              <Trash2 className="w-4 h-4 text-red-500" />
              <span className="hidden sm:inline">Guru Orphan</span>
              <Badge className="bg-red-100 text-red-800 border-none text-[10px] font-black px-1.5 py-0.5 rounded-full">
                {orphanedTeachers.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="audit" >
              <Link2 className="w-4 h-4 text-purple-500" />
              <span className="hidden sm:inline">Audit Ujian</span>
              {auditStats.total > 0 && (
                <Badge className="bg-purple-100 text-purple-800 border-none text-[10px] font-black px-1.5 py-0.5 rounded-full">
                  {auditStats.mismatch + auditStats.orphaned}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="ref" >
              <Info className="w-4 h-4 text-slate-500" />
              <span className="hidden sm:inline">Referensi</span>
            </TabsTrigger>
          </TabsList>

          {/* ═══════ TAB 1: STANDARISASI ═══════ */}
          <TabsContent value="standardize" className="space-y-4 mt-4">
            <Card className="rounded-2xl border-none shadow-md bg-white overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-amber-800 leading-relaxed">
                    <strong className="font-black">Standarisasi Nama Guru:</strong> Deteksi variasi ejaan atau gelar di data santri
                    (misal <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">"Dilla Astriani Sari"</code> vs nama resmi Staf <code className="bg-amber-100 px-1.5 py-0.5 rounded font-mono font-bold">"Dila Astriani Sari, S.Pd."</code>).
                    Perubahan ditulis langsung ke <strong>Cloudflare D1</strong> via PATCH <code className="bg-slate-100 px-1 rounded font-mono">/api/students/:id</code>.
                  </div>
                </div>
              </CardHeader>
            </Card>

            {loadingStudents ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 bg-white rounded-2xl border border-slate-100">
                <div className="w-10 h-10 border-4 border-teal-200 border-t-teal-600 rounded-full animate-spin" />
                <span className="text-sm text-slate-500 font-medium">Menganalisis data santri &amp; staf resmi dari D1...</span>
              </div>
            ) : mismatchedTeachers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 bg-white rounded-2xl border border-emerald-100 shadow-sm">
                <CheckCheck className="w-12 h-12 text-emerald-500" />
                <div className="text-center">
                  <div className="font-black text-slate-700 text-lg">Ejaan Nama Guru 100% Standar! 🎉</div>
                  <div className="text-sm text-slate-500 mt-1">Semua nama guru di data santri sudah persis sama dengan Staf Terotorisasi.</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)}
                      placeholder="Cari nama guru atau santri..."
                      className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-bold"
                    />
                  </div>
                  <Button variant="outline" onClick={selectAllMismatch} className="rounded-xl font-bold h-10 text-xs border-slate-200">
                    Pilih Semua ({filteredMismatches.length})
                  </Button>
                  <Button variant="outline" onClick={deselectAllMismatch} className="rounded-xl font-bold h-10 text-xs border-slate-200">
                    Batal Pilihan
                  </Button>
                </div>

                <div className="space-y-2.5">
                  {filteredMismatches.map(item => {
                    const key = `${item.rawName}__${item.officialName}`;
                    const isSelected = selectedMismatches.has(key);
                    const isExpanded = expandedMismatches.has(key);
                    return (
                      <div
                        key={key}
                        className={`bg-white rounded-2xl border transition-all shadow-sm ${isSelected ? 'border-teal-400 ring-2 ring-teal-100' : 'border-slate-150'}`}
                      >
                        <div className="flex items-center gap-3 p-4">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleSelectMismatch(key)}
                                 className="w-4 h-4 rounded accent-teal-600 cursor-pointer flex-shrink-0" />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 flex-wrap">
                              <Badge className="bg-amber-100 text-amber-900 rounded-md text-xs font-bold font-mono">{item.rawName}</Badge>
                              <span className="text-xs text-slate-400 font-bold">➔</span>
                              <Badge className="bg-emerald-100 text-emerald-900 rounded-md text-xs font-bold font-mono">{item.officialName}</Badge>
                            </div>
                            <div className="text-[10px] text-slate-400 font-semibold mt-1">Saran: Ubah ke nama resmi Staf Terotorisasi</div>
                          </div>
                          <Badge className="bg-teal-50 text-teal-700 rounded-lg border-none">
                            <Users className="w-3.5 h-3.5 mr-1 inline" />
                            {item.studentIds.length} santri
                          </Badge>
                          <button onClick={() => toggleExpandMismatch(key)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </div>
                        {isExpanded && (
                          <div className="border-t border-slate-100 px-4 pb-4 pt-2 bg-slate-50/50 rounded-b-2xl">
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Daftar Santri Terdampak:</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                              {item.studentNames.map((nama, i) => (
                                <div key={item.studentIds[i]} className="flex items-center gap-2 px-2.5 py-1.5 bg-white rounded-lg border border-slate-100">
                                  <span className="text-[10px] font-bold text-slate-400">{i + 1}.</span>
                                  <Link to={`/students/${item.studentIds[i]}`} className="text-xs text-slate-700 font-medium truncate hover:text-teal-700">
                                    {nama}
                                  </Link>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {selectedMismatches.size > 0 && (
                  <div className="sticky bottom-4 z-10">
                    <div className="bg-teal-700 text-white rounded-2xl p-4 shadow-xl shadow-teal-700/20 flex items-center gap-4 flex-wrap">
                      <div className="flex-1">
                        <div className="font-black text-sm">{selectedMismatches.size} item dipilih untuk disesuaikan</div>
                        <div className="text-teal-200 text-xs mt-0.5">guruHalaqah akan diperbarui di Cloudflare D1</div>
                      </div>
                      <Button onClick={handleStandardize} disabled={processing}
                              className="bg-white text-teal-800 hover:bg-teal-50 rounded-xl font-black text-sm shadow-sm">
                        {processing ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Wand2 className="w-4 h-4 mr-2 text-amber-500" />}
                        {processing ? 'Memproses...' : 'Standarkan Sekarang'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* ═══════ TAB 2: GURU ORPHAN ═══════ */}
          <TabsContent value="orphan" className="space-y-4 mt-4">
            <Card className="rounded-2xl border-none shadow-md bg-white overflow-hidden">
              <CardHeader className="pb-2">
                <div className="flex gap-3">
                  <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
                  <div className="text-xs text-red-800 leading-relaxed">
                    <strong className="font-black">Guru Terhapus (Orphan):</strong> Deteksi nama guru di santri yang
                    <strong> tidak ada lagi di Staf Terotorisasi</strong> (resign / dihapus).
                    Tindakan ini akan mengosongkan field <code className="bg-red-100 px-1.5 py-0.5 rounded font-mono font-bold">guruHalaqah</code> via PATCH ke D1.
                  </div>
                </div>
              </CardHeader>
            </Card>

            {loadingStudents ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 bg-white rounded-2xl border border-slate-100">
                <div className="w-10 h-10 border-4 border-red-200 border-t-red-600 rounded-full animate-spin" />
                <span className="text-sm text-slate-500 font-medium">Memindai data santri dari D1...</span>
              </div>
            ) : orphanedTeachers.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 bg-white rounded-2xl border border-emerald-100 shadow-sm">
                <CheckCircle2 className="w-12 h-12 text-emerald-500" />
                <div className="text-center">
                  <div className="font-black text-slate-700 text-lg">Tidak Ada Guru Terhapus! 🎉</div>
                  <div className="text-sm text-slate-500 mt-1">Semua guru di data santri terdaftar aktif di Staf Terotorisasi.</div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex items-center gap-2 flex-wrap">
                  <div className="relative flex-1 min-w-[200px]">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                    <Input
                      type="text" value={searchQ} onChange={e => setSearchQ(e.target.value)}
                      placeholder="Cari nama guru terhapus..."
                      className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-bold"
                    />
                  </div>
                  <Button variant="outline" onClick={selectAllOrphan} className="rounded-xl font-bold h-10 text-xs border-slate-200">
                    Pilih Semua ({filteredOrphans.length})
                  </Button>
                  <Button variant="outline" onClick={deselectAllOrphan} className="rounded-xl font-bold h-10 text-xs border-slate-200">
                    Batal Pilihan
                  </Button>
                </div>

                <div className="space-y-2">
                  {filteredOrphans.map(orphan => {
                    const key = orphan.cleanName.toLowerCase();
                    const isSelected = selectedOrphans.has(key);
                    const isExpanded = expandedOrphans.has(key);
                    return (
                      <div
                        key={key}
                        className={`bg-white rounded-2xl border transition-all shadow-sm ${isSelected ? 'border-red-400 ring-2 ring-red-100' : 'border-slate-150'}`}
                      >
                        <div className="flex items-center gap-3 p-4">
                          <input type="checkbox" checked={isSelected} onChange={() => toggleSelectOrphan(key)}
                                 className="w-4 h-4 rounded accent-red-600 cursor-pointer flex-shrink-0" />
                          <div className="w-9 h-9 rounded-xl bg-red-50 flex items-center justify-center flex-shrink-0">
                            <UserX className="w-4 h-4 text-red-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-slate-800 text-sm">{orphan.cleanName}</div>
                            {orphan.rawName !== orphan.cleanName && (
                              <div className="text-[10px] text-slate-400 font-medium">Raw: "{orphan.rawName}"</div>
                            )}
                          </div>
                          <Badge className="bg-orange-50 text-orange-600 rounded-lg border-none">
                            <Users className="w-3.5 h-3.5 mr-1 inline" />
                            {orphan.studentIds.length} santri
                          </Badge>
                          <button onClick={() => toggleExpandOrphan(key)} className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400">
                            {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                          </button>
                        </div>
                        {isExpanded && (
                          <div className="border-t border-slate-100 px-4 pb-4 pt-2 bg-slate-50/50 rounded-b-2xl">
                            <div className="text-[10px] font-black text-slate-400 uppercase tracking-wider mb-2">Santri Terdampak:</div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 max-h-48 overflow-y-auto">
                              {orphan.studentNames.map((nama, i) => (
                                <div key={orphan.studentIds[i]} className="flex items-center gap-2 px-2.5 py-1.5 bg-white rounded-lg border border-slate-100">
                                  <span className="text-[10px] font-bold text-slate-400">{i + 1}.</span>
                                  <Link to={`/students/${orphan.studentIds[i]}`} className="text-xs text-slate-700 font-medium truncate hover:text-red-700">
                                    {nama}
                                  </Link>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>

                {selectedOrphans.size > 0 && (
                  <div className="sticky bottom-4 z-10">
                    <div className="bg-red-600 text-white rounded-2xl p-4 shadow-xl shadow-red-600/20 flex items-center gap-4 flex-wrap">
                      <div className="flex-1">
                        <div className="font-black text-sm">{selectedOrphans.size} guru terhapus dipilih</div>
                        <div className="text-red-200 text-xs mt-0.5">guruHalaqah santri terkait akan dikosongkan</div>
                      </div>
                      <Button onClick={handleCleanupOrphans} disabled={processing}
                              className="bg-white text-red-600 hover:bg-red-50 rounded-xl font-black text-sm shadow-sm">
                        {processing ? <RefreshCw className="w-4 h-4 mr-2 animate-spin" /> : <Trash2 className="w-4 h-4 mr-2" />}
                        {processing ? 'Memproses...' : 'Bersihkan Sekarang'}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* ═══════ TAB 3: AUDIT INTEGRITAS UJIAN ═══════ */}
          <TabsContent value="audit" className="space-y-4 mt-4">
            <Card className="rounded-2xl border-none shadow-md bg-white overflow-hidden">
              <CardHeader>
                <CardTitle className="text-xl font-black flex items-center gap-2">
                  <Building2 className="w-6 h-6 text-purple-600" />
                  Audit Integritas Sesi Ujian vs Profil Santri
                </CardTitle>
                <CardDescription className="font-medium">
                  Pemeriksaan kesesuaian antara <code className="bg-slate-100 px-1 py-0.5 rounded">santri_id</code> di sesi ujian dengan <code className="bg-slate-100 px-1 py-0.5 rounded">students.id</code>.
                  Semua data &amp; perubahan ditulis langsung ke <strong>Cloudflare D1</strong>.
                </CardDescription>
              </CardHeader>
            </Card>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Card className="rounded-2xl border-none shadow-md overflow-hidden p-4">
                <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-1">Total Sesi Ujian</p>
                <p className="text-3xl font-black text-slate-800">{auditStats.total}</p>
              </Card>
              <Card className="rounded-2xl border-none shadow-md overflow-hidden p-4 bg-rose-50/50 border border-rose-100">
                <p className="text-[10px] font-black text-rose-500 uppercase tracking-widest mb-1">ID Tertukar</p>
                <p className="text-3xl font-black text-rose-600">{auditStats.mismatch}</p>
              </Card>
              <Card className="rounded-2xl border-none shadow-md overflow-hidden p-4 bg-amber-50/50 border border-amber-100">
                <p className="text-[10px] font-black text-amber-600 uppercase tracking-widest mb-1">ID Tidak Ditemukan</p>
                <p className="text-3xl font-black text-amber-600">{auditStats.orphaned}</p>
              </Card>
              <Card className="rounded-2xl border-none shadow-md overflow-hidden p-4 bg-emerald-50/50 border border-emerald-100">
                <p className="text-[10px] font-black text-emerald-600 uppercase tracking-widest mb-1">Sinkron &amp; Valid</p>
                <p className="text-3xl font-black text-emerald-600">{auditStats.clean}</p>
              </Card>
            </div>

            {auditStats.autoFixable > 0 ? (
              <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white p-6 rounded-2xl shadow-lg flex flex-col md:flex-row items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-6 h-6 text-yellow-300 animate-pulse" />
                    <h3 className="text-lg font-black tracking-tight">
                      Ditemukan {auditStats.autoFixable} Sesi yang Bisa Diperbaiki Otomatis!
                    </h3>
                  </div>
                  <p className="text-xs text-purple-100 max-w-2xl leading-relaxed">
                    Sistem menemukan profil santri yang tepat berdasarkan kesamaan nama untuk sesi yang ID-nya terputus/tertukar.
                    Perubahan ditulis langsung ke Cloudflare D1.
                  </p>
                </div>
                <Button onClick={() => setShowAuditConfirmDialog(true)} disabled={processing || isAuditLoading}
                        className="h-12 px-6 rounded-xl bg-white text-purple-700 hover:bg-purple-50 font-black shadow-md shrink-0">
                  <Link2 className="w-4 h-4 mr-2" />
                  Perbaiki {auditStats.autoFixable} Sesi Sekarang
                </Button>
              </div>
            ) : auditStats.total > 0 && auditStats.mismatch + auditStats.orphaned === 0 ? (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-900 p-5 rounded-2xl flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" />
                <div>
                  <p className="font-black text-sm">🎉 Semua Riwayat Sesi Ujian 100% Sinkron!</p>
                  <p className="text-xs text-emerald-700">
                    Seluruh ID sesi ujian terhubung tepat ke data santri aktif masing-masing. Guru Halaqah di sertifikat &amp; raport dijamin akurat.
                  </p>
                </div>
              </div>
            ) : null}

            {isAuditLoading ? (
              <div className="flex flex-col items-center justify-center py-16 gap-3 bg-white rounded-2xl border border-slate-100">
                <div className="w-10 h-10 border-4 border-purple-200 border-t-purple-600 rounded-full animate-spin" />
                <span className="text-sm text-slate-500 font-medium">Memuat data sesi ujian &amp; santri dari D1...</span>
              </div>
            ) : sesiUjianList.length === 0 ? (
              <Card className="rounded-2xl border-none shadow-md overflow-hidden">
                <CardContent className="p-12 text-center">
                  <FileText className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-500 font-bold">Data sesi ujian dari D1 kosong / belum dimuat.</p>
                  <Button onClick={loadSessions} className="mt-4 rounded-xl font-bold">
                    <RefreshCw className="w-4 h-4 mr-2" /> Muat Ulang Sesi Ujian
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <Card className="rounded-2xl border-none shadow-xl bg-white overflow-hidden">
                <CardHeader className="pb-4">
                  <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                    <div>
                      <CardTitle className="text-xl font-black">Daftar Audit Sesi Ujian</CardTitle>
                      <CardDescription className="font-medium">
                        Fuzzy name matching + relink ID otomatis
                      </CardDescription>
                    </div>
                    <Button variant="outline" onClick={handleExportAuditCSV} className="rounded-xl font-bold h-10 gap-2 border-slate-200">
                      <Download className="w-4 h-4" /> Export CSV
                    </Button>
                  </div>
                  <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t border-slate-100">
                    <div className="relative w-full sm:w-72">
                      <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                      <Input placeholder="Cari nama / ID sesi..." value={auditSearch}
                             onChange={e => setAuditSearch(e.target.value)}
                             className="pl-9 h-10 rounded-xl bg-slate-50 border-slate-200 text-xs font-bold" />
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                      {(['all', 'mismatch', 'orphaned', 'noguru', 'clean'] as const).map(f => {
                        const map: any = {
                          all: ['Semua', auditStats.total, 'bg-primary text-primary-foreground', 'text-slate-700 hover:bg-slate-50'],
                          mismatch: ['ID Tertukar', auditStats.mismatch, 'bg-rose-600 text-white', 'text-rose-600 hover:bg-rose-50'],
                          orphaned: ['ID Hilang', auditStats.orphaned, 'bg-amber-600 text-white', 'text-amber-600 hover:bg-amber-50'],
                          noguru: ['Guru Kosong', auditStats.noguru, 'bg-orange-600 text-white', 'text-orange-600 hover:bg-orange-50'],
                          clean: ['Valid', auditStats.clean, 'bg-emerald-600 text-white', 'text-emerald-600 hover:bg-emerald-50'],
                        };
                        const [label, count, activeCls, idleCls] = map[f];
                        return (
                          <Button key={f} size="sm"
                                  variant={auditFilter === f ? 'default' : 'ghost'}
                                  onClick={() => setAuditFilter(f)}
                                  className={`rounded-lg text-xs font-bold h-8 ${auditFilter === f ? activeCls : idleCls}`}>
                            {label} ({count})
                          </Button>
                        );
                      })}
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {filteredAuditedSessions.length === 0 ? (
                    <div className="text-center py-12">
                      <CheckCircle2 className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                      <p className="text-slate-500 font-bold">Tidak ada sesi yang cocok dengan filter</p>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredAuditedSessions.map(session => (
                        <div key={session.id}
                             className={`p-4 rounded-2xl border transition-all ${
                               session.issueType === 'mismatch' ? 'bg-rose-50/40 border-rose-200' :
                               session.issueType === 'orphaned' ? 'bg-amber-50/40 border-amber-200' :
                               session.issueType === 'noguru' ? 'bg-orange-50/40 border-orange-200' :
                               'bg-slate-50 border-slate-100'
                             }`}>
                          <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                            <div className="space-y-1.5 flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-slate-900 text-base">{session.santri_name}</span>
                                <Badge variant="outline" className="text-[10px] font-black border-slate-300">
                                  Juz {session.juz || '-'} ({session.tipe_ujian || 'Ujian'})
                                </Badge>
                                {session.issueType === 'mismatch' && (
                                  <Badge className="bg-rose-100 text-rose-700 border-none font-black text-[10px]">🔴 ID Tertukar</Badge>
                                )}
                                {session.issueType === 'orphaned' && (
                                  <Badge className="bg-amber-100 text-amber-700 border-none font-black text-[10px]">🟠 ID Hilang</Badge>
                                )}
                                {session.issueType === 'noguru' && (
                                  <Badge className="bg-orange-100 text-orange-700 border-none font-black text-[10px]">🟡 Guru Kosong / Musyrif</Badge>
                                )}
                                {session.issueType === 'clean' && (
                                  <Badge className="bg-emerald-100 text-emerald-700 border-none font-black text-[10px]">🟢 Sinkron</Badge>
                                )}
                              </div>
                              <div className="text-xs text-slate-600 flex flex-wrap items-center gap-2 font-medium">
                                <span className="text-slate-400">ID: {session.id}</span>
                                <span>•</span>
                                <span>ID Terhubung: <code className="bg-slate-200/70 px-1 py-0.5 rounded text-[11px] font-mono">{session.santri_id || 'KOSONG'}</code></span>
                                {session.currentStudent && (
                                  <span className="text-slate-500">
                                    (Pemilik ID: <strong className="text-slate-800">{session.currentStudent.nama}</strong> | Guru: {session.currentStudent.guruHalaqah || 'KOSONG'})
                                  </span>
                                )}
                              </div>
                              {session.issueType !== 'clean' && (
                                <p className="text-xs font-semibold text-rose-700 flex items-center gap-1.5 mt-1">
                                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                                  {session.issueDescription}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-3 shrink-0 w-full lg:w-auto justify-end border-t lg:border-t-0 pt-2 lg:pt-0">
                              {session.candidateStudent && session.candidateStudent.id !== session.santri_id ? (
                                <div className="flex items-center gap-2">
                                  <div className="text-right hidden sm:block">
                                    <p className="text-[10px] font-bold text-slate-400 uppercase">Hubungkan Ke</p>
                                    <p className="text-xs font-black text-purple-700">{session.candidateStudent.nama}</p>
                                    <p className="text-[10px] text-slate-500">Guru: {session.candidateStudent.guruHalaqah || 'Belum diisi'}</p>
                                  </div>
                                  <div className="flex flex-col items-end gap-1">
                                    <Button size="sm"
                                            onClick={() => handleFixSingleSession(session.id, session.candidateStudent!.id)}
                                            disabled={processing}
                                            className="h-9 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs gap-1.5">
                                      <Link2 className="w-3.5 h-3.5" /> Hubungkan
                                    </Button>
                                    <button
                                      onClick={() => copyCandidateMapping(session.id, session.candidateStudent!.id, session.candidateStudent!.nama)}
                                      className="flex items-center gap-1 text-[10px] font-bold text-slate-400 hover:text-purple-600 transition-colors"
                                      title={`Salin mapping: ${session.id} -> ${session.candidateStudent.id}`}
                                    >
                                      <Copy className="w-3 h-3" /> Salin ID
                                    </button>
                                  </div>
                                </div>
                              ) : session.issueType === 'clean' ? (
                                <div className="flex items-center gap-1 text-emerald-600 text-xs font-bold">
                                  <Check className="w-4 h-4" />
                                  <span>Guru: {session.currentStudent?.guruHalaqah || '-'}</span>
                                </div>
                              ) : (
                                <span className="text-xs font-semibold text-slate-400 italic">Tidak ada kandidat otomatis</span>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ═══════ TAB 4: REFERENSI ═══════ */}
          <TabsContent value="ref" className="space-y-4 mt-4">
            <Card className="rounded-2xl border-none shadow-xl bg-gradient-to-br from-slate-50 to-slate-100 overflow-hidden">
              <CardHeader>
                <CardTitle className="text-xl font-black">Daftar Nama Musyrif Asrama</CardTitle>
                <CardDescription className="font-medium">
                  Nama-nama berikut <strong>bukan guru halaqah permanen</strong> dan tidak boleh muncul di field <code>guruHalaqah</code>.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="flex flex-wrap gap-2">
                  {MUSYRIF_NAMES.map(name => (
                    <Badge key={name} variant="outline"
                           className="bg-white border-slate-200 text-slate-700 hover:bg-white font-bold px-3 py-1.5 rounded-xl">
                      {name}
                    </Badge>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-none shadow-md overflow-hidden">
              <CardHeader>
                <CardTitle className="text-xl font-black flex items-center gap-2">
                  <Building2 className="w-5 h-5 text-indigo-600" />
                  Catatan Teknis: Arsitektur Cloudflare D1
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs text-slate-700 leading-relaxed">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-4 bg-indigo-50 rounded-xl border border-indigo-100 space-y-2">
                    <p className="font-black text-indigo-900">📚 Sumber Data (Read)</p>
                    <ul className="list-disc ml-4 space-y-1 text-indigo-900">
                      <li><code className="bg-white px-1 rounded">GET /api/students?limit=10000</code></li>
                      <li><code className="bg-white px-1 rounded">GET /api/sesi-ujian?limit=20000&amp;include_soal=0</code></li>
                      <li><code className="bg-white px-1 rounded">authorizedStaff</code> dari <code>useAuthorizedStaff()</code></li>
                    </ul>
                  </div>
                  <div className="p-4 bg-teal-50 rounded-xl border border-teal-100 space-y-2">
                    <p className="font-black text-teal-900">✏️ Aksi Perubahan (Write)</p>
                    <ul className="list-disc ml-4 space-y-1 text-teal-900">
                      <li><code className="bg-white px-1 rounded">PATCH /api/students/:id</code> → field <code>guruHalaqah</code></li>
                      <li><code className="bg-white px-1 rounded">PATCH /api/sesi-ujian/:id</code> → field <code>santri_id</code></li>
                      <li>Semua write via <code>Authorization: Bearer &lt;Firebase ID Token&gt;</code></li>
                    </ul>
                  </div>
                </div>
                <div className="p-4 bg-emerald-50 rounded-xl border border-emerald-200 space-y-2">
                  <p className="font-black text-emerald-900 flex items-center gap-2">✅ Whitelist Worker Sudah Aktif</p>
                  <p className="text-sm text-emerald-900/90">
                    Field <code className="bg-white/60 px-1 rounded">santri_id</code> dan <code className="bg-white/60 px-1 rounded">santri_name</code> sudah terdaftar di <code className="bg-white/60 px-1 rounded">allowedFields</code> pada handler <code className="bg-white/60 px-1 rounded">PATCH /api/sesi-ujian/:id</code> di <code className="bg-white/60 px-1 rounded">cloudflare-worker/src/routes/sesi-ujian.ts</code> — live sejak 8 Oktober 2026 dan terverifikasi e2e.
                    Tombol <strong>Hubungkan</strong> dan <strong>Perbaiki Otomatis</strong> kini menulis langsung ke Cloudflare D1 tanpa workaround.
                  </p>
                </div>
                <div className="p-4 bg-slate-50 rounded-xl border border-slate-200">
                  <p className="font-black text-slate-800 mb-1">ℹ️ Informasi:</p>
                  <ul className="list-disc ml-4 space-y-1">
                    <li>Halaman ini menggantikan 3 halaman lama: <strong>DataCleanupPage</strong>, <strong>ForceCleanupPage</strong>, dan sebagian dari fungsi <strong>old GuruCleanupTool</strong>.</li>
                    <li>Firebase RTDB / Firestore <strong>tidak lagi diakses</strong> dari halaman ini. Semua operasi melalui SSOT Cloudflare D1.</li>
                    <li>Gunakan tombol Refresh jika data santri baru saja diubah di halaman lain.</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        {/* ═══════ DIALOGS ═══════ */}

        {/* Dialog Single Fix Session */}
        <AlertDialog open={showSingleFixDialog} onOpenChange={setShowSingleFixDialog}>
          <AlertDialogContent className="rounded-2xl border-none shadow-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-black flex items-center gap-2 text-purple-900">
                <Link2 className="w-5 h-5 text-purple-600" /> Hubungkan Sesi Ujian ke ID Santri
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm font-medium space-y-2 pt-2">
                <div>Anda akan mengubah <code>santri_id</code> pada sesi ujian:</div>
                <div className="grid grid-cols-2 gap-2 p-3 bg-purple-50 rounded-xl border border-purple-200 text-xs">
                  <div>
                    <div className="font-black text-purple-700">Sesi Ujian</div>
                    <div className="text-slate-800">{pendingFix?.sessionName}</div>
                  </div>
                  <div>
                    <div className="font-black text-purple-700">Profil Santri</div>
                    <div className="text-slate-800">{pendingFix?.studentName}</div>
                  </div>
                </div>
                <div className="text-slate-600">Perubahan ditulis ke Cloudflare D1 via <code>PATCH /api/sesi-ujian/:id</code>.</div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel className="rounded-xl font-bold h-11" disabled={processing}>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={executeSingleFix} disabled={processing}
                                 className="rounded-xl h-11 font-black px-6 bg-purple-600 hover:bg-purple-700">
                {processing ? 'Memproses...' : 'Ya, Hubungkan'}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Dialog Auto Fix All */}
        <AlertDialog open={showAuditConfirmDialog} onOpenChange={setShowAuditConfirmDialog}>
          <AlertDialogContent className="rounded-2xl border-none shadow-2xl">
            <AlertDialogHeader>
              <AlertDialogTitle className="text-xl font-black flex items-center gap-2 text-purple-900">
                <Sparkles className="w-5 h-5 text-purple-600" /> Konfirmasi Sinkronisasi Sesi Ujian
              </AlertDialogTitle>
              <AlertDialogDescription className="text-sm font-medium space-y-3 pt-2">
                <div>
                  Sistem akan memperbarui <strong className="text-slate-900">{auditStats.autoFixable} sesi ujian</strong> agar terhubung ke ID profil santri yang tepat.
                </div>
                <div className="bg-purple-50 p-3.5 rounded-xl border border-purple-200 text-purple-900 space-y-1.5">
                  <div className="text-xs font-black">✨ Manfaat:</div>
                  <ul className="text-xs space-y-1 ml-4 list-disc text-purple-800">
                    <li>Guru Halaqah di sertifikat &amp; raport sesuai profil santri saat ini</li>
                    <li>Menghilangkan mismatch ID yang tertukar</li>
                    <li>Semua perubahan langsung ke Cloudflare D1</li>
                  </ul>
                </div>
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel className="rounded-xl font-bold h-12" disabled={processing}>Batal</AlertDialogCancel>
              <AlertDialogAction onClick={executeAutoFixAll} disabled={processing}
                                 className="rounded-xl h-12 font-black px-8 bg-purple-600 hover:bg-purple-700">
                {processing ? 'Memproses...' : `Sinkronkan ${auditStats.autoFixable} Sesi`}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

      </div>
    </div>
  );
}
