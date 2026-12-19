import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { attendanceApi, pelanggaranApi } from '@/services/sipaksaApi';
import { useStudentData, isSameTeacher } from '@/hooks/useStudentData';
import { AttendanceFilters } from '@/components/AttendanceFilters';
import { AttendanceList } from '@/components/AttendanceList';
import { Download, Camera, Loader2, Maximize2, ShieldCheck, BarChart3, Check, BriefcaseMedical, FileText, X, Clock, Users, Nfc, CreditCard, Sparkles, ScanFace } from 'lucide-react';
import { formatInstitution, cn } from '@/lib/utils';
import { generateAttendancePDF } from '@/utils/attendancePdfGenerator';
import { format, isToday } from 'date-fns';
import { id } from 'date-fns/locale';
import { useNotifications } from '@/contexts/NotificationContext';
import { useAttendanceSettings, getMorningCutoff } from '@/hooks/useAttendanceSettings';
import { useNfcScanner } from '@/hooks/useNfcScanner';
import { matchNfcUids } from '@/services/nfcService';
import { QrScannerCard } from '@/components/QrScannerCard';
import { FaceScannerCard } from '@/components/FaceScannerCard';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga } from '@/contexts/LembagaContext';
import { punyaPenugasanHalaqah } from '@/utils/guruHalaqahOptions';

type Activity = 'Pagi' | 'KBM' | 'Kembali Pondok';

export const getStudentNameFromRecord = (r: any): string => {
  if (!r) return '';
  if (r.namaSantri && typeof r.namaSantri === 'string') return r.namaSantri;
  if (r.nama && typeof r.nama === 'string') return r.nama;
  if (r.studentName && typeof r.studentName === 'string') return r.studentName;
  if (r.id && typeof r.id === 'string' && r.id.includes('_')) {
    const parts = r.id.split('_');
    if (parts.length >= 3) return parts.slice(2).join('_');
  }
  return '';
};

