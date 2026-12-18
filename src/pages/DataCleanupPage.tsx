import React, { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { 
  AlertCircle, 
  CheckCircle2, 
  Trash2, 
  RefreshCw, 
  AlertTriangle, 
  Download, 
  Eye, 
  History, 
  Undo2, 
  ShieldCheck, 
  Link2, 
  Search, 
  Sparkles, 
  Filter, 
  ArrowRight,
  Check,
  Building2,
  Lock
} from 'lucide-react';
import * as XLSX from 'xlsx';
import { useAuth } from '@/contexts/AuthContext';
// Log pembersihan & node `system` kini dokumen D1 (`cleanup_logs`, `system`) lewat
// rtdbShim. Pencadangan pra-hapus memakai /api/system-backups (tabel `system_backups`),
// sedangkan absensi & pelanggaran memakai API bertipe (tabel `absensi_santri`, `pelanggaran`).
import { ref, update, push, set, get, remove } from '@/services/d1/rtdbShim';
import { sesiUjianApi, studentsApi, attendanceApi, pelanggaranApi } from '@/services/sipaksaApi';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { backupService } from '@/utils/backupService';
import { formatInstitution } from '@/lib/utils';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';

// Daftar nama Musyrif yang tidak boleh ada di field guruHalaqah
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

interface Student {
  id: string;
  nama: string;
  kelas?: string;
  lembaga?: string;
  tingkat?: string;
  institution?: string;
  guruHalaqah?: string;
  namaHalaqah?: string;
  dormitory?: string;
  status?: string;
}

/** Patch santri ke D1 per beberapa id agar payload tetap kecil */
type StudentPatch = { guruHalaqah?: string; namaHalaqah?: string; tingkat?: string };
async function patchStudentsInChunks(ids: string[], patch: StudentPatch) {
  const CHUNK = 500;
  for (let i = 0; i < ids.length; i += CHUNK) {
    await studentsApi.bulkPatch(ids.slice(i, i + CHUNK), patch);
  }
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

interface CleanupLog {
  id: string;
  timestamp: string;
  type?: string;
  affectedCount: number;
  students?: Array<{
    id: string;
    nama: string;
    oldGuruHalaqah: string;
    oldNamaHalaqah: string;
  }>;
  sessions?: Array<{
    sessionId: string;
    sessionName: string;
    oldStudentId: string;
    newStudentId: string;
    newStudentName: string;
  }>;
  performedBy: string;
  status: 'completed' | 'failed';
}

interface BackupData {
  id: string;
  timestamp: string;
  type?: string;
  students?: Record<string, any>;
  sessions?: Record<string, any>;
}

const isMusyrif = (name: string | undefined): boolean => {
  if (!name) return false;
  const nameLower = name.toLowerCase().trim();
  return MUSYRIF_NAMES.some(musyrif => 
    nameLower.includes(musyrif.toLowerCase()) || 
    musyrif.toLowerCase().includes(nameLower)
  );
};

// Export to CSV
const exportToCSV = (data: Student[], filename: string) => {
  const headers = ['No', 'Nama Santri', 'Kelas', 'Lembaga', 'Guru Halaqah (Salah)', 'Asrama'];
  const rows = data.map((s, i) => [
    i + 1,
    s.nama,
    s.kelas || '-',
    s.tingkat || '-',
    s.guruHalaqah || '-',
    s.dormitory || '-'
  ]);
  
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
  ].join('\n');
  
  const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.csv`;
  link.click();
};

export default function DataCleanupPage() {
  const { toast } = useToast();
  const confirm = useConfirm();
  const [students, setStudents] = useState<Student[]>([]);
  const [sesiUjianList, setSesiUjianList] = useState<SesiUjianItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [showConfirmDialog, setShowConfirmDialog] = useState(false);
  const [showAuditConfirmDialog, setShowAuditConfirmDialog] = useState(false);
  const [showLembagaConfirmDialog, setShowLembagaConfirmDialog] = useState(false);
  const [selectedLembagaMigrasi, setSelectedLembagaMigrasi] = useState<'ALL' | 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'>('ALL');
  const [cleanupLogs, setCleanupLogs] = useState<CleanupLog[]>([]);
  const [backups, setBackups] = useState<BackupData[]>([]);
  const [isDryRun, setIsDryRun] = useState(false);
  const [activeTab, setActiveTab] = useState('audit-ujian');

  // Audit Tab states
  const [auditFilter, setAuditFilter] = useState<'all' | 'mismatch' | 'orphaned' | 'noguru' | 'clean'>('all');
  const [auditSearch, setAuditSearch] = useState('');

  // OPTIMIZED: All data - one-time fetch (admin tool, tidak perlu real-time)
  useEffect(() => {
    getStudents({ includeInactive: true }).then(list => {
      const studentsList = (list as any[]).map(value => ({
        id: value.id,
        nama: value.nama || '',
        kelas: value.kelas || '',
        lembaga: value.lembaga || '',
        tingkat: value.tingkat || '',
        institution: value.institution || '',
        guruHalaqah: value.guruHalaqah || '',
        namaHalaqah: value.namaHalaqah || '',
        dormitory: value.dormitory || '',
        status: value.status || 'Aktif'
      }));
      setStudents(studentsList);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, []);

  // Sesi ujian — Cloudflare Worker (D1), tanpa payload soal
  useEffect(() => {
    sesiUjianApi.list({ limit: 10000, include_soal: false })
      .then(rows => {
        const list = (rows || []).map((val: any) => ({
          id: val.id,
          santri_id: val.santri_id || '',
          santri_name: val.santri_name || '',
          juz: val.juz,
          tipe_ujian: val.tipe_ujian || 'Juz',
          locked_at: val.locked_at || val.generated_at || '',
          status: val.status || 'aktif',
          ustadz: val.penguji || val.examiner_name || ''
        }));
        setSesiUjianList(list);
      })
      .catch(err => console.error('Gagal memuat sesi ujian:', err));
  }, []);

  // OPTIMIZED: Cleanup logs & backups - one-time fetch
  // Log dibaca dari dokumen D1 koleksi `cleanup_logs`. Daftar cadangan pada tab
  // "Backup" dibangun ulang dari log itu (nilai lama ikut tersimpan di log), karena
  // pencadangan pra-hapus sekarang ditangani /api/system-backups (tabel `system_backups`).
  useEffect(() => {
    get(ref(null, 'cleanup_logs')).then(logsSnap => {
      const rawLogs = logsSnap.val();
      if (!rawLogs) return;
      const logsList = Object.entries(rawLogs)
        .map(([key, value]: [string, any]) => ({ id: key, ...value }))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
      setCleanupLogs(logsList as CleanupLog[]);

      const backupsList: BackupData[] = (logsList as CleanupLog[])
        .filter(log => Array.isArray(log.students) || Array.isArray(log.sessions))
        .map(log => {
          const backup: BackupData = { id: log.id, timestamp: log.timestamp, type: log.type };
          if (Array.isArray(log.students)) {
            const students: Record<string, any> = {};
            log.students.forEach(s => {
              students[s.id] = {
                guruHalaqah: s.oldGuruHalaqah ?? (s as any).guruHalaqah ?? '',
                namaHalaqah: s.oldNamaHalaqah ?? (s as any).namaHalaqah ?? '',
              };
            });
            backup.students = students;
          }
          if (Array.isArray(log.sessions)) {
            const sessions: Record<string, any> = {};
            log.sessions.forEach(s => {
              sessions[s.sessionId] = { santri_id: s.oldStudentId ?? '' };
            });
            backup.sessions = sessions;
          }
          return backup;
        })
        .slice(0, 10);
      setBackups(backupsList);
    });
  }, []);

  // Filter santri yang guru halaqahnya adalah musyrif
  const problematicStudents = useMemo(() => {
    return students.filter(s => s.guruHalaqah && isMusyrif(s.guruHalaqah));
  }, [students]);

  // Group by musyrif name
  const groupedByMusyrif = useMemo(() => {
    const groups: Record<string, Student[]> = {};
    problematicStudents.forEach(s => {
      const musyrifName = s.guruHalaqah || 'Unknown';
      if (!groups[musyrifName]) {
        groups[musyrifName] = [];
      }
      groups[musyrifName].push(s);
    });
    return groups;
  }, [problematicStudents]);

  // ─── AUDIT INTEGRITAS ENGINE ────────────────────────────────────────────────
  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach(st => map.set(st.id, st));
    return map;
  }, [students]);

  // Normalizer for fuzzy matching
  const normalize = (str: string) => {
    return (str || '')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  };

  const auditedSessions = useMemo(() => {
    return sesiUjianList.map(session => {
      const currentStudent = studentMap.get(session.santri_id);
      const sessionNameNorm = normalize(session.santri_name);

      let issueType: 'mismatch' | 'orphaned' | 'noguru' | 'clean' = 'clean';
      let issueDescription = 'Data sinkron dan valid';
      let candidateStudent: Student | undefined = undefined;

      if (!session.santri_id || !currentStudent) {
        // ID tidak ada di tabel santri
        issueType = 'orphaned';
        issueDescription = 'ID Santri tidak ditemukan di database profil';
      } else {
        const studentNameNorm = normalize(currentStudent.nama);
        // Cek apakah nama berbeda signifikan (mismatch)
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

      // Cari rekomendasi santri yang cocok dari database jika ada masalah
      if (issueType === 'orphaned' || issueType === 'mismatch') {
        // Exact name match
        candidateStudent = students.find(st => normalize(st.nama) === sessionNameNorm);
        
        // Secondary match: startswith or contains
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

  // Statistics for Audit
  const auditStats = useMemo(() => {
    const total = auditedSessions.length;
    const mismatch = auditedSessions.filter(s => s.issueType === 'mismatch').length;
    const orphaned = auditedSessions.filter(s => s.issueType === 'orphaned').length;
    const noguru = auditedSessions.filter(s => s.issueType === 'noguru').length;
    const clean = auditedSessions.filter(s => s.issueType === 'clean').length;
    const autoFixable = auditedSessions.filter(s => s.isAutoFixable).length;

    return { total, mismatch, orphaned, noguru, clean, autoFixable };
  }, [auditedSessions]);

  // Filtered audited sessions for display
  const filteredAuditedSessions = useMemo(() => {
    return auditedSessions.filter(s => {
      // Filter by type
      if (auditFilter === 'mismatch' && s.issueType !== 'mismatch') return false;
      if (auditFilter === 'orphaned' && s.issueType !== 'orphaned') return false;
      if (auditFilter === 'noguru' && s.issueType !== 'noguru') return false;
      if (auditFilter === 'clean' && s.issueType !== 'clean') return false;

      // Filter by search query
      if (auditSearch.trim()) {
        const q = auditSearch.toLowerCase();
        const matchName = (s.santri_name || '').toLowerCase().includes(q);
        const matchId = (s.santri_id || '').toLowerCase().includes(q);
        const matchCurrent = (s.currentStudent?.nama || '').toLowerCase().includes(q);
        const matchCandidate = (s.candidateStudent?.nama || '').toLowerCase().includes(q);
        return matchName || matchId || matchCurrent || matchCandidate;
      }

      return true;
    });
  }, [auditedSessions, auditFilter, auditSearch]);

  // ─── ACTIONS: CLEANUP MUSYRIF ──────────────────────────────────────────────
  // Cadangan pra-hapus dibuat Worker dari tabel D1 (`system_backups`) lewat
  // /api/system-backups — tidak ada lagi node `cleanup_backups` di Firebase.
  const createBackup = async () => {
    try {
      return await backupService.createBackup({
        type: 'student',
        triggerUser: currentUser?.email || 'admin',
        triggerAction: 'musyrif_cleanup',
      });
    } catch (error) {
      console.error('Backup error:', error);
      throw error;
    }
  };

  const handleCleanup = async () => {
    setProcessing(true);
    try {
      toast({
        title: '📦 Membuat Backup...',
        description: 'Menyimpan data sebelum pembersihan',
        variant: 'default'
      });
      
      await createBackup();

      const guruOnlyIds: string[] = [];
      const guruAndNamaIds: string[] = [];
      problematicStudents.forEach(student => {
        if (student.namaHalaqah && isMusyrif(student.namaHalaqah)) guruAndNamaIds.push(student.id);
        else guruOnlyIds.push(student.id);
      });

      if (!isDryRun) {
        // Halaqah dibersihkan di Cloudflare D1 (satu-satunya datastore santri)
        if (guruOnlyIds.length > 0) await patchStudentsInChunks(guruOnlyIds, { guruHalaqah: '' });
        if (guruAndNamaIds.length > 0) await patchStudentsInChunks(guruAndNamaIds, { guruHalaqah: '', namaHalaqah: '' });
        invalidateStudentCache();
        await update(ref(null, 'system'), {
          lastCleanup: new Date().toISOString()
        });
      }

      const logRef = push(ref(null, 'cleanup_logs'));
      await set(logRef, {
        timestamp: new Date().toISOString(),
        type: 'musyrif_cleanup',
        affectedCount: problematicStudents.length,
        students: problematicStudents.map(s => ({
          id: s.id,
          nama: s.nama,
          oldGuruHalaqah: s.guruHalaqah || '',
          oldNamaHalaqah: s.namaHalaqah || ''
        })),
        performedBy: 'Admin',
        status: 'completed'
      });

      toast({
        title: '✅ Berhasil Dibersihkan',
        description: `${problematicStudents.length} data santri telah diperbaiki.`,
        variant: 'default',
        duration: 8000
      });

      setShowConfirmDialog(false);
      setActiveTab('logs');
    } catch (error) {
      console.error('Cleanup error:', error);
      toast({
        title: '❌ Gagal Membersihkan',
        description: 'Terjadi kesalahan saat memperbarui data.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: AUDIT FIXES ──────────────────────────────────────────────────
  const handleAutoFixAllAudit = async () => {
    const fixableSessions = auditedSessions.filter(s => s.isAutoFixable && s.candidateStudent);
    if (fixableSessions.length === 0) {
      toast({
        title: 'ℹ️ Tidak Ada Sesi yang Perlu Diperbaiki',
        description: 'Semua sesi dengan kandidat yang cocok sudah sinkron.',
        variant: 'default'
      });
      return;
    }

    setProcessing(true);
    try {
      // 1. Nilai santri_id lama ikut tersimpan di log `cleanup_logs` (dokumen D1),
      //    sehingga tab "Backup" tetap dapat memulihkan pemetaan sesi tanpa node
      //    `cleanup_backups` di Firebase.
      const logSessions: any[] = [];
      const updatedIds = new Map<string, string>();

      for (const s of fixableSessions) {
        if (s.candidateStudent) {
          await sesiUjianApi.update(s.id, { santri_id: s.candidateStudent.id });
          updatedIds.set(s.id, s.candidateStudent.id);
          logSessions.push({
            sessionId: s.id,
            sessionName: s.santri_name,
            oldStudentId: s.santri_id,
            newStudentId: s.candidateStudent.id,
            newStudentName: s.candidateStudent.nama
          });
        }
      }

      setSesiUjianList(prev => prev.map(item =>
        updatedIds.has(item.id) ? { ...item, santri_id: updatedIds.get(item.id) as string } : item
      ));

      // 3. Log
      const logRef = push(ref(null, 'cleanup_logs'));
      await set(logRef, {
        timestamp: new Date().toISOString(),
        type: 'audit_session_fix',
        affectedCount: fixableSessions.length,
        sessions: logSessions,
        performedBy: 'Admin',
        status: 'completed'
      });

      toast({
        title: '✅ Sinkronisasi Berhasil!',
        description: `${fixableSessions.length} sesi ujian berhasil dihubungkan ke ID profil santri yang tepat.`,
        variant: 'default',
        duration: 8000
      });

      setShowAuditConfirmDialog(false);
    } catch (err) {
      console.error('Audit fix error:', err);
      toast({
        title: '❌ Gagal Menyinkronkan',
        description: 'Terjadi kesalahan saat memperbarui sesi ujian.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleFixSingleSession = async (sessionId: string, targetStudentId: string) => {
    setProcessing(true);
    try {
      const session = auditedSessions.find(s => s.id === sessionId);
      const targetStudent = students.find(s => s.id === targetStudentId);

      await sesiUjianApi.update(sessionId, { santri_id: targetStudentId });
      setSesiUjianList(prev => prev.map(item =>
        item.id === sessionId ? { ...item, santri_id: targetStudentId } : item
      ));

      toast({
        title: '✅ Sesi Berhasil Diperbarui',
        description: `Sesi ujian "${session?.santri_name}" kini terhubung ke profil "${targetStudent?.nama}".`,
        variant: 'default'
      });
    } catch (err) {
      console.error('Single fix error:', err);
      toast({
        title: '❌ Gagal Memperbarui',
        description: 'Terjadi kesalahan.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  const handleExportAuditCSV = () => {
    const headers = ['No', 'ID Sesi', 'Nama Santri di Ujian', 'Juz', 'ID Santri Saat Ini', 'Status Integritas', 'Nama Pemilik ID', 'ID Rekomendasi', 'Nama Rekomendasi', 'Guru Halaqah Rekomendasi'];
    const rows = auditedSessions.map((s, i) => [
      i + 1,
      s.id,
      s.santri_name || '-',
      s.juz || '-',
      s.santri_id || '-',
      s.issueType,
      s.currentStudent?.nama || '(ID Tidak Ditemukan)',
      s.candidateStudent?.id || '-',
      s.candidateStudent?.nama || '-',
      s.candidateStudent?.guruHalaqah || '-'
    ]);

    const csvContent = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `audit_integritas_ujian_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.csv`;
    link.click();

    toast({
      title: '📥 Export Berhasil',
      description: 'Laporan Audit Integritas Data Ujian telah diunduh.',
      variant: 'default'
    });
  };

  const handleRestore = async (backupId: string) => {
    const lanjut = await confirm({
      title: 'Restore data dari backup ini?',
      confirmLabel: 'Restore',
      tone: 'primary',
    });
    if (!lanjut) return;

    setProcessing(true);
    try {
      const backup = backups.find(b => b.id === backupId);
      if (!backup) throw new Error('Backup not found');

      if (backup.students) {
        const groups = new Map<string, { ids: string[]; patch: StudentPatch }>();
        Object.entries(backup.students).forEach(([studentId, data]: [string, any]) => {
          const patch: StudentPatch = { guruHalaqah: data.guruHalaqah || '', namaHalaqah: data.namaHalaqah || '' };
          const key = `${patch.guruHalaqah}\u0000${patch.namaHalaqah}`;
          const group = groups.get(key);
          if (group) group.ids.push(studentId);
          else groups.set(key, { ids: [studentId], patch });
        });
        for (const { ids, patch } of groups.values()) {
          await patchStudentsInChunks(ids, patch);
        }
        if (groups.size > 0) invalidateStudentCache();
      }

      if (backup.sessions) {
        const restoredIds = new Map<string, string>();
        for (const [sessionId, data] of Object.entries(backup.sessions) as [string, any][]) {
          await sesiUjianApi.update(sessionId, { santri_id: data.santri_id || '' });
          restoredIds.set(sessionId, data.santri_id || '');
        }
        setSesiUjianList(prev => prev.map(item =>
          restoredIds.has(item.id) ? { ...item, santri_id: restoredIds.get(item.id) as string } : item
        ));
      }

      toast({
        title: '✅ Restore Berhasil',
        description: 'Data telah dikembalikan dari backup.',
        variant: 'default'
      });
    } catch (error) {
      console.error('Restore error:', error);
      toast({
        title: '❌ Restore Gagal',
        description: 'Terjadi kesalahan saat restore data.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: STANDARISASI 1 FIELD LEMBAGA ──────────────────────────────────
  const studentsNeedingLembagaMigration = useMemo(() => {
    return students.filter(s => {
      // D1 hanya mengenal kolom "tingkat" (canonical). Perlu migrasi jika tingkat kosong atau belum canonical.
      return !s.lembaga || s.lembaga !== s.tingkat || Boolean(s.institution);
    });
  }, [students]);

  const handleMigrateAllToSingleLembaga = async () => {
    setProcessing(true);
    const lembagaFilter = selectedLembagaMigrasi; // 'ALL' | 'MTA' | 'SDITA' | 'SMPITA' | 'SMAITA'
    try {
      toast({
        title: '📦 Menyiapkan Migrasi Database...',
        description: lembagaFilter === 'ALL'
          ? 'Menstandarisasi seluruh santri ke 1 field lembaga...'
          : `Menstandarisasi santri lembaga ${lembagaFilter}...`,
      });

      // Helper to resolve canonical lembaga
      const resolveCanonical = (lembaga?: string, tingkat?: string, institution?: string, kelas?: string): string => {
        let canonical = formatInstitution(lembaga || tingkat || institution || '');
        if (!canonical && kelas) {
          const num = parseInt(String(kelas).replace(/\D/g, ''));
          if (num >= 1 && num <= 6) canonical = 'SDITA';
          else if (num >= 7 && num <= 9) canonical = 'SMPITA';
          else if (num >= 10 && num <= 12) canonical = 'SMAITA';
          else if (/mta|tahf/i.test(String(kelas))) canonical = 'MTA';
        }
        if (!canonical) canonical = 'SMPITA';
        return canonical;
      };

      // 1. Standarisasi field lembaga santri → kolom "tingkat" di Cloudflare D1
      const tingkatGroups = new Map<string, string[]>();
      let d1Count = 0;

      students.forEach(s => {
        const canonical = resolveCanonical(s.lembaga, s.tingkat, s.institution, s.kelas);
        // Filter per lembaga
        if (lembagaFilter !== 'ALL' && canonical !== lembagaFilter) return;
        // Sudah canonical di D1, tidak perlu ditulis ulang
        if (s.tingkat === canonical) return;

        const group = tingkatGroups.get(canonical);
        if (group) group.push(s.id);
        else tingkatGroups.set(canonical, [s.id]);
        d1Count++;
      });

      for (const [canonical, ids] of tingkatGroups) {
        await patchStudentsInChunks(ids, { tingkat: canonical });
      }
      if (d1Count > 0) invalidateStudentCache();


      // 3. Standarisasi kolom lembaga pada riwayat absensi — tabel D1 `absensi_santri`
      //    lewat API bertipe (attendanceApi), bukan Firestore/RTDB lagi.
      let absensiCount = 0;
      try {
        const PAGE = 500;
        for (let page = 0; page < 40; page++) {
          const rows = await attendanceApi.list({ limit: PAGE, offset: page * PAGE });
          if (!rows || rows.length === 0) break;
          for (const row of rows as any[]) {
            const canonical = resolveCanonical(row.lembaga, row.tingkat, undefined, row.kelas);
            if (lembagaFilter !== 'ALL' && canonical !== lembagaFilter) continue;
            if ((row.lembaga || '') === canonical) continue;
            await attendanceApi.update(String(row.id), { lembaga: canonical });
            absensiCount++;
          }
          if (rows.length < PAGE) break;
        }
      } catch (absErr) {
        console.warn('Absensi migration note:', absErr);
      }

      // 4. Standarisasi kolom lembaga pada pelanggaran — tabel D1 `pelanggaran`
      //    lewat API bertipe (pelanggaranApi).
      let pelanggaranCount = 0;
      try {
        const PAGE = 500;
        for (let page = 0; page < 40; page++) {
          const rows = await pelanggaranApi.list({ limit: PAGE, offset: page * PAGE, include_deleted: true });
          if (!rows || rows.length === 0) break;
          for (const row of rows as any[]) {
            const canonical = resolveCanonical(row.lembaga, row.tingkat, undefined, row.kelas);
            if (lembagaFilter !== 'ALL' && canonical !== lembagaFilter) continue;
            if ((row.lembaga || '') === canonical) continue;
            await pelanggaranApi.update(String(row.id), { lembaga: canonical });
            pelanggaranCount++;
          }
          if (rows.length < PAGE) break;
        }
      } catch (pelErr) {
        console.warn('Pelanggaran migration note:', pelErr);
      }

      // 5 & 6. Node `absensi` / `pelanggaran` di Realtime Database tidak lagi dibaca
      //     atau ditulis aplikasi (sumber kebenaran: tabel D1 di atas), jadi tidak ada
      //     penyalinan/pengosongan node Firebase pada langkah ini.
      const d1CountAll = d1Count + absensiCount + pelanggaranCount;

      // Log ke cleanup_logs
      const logRef = push(ref(null, 'cleanup_logs'));
      await set(logRef, {
        timestamp: new Date().toISOString(),
        type: lembagaFilter === 'ALL' ? 'lembaga_standardization_cleanup' : `lembaga_standardization_${lembagaFilter}`,
        affectedCount: d1Count,
        lembagaFilter,
        performedBy: 'Admin',
        status: 'completed'
      });

      toast({
        title: '🎉 Migrasi Berhasil Selesai!',
        description: lembagaFilter === 'ALL'
          ? `Seluruh ${d1Count} data santri di Cloudflare D1 telah distandarisasi ke field "tingkat"!`
          : `${d1Count} data santri lembaga ${lembagaFilter} berhasil dimigrasi!`,
        variant: 'default',
        duration: 8000
      });

      setShowLembagaConfirmDialog(false);
    } catch (error: any) {
      console.error('Migration error:', error);
      toast({
        title: '❌ Gagal Migrasi',
        description: error.message || 'Terjadi kesalahan saat migrasi.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: STANDARISASI NODE ABSENSI & PELANGGARAN DI RTDB ──────────────
  const handleCleanRtdbAbsensiAndPelanggaran = async () => {
    setProcessing(true);
    try {
      toast({
        title: '🧹 Memproses Pembersihan RTDB...',
        description: 'Menstandarisasikan node absensi & pelanggaran di Realtime Database...',
      });

      let updatedCount = 0;
      const rtdbUpdates: Record<string, any> = {};

      // 1. Scan RTDB absensi
      const absSnap = await get(ref(null, 'absensi'));
      if (absSnap.exists()) {
        const absData = absSnap.val();
        if (absData && typeof absData === 'object') {
          Object.entries(absData).forEach(([key, val]: [string, any]) => {
            if (!val || typeof val !== 'object') return;
            let canonical = formatInstitution(val.lembaga || val.tingkat || val.institution || '');
            if (!canonical && val.kelas) {
              const num = parseInt(String(val.kelas).replace(/\D/g, ''));
              if (num >= 1 && num <= 6) canonical = 'SDITA';
              else if (num >= 7 && num <= 9) canonical = 'SMPITA';
              else if (num >= 10 && num <= 12) canonical = 'SMAITA';
              else if (/mta|tahf/i.test(String(val.kelas))) canonical = 'MTA';
            }
            if (!canonical) canonical = 'SMPITA';

            rtdbUpdates[`absensi/${key}/lembaga`] = canonical;
            rtdbUpdates[`absensi/${key}/tingkat`] = null;
            rtdbUpdates[`absensi/${key}/institution`] = null;
            updatedCount++;
          });
        }
      }

      // 2. Scan RTDB pelanggaran
      const pelSnap = await get(ref(null, 'pelanggaran'));
      if (pelSnap.exists()) {
        const pelData = pelSnap.val();
        if (pelData && typeof pelData === 'object') {
          Object.entries(pelData).forEach(([key, val]: [string, any]) => {
            if (!val || typeof val !== 'object') return;
            let canonical = formatInstitution(val.lembaga || val.tingkat || val.institution || '');
            if (!canonical && val.kelas) {
              const num = parseInt(String(val.kelas).replace(/\D/g, ''));
              if (num >= 1 && num <= 6) canonical = 'SDITA';
              else if (num >= 7 && num <= 9) canonical = 'SMPITA';
              else if (num >= 10 && num <= 12) canonical = 'SMAITA';
              else if (/mta|tahf/i.test(String(val.kelas))) canonical = 'MTA';
            }
            if (!canonical) canonical = 'SMPITA';

            rtdbUpdates[`pelanggaran/${key}/lembaga`] = canonical;
            rtdbUpdates[`pelanggaran/${key}/tingkat`] = null;
            rtdbUpdates[`pelanggaran/${key}/institution`] = null;
            updatedCount++;
          });
        }
      }

      // Commit to RTDB in chunks
      const entries = Object.entries(rtdbUpdates);
      const CHUNK_SIZE = 400;
      for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
        const chunk = Object.fromEntries(entries.slice(i, i + CHUNK_SIZE));
        await update(ref(null), chunk);
      }

      toast({
        title: '✅ Berhasil Diperbarui!',
        description: `Berhasil mengubah ${updatedCount} data di node absensi & pelanggaran RTDB menjadi field "lembaga"!`,
        duration: 8000
      });
    } catch (err: any) {
      console.error('Clean RTDB error:', err);
      toast({
        title: '❌ Gagal Memproses RTDB',
        description: err.message || 'Terjadi kesalahan.',
        variant: 'destructive'
      });
    } finally {
      setProcessing(false);
    }
  };

  // ─── ACTIONS: BACKUP FULL RTDB KE FILE JSON ─────────────────────────────────
  const handleDownloadFullRtdbBackup = async () => {
    setProcessing(true);
    try {
      toast({
        title: '📦 Mengunduh Backup Database...',
        description: 'Mengambil salinan seluruh data Realtime Database...',
      });
      const rootSnap = await get(ref(null));
      if (!rootSnap.exists()) throw new Error('Database kosong.');
      
      const fullData = rootSnap.val();
      const jsonString = JSON.stringify(fullData, null, 2);
      const blob = new Blob([jsonString], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `backup_full_rtdb_icentre_${format(new Date(), 'yyyy-MM-dd_HHmmss')}.json`;
      a.click();
      URL.revokeObjectURL(url);

      toast({
        title: '✅ Backup Berhasil Diunduh!',
        description: 'File JSON cadangan database telah tersimpan aman di komputer Anda.',
      });
    } catch (err: any) {
      toast({
        title: '❌ Gagal Mengunduh Backup',
        description: err.message,
        variant: 'destructive',
      });
    } finally {
      setProcessing(false);
    }
  };

  const { role, roles, position, positions, currentUser } = useAuth();

  const isSuperAdmin = useMemo(() => {
    const r = (role || '').toLowerCase();
    const pos = (position || '').toLowerCase();
    const allRoles = (roles || []).map(x => String(x).toLowerCase());
    const allPositions = (positions || []).map(x => String(x).toLowerCase());

    const isEmailOwner = (currentUser?.email || '').toLowerCase() === 'ponpesic.attauhid@gmail.com';

    return (
      isEmailOwner ||
      r === 'super_admin' ||
      r === 'superadmin' ||
      pos.includes('super admin') ||
      pos === 'super_admin' ||
      pos === 'superadmin' ||
      allRoles.includes('super_admin') ||
      allRoles.includes('superadmin') ||
      allPositions.some(p => p.includes('super admin') || p === 'super_admin' || p === 'superadmin')
    );
  }, [role, roles, position, positions, currentUser]);

  if (!isSuperAdmin) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 text-center px-4">
        <div className="p-4 bg-rose-50 dark:bg-rose-950/30 rounded-full border border-rose-200 dark:border-rose-800 shadow-sm">
          <Lock className="w-12 h-12 text-rose-700 dark:text-rose-400" />
        </div>
        <h2 className="text-2xl font-black text-slate-800 dark:text-slate-100">Akses Terbatas: Khusus Super Admin</h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md">
          Halaman Pusat Audit & Pembersihan Data berisi fungsi tingkat tinggi yang hanya dapat diakses oleh pemegang hak akses <strong>Super Admin</strong>.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
        <p className="text-muted-foreground font-medium animate-pulse">Memuat & memindai integritas data...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-20 max-w-7xl mx-auto px-2 sm:px-4">
      {/* Header */}
      <div className="bg-gradient-to-br from-blue-600 via-indigo-700 to-purple-800 p-8 rounded-[2.5rem] text-white shadow-xl relative overflow-hidden">
        <div className="absolute top-0 right-0 -mt-10 -mr-10 w-72 h-72 bg-white/10 rounded-full blur-3xl" />
        <div className="relative z-10 space-y-4">
          <div className="flex items-center gap-4">
            <div className="p-3.5 bg-white/20 rounded-2xl backdrop-blur-md border border-white/20 shadow-inner">
              <ShieldCheck className="w-9 h-9 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-3xl font-black tracking-tight">Pusat Audit & Pembersihan Data</h1>
                <Badge className="bg-amber-400 text-slate-950 font-black border-none px-2.5 py-0.5 text-xs">
                  Admin Tools
                </Badge>
              </div>
              <p className="text-blue-100/90 font-medium text-sm mt-1">
                Audit integritas relasi sesi ujian, verifikasi profil santri, dan pembersihan data guru halaqah
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs Navigation */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
        <TabsList className="w-full">
          <TabsTrigger 
            value="lembaga" 
            
          >
            <Building2 className="w-4 h-4" />
            <span>Standarisasi Lembaga</span>
            {studentsNeedingLembagaMigration.length > 0 && (
              <Badge className="bg-amber-500 text-white font-black text-[10px] px-1.5 py-0.2 rounded-full">
                {studentsNeedingLembagaMigration.length}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger 
            value="audit-ujian" 
            
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Audit Ujian</span>
            {auditStats.mismatch + auditStats.orphaned > 0 && (
              <Badge className="bg-rose-500 text-white font-black text-[10px] px-1.5 py-0.2 rounded-full">
                {auditStats.mismatch + auditStats.orphaned}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger 
            value="scan" 
            
          >
            <Eye className="w-4 h-4" />
            <span>Musyrif Scan</span>
            {problematicStudents.length > 0 && (
              <Badge className="bg-amber-500 text-white font-black text-[10px] px-1.5 py-0.2 rounded-full">
                {problematicStudents.length}
              </Badge>
            )}
          </TabsTrigger>

          <TabsTrigger 
            value="logs" 
            
          >
            <History className="w-4 h-4" />
            <span>Riwayat ({cleanupLogs.length})</span>
          </TabsTrigger>

          <TabsTrigger 
            value="backups" 
            
          >
            <Undo2 className="w-4 h-4" />
            <span>Backup ({backups.length})</span>
          </TabsTrigger>
        </TabsList>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* TAB 0: STANDARISASI 1 FIELD LEMBAGA                                   */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="lembaga" className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card className="rounded-[2rem] border-none shadow-md bg-white dark:bg-card overflow-hidden p-5">
              <p className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest mb-1">Total Santri di Database</p>
              <p className="text-3xl font-black text-slate-800 dark:text-slate-100">{students.length}</p>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">Santri aktif & arsip terdaftar</p>
            </Card>

            <Card className="rounded-[2rem] border-none shadow-md bg-amber-50/80 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-800 overflow-hidden p-5">
              <p className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest mb-1">Perlu Standarisasi</p>
              <p className="text-3xl font-black text-amber-700 dark:text-amber-400">{studentsNeedingLembagaMigration.length}</p>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mt-1">Masih ada field institution / tingkat</p>
            </Card>

            <Card className="rounded-[2rem] border-none shadow-md bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 overflow-hidden p-5">
              <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-1">Sudah Bersih (1 Field)</p>
              <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400">{students.length - studentsNeedingLembagaMigration.length}</p>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">Hanya memiliki field lembaga murni</p>
            </Card>
          </div>

          {/* Action Card */}
          <Card className="rounded-[2.5rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden p-6 sm:p-8 space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b pb-6">
              <div className="space-y-1">
                <h2 className="text-xl font-black text-slate-900 dark:text-slate-50 flex items-center gap-2">
                  <Building2 className="w-6 h-6 text-indigo-700 dark:text-indigo-400" />
                  Standarisasi Database ke 1 Field Lembaga Murni
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Menyederhanakan database dengan menyatukan <code>institution</code> & <code>tingkat</code> menjadi 1 field tunggal <code>lembaga</code> (MTA, SDITA, SMPITA, SMAITA) di Firestore & RTDB.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <Button
                  onClick={handleDownloadFullRtdbBackup}
                  disabled={processing}
                  variant="outline"
                  className="rounded-2xl h-12 font-bold px-5 border-slate-200 dark:border-border text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50"
                >
                  <Download className="w-4 h-4 mr-2 text-indigo-700 dark:text-indigo-400" />
                  Download Backup JSON
                </Button>

                <Button
                  onClick={handleCleanRtdbAbsensiAndPelanggaran}
                  disabled={processing}
                  variant="outline"
                  className="rounded-2xl h-12 font-bold px-5 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-100 bg-amber-50/70 dark:bg-amber-950/30 hover:bg-amber-100/70 dark:hover:bg-amber-900/40"
                >
                  <RefreshCw className="w-4 h-4 mr-2 text-amber-700 dark:text-amber-300" />
                  Standarisasi RTDB (Absensi & Pelanggaran)
                </Button>

                <Button
                  onClick={() => setShowLembagaConfirmDialog(true)}
                  disabled={processing || students.length === 0}
                  className="rounded-2xl h-12 font-black px-6 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/20"
                >
                  <Sparkles className="w-4 h-4 mr-2" />
                  Mulai Migrasi ke 1 Field Lembaga
                </Button>
              </div>
            </div>

            {/* Panel Sinkronisasi Santri ke Mootabaah */}
            {/* Preview Table */}
            <div className="space-y-3">
              <h3 className="font-bold text-sm text-slate-800 dark:text-slate-100">Pratinjau Data Santri ({students.length} Data)</h3>
              <div className="rounded-2xl border border-slate-200 dark:border-border overflow-hidden">
                <div className="max-h-96 overflow-y-auto">
                  <table className="w-full text-left text-xs border-collapse">
                    <thead className="bg-slate-50 dark:bg-muted/50 border-b border-slate-200 dark:border-border sticky top-0 font-bold text-slate-700 dark:text-slate-200">
                      <tr>
                        <th className="p-3 w-12 text-center">No</th>
                        <th className="p-3">Nama Santri</th>
                        <th className="p-3">Kelas</th>
                        <th className="p-3">Data Lama (Tingkat / Inst)</th>
                        <th className="p-3">Hasil Standarisasi (Lembaga)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-border font-medium">
                      {students.slice(0, 50).map((s, idx) => {
                        let canonical = formatInstitution(s.lembaga || s.tingkat || s.institution || '');
                        if (!canonical && s.kelas) {
                          const num = parseInt(s.kelas.replace(/\D/g, ''));
                          if (num >= 1 && num <= 6) canonical = 'SDITA';
                          else if (num >= 7 && num <= 9) canonical = 'SMPITA';
                          else if (num >= 10 && num <= 12) canonical = 'SMAITA';
                          else if (/mta|tahf/i.test(s.kelas)) canonical = 'MTA';
                        }
                        if (!canonical) canonical = 'SMPITA';

                        return (
                          <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-muted/50">
                            <td className="p-3 text-center text-slate-600 dark:text-slate-300">{idx + 1}</td>
                            <td className="p-3 font-bold text-slate-900 dark:text-slate-50">{s.nama}</td>
                            <td className="p-3 text-slate-600 dark:text-slate-300">{s.kelas || '—'}</td>
                            <td className="p-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                              {s.tingkat || s.institution ? `${s.tingkat || '—'} / ${s.institution || '—'}` : '(Sudah Bersih)'}
                            </td>
                            <td className="p-3">
                              <Badge className="bg-indigo-100 dark:bg-indigo-950/40 text-indigo-800 dark:text-indigo-200 border-none font-bold text-[11px]">
                                {canonical}
                              </Badge>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                {students.length > 50 && (
                  <div className="p-2 text-center text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-muted/50 border-t">
                    Menampilkan 50 dari {students.length} santri...
                  </div>
                )}
              </div>
            </div>
          </Card>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* TAB 1: AUDIT INTEGRITAS DATA UJIAN                                    */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="audit-ujian" className="space-y-6">
          {/* Summary KPIs */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="rounded-[2rem] border-none shadow-md bg-white dark:bg-card overflow-hidden p-5">
              <p className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest mb-1">Total Sesi Ujian</p>
              <p className="text-3xl font-black text-slate-800 dark:text-slate-100">{auditStats.total}</p>
              <p className="text-xs font-semibold text-slate-600 dark:text-slate-300 mt-1">Riwayat ujian di sistem</p>
            </Card>

            <Card className="rounded-[2rem] border-none shadow-md bg-rose-50/80 dark:bg-rose-950/30 border border-rose-100 dark:border-rose-800 overflow-hidden p-5">
              <p className="text-[10px] font-black text-rose-500 dark:text-rose-400 uppercase tracking-widest mb-1">ID Tertukar (Mismatch)</p>
              <p className="text-3xl font-black text-rose-700 dark:text-rose-400">{auditStats.mismatch}</p>
              <p className="text-xs font-semibold text-rose-500 dark:text-rose-400 mt-1">Nama sesi ≠ Pemilik ID</p>
            </Card>

            <Card className="rounded-[2rem] border-none shadow-md bg-amber-50/80 dark:bg-amber-950/30 border border-amber-100 dark:border-amber-800 overflow-hidden p-5">
              <p className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest mb-1">ID Tidak Ditemukan</p>
              <p className="text-3xl font-black text-amber-700 dark:text-amber-400">{auditStats.orphaned}</p>
              <p className="text-xs font-semibold text-amber-700 dark:text-amber-400 mt-1">Profil santri sudah terhapus</p>
            </Card>

            <Card className="rounded-[2rem] border-none shadow-md bg-emerald-50/80 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 overflow-hidden p-5">
              <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-1">Sinkron & Valid</p>
              <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400">{auditStats.clean}</p>
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 mt-1">Profil & guru sesuai</p>
            </Card>
          </div>

          {/* Action Bar / Alert */}
          {auditStats.autoFixable > 0 ? (
            <div className="bg-gradient-to-r from-purple-500 to-indigo-600 text-white p-6 rounded-[2rem] shadow-lg flex flex-col md:flex-row items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-6 h-6 text-yellow-300 animate-pulse" />
                  <h3 className="text-lg font-black tracking-tight">
                    Ditemukan {auditStats.autoFixable} Sesi Ujian yang Bisa Diperbaiki Otomatis!
                  </h3>
                </div>
                <p className="text-xs text-purple-100 max-w-2xl leading-relaxed">
                  Sistem menemukan profil santri yang tepat berdasarkan kesamaan nama untuk sesi yang ID-nya terputus/tertukar. Anda dapat memperbaikinya sekaligus dalam 1 klik dengan aman.
                </p>
              </div>
              <Button
                onClick={() => setShowAuditConfirmDialog(true)}
                disabled={processing}
                className="h-12 px-6 rounded-xl bg-white text-purple-700 hover:bg-purple-50 font-black shadow-md shrink-0"
              >
                <Link2 className="w-4 h-4 mr-2" />
                Perbaiki {auditStats.autoFixable} Sesi Sekarang
              </Button>
            </div>
          ) : auditStats.mismatch + auditStats.orphaned === 0 ? (
            <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100 p-5 rounded-[2rem] flex items-center gap-3">
              <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
              <div>
                <p className="font-black text-sm">🎉 Semua Riwayat Sesi Ujian 100% Sinkron!</p>
                <p className="text-xs text-emerald-700 dark:text-emerald-300">
                  Seluruh ID sesi ujian terhubung tepat ke data santri aktif masing-masing. Guru Halaqah pada sertifikat dijamin akurat.
                </p>
              </div>
            </div>
          ) : null}

          {/* Audit Filter & Search Table */}
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
            <CardHeader className="pb-4">
              <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
                <div>
                  <CardTitle className="text-xl font-black">Daftar Audit Sesi Ujian</CardTitle>
                  <CardDescription className="font-medium">
                    Pemeriksaan kesesuaian antara <code className="bg-slate-100 dark:bg-muted px-1 py-0.5 rounded text-slate-800 dark:text-slate-100">santri_name</code> di sesi ujian dengan profil <code className="bg-slate-100 dark:bg-muted px-1 py-0.5 rounded text-slate-800 dark:text-slate-100">students</code>
                  </CardDescription>
                </div>
                <div className="flex items-center gap-2 w-full md:w-auto">
                  <Button
                    onClick={handleExportAuditCSV}
                    variant="outline"
                    className="rounded-xl font-bold h-10 gap-2 border-slate-200 dark:border-border"
                  >
                    <Download className="w-4 h-4" />
                    Export CSV
                  </Button>
                </div>
              </div>

              {/* Filter Controls */}
              <div className="flex flex-col sm:flex-row items-center gap-3 pt-4 border-t border-slate-100 dark:border-border">
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-600 dark:text-slate-300" />
                  <Input
                    placeholder="Cari nama santri / ID sesi..."
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    className="pl-9 h-10 rounded-xl bg-slate-50 dark:bg-muted/50 border-slate-200 dark:border-border text-xs font-bold"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-1.5 w-full sm:w-auto">
                  <Button
                    size="sm"
                    variant={auditFilter === 'all' ? 'default' : 'ghost'}
                    onClick={() => setAuditFilter('all')}
                    className={`rounded-lg text-xs font-bold h-8 ${auditFilter === 'all' ? 'bg-primary text-primary-foreground' : 'text-slate-600 dark:text-slate-300'}`}
                  >
                    Semua ({auditedSessions.length})
                  </Button>
                  <Button
                    size="sm"
                    variant={auditFilter === 'mismatch' ? 'default' : 'ghost'}
                    onClick={() => setAuditFilter('mismatch')}
                    className={`rounded-lg text-xs font-bold h-8 ${auditFilter === 'mismatch' ? 'bg-rose-600 text-white' : 'text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40'}`}
                  >
                    ID Tertukar ({auditStats.mismatch})
                  </Button>
                  <Button
                    size="sm"
                    variant={auditFilter === 'orphaned' ? 'default' : 'ghost'}
                    onClick={() => setAuditFilter('orphaned')}
                    className={`rounded-lg text-xs font-bold h-8 ${auditFilter === 'orphaned' ? 'bg-amber-600 text-white' : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-950/40'}`}
                  >
                    ID Hilang ({auditStats.orphaned})
                  </Button>
                  <Button
                    size="sm"
                    variant={auditFilter === 'noguru' ? 'default' : 'ghost'}
                    onClick={() => setAuditFilter('noguru')}
                    className={`rounded-lg text-xs font-bold h-8 ${auditFilter === 'noguru' ? 'bg-orange-600 text-white' : 'text-orange-700 dark:text-orange-400 hover:bg-orange-50 dark:hover:bg-orange-950/40'}`}
                  >
                    Guru Kosong ({auditStats.noguru})
                  </Button>
                  <Button
                    size="sm"
                    variant={auditFilter === 'clean' ? 'default' : 'ghost'}
                    onClick={() => setAuditFilter('clean')}
                    className={`rounded-lg text-xs font-bold h-8 ${auditFilter === 'clean' ? 'bg-emerald-600 text-white' : 'text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'}`}
                  >
                    Valid ({auditStats.clean})
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent>
              {filteredAuditedSessions.length === 0 ? (
                <div className="text-center py-12">
                  <CheckCircle2 className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                  <p className="text-slate-600 dark:text-slate-300 font-bold">Tidak ada sesi ujian yang cocok dengan kriteria filter</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredAuditedSessions.map(session => (
                    <div 
                      key={session.id}
                      className={`p-4 rounded-2xl border transition-all ${
                        session.issueType === 'mismatch'
                          ? 'bg-rose-50/40 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800'
                          : session.issueType === 'orphaned'
                          ? 'bg-amber-50/40 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800'
                          : session.issueType === 'noguru'
                          ? 'bg-orange-50/40 dark:bg-orange-950/30 border-orange-200 dark:border-orange-800'
                          : 'bg-slate-50 dark:bg-muted/50 border-slate-100 dark:border-border'
                      }`}
                    >
                      <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4">
                        {/* Info Sesi Ujian */}
                        <div className="space-y-1.5 flex-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-black text-slate-900 dark:text-slate-50 text-base">
                              {session.santri_name}
                            </span>
                            <Badge variant="outline" className="text-[10px] font-black border-slate-300 dark:border-border">
                              Juz {session.juz || '-'} ({session.tipe_ujian || 'Ujian'})
                            </Badge>
                            {session.issueType === 'mismatch' && (
                              <Badge className="bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-none font-black text-[10px]">
                                🔴 ID Tertukar
                              </Badge>
                            )}
                            {session.issueType === 'orphaned' && (
                              <Badge className="bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border-none font-black text-[10px]">
                                🟠 ID Hilang
                              </Badge>
                            )}
                            {session.issueType === 'noguru' && (
                              <Badge className="bg-orange-100 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-none font-black text-[10px]">
                                🟡 Guru Kosong / Musyrif
                              </Badge>
                            )}
                            {session.issueType === 'clean' && (
                              <Badge className="bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-none font-black text-[10px]">
                                🟢 Sinkron
                              </Badge>
                            )}
                          </div>

                          {/* Relasi ID Saat Ini vs Target */}
                          <div className="text-xs text-slate-600 dark:text-slate-300 flex flex-wrap items-center gap-2 font-medium">
                            <span className="text-slate-600 dark:text-slate-300">ID Sesi: {session.id}</span>
                            <span>•</span>
                            <span>ID Terhubung: <code className="bg-slate-200 dark:bg-muted/70 px-1 py-0.5 rounded text-[11px] font-mono">{session.santri_id || 'KOSONG'}</code></span>
                            {session.currentStudent && (
                              <span className="text-slate-600 dark:text-slate-300">
                                (Pemilik ID: <strong className="text-slate-800 dark:text-slate-100">{session.currentStudent.nama}</strong> | Guru: {session.currentStudent.guruHalaqah || 'KOSONG'})
                              </span>
                            )}
                          </div>

                          {/* Keterangan Masalah */}
                          {session.issueType !== 'clean' && (
                            <p className="text-xs font-semibold text-rose-700 dark:text-rose-300 flex items-center gap-1.5 mt-1">
                              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                              {session.issueDescription}
                            </p>
                          )}
                        </div>

                        {/* Rekomendasi & Tombol Aksi */}
                        <div className="flex items-center gap-3 shrink-0 w-full lg:w-auto justify-end border-t lg:border-t-0 pt-2 lg:pt-0">
                          {session.candidateStudent && session.candidateStudent.id !== session.santri_id ? (
                            <div className="flex items-center gap-2">
                              <div className="text-right hidden sm:block">
                                <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 uppercase">Hubungkan Ke</p>
                                <p className="text-xs font-black text-purple-700 dark:text-purple-300">{session.candidateStudent.nama}</p>
                                <p className="text-[10px] text-slate-600 dark:text-slate-300">Guru: {session.candidateStudent.guruHalaqah || 'Belum diisi'}</p>
                              </div>
                              <Button
                                size="sm"
                                onClick={() => handleFixSingleSession(session.id, session.candidateStudent!.id)}
                                disabled={processing}
                                className="h-9 px-3.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white font-bold text-xs gap-1.5 shadow-sm"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                Hubungkan ID Ini
                              </Button>
                            </div>
                          ) : session.issueType === 'clean' ? (
                            <div className="flex items-center gap-1 text-emerald-700 dark:text-emerald-400 text-xs font-bold">
                              <Check className="w-4 h-4" />
                              <span>Guru: {session.currentStudent?.guruHalaqah || '-'}</span>
                            </div>
                          ) : (
                            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 italic">
                              Tidak ada kandidat otomatis
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* TAB 2: SCAN GURU HALAQAH MUSYRIF                                     */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="scan" className="space-y-6">
          {/* Summary Card */}
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-black">Ringkasan Pemindaian Musyrif</CardTitle>
              <CardDescription className="font-medium">
                Sistem mendeteksi data santri yang memiliki nama Musyrif di field Guru Halaqah
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-50 dark:bg-muted/50 p-5 rounded-2xl border border-slate-100 dark:border-border">
                  <p className="text-[10px] font-black text-slate-600 dark:text-slate-300 uppercase tracking-widest mb-1">Total Santri</p>
                  <p className="text-3xl font-black text-slate-800 dark:text-slate-100">{students.length}</p>
                </div>
                <div className="bg-amber-50 dark:bg-amber-950/30 p-5 rounded-2xl border border-amber-200 dark:border-amber-800">
                  <p className="text-[10px] font-black text-amber-700 dark:text-amber-400 uppercase tracking-widest mb-1">Data Musyrif di Guru Halaqah</p>
                  <p className="text-3xl font-black text-amber-700 dark:text-amber-400">{problematicStudents.length}</p>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-950/30 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800">
                  <p className="text-[10px] font-black text-emerald-700 dark:text-emerald-400 uppercase tracking-widest mb-1">Data Bersih</p>
                  <p className="text-3xl font-black text-emerald-700 dark:text-emerald-400">{students.length - problematicStudents.length}</p>
                </div>
              </div>

              {problematicStudents.length > 0 && (
                <div className="bg-amber-50 dark:bg-amber-950/30 p-5 rounded-2xl border border-amber-200 dark:border-amber-800 flex gap-3">
                  <AlertTriangle className="w-6 h-6 text-amber-700 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-2">
                    <p className="text-sm font-black text-amber-900 dark:text-amber-100">
                      Ditemukan {problematicStudents.length} santri dengan Guru Halaqah nama Musyrif
                    </p>
                    <p className="text-xs font-medium text-amber-700 dark:text-amber-300 leading-relaxed">
                      Data ini dapat dibersihkan agar field Guru Halaqah siap diisi dengan Ustadz halaqah yang sebenarnya. Backup otomatis dibuat sebelum pembersihan.
                    </p>
                  </div>
                </div>
              )}

              {problematicStudents.length === 0 && (
                <div className="bg-emerald-50 dark:bg-emerald-950/30 p-5 rounded-2xl border border-emerald-200 dark:border-emerald-800 flex gap-3">
                  <CheckCircle2 className="w-6 h-6 text-emerald-700 dark:text-emerald-400 shrink-0" />
                  <div>
                    <p className="text-sm font-black text-emerald-900 dark:text-emerald-100">
                      ✨ Data Profil Santri Bersih!
                    </p>
                    <p className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      Tidak ada santri dengan nama Musyrif di field Guru Halaqah.
                    </p>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Problematic Data Details */}
          {problematicStudents.length > 0 && (
            <>
              <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
                <CardHeader className="pb-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle className="text-xl font-black">Detail Data Bermasalah</CardTitle>
                      <CardDescription className="font-medium">
                        Daftar santri yang akan dibersihkan, dikelompokkan berdasarkan nama Musyrif
                      </CardDescription>
                    </div>
                    <Button
                      onClick={() => exportToCSV(problematicStudents, 'data_cleanup_report')}
                      variant="outline"
                      className="rounded-xl font-bold h-10 gap-2"
                    >
                      <Download className="w-4 h-4" />
                      Export CSV
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-6">
                  {Object.entries(groupedByMusyrif).map(([musyrifName, studentsList]) => (
                    <div key={musyrifName} className="space-y-3">
                      <div className="flex items-center gap-3">
                        <Badge className="bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40 border-none px-3 py-1 font-black">
                          Musyrif: {musyrifName}
                        </Badge>
                        <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {studentsList.length} santri
                        </span>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {studentsList.map(student => (
                          <div 
                            key={student.id} 
                            className="bg-slate-50 dark:bg-muted/50 p-4 rounded-2xl border border-slate-100 dark:border-border hover:border-rose-200 hover:bg-rose-50/30 dark:hover:bg-rose-950/40 transition-all"
                          >
                            <div className="flex items-start gap-3">
                              <div className="w-10 h-10 bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-400 rounded-xl flex items-center justify-center font-black text-sm shrink-0">
                                {student.nama?.charAt(0)}
                              </div>
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-black text-slate-900 dark:text-slate-50 truncate">{student.nama}</p>
                                <div className="flex flex-wrap gap-1 mt-1">
                                  <Badge variant="outline" className="text-[9px] font-bold border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 rounded-md">
                                    {student.kelas || '-'}
                                  </Badge>
                                  <Badge variant="outline" className="text-[9px] font-bold border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 rounded-md">
                                    {student.tingkat || '-'}
                                  </Badge>
                                </div>
                                {student.dormitory && (
                                  <p className="text-[10px] font-bold text-slate-600 dark:text-slate-300 mt-1 uppercase tracking-wider">
                                    Asrama: {student.dormitory}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </CardContent>
              </Card>

              {/* Action Buttons */}
              <div className="flex flex-col sm:flex-row justify-center gap-3">
                <Button
                  onClick={() => {
                    setIsDryRun(true);
                    setShowConfirmDialog(true);
                  }}
                  variant="outline"
                  disabled={processing}
                  className="h-14 px-8 rounded-2xl border-blue-200 dark:border-blue-800 bg-blue-50 dark:bg-blue-950/30 hover:bg-blue-100 dark:hover:bg-blue-900/40 font-black text-base"
                >
                  <Eye className="w-5 h-5 mr-2" />
                  Preview (Dry Run)
                </Button>
                <Button
                  onClick={() => {
                    setIsDryRun(false);
                    setShowConfirmDialog(true);
                  }}
                  disabled={processing}
                  className="h-14 px-8 rounded-2xl bg-gradient-to-r from-rose-600 to-pink-600 hover:from-rose-700 hover:to-pink-700 font-black text-base shadow-xl shadow-rose-200"
                >
                  {processing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin mr-2" />
                      Memproses...
                    </>
                  ) : (
                    <>
                      <Trash2 className="w-5 h-5 mr-2" />
                      Bersihkan {problematicStudents.length} Data
                    </>
                  )}
                </Button>
              </div>
            </>
          )}

          {/* Musyrif List Reference */}
          <Card className="rounded-[2rem] border-none shadow-xl bg-gradient-to-br from-slate-50 to-slate-100 overflow-hidden">
            <CardHeader className="pb-4">
              <CardTitle className="text-xl font-black">Daftar Musyrif Asrama</CardTitle>
              <CardDescription className="font-medium">
                Nama-nama berikut tidak boleh ada di field Guru Halaqah
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {MUSYRIF_NAMES.map(name => (
                  <Badge 
                    key={name} 
                    className="bg-white dark:bg-card border-slate-200 dark:border-border text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-muted font-bold px-3 py-1.5"
                    variant="outline"
                  >
                    {name}
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* TAB 3: RIWAYAT / LOGS                                                 */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="logs" className="space-y-6">
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
            <CardHeader>
              <CardTitle className="text-xl font-black">Riwayat Pembersihan & Sinkronisasi</CardTitle>
              <CardDescription className="font-medium">
                Log aktivitas pembersihan data yang telah dilakukan
              </CardDescription>
            </CardHeader>
            <CardContent>
              {cleanupLogs.length === 0 ? (
                <div className="text-center py-12">
                  <History className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600 dark:text-slate-300 font-bold">Belum ada riwayat aktivitas</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {cleanupLogs.map((log) => (
                    <div key={log.id} className="bg-slate-50 dark:bg-muted/50 p-5 rounded-2xl border border-slate-100 dark:border-border">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <Badge className={log.status === 'completed' ? 'bg-emerald-100 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-none font-black' : 'bg-rose-100 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-none font-black'}>
                              {log.status === 'completed' ? '✓ Berhasil' : '✗ Gagal'}
                            </Badge>
                            <Badge variant="outline" className="text-[10px] font-bold">
                              {log.type === 'audit_session_fix' ? 'Sinkronisasi Sesi Ujian' : 'Pembersihan Guru Musyrif'}
                            </Badge>
                            <span className="text-xs font-bold text-slate-600 dark:text-slate-300">
                              {log.affectedCount} item
                            </span>
                          </div>
                          <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                            {format(new Date(log.timestamp), 'dd MMMM yyyy, HH:mm', { locale: localeId })}
                          </p>
                        </div>
                        <Badge variant="outline" className="text-[9px] font-bold">
                          {log.performedBy}
                        </Badge>
                      </div>

                      {log.sessions && log.sessions.length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer font-bold text-purple-700 dark:text-purple-300 hover:text-purple-900">
                            Lihat Detail Sesi Diperbaiki ({log.sessions.length} sesi)
                          </summary>
                          <div className="mt-3 space-y-1.5 pl-3 border-l-2 border-purple-200 dark:border-purple-800">
                            {log.sessions.map((s, i) => (
                              <div key={i} className="text-[11px] text-slate-700 dark:text-slate-200">
                                <strong>{s.sessionName}</strong>: ID diubah ke <code>{s.newStudentId}</code> ({s.newStudentName})
                              </div>
                            ))}
                          </div>
                        </details>
                      )}

                      {log.students && log.students.length > 0 && (
                        <details className="text-xs">
                          <summary className="cursor-pointer font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900">
                            Lihat Detail Santri ({log.students.length} santri)
                          </summary>
                          <div className="mt-3 space-y-2 pl-4">
                            {log.students.slice(0, 10).map((s, i) => (
                              <div key={i} className="flex items-center gap-2 text-[11px]">
                                <span className="font-black text-slate-700 dark:text-slate-200">{s.nama}</span>
                                <span className="text-slate-600 dark:text-slate-300">→</span>
                                <span className="text-rose-700 dark:text-rose-400 line-through">{s.oldGuruHalaqah}</span>
                              </div>
                            ))}
                            {log.students.length > 10 && (
                              <p className="text-slate-600 dark:text-slate-300 italic">... dan {log.students.length - 10} lainnya</p>
                            )}
                          </div>
                        </details>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {/* ═══════════════════════════════════════════════════════════════════════ */}
        {/* TAB 4: BACKUPS                                                        */}
        {/* ═══════════════════════════════════════════════════════════════════════ */}
        <TabsContent value="backups" className="space-y-6">
          <Card className="rounded-[2rem] border-none shadow-xl bg-white dark:bg-card overflow-hidden">
            <CardHeader>
              <CardTitle className="text-xl font-black">Backup Data</CardTitle>
              <CardDescription className="font-medium">
                Backup otomatis yang dibuat sebelum perbaikan. Dapat di-restore jika diperlukan.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {backups.length === 0 ? (
                <div className="text-center py-12">
                  <Undo2 className="w-16 h-16 text-slate-300 mx-auto mb-4" />
                  <p className="text-slate-600 dark:text-slate-300 font-bold">Belum ada backup tersimpan</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {backups.map((backup) => (
                    <div key={backup.id} className="bg-amber-50 dark:bg-amber-950/30 p-5 rounded-2xl border border-amber-200 dark:border-amber-800 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-black text-slate-900 dark:text-slate-50 mb-1">
                          Backup {format(new Date(backup.timestamp), 'dd MMM yyyy, HH:mm', { locale: localeId })}
                        </p>
                        <p className="text-xs font-bold text-slate-600 dark:text-slate-300">
                          {backup.type === 'audit_session_fix' ? 'Sinkronisasi Sesi Ujian' : 'Pembersihan Guru Musyrif'} •{' '}
                          {backup.sessions ? Object.keys(backup.sessions).length : Object.keys(backup.students || {}).length} item
                        </p>
                      </div>
                      <Button
                        onClick={() => handleRestore(backup.id)}
                        disabled={processing}
                        variant="outline"
                        className="rounded-xl font-bold h-10 gap-2 border-amber-300 dark:border-amber-800 hover:bg-amber-100 dark:hover:bg-amber-900/40"
                      >
                        <Undo2 className="w-4 h-4" />
                        Restore
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <div className="bg-blue-50 dark:bg-blue-950/30 p-5 rounded-2xl border border-blue-200 dark:border-blue-800 flex gap-3">
            <AlertCircle className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
            <div className="text-xs font-medium text-blue-700 dark:text-blue-300 leading-relaxed">
              <p className="font-black mb-1">ℹ️ Informasi Backup:</p>
              <ul className="space-y-1 ml-4 list-disc">
                <li>Backup dibuat otomatis sebelum setiap aksi pembersihan atau sinkronisasi data</li>
                <li>Hanya 10 backup terbaru yang disimpan di database</li>
                <li>Proses restore akan mengembalikan relasi data ke keadaan sebelum diperbaiki</li>
              </ul>
            </div>
          </div>
        </TabsContent>
      </Tabs>

      {/* DIALOG KONFIRMASI PEMBERSIHAN MUSYRIF */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black flex items-center gap-2">
              <AlertCircle className="w-6 h-6 text-amber-700 dark:text-amber-400" />
              Konfirmasi Pembersihan Guru Halaqah
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-medium space-y-3 pt-2">
              <p>
                Anda akan membersihkan <strong className="text-slate-900 dark:text-slate-50">{problematicStudents.length} data santri</strong> dengan menghapus nama Musyrif dari field Guru Halaqah.
              </p>
              <div className="bg-emerald-50 dark:bg-emerald-950/30 p-3 rounded-xl border border-emerald-200 dark:border-emerald-800">
                <p className="text-xs font-bold text-emerald-900 dark:text-emerald-100">
                  ✅ Setelah cleanup berhasil:
                </p>
                <ul className="text-xs text-emerald-700 dark:text-emerald-300 mt-2 space-y-1 ml-4 list-disc">
                  <li>Field guruHalaqah akan dikosongkan agar bisa diisi guru sebenarnya</li>
                  <li>Backup otomatis dibuat sebelum perubahan</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel 
              className="rounded-xl font-bold h-12"
              disabled={processing}
            >
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleCleanup}
              disabled={processing}
              className="rounded-xl h-12 font-black px-8 bg-rose-600 hover:bg-rose-700"
            >
              {processing ? 'Memproses...' : 'Ya, Bersihkan Sekarang'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DIALOG KONFIRMASI AUDIT SINKRONISASI */}
      <AlertDialog open={showAuditConfirmDialog} onOpenChange={setShowAuditConfirmDialog}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black flex items-center gap-2 text-purple-900 dark:text-purple-100">
              <Sparkles className="w-6 h-6 text-purple-700 dark:text-purple-400" />
              Konfirmasi Sinkronisasi Sesi Ujian
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-medium space-y-3 pt-2">
              <p>
                Sistem akan memperbarui <strong className="text-slate-900 dark:text-slate-50">{auditStats.autoFixable} sesi ujian</strong> agar terhubung ke ID profil santri yang tepat berdasarkan kesamaan nama.
              </p>
              <div className="bg-purple-50 dark:bg-purple-950/30 p-3.5 rounded-xl border border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-100 space-y-1.5">
                <p className="text-xs font-bold">✨ Manfaat Sinkronisasi:</p>
                <ul className="text-xs space-y-1 ml-4 list-disc text-purple-800 dark:text-purple-200">
                  <li>Nama Guru Halaqah di sertifikat & hasil ujian akan langsung sesuai dengan guru santri saat ini</li>
                  <li>Menghilangkan mismatch santri ID yang tertukar akibat hapus/input ulang data santri</li>
                  <li>Backup otomatis akan dibuat sebelum pembaruan</li>
                </ul>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel 
              className="rounded-xl font-bold h-12"
              disabled={processing}
            >
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleAutoFixAllAudit}
              disabled={processing}
              className="rounded-xl h-12 font-black px-8 bg-purple-600 hover:bg-purple-700 text-white"
            >
              {processing ? 'Memproses...' : 'Ya, Sinkronkan Semua Sesi'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* DIALOG KONFIRMASI STANDARISASI 1 FIELD LEMBAGA */}
      <AlertDialog open={showLembagaConfirmDialog} onOpenChange={setShowLembagaConfirmDialog}>
        <AlertDialogContent className="rounded-[2rem] border-none shadow-2xl">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-2xl font-black flex items-center gap-2 text-indigo-950">
              <Building2 className="w-6 h-6 text-indigo-700 dark:text-indigo-400" />
              Konfirmasi Standarisasi 1 Field Lembaga
            </AlertDialogTitle>
            <AlertDialogDescription className="text-sm font-medium space-y-3 pt-2">
              <p>
                Pilih lembaga yang ingin distandarisasi, atau pilih <strong className="text-indigo-700 dark:text-indigo-400">Semua</strong> untuk menjalankan sekaligus.
              </p>
              {/* Selector Lembaga */}
              <div className="grid grid-cols-5 gap-2">
                {(['ALL', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'] as const).map(l => {
                  const count = l === 'ALL' ? students.length : students.filter(s => {
                    const c = formatInstitution(s.lembaga || s.tingkat || s.institution || '');
                    return c === l;
                  }).length;
                  return (
                    <button
                      key={l}
                      type="button"
                      onClick={() => setSelectedLembagaMigrasi(l)}
                      className={`flex flex-col items-center justify-center rounded-xl border-2 py-2.5 px-1 text-xs font-bold transition-all ${
                        selectedLembagaMigrasi === l
                          ? 'bg-indigo-600 border-indigo-600 text-white shadow-lg shadow-indigo-600/30'
                          : 'bg-white dark:bg-card border-slate-200 dark:border-border text-slate-600 dark:text-slate-300 hover:border-indigo-300 hover:text-indigo-600'
                      }`}
                    >
                      <span className="text-sm">{l === 'ALL' ? '🌐' : '🏫'}</span>
                      <span>{l === 'ALL' ? 'Semua' : l}</span>
                      <span className={`text-[10px] font-normal mt-0.5 ${selectedLembagaMigrasi === l ? 'text-indigo-100' : 'text-slate-600 dark:text-slate-300'}`}>
                        {count} santri
                      </span>
                    </button>
                  );
                })}
              </div>
              <div className="bg-indigo-50 dark:bg-indigo-950/30 p-3 rounded-xl border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-100 space-y-1.5">
                <p className="text-xs font-bold">
                  {selectedLembagaMigrasi === 'ALL'
                    ? `✨ Akan standarisasi SEMUA ${students.length} santri (lebih banyak operasi Firestore)`
                    : `✨ Akan standarisasi ${students.filter(s => formatInstitution(s.lembaga || s.tingkat || s.institution || '') === selectedLembagaMigrasi).length} santri lembaga ${selectedLembagaMigrasi}`}
                </p>
                <p className="text-xs text-indigo-700 dark:text-indigo-300">
                  💡 Jika muncul error <em>Quota exceeded</em>, gunakan mode per-lembaga dan jalankan satu per satu.
                </p>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2">
            <AlertDialogCancel 
              className="rounded-xl font-bold h-12"
              disabled={processing}
            >
              Batal
            </AlertDialogCancel>
            <AlertDialogAction
              onClick={handleMigrateAllToSingleLembaga}
              disabled={processing}
              className="rounded-xl h-12 font-black px-8 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-600/20"
            >
              {processing
                ? 'Memproses Migrasi...'
                : selectedLembagaMigrasi === 'ALL'
                  ? 'Standarisasi Semua Lembaga'
                  : `Standarisasi Lembaga ${selectedLembagaMigrasi}`}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
