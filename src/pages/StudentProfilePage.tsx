import React, { useState, useEffect, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { ArrowLeft, BookOpen } from 'lucide-react';
import { updateStudentD1, deleteStudentD1 } from '@/services/studentSyncService';
import { attendanceApi, pelanggaranApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData, stripTeacherPrefix } from '@/hooks/useStudentData';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationContext';

// Import new modular components
import { StudentDetailsCard } from '@/components/student-profile/StudentDetailsCard.tsx';
import { StudentAttendanceHistory } from '@/components/student-profile/StudentAttendanceHistory.tsx';
import { StudentViolationHistory } from '@/components/student-profile/StudentViolationHistory.tsx';
import { EditStudentDialog } from '@/components/EditStudentDialog';
import { CriticalActionDialog } from '@/components/ui/critical-action-dialog';
import { useBackup } from '@/utils/backupService';
import { useAuditLog } from '@/utils/auditLogger';
import { useSecurity } from '@/utils/securityManager';
import { formatInstitution } from '@/lib/utils';

import { getJuzFromSurahAndAyah } from '@/utils/quranData';

import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { mootabaahService } from '@/services/mootabaahService';
import { calculateLinesFromSetoranList, SetoranCalculationSummary } from '@/utils/quranLineCounter';
import { Sparkles, CheckCircle2 } from 'lucide-react';

interface StudentDataForEdit {
  id?: string;
  nama: string;
  nis?: string;
  nisn?: string;
  nik?: string;
  jenisKelamin?: string;
  kelas: string;
  tingkat: string;
  dormitory: string;
  guruHalaqah?: string;
  tempatLahir?: string;
  tanggalLahir?: string;
  alamat?: string;
  namaAyah?: string;
  namaIbu?: string;
  hpOrtu?: string;
  angkatan?: string;
  status?: string;
  noTes?: string;
}

interface ViolationRecord {
  id: string;
  tanggal: Date;
  jenisPelanggaran: string;
  pointsAdded: number;
  keterangan?: string;
  namaSantri: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

const StudentProfilePage = () => {
  const { studentName: encodedStudentName } = useParams<{ studentName: string }>();
  const studentName = encodedStudentName ? decodeURIComponent(encodedStudentName) : '';
  const navigate = useNavigate();
  const { toast } = useToast();
  const { role, roles, position, positions, currentUser } = useAuth();
  const { addNotification } = useNotifications();
  
  const isAdmin = React.useMemo(() => {
    const userRoles = roles || [];
    const userPositions = positions || [];
    return role === 'admin' ||
      role === 'super_admin' ||
      role === 'superadmin' ||
      userRoles.includes('admin') ||
      userRoles.includes('super_admin') ||
      userRoles.includes('superadmin') ||
      position === 'TU' ||
      position === 'Tata Usaha' ||
      position === 'Kepala Sekolah' ||
      position === 'Admin' ||
      position === 'Super Admin' ||
      userPositions.includes('TU') ||
      userPositions.includes('Tata Usaha') ||
      userPositions.includes('Kepala Sekolah') ||
      userPositions.includes('Admin') ||
      userPositions.includes('Super Admin');
  }, [role, roles, position, positions]);
  
  // Security and backup hooks
  const { createBackup } = useBackup();
  const { logViolation, logStudent, logError } = useAuditLog();
  const { checkPermission, getUserContext } = useSecurity();

  // Use useStudentData for the primary student details
  const { students, loading: loadingAllStudents, studentDetailsMap, refetchStudents } = useStudentData();

  const [attendanceHistory, setAttendanceHistory] = useState<any[]>([]);
  const [violationHistory, setViolationHistory] = useState<ViolationRecord[]>([]); // Use ViolationRecord
  const [loadingAttendance, setLoadingAttendance] = useState(true);
  const [loadingViolations, setLoadingViolations] = useState(true);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeletingViolations, setIsDeletingViolations] = useState(false);
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [selectedViolationIds, setSelectedViolationIds] = useState<Set<string>>(new Set());
  const [selectedAttendanceIds, setSelectedAttendanceIds] = useState<Set<string>>(new Set());
  const [isDeletingAttendance, setIsDeletingAttendance] = useState(false);
  const [setoranHistory, setSetoranHistory] = useState<any[]>([]);
  const [setoranCalculation, setSetoranCalculation] = useState<SetoranCalculationSummary | null>(null);
  const [isApplyingRecalc, setIsApplyingRecalc] = useState(false);
  const [loadingSetoran, setLoadingSetoran] = useState(false);
  
  // Security dialog states
  const [deleteStudentDialogOpen, setDeleteStudentDialogOpen] = useState(false);
  const [deleteAllViolationsDialogOpen, setDeleteAllViolationsDialogOpen] = useState(false);
  const [bulkDeleteViolationsDialogOpen, setBulkDeleteViolationsDialogOpen] = useState(false);
  const [bulkDeleteAttendanceDialogOpen, setBulkDeleteAttendanceDialogOpen] = useState(false);
  const [operationLoading, setOperationLoading] = useState(false);

  // Get current student details from the centralized map
  const currentStudentDetails = studentDetailsMap.get(studentName);
  
  // Resolve the actual student name (since studentName might be the ID)
  const resolvedStudentName = currentStudentDetails?.nama || studentName;
  
  const loadingProfile = loadingAllStudents; // Derive loading state from the hook

  // Fetch attendance history
  const fetchAttendance = useCallback(async () => {
    if (!resolvedStudentName) return;
    setLoadingAttendance(true);
    try {
      const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      // Cari student_id dari currentStudentDetails jika ada, fallback nama
      const studentId = currentStudentDetails?.id || '';
      const qs = new URLSearchParams({ limit: '100' });
      if (studentId) qs.set('student_id', studentId);
      else qs.set('nama', resolvedStudentName);

      const res = await fetch(`${BASE_URL}/api/attendance/santri?${qs}`);
      const json: any = await res.json();
      if (json.ok && Array.isArray(json.data)) {
        const sorted = json.data
          .map((v: any) => ({ ...v, tanggal: new Date(v.tanggal) }))
          .sort((a: any, b: any) => b.tanggal.getTime() - a.tanggal.getTime());
        setAttendanceHistory(sorted);
      } else {
        setAttendanceHistory([]);
      }
    } catch (error) {
      console.error("Error fetching attendance history:", error);
      toast({ title: 'Gagal memuat riwayat absensi', variant: 'destructive' });
    } finally {
      setLoadingAttendance(false);
    }
  }, [resolvedStudentName, currentStudentDetails, toast]);

  useEffect(() => {
    if (resolvedStudentName) fetchAttendance();
  }, [resolvedStudentName, fetchAttendance]);

  // Fetch violation history
  const fetchViolations = useCallback(async () => {
    if (!resolvedStudentName) return;
    setLoadingViolations(true);
    try {
      const BASE_URL = import.meta.env.VITE_SIPAKSA_API_URL || 'https://sipaksa.azaseradigital.workers.dev';
      const studentId = currentStudentDetails?.id || '';
      const qs = new URLSearchParams({ limit: '100' });
      if (studentId) qs.set('student_id', studentId);
      else qs.set('search', resolvedStudentName);

      const res = await fetch(`${BASE_URL}/api/pelanggaran?${qs}`);
      const json: any = await res.json();
      if (json.ok && Array.isArray(json.data)) {
        const data = json.data.map((v: any) => ({
          ...v,
          tanggal: new Date(v.tanggal),
        })) as ViolationRecord[];
        setViolationHistory(data);
      } else {
        setViolationHistory([]);
      }
    } catch (error) {
      console.error("Error fetching violation history:", error);
      toast({ title: 'Gagal memuat riwayat pelanggaran', variant: 'destructive' });
    } finally {
      setLoadingViolations(false);
    }
  }, [resolvedStudentName, currentStudentDetails, toast]);

  useEffect(() => {
    if (resolvedStudentName) fetchViolations();
  }, [resolvedStudentName, fetchViolations]);

  // Fetch setoran history (Mootabaah live sync)
  useEffect(() => {
    if (!currentStudentDetails) return;
    
    // 1. Set local cache first
    const localRiwayat = currentStudentDetails.tahfidz?.riwayat;
    if (localRiwayat) {
      const list = Array.isArray(localRiwayat)
        ? localRiwayat
        : Object.entries(localRiwayat).map(([id, v]: [string, any]) => ({ id, ...v }));
      setSetoranHistory(list);
    } else {
      setSetoranHistory([]);
    }
    
    // 2. Fetch live data from Mootabaah API
    let isMounted = true;
    const fetchLiveSetoran = async () => {
      setLoadingSetoran(true);
      try {
        const lembaga = currentStudentDetails.lembaga || currentStudentDetails.tingkat || '';
        const guruHalaqah = currentStudentDetails.guruHalaqah || '';
        const nama = currentStudentDetails.nama || studentName;
        const studentId = currentStudentDetails.id || currentStudentDetails.key;
        const nik = currentStudentDetails.nik || currentStudentDetails.NIK || '';
        const nisn = currentStudentDetails.nisn || currentStudentDetails.NISN || '';
        
        if (!lembaga || !nama || !studentId) {
          if (isMounted) setLoadingSetoran(false);
          return;
        }

        const liveHistory = await mootabaahService.fetchSetoranHistoryFromMootabaah(
          lembaga,
          guruHalaqah,
          nama,
          nik,
          nisn
        );

        if (isMounted && liveHistory && liveHistory.length > 0) {
          setSetoranHistory(liveHistory);
        }
      } catch (err) {
        console.error("Gagal memuat live setoran di profile:", err);
      } finally {
        if (isMounted) setLoadingSetoran(false);
      }
    };
    
    fetchLiveSetoran();

    return () => {
      isMounted = false;
    };
  }, [currentStudentDetails]);

  // Otomatis hitung akumulasi baris & Juz setiap riwayat setoran termuat
  useEffect(() => {
    if (!setoranHistory || setoranHistory.length === 0) {
      setSetoranCalculation(null);
      return;
    }
    const entries = setoranHistory
      .filter((s: any) => s.surat || s.namaSurat)
      .map((s: any) => ({
        surat: s.namaSurat || s.surat,
        awalAyat: s.awalAyat || 1,
        akhirAyat: s.akhirAyat || s.awalAyat || 1,
      }));

    calculateLinesFromSetoranList(entries).then((res) => {
      setSetoranCalculation(res);
    });
  }, [setoranHistory]);

  const handleApplyRecalculatedHafalan = async () => {
    if (!currentStudentDetails || !setoranCalculation || isApplyingRecalc) return;
    setIsApplyingRecalc(true);
    try {
      const studentId = currentStudentDetails.id || currentStudentDetails.key;
      await updateStudentD1(studentId, {
        totalHafalan: setoranCalculation.totalJuz,
        updatedAt: new Date().toISOString()
      });
      await refetchStudents();
      toast({
        title: "Total Hafalan Berhasil Diperbarui! 🎉",
        description: `${currentStudentDetails.nama} kini memiliki total hafalan resmi ${setoranCalculation.totalJuz} Juz (dihitung dari ${setoranCalculation.totalLines} baris / ${setoranCalculation.totalPages} halaman Mushaf Madinah).`,
        variant: "default",
      });
    } catch (err: any) {
      toast({
        title: "Gagal Memperbarui",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setIsApplyingRecalc(false);
    }
  };

  const handleUpdateStudent = async (updatedData: StudentDataForEdit) => {
    if (!resolvedStudentName) return;
    setIsSaving(true);
    const originalName = resolvedStudentName;
    const newName = updatedData.nama;
    const rtdbStudentId = currentStudentDetails?.id || updatedData.id;

    try {
        const cleanedGuruHalaqah = updatedData.guruHalaqah ? stripTeacherPrefix(updatedData.guruHalaqah) : null;

        const canonicalInst = formatInstitution(updatedData.tingkat || (updatedData as any).lembaga || '');
        const updatePayload: any = {
            nama: updatedData.nama,
            kelas: updatedData.kelas,
            lembaga: canonicalInst,
            tingkat: canonicalInst,
            institution: canonicalInst,
            dormitory: updatedData.dormitory,
            nis: updatedData.nis || null,
            noTes: updatedData.noTes || null,
            nisn: updatedData.nisn || null,
            nik: updatedData.nik || null,
            jenisKelamin: updatedData.jenisKelamin || null,
            guruHalaqah: cleanedGuruHalaqah,
            tempatLahir: updatedData.tempatLahir || null,
            tanggalLahir: updatedData.tanggalLahir || null,
            alamat: updatedData.alamat || null,
            namaAyah: updatedData.namaAyah || null,
            namaIbu: updatedData.namaIbu || null,
            hpOrtu: updatedData.hpOrtu || null,
            angkatan: updatedData.angkatan || null,
            status: updatedData.status || 'Aktif',
            updatedAt: new Date().toISOString()
        };

        // Update Cloudflare D1 (SSOT)
        if (rtdbStudentId) {
            await updateStudentD1(rtdbStudentId, updatePayload);
        }
        
        // Re-fetch global student list
        await refetchStudents(); 

        toast({
            title: 'Data Santri Diperbarui',
            description: `Data untuk ${newName} telah berhasil diubah.`,
            variant: 'success'
        });
        setIsEditDialogOpen(false);
        
        if (originalName !== newName) {
            navigate(`/students/${encodeURIComponent(newName)}`, { replace: true });
        }
    } catch (error) {
        console.error("Error updating student data:", error);
        toast({ 
            title: 'Gagal memperbarui data', 
            description: error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan.',
            variant: 'destructive' 
        });
    } finally {
        setIsSaving(false);
    }
  };

  const handleDeleteStudent = async () => {
    if (!currentUser) return;
    
    // Security check
    const context = await getUserContext(currentUser.uid);
    if (!context) {
      toast({ title: 'Error', description: 'Gagal memverifikasi izin pengguna.', variant: 'destructive' });
      return;
    }
    
    const securityCheck = checkPermission(context, 'delete', 'student');
    if (!securityCheck.allowed) {
      toast({ title: 'Akses Ditolak', description: securityCheck.reason, variant: 'destructive' });
      return;
    }

    setOperationLoading(true);
    try {
      // Create backup first
      const backupSuccess = await createBackup(
        'student',
        'delete_student',
        currentUser.uid,
        { studentName }
      );
      
      if (!backupSuccess) {
        toast({ title: 'Backup Gagal', description: 'Tidak dapat melanjutkan tanpa backup.', variant: 'destructive' });
        return;
      }

      // Hapus santri dari D1 (SSOT)
      const studentId = currentStudentDetails?.id;
      if (studentId) {
        await deleteStudentD1(studentId);
        // Hapus pelanggaran dan absensi terkait dari D1
        await Promise.all([
          ...violationHistory.map(v => pelanggaranApi.delete(v.id).catch(() => {})),
          ...attendanceHistory.map((a: any) => attendanceApi.delete(a.id).catch(() => {})),
        ]);
      }

      // Log the action
      await logStudent(
        'delete',
        {
          uid: currentUser.uid,
          email: currentUser.email || '',
          name: currentUser.displayName || ''
        },
        {
          studentName,
          description: `Deleted student ${studentName} and all related records`,
          beforeData: { studentName, violationCount: violationHistory.length, attendanceCount: attendanceHistory.length }
        }
      );

      toast({
        title: 'Santri Berhasil Dihapus',
        description: `${studentName} dan semua data terkait telah dihapus dari sistem.`,
        variant: 'success'
      });
      addNotification(
        `Santri ${studentName} dan semua data terkait telah dihapus.`,
        'error'
      );
      await refetchStudents();
      navigate('/students');
    } catch (error) {
      console.error("Error deleting student:", error);
      
      // Log the error
      if (currentUser) {
        await logError(
          'delete',
          {
            uid: currentUser.uid,
            email: currentUser.email || '',
            name: currentUser.displayName || ''
          },
          'student',
          error as Error,
          { resourceName: studentName }
        );
      }
      
      toast({ title: 'Gagal menghapus santri', variant: 'destructive' });
    } finally {
      setOperationLoading(false);
      setDeleteStudentDialogOpen(false);
    }
  };

  const handleDeleteAllViolations = async () => {
    if (!currentUser) return;
    
    // Security check
    const context = await getUserContext(currentUser.uid);
    if (!context) {
      toast({ title: 'Error', description: 'Gagal memverifikasi izin pengguna.', variant: 'destructive' });
      return;
    }
    
    const securityCheck = checkPermission(context, 'bulk_delete', 'violation', {
      itemCount: violationHistory.length
    });
    if (!securityCheck.allowed) {
      toast({ title: 'Akses Ditolak', description: securityCheck.reason, variant: 'destructive' });
      return;
    }

    setOperationLoading(true);
    try {
      // Create backup first
      const backupSuccess = await createBackup(
        'violation',
        'delete_all_violations',
        currentUser.uid,
        { studentName }
      );
      
      if (!backupSuccess) {
        toast({ title: 'Backup Gagal', description: 'Tidak dapat melanjutkan tanpa backup.', variant: 'destructive' });
        return;
      }

      // Hapus semua pelanggaran santri via D1
      if (violationHistory.length === 0) {
        toast({ title: 'Tidak ada pelanggaran', description: 'Tidak ada riwayat pelanggaran untuk santri ini.', variant: 'default' }); 
        setOperationLoading(false);
        setDeleteAllViolationsDialogOpen(false);
        return;
      }

      await Promise.all(violationHistory.map(v => pelanggaranApi.delete(v.id)));

      // Reset student's points to 0 di D1
      const studentId = currentStudentDetails?.id;
      if (studentId) {
        await updateStudentD1(studentId, { points: 0 });
      }

      // Log the action
      await logViolation(
        'bulk_delete',
        {
          uid: currentUser.uid,
          email: currentUser.email || '',
          name: currentUser.displayName || ''
        },
        {
          studentName,
          affectedItems: violationHistory.length,
          description: `Deleted all ${violationHistory.length} violations for ${studentName}`,
          beforeData: { violationCount: violationHistory.length, studentPoints: currentStudentDetails?.points }
        }
      );

      toast({
        title: 'Riwayat Pelanggaran Dihapus',
        description: `Semua riwayat pelanggaran untuk ${studentName} telah dihapus. Total poin santri diatur ulang ke 0.`,
        variant: 'success'
      });
      addNotification(
        `Riwayat pelanggaran untuk ${studentName} telah dihapus.`,
        'error'
      );
      
      await fetchViolations();
      await refetchStudents();

    } catch (error) {
      console.error("Error deleting all violations:", error);
      
      // Log the error
      if (currentUser) {
        await logError(
          'bulk_delete',
          {
            uid: currentUser.uid,
            email: currentUser.email || '',
            name: currentUser.displayName || ''
          },
          'violation',
          error as Error,
          { resourceName: studentName, affectedItems: violationHistory.length }
        );
      }
      
      toast({ title: 'Gagal menghapus riwayat pelanggaran', variant: 'destructive' });
    } finally {
      setOperationLoading(false);
      setDeleteAllViolationsDialogOpen(false);
    }
  };

  const handleDeleteSingleViolation = useCallback(async (violation: ViolationRecord) => {
    if (!isAdmin) {
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menghapus pelanggaran ini.', variant: 'destructive' });
      return;
    }
    try {
      const studentDetails = studentDetailsMap.get(violation.namaSantri);
      if (!studentDetails) {
        toast({ title: 'Error', description: 'Data santri tidak ditemukan.', variant: 'destructive' });
        return;
      }

      // Hapus pelanggaran dari D1 — Worker mengembalikan poin secara atomik.
      await pelanggaranApi.delete(violation.id);

      toast({
        title: 'Pelanggaran Dihapus',
        description: `Pelanggaran "${violation.jenisPelanggaran}" untuk ${violation.namaSantri} telah dihapus. Poin santri disesuaikan.`,
        variant: 'success'
      });
      addNotification(
        `Pelanggaran dihapus: ${violation.namaSantri} - ${violation.jenisPelanggaran}.`,
        'error'
      );
      await fetchViolations(); // Re-fetch violation history
      await refetchStudents(); // Re-fetch student data to update total points
    } catch (error) {
      console.error("Error deleting single violation:", error);
      toast({ title: 'Gagal menghapus pelanggaran', variant: 'destructive' });
    }
  }, [role, toast, addNotification, studentDetailsMap, fetchViolations, refetchStudents]);

  const handleSelectViolation = (id: string) => {
    setSelectedViolationIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleSelectAllViolations = (checked: boolean) => {
    if (checked) {
      setSelectedViolationIds(new Set(violationHistory.map(v => v.id)));
    } else {
      setSelectedViolationIds(new Set());
    }
  };

  const handleBulkDeleteViolations = async () => {
    if (!currentUser || selectedViolationIds.size === 0) return;
    
    // Security check
    const context = await getUserContext(currentUser.uid);
    if (!context) {
      toast({ title: 'Error', description: 'Gagal memverifikasi izin pengguna.', variant: 'destructive' });
      return;
    }
    
    const securityCheck = checkPermission(context, 'bulk_delete', 'violation', {
      itemCount: selectedViolationIds.size
    });
    if (!securityCheck.allowed) {
      toast({ title: 'Akses Ditolak', description: securityCheck.reason, variant: 'destructive' });
      return;
    }

    setOperationLoading(true);
    try {
      // Get violation IDs for backup
      const violationIds = Array.from(selectedViolationIds);
      
      // Create backup first
      const backupSuccess = await createBackup(
        'violation',
        'bulk_delete_violations',
        currentUser.uid,
        { studentName, violationIds }
      );
      
      if (!backupSuccess) {
        toast({ title: 'Backup Gagal', description: 'Tidak dapat melanjutkan tanpa backup.', variant: 'destructive' });
        return;
      }

      // Hapus pelanggaran terpilih dari D1
      let totalPointsToRefund = 0;
      await Promise.all(
        Array.from(selectedViolationIds).map(id => {
          const violation = violationHistory.find(v => v.id === id);
          if (violation) totalPointsToRefund += violation.pointsAdded;
          return pelanggaranApi.delete(id);
        })
      );

      const studentDetails = studentDetailsMap.get(studentName);
      // Log the action
      await logViolation(
        'bulk_delete',
        {
          uid: currentUser.uid,
          email: currentUser.email || '',
          name: currentUser.displayName || ''
        },
        {
          studentName,
          affectedItems: selectedViolationIds.size,
          description: `Bulk deleted ${selectedViolationIds.size} violations for ${studentName}`,
          beforeData: { 
            violationIds,
            pointsRefunded: totalPointsToRefund,
            oldPoints: studentDetails?.points
          }
        }
      );

      toast({
        title: 'Pelanggaran Terpilih Dihapus',
        description: `${selectedViolationIds.size} catatan telah dihapus dan poin santri disesuaikan.`,
        variant: 'success'
      });
      addNotification(
        `${selectedViolationIds.size} pelanggaran untuk ${studentName} telah dihapus.`,
        'error'
      );
      setSelectedViolationIds(new Set());
      await fetchViolations();
      await refetchStudents();
    } catch (error) {
      console.error("Error bulk deleting violations:", error);
      
      // Log the error
      if (currentUser) {
        await logError(
          'bulk_delete',
          {
            uid: currentUser.uid,
            email: currentUser.email || '',
            name: currentUser.displayName || ''
          },
          'violation',
          error as Error,
          { resourceName: studentName, affectedItems: selectedViolationIds.size }
        );
      }
      
      toast({ title: 'Gagal menghapus pelanggaran terpilih', variant: 'destructive' });
    } finally {
      setOperationLoading(false);
      setBulkDeleteViolationsDialogOpen(false);
    }
  };

  const handleSelectAttendance = (id: string) => {
    setSelectedAttendanceIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleSelectAllAttendance = (checked: boolean) => {
    if (checked) {
      setSelectedAttendanceIds(new Set(attendanceHistory.map(a => a.id)));
    } else {
      setSelectedAttendanceIds(new Set());
    }
  };

  const handleBulkDeleteAttendance = async () => {
    if (!isAdmin || selectedAttendanceIds.size === 0) return;

    setIsDeletingAttendance(true);
    try {
      // Hapus dari D1 via Worker API
      await Promise.all(
        Array.from(selectedAttendanceIds).map(id => attendanceApi.delete(id))
      );

      toast({
        title: 'Absensi Terpilih Dihapus',
        description: `${selectedAttendanceIds.size} catatan telah dihapus.`,
        variant: 'success'
      });
      addNotification(
        `${selectedAttendanceIds.size} catatan absensi untuk ${studentName} telah dihapus.`,
        'error'
      );
      setSelectedAttendanceIds(new Set());
      await fetchAttendance();
    } catch (error) {
      console.error("Error bulk deleting attendance:", error);
      toast({ title: 'Gagal menghapus absensi terpilih', variant: 'destructive' });
    } finally {
      setIsDeletingAttendance(false);
    }
  };

  if (loadingProfile) {
    return (
      <div className="container mx-auto p-4 md:p-8 space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-64 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!currentStudentDetails) {
    return (
      <div className="container mx-auto p-4 md:p-8 text-center">
        <h2 className="text-2xl font-bold mb-4">Santri Tidak Ditemukan</h2>
        <p className="text-muted-foreground">Data untuk santri "{studentName}" tidak ditemukan dalam sistem.</p>
        <Button onClick={() => navigate(-1)} className="mt-4">
          <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
        </Button>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-4 md:p-6 space-y-5 max-w-6xl">
      {/* Sleek Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate(-1)}
          className="text-xs font-bold text-slate-600 dark:text-slate-400 hover:text-emerald-700 dark:hover:text-emerald-450 -ml-2 gap-1.5 h-8 rounded-lg transition-colors"
        >
          <ArrowLeft className="h-4 w-4 text-slate-500" />
          <span>Kembali ke Database Santri</span>
        </Button>
      </div>

      <StudentDetailsCard
        studentName={resolvedStudentName}
        studentDetails={currentStudentDetails}
        loading={loadingProfile}
        isDeleting={operationLoading}
        isDeletingViolations={operationLoading}
        onEdit={() => setIsEditDialogOpen(true)}
        onDeleteStudent={() => setDeleteStudentDialogOpen(true)}
        onDeleteAllViolations={() => setDeleteAllViolationsDialogOpen(true)}
      />

      <EditStudentDialog
        isOpen={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        student={currentStudentDetails ? { nama: resolvedStudentName, ...currentStudentDetails } : null}
        onSave={handleUpdateStudent}
        isSaving={isSaving}
      />

      <StudentViolationHistory
        history={violationHistory}
        loading={loadingViolations}
        onDeleteViolation={handleDeleteSingleViolation}
        selectedViolationIds={selectedViolationIds}
        onSelectViolation={handleSelectViolation}
        onSelectAllViolations={handleSelectAllViolations}
        onBulkDelete={() => setBulkDeleteViolationsDialogOpen(true)}
        isDeleting={operationLoading}
      />

      <StudentAttendanceHistory
        history={attendanceHistory}
        loading={loadingAttendance}
        selectedAttendanceIds={selectedAttendanceIds}
        onSelectAttendance={handleSelectAttendance}
        onSelectAllAttendance={handleSelectAllAttendance}
        onBulkDelete={handleBulkDeleteAttendance}
        isDeleting={isDeletingAttendance}
      />

      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <div>
            <CardTitle className="text-xl font-bold flex items-center gap-2">
              <BookOpen className="h-5 w-5 text-emerald-600" />
              Riwayat Setoran Hafalan (Mootabaah)
            </CardTitle>
            <p className="text-xs text-muted-foreground mt-1">
              Data disinkronkan secara langsung dari sistem Mootabaah.
            </p>
          </div>
          {loadingSetoran && (
            <div className="flex items-center gap-1 text-xs text-emerald-600 animate-pulse font-semibold">
              <span className="animate-spin">🔄</span> Sinkronisasi...
            </div>
          )}
        </CardHeader>
        <CardContent>
          {loadingSetoran && setoranHistory.length === 0 ? (
            <div className="space-y-2 py-4">
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
          ) : setoranHistory.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground text-sm italic">
              Belum ada riwayat setoran dalam 15 hari terakhir atau data guru/lembaga tidak lengkap.
            </div>
          ) : (
            <div className="rounded-md border overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead className="w-[120px]">Tanggal</TableHead>
                    <TableHead className="w-[100px]">Juz</TableHead>
                    <TableHead className="w-[180px]">Surat</TableHead>
                    <TableHead>Keterangan Detail</TableHead>
                    <TableHead className="w-[180px]">Guru Halaqah</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {setoranHistory.map((s: any, idx: number) => {
                    const tgl = s.tanggal || s.date || '';
                    const tglFmt = tgl ? new Date(tgl).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
                    const rawJuz = s.juz || s.juzHafalan || s.juzSetoran || '';
                    const displayJuz = (rawJuz && rawJuz !== '-') 
                      ? String(rawJuz) 
                      : getJuzFromSurahAndAyah(s.namaSurat || s.surat || '', s.awalAyat || s.keterangan || '');

                    return (
                      <TableRow key={s.id || idx}>
                        <TableCell className="font-medium">{tglFmt}</TableCell>
                        <TableCell>
                          <Badge variant="secondary" className="bg-indigo-50 text-indigo-700 hover:bg-indigo-50 border-indigo-100 font-bold">
                            Juz {displayJuz}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-semibold text-slate-700">{s.namaSurat || s.surat || '-'}</TableCell>
                        <TableCell className="text-slate-600 text-xs">{s.keterangan || '-'}</TableCell>
                        <TableCell className="text-muted-foreground text-xs">{s.guruHalaqah || '-'}</TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
      
      {/* Security Confirmation Dialogs */}
      <CriticalActionDialog
        open={deleteStudentDialogOpen}
        onOpenChange={setDeleteStudentDialogOpen}
        title="Hapus Santri dan Semua Data"
        description={`Anda akan menghapus santri "${studentName}" beserta SEMUA data terkait (riwayat pelanggaran, absensi, dll). Operasi ini TIDAK DAPAT DIBATALKAN.`}
        actionType="delete"
        confirmationText="HAPUS SANTRI"
        onConfirm={handleDeleteStudent}
        loading={operationLoading}
        requireBackup={true}
        onBackupRequest={async () => {
          if (!currentUser) return false;
          return await createBackup('all', 'delete_student_confirmation', currentUser.uid, { studentName });
        }}
      />
      
      <CriticalActionDialog
        open={deleteAllViolationsDialogOpen}
        onOpenChange={setDeleteAllViolationsDialogOpen}
        title="Hapus Semua Riwayat Pelanggaran"
        description={`Anda akan menghapus SEMUA riwayat pelanggaran untuk "${studentName}" (${violationHistory.length} catatan). Poin santri akan direset ke 0.`}
        actionType="bulk-delete"
        itemCount={violationHistory.length}
        confirmationText="HAPUS SEMUA"
        onConfirm={handleDeleteAllViolations}
        loading={operationLoading}
        requireBackup={true}
        onBackupRequest={async () => {
          if (!currentUser) return false;
          return await createBackup('violation', 'delete_all_violations_confirmation', currentUser.uid, { studentName });
        }}
      />
      
      <CriticalActionDialog
        open={bulkDeleteViolationsDialogOpen}
        onOpenChange={setBulkDeleteViolationsDialogOpen}
        title="Hapus Pelanggaran Terpilih"
        description={`Anda akan menghapus ${selectedViolationIds.size} catatan pelanggaran yang dipilih untuk "${studentName}". Poin santri akan disesuaikan.`}
        actionType="bulk-delete"
        itemCount={selectedViolationIds.size}
        itemNames={violationHistory.filter(v => selectedViolationIds.has(v.id)).map(v => v.jenisPelanggaran).slice(0, 5)}
        confirmationText="HAPUS TERPILIH"
        onConfirm={handleBulkDeleteViolations}
        loading={operationLoading}
        requireBackup={selectedViolationIds.size > 3}
        onBackupRequest={async () => {
          if (!currentUser) return false;
          return await createBackup('violation', 'bulk_delete_violations_confirmation', currentUser.uid, { 
            studentName, 
            violationIds: Array.from(selectedViolationIds) 
          });
        }}
      />
    </div>
  );
};

export default StudentProfilePage;