export default function AbsenPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { addNotification, notifyAdmins, notifyParentsOfStudent } = useNotifications();
  const { students, allStudentsList, loading: loadingStudents, institutions, studentDetailsMap, nfcUidMap, dormitoryOptions } = useStudentData();
  const { settings, loading: loadingSettings } = useAttendanceSettings();
  const { role, roles, position, positions, displayName, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds } = useAuth(); // Get user role
  const isHalaqahTeacher = useMemo(() => {
    const r = (role || '').toLowerCase().trim();
    const p = (position || '').toLowerCase().trim();
    
    // Jangan batasi jika dia adalah admin, super admin, kepala sekolah, atau tata usaha (TU)
    if (
      r === 'admin' || 
      r === 'super_admin' || 
      r === 'superadmin' || 
      r === 'kepala_sekolah' || 
      r === 'kepala sekolah' || 
      r === 'tu' || 
      r === 'tata_usaha' || 
      r === 'tata usaha' ||
      p.includes('admin') ||
      p.includes('tu') ||
      p.includes('tata usa') ||
      p.includes('kepala sek')
    ) {
      return false;
    }
    
    return (
      r === 'staff' || 
      r === 'user' || 
      r === 'tahfidz' || 
      r === 'guru_tahfidz' || 
      r === 'guru_halaqah' || 
      r === 'guru' ||
      p.includes('halaqah') || 
      p.includes('tahfizh') || 
      p.includes('tahfidz') ||
      punyaPenugasanHalaqah({ assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds })
    );
  }, [role, position, assignedHalaqahId, assignedHalaqahName, assignedHalaqahIds]);

  const isAdmin = useMemo(() => {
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

  const isSuperAdmin = useMemo(() => {
    const userRoles = roles || [];
    return role === 'super_admin' ||
      role === 'superadmin' ||
      userRoles.includes('super_admin') ||
      userRoles.includes('superadmin');
  }, [role, roles]);

  const [selectedDate, setSelectedDate] = useState<Date | undefined>(new Date());
  const [activity, setActivity] = useState<Activity>('Pagi');
  
  const { activeLembaga } = useLembaga();
  const [selectedInstitution, setSelectedInstitution] = useState(() => (activeLembaga && activeLembaga !== 'ALL' ? activeLembaga : 'all'));
  const [selectedClass, setSelectedClass] = useState('all');
  const [selectedDormitory, setSelectedDormitory] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedStatus, setSelectedStatus] = useState('all');

  // Sync selectedInstitution when activeLembaga changes
  useEffect(() => {
    if (activeLembaga && activeLembaga !== 'ALL') {
      setSelectedInstitution(activeLembaga);
    } else {
      setSelectedInstitution('all');
    }
  }, [activeLembaga]);

  // Presensi Halaqah tidak lagi diisi di halaman ini — beri tahu guru tahfizh sekali saja.
  useEffect(() => {
    if (!isHalaqahTeacher || !displayName) return;
    toast({
      title: 'Absen Halaqah pindah ke Halaqah Saya',
      description: 'Presensi harian halaqah kini diisi di menu Halaqah Saya (tab Anggota) agar tidak dobel. Halaman ini khusus absen Pagi, KBM, dan Kembali Pondok.',
      duration: 6000,
    });
  }, [isHalaqahTeacher, displayName, toast]);
  
  const [allAttendance, setAllAttendance] = useState<any[]>([]);
  const [fetchingAttendance, setFetchingAttendance] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isScannerPaused, setIsScannerPaused] = useState(false); // New state for scanner pause
  const [showScanner, setShowScanner] = useState(false);
  const [showFaceScanner, setShowFaceScanner] = useState(false);

  const institutionFilteredStudents = useMemo(() => {
    if (selectedInstitution === 'all') return students;
    return students.filter(s => formatInstitution(s.tingkat) === selectedInstitution);
  }, [students, selectedInstitution]);

  const classes = useMemo(() => {
    const classSet = new Set<string>();
    institutionFilteredStudents.forEach(s => {
      if (s.kelas && s.kelas.trim() !== '') {
        classSet.add(s.kelas.trim());
      }
    });
    return Array.from(classSet).sort();
  }, [institutionFilteredStudents]);


  // Cek apakah ada jadwal kembali pondok yang aktif untuk tanggal yang dipilih
  const activeKembaliSchedule = useMemo(() => {
    if (activity !== 'Kembali Pondok' || !selectedDate || loadingSettings) return null;
    const schedules = (settings as any).kembaliPondokSchedules || [];
    if (schedules.length === 0) return null;
    const sel = new Date(selectedDate);
    sel.setHours(12, 0, 0, 0);
    return schedules.find((s: any) => {
      if (s.isActive === false) return false;
      if (!s.startDate || !s.endDate) return true;
      const [sY, sM, sD] = s.startDate.split('-').map(Number);
      const [eY, eM, eD] = s.endDate.split('-').map(Number);
      const start = new Date(sY, sM - 1, sD, 0, 0, 0);
      const end = new Date(eY, eM - 1, eD, 23, 59, 59);
      return sel >= start && sel <= end;
    }) || null;
  }, [activity, selectedDate, settings, loadingSettings]);

  const isDormitoryMatch = (studentDorm: string | undefined, selectedDorm: string) => {
    if (!selectedDorm || selectedDorm === 'all') return true;
    if (!studentDorm) return false;
    const sDorm = String(studentDorm).trim();
    const selDorm = String(selectedDorm).trim();
    if (sDorm === selDorm) return true;
    
    const normStudent = sDorm.toLowerCase().replace(/[^a-z0-9]/g, '');
    const normSelected = selDorm.toLowerCase().replace(/[^a-z0-9]/g, '');
    if (!normStudent || !normSelected) return false;
    
    return normStudent === normSelected || normStudent.includes(normSelected) || normSelected.includes(normStudent);
  };

  const filteredStudents = useMemo(() => {
    let finalFilteredStudents = institutionFilteredStudents;
    if (isHalaqahTeacher) {
      finalFilteredStudents = finalFilteredStudents.filter(s => s.guruHalaqah && isSameTeacher(s.guruHalaqah, displayName || ''));
    }
    if (activity === 'Kembali Pondok') {
      // Filter by selected dormitory
      if (selectedDormitory !== 'all') {
        finalFilteredStudents = finalFilteredStudents.filter(s => isDormitoryMatch(s.dormitory, selectedDormitory));
      } else {
        // Exclude Non Asrama students if all dormitories selected
        finalFilteredStudents = finalFilteredStudents.filter(s => {
          if (!s.dormitory) return true;
          const d = String(s.dormitory).toLowerCase().trim();
          return d !== 'non asrama' && d !== 'non-asrama' && d !== '-';
        });
      }
    } else {
      if (selectedClass !== 'all') finalFilteredStudents = finalFilteredStudents.filter(s => s.kelas === selectedClass);
    }
    const lowercasedSearchQuery = searchQuery.toLowerCase();
    finalFilteredStudents = finalFilteredStudents.filter(s => s.nama.toLowerCase().includes(lowercasedSearchQuery));

    // Filter berdasarkan status absensi
    if (selectedStatus !== 'all') {
      finalFilteredStudents = finalFilteredStudents.filter(s => {
        const normTarget = String(s.nama || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
        const record = allAttendance.find(r => {
          const recName = getStudentNameFromRecord(r);
          const normRec = recName.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
          return recName === s.nama || normRec === normTarget || (normTarget.length >= 5 && normRec.length >= 5 && (normRec.includes(normTarget) || normTarget.includes(normRec)));
        });
        const status = record?.status || 'Belum Absen';
        return status === selectedStatus;
      });
    }

    return finalFilteredStudents.map(s => s.nama).sort((a, b) => a.localeCompare(b));
  }, [institutionFilteredStudents, activity, selectedClass, selectedDormitory, searchQuery, selectedStatus, allAttendance, isHalaqahTeacher, displayName]);

  const fetchAttendance = useCallback(async (date: Date, currentActivity: Activity) => {
    setFetchingAttendance(true);
    try {
      const yyyymmdd = format(date, 'yyyy-MM-dd');
      const records = await attendanceApi.list({
        date: yyyymmdd,
        aktivitas: currentActivity,
        limit: 2000,
      });
      // Normalise tanggal ke Date object agar komponen downstream tetap bekerja
      const normalised = records.map((r: any) => ({
        ...r,
        tanggal: r.tanggal ? new Date(r.tanggal) : date,
      }));
      setAllAttendance(normalised);
    } catch (err) {
      console.error("Error fetching attendance: ", err);
      toast({ title: 'Gagal memuat data absensi', variant: 'destructive' });
    } finally {
      setFetchingAttendance(false);
    }
  }, [toast]);

  useEffect(() => {
    if (selectedDate) fetchAttendance(selectedDate, activity);
  }, [selectedDate, activity, fetchAttendance]);

  useEffect(() => {
    setSelectedClass('all');
    setSelectedDormitory('all');
  }, [activity]);


  const playBeepSound = useCallback(() => {
    const audio = new Audio('/beep.mp3');
    audio.volume = 0.6;
    audio.play().catch(error => {
      if (error.name !== 'AbortError') {
        console.error("Error playing beep sound:", error);
      }
    });
  }, []);

  const playSirenSound = useCallback(() => {
    const audio = new Audio('/siren.wav');
    audio.volume = 0.5;
    audio.play().catch(error => {
      if (error.name !== 'AbortError') {
        console.error("Error playing siren sound:", error);
      }
    });
  }, []);

  const handleSetStatus = useCallback(async (studentName: string, status: 'Hadir' | 'Sakit' | 'Izin' | 'Alpa') => {
    if (!selectedDate || loadingSettings) return;
    setIsProcessing(true);
    const docId = `${format(selectedDate, 'yyyy-MM-dd')}_${activity}_${studentName}`;

    try {
      const studentDetails = studentDetailsMap.get(studentName) || allStudentsList.find(s => s.nama === studentName || s.id === studentName || (s.nama && s.nama.trim().toLowerCase() === studentName.trim().toLowerCase()));
      if (!studentDetails) {
        toast({ title: 'Data santri tidak ditemukan', description: `Santri dengan nama "${studentName}" tidak ditemukan.`, variant: 'destructive' });
        setIsProcessing(false);
        return;
      }

      const now = new Date();
      let jamMasuk: string | null = null;
      let isLate = false;
      let matchedPoints = 5;
      let matchedSanction = '';
      const isSelectedDateToday = isToday(selectedDate);

      if (status === 'Hadir') {
        // Hanya catat jamMasuk dan hitung keterlambatan jika tanggal yang dipilih adalah HARI INI
        if (isSelectedDateToday) {
          jamMasuk = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
          const cutoffTime = new Date(now);
          
          if (activity === 'Pagi') {
            const morningCutoff = getMorningCutoff(now, settings);
            cutoffTime.setHours(morningCutoff.hour, morningCutoff.minute, 0, 0);
            matchedPoints = morningCutoff.points;
            if (now > cutoffTime) isLate = true;
          } else if (activity === 'Kembali Pondok' && studentDetails.dormitory !== 'Non Asrama') {
            const studentKelas = (studentDetails.kelas || '').trim().toUpperCase();
            const schedules = (settings as any).kembaliPondokSchedules || [];
            
            // Helper: cek apakah selectedDate berada dalam range startDate–endDate jadwal
            const isDateInScheduleRange = (s: any): boolean => {
              if (!s.startDate || !s.endDate) return true; // jika tidak ada range, anggap selalu valid
              const [sY, sM, sD] = s.startDate.split('-').map(Number);
              const [eY, eM, eD] = s.endDate.split('-').map(Number);
              const schedStart = new Date(sY, sM - 1, sD, 0, 0, 0);
              const schedEnd = new Date(eY, eM - 1, eD, 23, 59, 59);
              const sel = new Date(selectedDate!);
              sel.setHours(12, 0, 0, 0);
              return sel >= schedStart && sel <= schedEnd;
            };

            // Prioritaskan jadwal yang: aktif + range tanggal cocok + kelas cocok
            let matched = schedules.find((s: any) =>
              s.isActive !== false &&
              isDateInScheduleRange(s) &&
              (s.targetClasses || []).some((tc: string) => tc.trim().toUpperCase() === studentKelas)
            );

            if (!matched) {
              matched = schedules.find((s: any) =>
                s.isActive !== false &&
                isDateInScheduleRange(s) &&
                (s.targetClasses || []).some((tc: string) => studentKelas.startsWith(tc.trim().toUpperCase()))
              );
            }

            // Fallback: jadwal aktif dalam range tanggal (tanpa filter kelas)
            if (!matched && schedules.length > 0) {
              matched = schedules.find((s: any) => s.isActive !== false && isDateInScheduleRange(s));
            }

            // Fallback terakhir: jadwal aktif manapun (tanpa filter tanggal), untuk kompatibilitas
            if (!matched && schedules.length > 0) {
              matched = schedules.find((s: any) => s.isActive !== false);
            }

            let endDateTime: Date;

            if (matched) {
              const [eYear, eMonth, eDay] = matched.endDate.split('-').map(Number);
              const [eHour, eMin] = matched.endTime.split(':').map(Number);
              endDateTime = new Date(eYear, eMonth - 1, eDay, eHour, eMin, 0);
              matchedPoints = matched.violationPoints ?? 5;
              matchedSanction = matched.violationSanction || '';
            } else {
              // Legacy fallback
              const deadlineHour = settings.kembaliPondok_deadlineHour ?? 17;
              const deadlineMinute = settings.kembaliPondok_deadlineMinute ?? 0;
              if (settings.kembaliPondok_date) {
                const [eYear, eMonth, eDay] = settings.kembaliPondok_date.split('-').map(Number);
                endDateTime = new Date(eYear, eMonth - 1, eDay, deadlineHour, deadlineMinute, 0);
              } else {
                endDateTime = new Date(now);
                endDateTime.setHours(deadlineHour, deadlineMinute, 0, 0);
              }
              matchedPoints = settings.kembaliPondok_violationPoints ?? 5;
              matchedSanction = settings.kembaliPondok_violationSanction || '';
            }

            if (now > endDateTime) isLate = true;
          }
        }
      }

      const newRecord = {
        id: docId,
        namaSantri: studentName,
        status,
        tanggal: selectedDate,
        aktivitas: activity,
        kelas: studentDetails.kelas,
        tingkat: studentDetails.tingkat,
        dormitory: studentDetails.dormitory,
        guruHalaqah: studentDetails.guruHalaqah || null,
        jamMasuk: jamMasuk,
      };

      setAllAttendance(prev => {
        const existingIndex = prev.findIndex(rec => rec.id === docId);
        if (existingIndex > -1) {
          const updated = [...prev];
          updated[existingIndex] = newRecord;
          return updated;
        } else {
          return [newRecord, ...prev];
        }
      });

      const canonicalLembaga = formatInstitution((studentDetails as any).lembaga || studentDetails.tingkat || '');

      await attendanceApi.upsert({
        id: docId,
        studentId: studentDetails.id || (studentDetails as any).id_santri || docId,
        student_id: studentDetails.id || (studentDetails as any).id_santri || docId,
        namaSantri: studentName,
        status,
        tanggal: format(selectedDate, 'yyyy-MM-dd'),
        aktivitas: activity,
        kelas: studentDetails.kelas,
        lembaga: canonicalLembaga,
        dormitory: studentDetails.dormitory,
        guruHalaqah: studentDetails.guruHalaqah || null,
        jamMasuk: jamMasuk,
      });

      if (status === 'Hadir') {
        playBeepSound();
      }

      if (isLate && status === 'Hadir' && (activity === 'Pagi' || activity === 'Kembali Pondok')) {
        playSirenSound();
        let violationType = '';
        let pointsAdded = 0;

        if (activity === 'Pagi') {
          violationType = 'Terlambat Masuk Sekolah';
          pointsAdded = matchedPoints || settings.absenPagi_violationPoints || 1;
        } else if (activity === 'Kembali Pondok') {
          violationType = 'Terlambat Kembali Pondok';
          pointsAdded = matchedPoints;
        }

        if (violationType && pointsAdded > 0) {
          const sanctionText = activity === 'Kembali Pondok' && matchedSanction
            ? `. Sanksi: ${matchedSanction}`
            : '';
          const notifSanctionText = activity === 'Kembali Pondok' && matchedSanction
            ? ` (Sanksi: ${matchedSanction})`
            : '';

          await pelanggaranApi.create({
            studentId: studentDetails.id,
            namaSantri: studentName,
            tanggal: format(now, 'yyyy-MM-dd'),
            lembaga: canonicalLembaga,
            tingkat: canonicalLembaga,
            kelas: studentDetails.kelas,
            jenisPelanggaran: violationType,
            keterangan: `Terlambat absen ${activity} pada ${jamMasuk}${sanctionText}`,
            pointsAdded: pointsAdded,
          });

          addNotification(`Pelanggaran: ${studentName} terlambat absen ${activity} (+${pointsAdded} poin)${notifSanctionText}.`, 'warning', `/students/${encodeURIComponent(studentName)}`);
          await notifyAdmins(
            `Absen terlambat: ${studentName} — ${activity} (+${pointsAdded} poin)${notifSanctionText}`,
            'warning',
            `/students/${encodeURIComponent(studentName)}`
          );
          // Satu notifikasi gabungan yang jelas
          toast({
            title: 'Hadir (Terlambat) ⚠️',
            description: `${studentName} tercatat Hadir (${jamMasuk}). Poin pelanggaran +${pointsAdded}${notifSanctionText}.`,
            variant: 'warning',
            duration: 4000
          });
        }
      } else {
        // Notifikasi hadir normal tepat waktu
        toast({
          title: 'Presensi Berhasil ✨',
          description: `${studentName} ditandai sebagai ${status} (${jamMasuk || ''}).`,
          duration: 2500,
          variant: 'success'
        });
      }
      
      fetchAttendance(selectedDate, activity);
    } catch (error) {
      console.error("Error setting status:", error);
      const errMsg = error instanceof Error ? error.message : 'Gagal menyimpan absensi';
      toast({ title: 'Gagal menyimpan absensi', description: errMsg, variant: 'destructive' });
      fetchAttendance(selectedDate, activity);
    } finally {
      setIsProcessing(false);
    }
  }, [selectedDate, loadingSettings, studentDetailsMap, allStudentsList, activity, settings, toast, addNotification, notifyAdmins, fetchAttendance, playBeepSound, playSirenSound]);

  const handleDeleteAttendance = useCallback(async (recordId: string, studentName: string, activity: string, date: Date) => {
    if (!isAdmin) {
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menghapus data absensi.', variant: 'destructive' });
      return;
    }
    setIsProcessing(true);
    try {
      await attendanceApi.delete(recordId);
      setAllAttendance(prev => prev.filter(rec => rec.id !== recordId));
      toast({ title: 'Absensi Dihapus', description: `Catatan absensi untuk ${studentName} pada ${format(date, 'dd/MM/yyyy')} (${activity}) telah dihapus.`, variant: 'success' });
      addNotification(`Absensi dihapus: ${studentName} - ${activity} pada ${format(date, 'dd/MM/yyyy')}.`, 'error');
      await notifyAdmins(
        `Absensi dihapus: ${studentName} — ${activity} (${format(date, 'dd/MM/yyyy')})`,
        'error',
        '/absen'
      );
    } catch (error) {
      console.error("Error deleting attendance record:", error);
      toast({ title: 'Gagal menghapus absensi', variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  }, [role, toast, addNotification, notifyAdmins]);

  const handleEditAttendance = useCallback(async (recordId: string, newJamMasuk: string, newStatus: string) => {
    if (!isSuperAdmin) {
      toast({ title: 'Akses Ditolak', description: 'Hanya Super Admin yang dapat mengedit data absensi.', variant: 'destructive' });
      return;
    }
    try {
      await attendanceApi.update(recordId, {
        jamMasuk: newJamMasuk,
        status: newStatus,
      });
      setAllAttendance(prev => prev.map(rec =>
        rec.id === recordId ? { ...rec, jamMasuk: newJamMasuk, status: newStatus } : rec
      ));
      toast({ title: '✅ Absensi Diperbarui', description: `Jam masuk & status berhasil diubah.`, variant: 'success' });
    } catch (error) {
      console.error('Error editing attendance:', error);
      toast({ title: 'Gagal mengedit absensi', variant: 'destructive' });
    }
  }, [isSuperAdmin, toast]);

  const handleScanSuccess = useCallback(async (decodedText: string) => {
    if (isProcessing) return;

    const scannedId = decodedText.trim();
    if (!scannedId) return;

    setIsProcessing(true);
    setIsScannerPaused(true);

    const clean = scannedId.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const bytes = clean.match(/.{1,2}/g);
    const revClean = (bytes && (bytes.length === 4 || bytes.length === 7)) ? [...bytes].reverse().join('') : '';

    const foundStudent =
      nfcUidMap?.get(scannedId) ??
      nfcUidMap?.get(clean) ??
      (revClean ? nfcUidMap?.get(revClean) : undefined) ??
      allStudentsList.find(student =>
        student.nik === scannedId ||
        student.nis === scannedId ||
        student.nisn === scannedId ||
        student.id === scannedId ||
        ((student as any).nfcUid && matchNfcUids((student as any).nfcUid, scannedId))
      );

    if (foundStudent) {
      await handleSetStatus(foundStudent.nama, 'Hadir');
    } else {
      toast({
        title: 'ID / Kartu Tidak Dikenali',
        description: `Kode "${scannedId}" tidak terdaftar di database santri. Silakan daftarkan kartu ini di menu Registrasi Kartu.`,
        variant: 'destructive',
        duration: 4000,
      });
    }

    setTimeout(() => {
      setIsScannerPaused(false);
      setIsProcessing(false);
    }, 1500); // 1.5-second cooldown
  }, [isProcessing, nfcUidMap, allStudentsList, handleSetStatus, toast]);

  // Aktifkan pemindaian NFC/RFID otomatis di halaman Absen Utama
  useNfcScanner(handleScanSuccess);

  const handleFaceMatch = useCallback(async (matchedStudent: { id: string; nama: string; kelas?: string; tingkat?: string }, distance: number) => {
    if (isProcessing) return;
    const student = studentDetailsMap.get(matchedStudent.nama) || allStudentsList.find(s => s.id === matchedStudent.id || s.nama === matchedStudent.nama);
    if (student) {
      await handleSetStatus(student.nama, 'Hadir');
    }
  }, [isProcessing, studentDetailsMap, allStudentsList, handleSetStatus]);

  const handleScanFailure = useCallback((errorMessage: string) => {
    toast({
      title: 'Gagal Memindai QR',
      description: errorMessage,
      variant: 'destructive',
      duration: 3000,
    });
  }, [toast]);

  const resetFilters = useCallback(() => {
    setSelectedInstitution('all');
    setSelectedClass('all');
    setSelectedDormitory('all');
    setSearchQuery('');
    setSelectedStatus('all');
    setSelectedDate(new Date());
  }, []);

  const handleDownloadPdf = useCallback(() => {
    if (!selectedDate) {
      toast({ title: 'Pilih tanggal terlebih dahulu', variant: 'destructive' });
      return;
    }
    const studentDetailsForPdf = new Map<string, { kelas: string; tingkat: string; dormitory: string }>();
    students.forEach(s => studentDetailsForPdf.set(s.nama, { kelas: s.kelas, tingkat: s.tingkat, dormitory: s.dormitory }));
    generateAttendancePDF(
      filteredStudents,
      allAttendance,
      studentDetailsForPdf,
      selectedDate,
      activity,
      {
        institution: selectedInstitution,
        kelas: selectedClass,
        dormitory: selectedDormitory,
        status: selectedStatus
      }
    );
  }, [selectedDate, students, filteredStudents, allAttendance, activity, toast, selectedInstitution, selectedClass, selectedDormitory, selectedStatus]);

  return (
    <div className="min-h-screen bg-background p-2.5 sm:p-4 space-y-3">

      {/* ── UNIFIED COMPACT TOP CONTROL BAR ── */}
      <div className="rounded-xl border border-border bg-card px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 shadow-sm">
        {/* Left: Activity Tabs & Title */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 mr-2">
            <span className="px-2 py-0.5 rounded-md bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 text-[10px] font-bold tracking-widest uppercase border border-emerald-500/30">
              Presensi
            </span>
            <span className="text-foreground text-xs font-extrabold hidden md:inline">
              Santri At-Tauhid
            </span>
          </div>

          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
            {(['Pagi', 'KBM', 'Kembali Pondok'] as Activity[]).map((act) => {
              const icons: Record<Activity, string> = {
                Pagi: '🌅', KBM: '📚', 'Kembali Pondok': '🏠'
              };
              const isActive = activity === act;
              return (
                <button
                  key={act}
                  id={`activity-${act.toLowerCase().replace(' ', '-')}`}
                  onClick={() => setActivity(act)}
                  className={cn(
                    'flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0',
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-500/25 font-black dark:bg-emerald-500 dark:text-slate-950'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70 hover:text-foreground border border-border'
                  )}
                >
                  <span>{icons[act]}</span>
                  <span>{act}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Quick Action Buttons */}
        <div className="flex items-center gap-1.5 ml-auto">
          <button
            onClick={() => navigate('/nfc-absen')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 border border-indigo-500/30 hover:bg-indigo-500/25"
          >
            <Nfc size={14} />
            <span className="hidden sm:inline">Mode Tap NFC</span>
          </button>

          <button
            onClick={() => {
              setShowFaceScanner(prev => !prev);
              if (!showFaceScanner) setShowScanner(false);
            }}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border",
              showFaceScanner 
                ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/25" 
                : "bg-muted text-muted-foreground border-border hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <Sparkles size={14} className="text-emerald-600 dark:text-emerald-400" />
            <span>{showFaceScanner ? "Tutup Wajah" : "Scan Wajah"}</span>
          </button>

          <button
            onClick={() => {
              setShowScanner(prev => !prev);
              if (!showScanner) setShowFaceScanner(false);
            }}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all border",
              showScanner 
                ? "bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30 hover:bg-sky-500/25" 
                : "bg-muted text-muted-foreground border-border hover:bg-muted/70 hover:text-foreground"
            )}
          >
            <Camera size={14} />
            <span>{showScanner ? "Tutup QR" : "Kamera QR"}</span>
          </button>

          {isSuperAdmin && (
            <button
              onClick={() => navigate('/nfc-registrasi')}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition-all bg-purple-500/15 text-purple-700 dark:text-purple-300 border border-purple-500/30 hover:bg-purple-500/25"
              title="Registrasi Kartu NFC"
            >
              <CreditCard size={14} />
              <span className="hidden md:inline">Registrasi</span>
            </button>
          )}
        </div>
      </div>

      {/* ── MAIN CONTENT GRID: Face Scanner / QR Scanner + Attendance List ── */}
      <div className={cn(
        "grid gap-3 transition-all duration-300",
        (showScanner || showFaceScanner) ? "lg:grid-cols-12" : "grid-cols-1"
      )}>

        {/* Collapsible Face Scanner Card */}
        {showFaceScanner && (
          <div className="lg:col-span-4 self-start">
            <FaceScannerCard
              onFaceMatch={handleFaceMatch}
              isProcessing={isProcessing}
              onClose={() => setShowFaceScanner(false)}
              title="Scan Wajah Absensi"
              description={`Arahkan kamera ke santri untuk absensi sesi ${activity}.`}
            />
          </div>
        )}

        {/* Collapsible QR Scanner Card */}
        {showScanner && (
          <div className="lg:col-span-4 rounded-xl border border-border bg-card overflow-hidden shadow-sm self-start">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-muted/40">
              <div className="flex items-center gap-2">
                <div className="p-1.5 rounded-lg bg-sky-500/15 text-sky-600 dark:text-sky-400">
                  <Camera size={14} />
                </div>
                <div>
                  <h2 className="text-xs font-bold text-foreground uppercase tracking-wider">Pemindai QR / Barcode</h2>
                </div>
              </div>
              <button
                onClick={() => setShowScanner(false)}
                className="text-muted-foreground hover:text-foreground p-1 text-xs font-bold"
                title="Tutup Pemindai"
              >
                ✕
              </button>
            </div>
            <div className="p-3">
              <QrScannerCard
                onScanSuccess={handleScanSuccess}
                onScanFailure={handleScanFailure}
                isProcessing={isProcessing}
                isScannerPaused={isScannerPaused}
              />
            </div>
          </div>
        )}

        {/* Attendance List Container */}
        <div className={cn(
          "rounded-xl border border-border bg-card overflow-hidden shadow-sm flex flex-col",
          (showScanner || showFaceScanner) ? "lg:col-span-8" : "col-span-full"
        )}>
          {/* Top Bar with Live Count */}
          <div className="px-3.5 py-2 border-b border-border flex items-center justify-between bg-muted/40">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <h2 className="text-xs font-bold text-foreground">
                Daftar Santri · <span className="text-emerald-600 dark:text-emerald-400 font-extrabold">{activity}</span>
              </h2>
            </div>
            <div className="flex items-center gap-2 text-xs font-semibold text-muted-foreground">
              <span>{loadingStudents ? 'Memuat...' : `${filteredStudents.length} Santri`}</span>
            </div>
          </div>

          <div className="p-0 flex-1 flex flex-col">
            <AttendanceFilters
              selectedDate={selectedDate}
              setSelectedDate={setSelectedDate}
              selectedInstitution={selectedInstitution}
              setSelectedInstitution={setSelectedInstitution}
              selectedClass={selectedClass}
              setSelectedClass={setSelectedClass}
              selectedDormitory={selectedDormitory}
              setSelectedDormitory={setSelectedDormitory}
              selectedStatus={selectedStatus}
              setSelectedStatus={setSelectedStatus}
              searchQuery={searchQuery}
              setSearchQuery={setSearchQuery}
              institutions={institutions}
              classes={classes}
              dormitoryOptions={dormitoryOptions}
              resetFilters={resetFilters}
              onDownloadPdf={handleDownloadPdf}
              canDownload={filteredStudents.length > 0}
              isReturnDormitoryActivity={activity === 'Kembali Pondok'}
            />
            
            <div className="p-2 sm:p-3 flex-1 flex flex-col space-y-2">
              {/* Warnings / Active Schedule Banner */}
              {activity === 'Pagi' && !loadingSettings && (() => {
                const morningCutoff = getMorningCutoff(selectedDate || new Date(), settings);
                const dayName = selectedDate ? format(selectedDate, 'EEEE', { locale: id }) : '';
                return (
                  <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs">
                    <span>⏰</span>
                    <span className="font-semibold">
                      Batas Absen Pagi {dayName ? `Hari ${dayName}` : ''}:{' '}
                      <strong className="font-mono text-emerald-800 dark:text-emerald-200">
                        {String(morningCutoff.hour).padStart(2, '0')}:{String(morningCutoff.minute).padStart(2, '0')} WIB
                      </strong>
                    </span>
                    {morningCutoff.isCustomDay && (
                      <span className="text-[10px] bg-emerald-600 px-2 py-0.5 rounded-full text-white font-bold ml-1">
                        Jadwal Khusus Hari {dayName}
                      </span>
                    )}
                    <span className="text-emerald-700/70 dark:text-emerald-400/70 ml-auto font-mono text-[11px]">
                      (+{morningCutoff.points} Poin Pelanggaran)
                    </span>
                  </div>
                );
              })()}

              {activity === 'Kembali Pondok' && !loadingSettings && !activeKembaliSchedule && (settings as any).kembaliPondokSchedules?.length > 0 && (
                <div className="flex items-start gap-2 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs">
                  <span className="text-sm shrink-0">⚠️</span>
                  <div>
                    <p className="font-bold">Tidak ada jadwal kembali pondok untuk tanggal ini</p>
                    <p className="mt-0.5 text-amber-700/80 dark:text-amber-400/80 leading-relaxed text-[11px]">
                      Tanggal {selectedDate ? format(selectedDate, 'dd/MM/yyyy') : '-'} tidak masuk jadwal aktif. Keterlambatan dihitung dari jadwal terdekat.
                    </p>
                  </div>
                </div>
              )}

              {activity === 'Kembali Pondok' && !loadingSettings && activeKembaliSchedule && (
                <div className="flex items-center gap-2 p-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-emerald-700 dark:text-emerald-300 text-xs">
                  <span>📅</span>
                  <span className="font-bold">{activeKembaliSchedule.name}</span>
                  <span className="text-emerald-700/70 dark:text-emerald-400/70 ml-auto font-mono text-[11px]">
                    Batas: {activeKembaliSchedule.endDate} {activeKembaliSchedule.endTime} WIB
                  </span>
                </div>
              )}

              {/* Live Attendance List */}
              <div className="flex-1">
                <AttendanceList
                  students={filteredStudents}
                  attendanceRecords={allAttendance}
                  loading={loadingStudents || fetchingAttendance}
                  isProcessing={isProcessing}
                  onSetStatus={handleSetStatus}
                  onDeleteAttendance={handleDeleteAttendance}
                  onEditAttendance={handleEditAttendance}
                  userRole={role}
                />
              </div>

              {/* Clean Summary Stats Strip */}
              {filteredStudents.length > 0 && (() => {
                const summary = { Hadir: 0, Sakit: 0, Izin: 0, Alpa: 0, BelumAbsen: 0, TotalSantri: filteredStudents.length };
                filteredStudents.forEach(s => {
                  const normTarget = String(s || '').toLowerCase().trim().replace(/[^a-z0-9]/g, '');
                  const record = allAttendance.find(r => {
                    const recName = getStudentNameFromRecord(r);
                    const normRec = recName.toLowerCase().trim().replace(/[^a-z0-9]/g, '');
                    return recName === s || normRec === normTarget || (normTarget.length >= 5 && normRec.length >= 5 && (normRec.includes(normTarget) || normTarget.includes(normRec)));
                  });
                  if (record) {
                    if (record.status === 'Hadir') summary.Hadir++;
                    else if (record.status === 'Sakit') summary.Sakit++;
                    else if (record.status === 'Izin') summary.Izin++;
                    else if (record.status === 'Alpa') summary.Alpa++;
                  } else {
                    summary.BelumAbsen++;
                  }
                });

                return (
                  <div className="pt-2 border-t border-border">
                    <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5">
                      <div className="py-1 px-2 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-center">
                        <span className="text-xs font-black text-emerald-600 dark:text-emerald-400">{summary.Hadir}</span>
                        <span className="text-[10px] text-emerald-600/80 dark:text-emerald-500/80 font-medium ml-1">Hadir</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-muted border border-border text-center">
                        <span className="text-xs font-black text-foreground">{summary.BelumAbsen}</span>
                        <span className="text-[10px] text-muted-foreground font-medium ml-1">Belum</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-amber-500/10 border border-amber-500/20 text-center">
                        <span className="text-xs font-black text-amber-600 dark:text-amber-400">{summary.Sakit}</span>
                        <span className="text-[10px] text-amber-600/80 dark:text-amber-500/80 font-medium ml-1">Sakit</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-sky-500/10 border border-sky-500/20 text-center">
                        <span className="text-xs font-black text-sky-600 dark:text-sky-400">{summary.Izin}</span>
                        <span className="text-[10px] text-sky-600/80 dark:text-sky-500/80 font-medium ml-1">Izin</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-center">
                        <span className="text-xs font-black text-rose-600 dark:text-rose-400">{summary.Alpa}</span>
                        <span className="text-[10px] text-rose-600/80 dark:text-rose-500/80 font-medium ml-1">Alpa</span>
                      </div>
                      <div className="py-1 px-2 rounded-lg bg-indigo-500/10 border border-indigo-500/20 text-center">
                        <span className="text-xs font-black text-indigo-600 dark:text-indigo-300">{summary.TotalSantri}</span>
                        <span className="text-[10px] text-indigo-600/80 dark:text-indigo-400/80 font-medium ml-1">Total</span>
                      </div>
                    </div>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
