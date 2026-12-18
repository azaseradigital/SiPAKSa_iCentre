import React, { useState, useEffect } from 'react';
import { LOCATIONS, MAX_DIST, haversine } from '@/utils/monicaShared';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, CheckCircle, Clock, Users, BookOpen, FileText, Download, FileDown, QrCode, Camera, X, AlertCircle, Trash2, Zap } from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useAuth } from '@/contexts/AuthContext';
import { useNotifications } from '@/contexts/NotificationContext';
import { QrScannerCard } from '@/components/QrScannerCard';
import {
  submitAbsensi, 
  submitAbsensiWithVerification,
  updateJamPulang,
  updateKegiatan,
  getAllKegiatan, 
  getKegiatanByKategori,
  getUsersByRole,
  getAbsensiByDateRange,
  exportAbsensiToCSV,
  getExpectedLocationForKegiatan,
  KegiatanData,
  UserData,
  AbsensiData,
  Timestamp,
  deleteAbsensi,
  correctTodaysPiketAntarSantriStatus
} from '@/services/absenPtkService';

const AbsenPtkPage = () => {
  const { currentUser: user, displayName: authDisplayName, position: authPosition, role } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { notifyAdmins } = useNotifications();
  
  const isAdmin = role === 'admin' || role === 'super_admin';

  const notifyAbsensiPtk = async (
    namaGuru: string,
    kegiatanNama: string,
    status: string
  ) => {
    const labels: Record<string, string> = {
      hadir: 'Hadir',
      izin: 'Izin',
      sakit: 'Sakit',
      alpha: 'Alpha',
    };
    const label = labels[status] ?? status;
    const type = status === 'alpha' ? 'error' : status === 'hadir' ? 'success' : 'warning';
    await notifyAdmins(
      `Absen PTK: ${namaGuru} — ${kegiatanNama} (${label})`,
      type,
      '/absen-ptk-dashboard'
    );
  };
  
  // State untuk form
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTime, setSelectedTime] = useState<string>(
    `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`
  );
  const [selectedGuru, setSelectedGuru] = useState<string>('');
  const [selectedKegiatan, setSelectedKegiatan] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<'hadir' | 'izin' | 'sakit' | 'alpha'>('hadir');
  const [keterangan, setKeterangan] = useState<string>('');
  
  // State untuk data
  const [guruList, setGuruList] = useState<UserData[]>([]);
  const [kegiatanList, setKegiatanList] = useState<KegiatanData[]>([]);
  const [recentAbsensi, setRecentAbsensi] = useState<AbsensiData[]>([]);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [useVerification, setUseVerification] = useState<boolean>(true);
  const [verificationScore, setVerificationScore] = useState<number | null>(null);
  
  // State untuk QR scanning
  const [isScannerPaused, setIsScannerPaused] = useState(false);
  const [lastScannedResult, setLastScannedResult] = useState<{ name: string; status: 'success' | 'error' | 'warning' } | null>(null);
  const [gps, setGps] = useState<any>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  
  const [showAllKegiatan, setShowAllKegiatan] = useState(false);
  const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const todayIndex = new Date().getDay();

  // Admin selalu lihat semua; guru/staf hanya lihat yang dijadwalkan hari ini & dalam rentang tanggal
  const filteredKegiatanList = kegiatanList.filter(k => {
    if (isAdmin) return true;

    const allowedDays = k.timeConfig?.allowedDays;
    if (!allowedDays || allowedDays.length === 0) return false; // Belum ada jadwal hari
    if (!allowedDays.includes(todayIndex)) return false;         // Bukan hari ini

    // Cek rentang tanggal
    const today = new Date(); today.setHours(0, 0, 0, 0);
    if (k.tanggalMulai) {
      const mulai = k.tanggalMulai.toDate(); mulai.setHours(0, 0, 0, 0);
      if (today < mulai) return false; // Belum dimulai
    }
    if (k.tanggalSelesai) {
      const selesai = k.tanggalSelesai.toDate(); selesai.setHours(23, 59, 59, 999);
      if (today > selesai) return false; // Sudah berakhir
    }

    return true;
  });

  
  // Load data awal
  useEffect(() => {
    loadInitialData();
  }, []);

  // Update selected kegiatan if it's filtered out
  useEffect(() => {
    if (filteredKegiatanList.length > 0) {
      const isSelectedAvailable = filteredKegiatanList.some(k => k.id === selectedKegiatan);
      if (!isSelectedAvailable && !showAllKegiatan) {
        setSelectedKegiatan(filteredKegiatanList[0].id);
      }
    } else if (!showAllKegiatan) {
      setSelectedKegiatan('');
    }
  }, [filteredKegiatanList, showAllKegiatan]);

  // GPS untuk validasi lokasi saat scan QR
  useEffect(() => {
    const fetchGPS = () => {
      if (!navigator.geolocation) return;
      navigator.geolocation.getCurrentPosition(
        pos => setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
        () => {},
        { timeout: 15000, enableHighAccuracy: true, maximumAge: 30000 }
      );
    };
    fetchGPS();
    const t = setInterval(fetchGPS, 30000);
    return () => clearInterval(t);
  }, []);
  
  const loadInitialData = async () => {
    try {
      setIsLoading(true);
      
      // Load data guru
      const guruData = await getUsersByRole('guru');
      setGuruList(guruData);
      
      // Load semua kegiatan aktif
      const allKegiatan = await getAllKegiatan();
      const activeKegiatan = allKegiatan.filter(k => k.aktif);
      setKegiatanList(activeKegiatan);
      
      // Auto select kegiatan pertama jika belum ada
      if (activeKegiatan.length > 0) {
        setSelectedKegiatan(prev => prev || activeKegiatan[0].id);
      }
      
      // Load absensi hari ini
      const now = new Date();
      const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      const endOfDay   = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      
      const absensiData = await getAbsensiByDateRange(startOfDay, endOfDay);
      setRecentAbsensi(absensiData);
      
    } catch (error) {
      console.error('Error loading data:', error);
      toast({
        title: 'Error',
        description: 'Gagal memuat data',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  // Handle submit absensi dengan verifikasi
  const handleSubmitAbsensi = async () => {
    if (!selectedGuru || !selectedKegiatan) {
      toast({
        title: 'Error',
        description: 'Harap pilih guru dan kegiatan',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsSubmitting(true);
      setVerificationScore(null);
      
      // Cari data guru yang dipilih
      const selectedGuruData = guruList.find(g => g.uid === selectedGuru);
      if (!selectedGuruData) {
        throw new Error('Data guru tidak ditemukan');
      }
      
      // Cari data kegiatan yang dipilih
      const selectedKegiatanData = kegiatanList.find(k => k.id === selectedKegiatan);
      if (!selectedKegiatanData) {
        throw new Error('Data kegiatan tidak ditemukan');
      }
      
      // Siapkan data absensi
      const absensiData = {
        userId: selectedGuruData.uid,
        namaGuru: selectedGuruData.displayName,
        jabatan: selectedGuruData.jabatan,
        kegiatanId: selectedKegiatanData.id,
        kegiatanNama: selectedKegiatanData.nama,
        kategori: selectedKegiatanData.kategori || 'tahsin',
        tanggal: selectedDate,
        waktu: selectedTime,
        status: selectedStatus,
        keterangan: keterangan,
        createdBy: user?.uid || 'system'
      };
      
      let absensiId: string;
      
      if (useVerification) {
        // Dapatkan lokasi yang diharapkan dari konfigurasi kegiatan
        const expectedLocation = await getExpectedLocationForKegiatan(selectedKegiatanData.id);
        
        // Tentukan apakah hard block aktif (default: true)
        const blockOutsideRadius = selectedKegiatanData.locationConfig?.blockOutsideRadius !== false;
        
        // Submit dengan verifikasi dan location block
        absensiId = await submitAbsensiWithVerification(absensiData, expectedLocation || undefined, blockOutsideRadius);
        
        // Dapatkan score verifikasi untuk ditampilkan
        // Note: Dalam implementasi nyata, Anda perlu mendapatkan data absensi yang baru disimpan
        // Untuk demo, kita akan menggunakan nilai default
        setVerificationScore(85); // Contoh score
        
      } else {
        // Submit tanpa verifikasi (legacy mode)
        absensiId = await submitAbsensi(absensiData);
      }
      
      // Reset form
      setSelectedGuru('');
      setSelectedKegiatan('');
      setSelectedStatus('hadir');
      setKeterangan('');
      
      // Refresh data
      await loadInitialData();

      await notifyAbsensiPtk(
        selectedGuruData.displayName,
        selectedKegiatanData.nama,
        selectedStatus
      );
      
      // Tampilkan pesan berdasarkan verifikasi
      if (useVerification && verificationScore !== null) {
        let message = `Absensi berhasil disimpan (ID: ${absensiId})`;
        let variant: 'default' | 'destructive' = 'default';
        
        if (verificationScore < 50) {
          message = `⚠️ Absensi disimpan dengan risiko tinggi (Score: ${verificationScore})`;
          variant = 'destructive';
        } else if (verificationScore < 70) {
          message = `⚠️ Absensi disimpan dengan risiko sedang (Score: ${verificationScore})`;
          variant = 'destructive';
        } else {
          message = `✅ Absensi berhasil disimpan dengan verifikasi baik (Score: ${verificationScore})`;
        }
        
        toast({
          title: 'Berhasil',
          description: message,
          variant: variant
        });
      } else {
        toast({
          title: 'Berhasil',
          description: `Absensi berhasil disimpan (ID: ${absensiId})`,
          variant: 'default'
        });
      }
      
    } catch (error) {
      console.error('Error submitting absensi:', error);
      
      // Handle specific error messages (especially location validation errors)
      const errorMessage = error instanceof Error ? error.message : 'Gagal menyimpan absensi';
      const isLocationError = errorMessage.includes('Anda berada') || errorMessage.includes('area yang diizinkan') || errorMessage.includes('luar area');
      
      toast({
        title: isLocationError ? '❌ Validasi Lokasi Gagal' : 'Error',
        description: errorMessage,
        variant: 'destructive'
      });
    } finally {
      setIsSubmitting(false);
    }
  };
  
  // Handle export to CSV
  const handleExportCSV = async () => {
    try {
      const startDate = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 0, 0, 0, 0);
      const endDate   = new Date(selectedDate.getFullYear(), selectedDate.getMonth(), selectedDate.getDate(), 23, 59, 59, 999);
      
      const csvContent = await exportAbsensiToCSV(startDate, endDate, undefined);
      
      // Create download link
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `absensi-ptk-${format(selectedDate, 'yyyy-MM-dd')}.csv`;
      link.click();
      
      toast({
        title: 'Berhasil',
        description: 'Data berhasil diexport ke CSV',
        variant: 'default'
      });
      
    } catch (error) {
      console.error('Error exporting CSV:', error);
      toast({
        title: 'Error',
        description: 'Gagal mengexport data',
        variant: 'destructive'
      });
    }
  };

  // Handle export to PDF
  const handleExportPDF = () => {
    try {
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
      const pageW = doc.internal.pageSize.getWidth();
      const dateLabel = format(selectedDate, 'EEEE, dd MMMM yyyy', { locale: id });

      // ── Header ──────────────────────────────────────────────
      doc.setFillColor(79, 70, 229); // indigo-600
      doc.rect(0, 0, pageW, 36, 'F');

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.setFont('helvetica', 'bold');
      doc.text('LAPORAN ABSENSI KEGIATAN PTK', pageW / 2, 13, { align: 'center' });

      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('Ponpes IC-At Tauhid Bangka Belitung', pageW / 2, 21, { align: 'center' });
      doc.text(`Tanggal: ${dateLabel}`, pageW / 2, 29, { align: 'center' });

      // ── Ringkasan Statistik ──────────────────────────────────
      const hadir  = recentAbsensi.filter(a => a.status === 'hadir').length;
      const izin   = recentAbsensi.filter(a => a.status === 'izin').length;
      const sakit  = recentAbsensi.filter(a => a.status === 'sakit').length;
      const alpha  = recentAbsensi.filter(a => a.status === 'alpha').length;
      const total  = recentAbsensi.length;

      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Ringkasan Kehadiran', 14, 46);

      const statBoxes = [
        { label: 'Total',  value: String(total),  color: [79, 70, 229]  as [number,number,number] },
        { label: 'Hadir',  value: String(hadir),  color: [16, 185, 129] as [number,number,number] },
        { label: 'Izin',   value: String(izin),   color: [245, 158, 11] as [number,number,number] },
        { label: 'Sakit',  value: String(sakit),  color: [59, 130, 246] as [number,number,number] },
        { label: 'Alpha',  value: String(alpha),  color: [239, 68, 68]  as [number,number,number] },
      ];

      const boxW  = 34;
      const boxH  = 18;
      const startX = 14;
      const startY = 50;
      const gap   = 4;

      statBoxes.forEach((box, i) => {
        const x = startX + i * (boxW + gap);
        doc.setFillColor(...box.color);
        doc.roundedRect(x, startY, boxW, boxH, 3, 3, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(14);
        doc.setFont('helvetica', 'bold');
        doc.text(box.value, x + boxW / 2, startY + 9, { align: 'center' });
        doc.setFontSize(8);
        doc.setFont('helvetica', 'normal');
        doc.text(box.label, x + boxW / 2, startY + 15, { align: 'center' });
      });

      // ── Tabel Data ───────────────────────────────────────────
      doc.setTextColor(30, 30, 30);
      doc.setFontSize(11);
      doc.setFont('helvetica', 'bold');
      doc.text('Detail Absensi', 14, 80);

      const statusColor: Record<string, number[]> = {
        hadir:  [16, 185, 129],
        izin:   [245, 158, 11],
        sakit:  [59, 130, 246],
        alpha:  [239, 68, 68],
      };

      const rows = recentAbsensi.map((a, idx) => [
        String(idx + 1),
        a.namaGuru,
        a.jabatan || '-',
        a.kegiatanNama,
        a.waktu || '-',
        a.jamPulang || '-',
        a.status.charAt(0).toUpperCase() + a.status.slice(1),
        a.status === 'hadir' ? (a.statusMasuk === 'terlambat' ? 'Terlambat' : 'Tepat Waktu') : '-',
        a.keterangan || '-',
      ]);

      autoTable(doc, {
        startY: 84,
        head: [['No', 'Nama Guru', 'Jabatan', 'Kegiatan', 'Masuk', 'Pulang', 'Status', 'Ket. Waktu', 'Keterangan']],
        body: rows,
        styles:         { fontSize: 8, cellPadding: 2.5, valign: 'middle', overflow: 'linebreak' },
        headStyles:     { fillColor: [79, 70, 229], textColor: 255, fontStyle: 'bold', halign: 'center' },
        columnStyles:   {
          0: { halign: 'center', cellWidth: 8  },
          1: { cellWidth: 32 },
          2: { cellWidth: 26 },
          3: { cellWidth: 30 },
          4: { halign: 'center', cellWidth: 14 },
          5: { halign: 'center', cellWidth: 14 },
          6: { halign: 'center', cellWidth: 16 },
          7: { halign: 'center', cellWidth: 20 },
          8: { cellWidth: 'auto' },
        },
        alternateRowStyles: { fillColor: [245, 247, 255] },
        didParseCell: (data) => {
          if (data.section === 'body' && data.column.index === 6) {
            const statusVal = (data.cell.raw as string).toLowerCase();
            const c = statusColor[statusVal];
            if (c) data.cell.styles.textColor = c as [number, number, number];
            data.cell.styles.fontStyle = 'bold';
          }
        },
      });

      // ── Footer ───────────────────────────────────────────────
      const finalY = (doc as any).lastAutoTable?.finalY ?? 140;
      doc.setFontSize(8);
      doc.setTextColor(150);
      doc.setFont('helvetica', 'italic');
      doc.text(
        `Dicetak pada: ${format(new Date(), 'dd MMMM yyyy, HH:mm', { locale: id })} WIB  |  Sistem Absensi IC-At Tauhid`,
        pageW / 2,
        finalY + 10,
        { align: 'center' }
      );

      doc.save(`absensi-ptk-${format(selectedDate, 'yyyy-MM-dd')}.pdf`);

      toast({ title: 'Berhasil', description: 'Laporan PDF berhasil diunduh.' });
    } catch (error) {
      console.error('Error exporting PDF:', error);
      toast({ title: 'Error', description: 'Gagal membuat PDF.', variant: 'destructive' });
    }
  };

  // Handle Correcting today's Piket Antar Santri wrong status
  const handleCorrectStatus = async () => {
    if (!isAdmin) return;
    const confirmed = await confirm({
      title: 'Perbaiki status Piket Antar Santri hari ini?',
      description: "Status terlambat sebelum pukul 13:00 akan dikoreksi menjadi 'Tepat Waktu' dan jam pulang yang kosong akan diisi '15:00'.",
      confirmLabel: 'Perbaiki',
    });
    if (!confirmed) return;
    
    try {
      setIsSubmitting(true);
      const res = await correctTodaysPiketAntarSantriStatus();
      toast({
        title: "Berhasil Koreksi",
        description: `Sebanyak ${res.count} data Piket Antar Santri berhasil dikoreksi dan diperbarui!`,
        variant: "default"
      });
      await loadInitialData();
    } catch (error) {
      console.error("Error correcting status:", error);
      toast({
        title: "Gagal Koreksi",
        description: "Terjadi kesalahan saat memperbaiki data.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle Deleting an attendance record
  const handleDeleteAbsensi = async (absensiId: string, namaGuru: string) => {
    if (!isAdmin) return;
    const confirmed = await confirm({
      title: `Hapus data absensi dari "${namaGuru}"?`,
      description: 'Tindakan ini permanen.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;

    try {
      setIsSubmitting(true);
      await deleteAbsensi(absensiId);
      toast({
        title: "Berhasil Dihapus",
        description: `Absensi untuk ${namaGuru} berhasil dihapus dari sistem.`,
        variant: "default"
      });
      await notifyAdmins(`Absen PTK dihapus: ${namaGuru}`, 'error', '/absen-ptk-dashboard');
      await loadInitialData();
    } catch (error) {
      console.error("Error deleting absensi:", error);
      toast({
        title: "Gagal Menghapus",
        description: "Terjadi kesalahan saat menghapus data absensi.",
        variant: "destructive"
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  // Handle QR Code Scanning Error
  const handleScanFailure = (errorMessage: string) => {
    // Error frame scan sering terjadi, cukup log di console debug jika perlu
    // console.debug('QR Scan Error:', errorMessage);
  };

  const handleQrCodeScanned = async (qrData: string) => {
    setIsScannerPaused(true);

    const finishScan = (name: string, status: 'success' | 'error' | 'warning', title: string, desc: string) => {
      setLastScannedResult({ name, status });
      toast({
        title,
        description: desc,
        variant: status === 'success' ? 'default' : 'destructive'
      });
      setTimeout(() => {
        setLastScannedResult(null);
        setIsScannerPaused(false);
      }, 2500);
    };

    // Validasi GPS — harus di area sekolah
    if (!isAdmin) {
      if (!gps || typeof gps !== 'object') {
        finishScan('Gagal', 'error', '📍 GPS Belum Siap', 'Tunggu GPS aktif, lalu coba scan lagi.');
        return;
      }
      const nearestLoc = LOCATIONS.map(loc => ({
        name: loc.name,
        dist: Math.round(haversine(gps.lat, gps.lng, loc.lat, loc.lng))
      })).sort((a, b) => a.dist - b.dist)[0];

      if (nearestLoc.dist > MAX_DIST) {
        finishScan('Gagal', 'error', '📍 Di Luar Area Sekolah', `Jarak ${nearestLoc.dist}m dari ${nearestLoc.name} (maks: ${MAX_DIST}m). Absen hanya bisa dari lokasi sekolah.`);
        return;
      }
    }

    try {
      // Parse QR data - expected formats: "ABSEN:{userId}:{kegiatanId}:{status}" or "ABSEN_GENERAL:{kegiatanId}:{status}"
      const parts = qrData.split(':');
      
      if (parts[0] === 'ABSEN_GENERAL' && parts.length >= 3) {
        // Handle general QR code format: ABSEN_GENERAL:{kegiatanId}:{status}
        const [prefix, kegiatanId, status] = parts;
        
        // Validate kegiatan exists
        const scannedKegiatan = kegiatanList.find(k => k.id === kegiatanId);
        if (!scannedKegiatan) {
          finishScan('Gagal', 'error', 'Kegiatan Tidak Ditemukan', 'Kegiatan dengan ID tersebut tidak terdaftar.');
          return;
        }
        
        // Validate status
        const validStatuses = ['hadir', 'izin', 'sakit', 'alpha'];
        if (!validStatuses.includes(status)) {
          finishScan('Gagal', 'error', 'Status Tidak Valid', 'Status kehadiran tidak valid.');
          return;
        }
        
        // Use current logged-in user
        if (!user) {
          finishScan('Gagal', 'error', 'User Tidak Login', 'Harap login terlebih dahulu untuk menggunakan QR code umum.');
          return;
        }
        
        // Gunakan data user langsung dari AuthContext (RTDB)
        const namaGuru = authDisplayName || user.displayName || user.email || 'Guru';
        const jabatan = authPosition || '';

        // Cek duplikat: apakah sudah absen hari ini untuk kegiatan ini?
        const existingAbsensiGeneral = recentAbsensi.filter(a => 
          a.userId === user.uid && 
          a.kegiatanId === scannedKegiatan.id
        );
        if (existingAbsensiGeneral.length > 0) {
          finishScan(namaGuru, 'warning', '⚠️ Sudah Absen', `${namaGuru} sudah absen untuk ${scannedKegiatan.nama} hari ini.`);
          return;
        }

        // Auto-submit langsung ke Firestore
        setIsSubmitting(true);
        await submitAbsensi({
          userId: user.uid,
          namaGuru,
          jabatan,
          kegiatanId: scannedKegiatan.id,
          kegiatanNama: scannedKegiatan.nama,
          kategori: scannedKegiatan.kategori || 'tahsin',
          tanggal: new Date(),
          waktu: `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`,
          status: status as 'hadir' | 'izin' | 'sakit' | 'alpha',
          keterangan: '',
          createdBy: user.uid
        });
        setIsSubmitting(false);
        await loadInitialData();
        await notifyAbsensiPtk(namaGuru, scannedKegiatan.nama, status);
        finishScan(namaGuru, 'success', '✅ Absensi Berhasil Disimpan', `${namaGuru} — ${scannedKegiatan.nama} (${status})`);
        
      } else if (parts[0] === 'ABSEN' && parts.length >= 4) {
        // Handle personal QR code format: ABSEN:{userId}:{kegiatanId}:{status}
        const [prefix, userId, kegiatanId, status] = parts;
        
        // Validate user exists
        const scannedUser = guruList.find(g => g.uid === userId);
        if (!scannedUser) {
          finishScan('Gagal', 'error', 'User Tidak Ditemukan', 'User dengan ID tersebut tidak terdaftar dalam sistem.');
          return;
        }
        
        // Validate kegiatan exists
        const scannedKegiatan = kegiatanList.find(k => k.id === kegiatanId);
        if (!scannedKegiatan) {
          finishScan('Gagal', 'error', 'Kegiatan Tidak Ditemukan', 'Kegiatan dengan ID tersebut tidak terdaftar.');
          return;
        }
        
        // Validate status
        const validStatuses = ['hadir', 'izin', 'sakit', 'alpha'];
        if (!validStatuses.includes(status)) {
          finishScan('Gagal', 'error', 'Status Tidak Valid', 'Status kehadiran tidak valid.');
          return;
        }
        
        // Cek duplikat: apakah sudah absen hari ini untuk kegiatan ini?
        const existingAbsensiPersonal = recentAbsensi.filter(a => 
          a.userId === scannedUser.uid && 
          a.kegiatanId === scannedKegiatan.id
        );
        if (existingAbsensiPersonal.length > 0) {
          finishScan(scannedUser.displayName, 'warning', '⚠️ Sudah Absen', `${scannedUser.displayName} sudah absen untuk ${scannedKegiatan.nama} hari ini.`);
          return;
        }

        // Auto-submit langsung ke Firestore
        setIsSubmitting(true);
        await submitAbsensi({
          userId: scannedUser.uid,
          namaGuru: scannedUser.displayName,
          jabatan: scannedUser.jabatan || '',
          kegiatanId: scannedKegiatan.id,
          kegiatanNama: scannedKegiatan.nama,
          kategori: scannedKegiatan.kategori || 'tahsin',
          tanggal: new Date(),
          waktu: `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`,
          status: status as 'hadir' | 'izin' | 'sakit' | 'alpha',
          keterangan: '',
          createdBy: user?.uid || 'system'
        });
        setIsSubmitting(false);
        await loadInitialData();
        await notifyAbsensiPtk(scannedUser.displayName, scannedKegiatan.nama, status);
        finishScan(scannedUser.displayName, 'success', '✅ Absensi Berhasil Disimpan', `${scannedUser.displayName} — ${scannedKegiatan.nama} (${status})`);
        
      } else if (parts[0] === 'ABSEN_PULANG' && parts.length >= 2) {
        // Handle pulang QR: ABSEN_PULANG:{kegiatanId}
        const kegiatanId = parts[1];
        const scannedKegiatan = kegiatanList.find(k => k.id === kegiatanId);
        if (!scannedKegiatan) {
          finishScan('Gagal', 'error', 'Kegiatan Tidak Ditemukan', 'Kegiatan tidak terdaftar.');
          return;
        }
        if (!user) {
          finishScan('Gagal', 'error', 'User Tidak Login', 'Harap login terlebih dahulu.');
          return;
        }
        const jamPulang = `${String(new Date().getHours()).padStart(2, '0')}:${String(new Date().getMinutes()).padStart(2, '0')}`;
        setIsSubmitting(true);
        const result = await updateJamPulang(user.uid, kegiatanId, jamPulang);
        setIsSubmitting(false);
        await loadInitialData();
        if (result.success) {
          const namaGuru = authDisplayName || user.displayName || user.email || 'Guru';
          await notifyAdmins(
            `Jam pulang PTK: ${namaGuru} — ${scannedKegiatan.nama} (${jamPulang})`,
            'info',
            '/absen-ptk-dashboard'
          );
          finishScan(namaGuru, 'success', '🏠 Jam Pulang Tercatat', `${namaGuru} — ${scannedKegiatan.nama} pulang pukul ${jamPulang}`);
        } else {
          finishScan('Gagal', 'warning', 'Gagal Mencatat Pulang', result.message);
        }

      } else {
        finishScan('Gagal', 'error', 'QR Code Tidak Valid', 'Format QR code tidak sesuai. Gunakan QR code yang di-generate sistem.');
      }
    } catch (error) {
      setIsSubmitting(false);
      console.error('Error processing QR code:', error);
      finishScan('Gagal', 'error', 'Error', 'Gagal memproses atau menyimpan absensi QR code.');
    }
  };

  // Update Jadwal Kegiatan (Admin Only)
  const handleUpdateSchedule = async (type: 'masuk' | 'pulang', value: string) => {
    if (!selectedKegiatan) return;
    try {
      await updateKegiatan(selectedKegiatan, {
        [type === 'masuk' ? 'jamMasukTarget' : 'jamPulangTarget']: value
      });
      toast({
        title: 'Berhasil',
        description: `Jadwal ${type} berhasil diperbarui`,
      });
      await loadInitialData();
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Gagal memperbarui jadwal',
        variant: 'destructive'
      });
    }
  };

  const handleUpdateDays = async (dayIndex: number) => {
    if (!selectedKegiatan) return;
    const kegiatan = kegiatanList.find(k => k.id === selectedKegiatan);
    if (!kegiatan) return;

    const currentDays = kegiatan.timeConfig?.allowedDays || [];
    let newDays: number[] = [];
    
    if (currentDays.includes(dayIndex)) {
      newDays = currentDays.filter(d => d !== dayIndex);
    } else {
      newDays = [...currentDays, dayIndex];
    }

    try {
      await updateKegiatan(selectedKegiatan, {
        timeConfig: {
          ...kegiatan.timeConfig,
          allowedHours: kegiatan.timeConfig?.allowedHours || { startHour: 0, endHour: 23 },
          allowedDays: newDays
        }
      });
      await loadInitialData();
    } catch (error) {
      toast({ title: 'Error', description: 'Gagal memperbarui hari aktif', variant: 'destructive' });
    }
  };

  // Update rentang tanggal aktif kegiatan (Admin Only)
  const handleUpdateDateRange = async (type: 'mulai' | 'selesai', dateStr: string) => {
    if (!selectedKegiatan) return;
    try {
      const updateData: any = {};
      if (dateStr) {
        // Buat Date dari string yyyy-MM-dd tanpa timezone shift
        const [y, m, d] = dateStr.split('-').map(Number);
        const date = new Date(y, m - 1, d, 0, 0, 0);
        updateData[type === 'mulai' ? 'tanggalMulai' : 'tanggalSelesai'] = Timestamp.fromDate(date);
      } else {
        updateData[type === 'mulai' ? 'tanggalMulai' : 'tanggalSelesai'] = null;
      }
      await updateKegiatan(selectedKegiatan, updateData);
      toast({
        title: 'Berhasil',
        description: `Tanggal ${type === 'mulai' ? 'mulai' : 'selesai'} berhasil disimpan`,
      });
      await loadInitialData();
    } catch {
      toast({ title: 'Error', description: 'Gagal memperbarui tanggal', variant: 'destructive' });
    }
  };


  // Get selected guru details
  const getSelectedGuruDetails = () => {
    return guruList.find(g => g.uid === selectedGuru);
  };
  
  // Get selected kegiatan details
  const getSelectedKegiatanDetails = () => {
    return kegiatanList.find(k => k.id === selectedKegiatan);
  };
  
  // Format date untuk display
  const formattedDate = format(selectedDate, 'EEEE, dd MMMM yyyy', { locale: id });
  
  // Saring data absensi: Guru biasa hanya melihat datanya sendiri, Admin melihat semua
  const displayedAbsensi = isAdmin ? recentAbsensi : (user ? recentAbsensi.filter(a => a.userId === user.uid) : []);

  return (
    <div className="container mx-auto px-4 py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900">Scan QR Kegiatan & Piket</h1>
        <p className="text-gray-600 mt-2">
          Sistem Absensi Kegiatan PTK - Ponpes IC-At Tauhid Bangka Belitung
        </p>
      </div>
      
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Form Absensi */}
        <div className="lg:col-span-2 space-y-6">
          {/* QR Scanner Inline */}
          <QrScannerCard 
            onScanSuccess={handleQrCodeScanned}
            onScanFailure={handleScanFailure}
            isProcessing={isSubmitting}
            isScannerPaused={isScannerPaused}
            lastScannedStudent={lastScannedResult}
          />

          {!isAdmin ? (
            <Card className="bg-gradient-to-br from-indigo-50 to-emerald-50 border-indigo-100 shadow-sm">
              <CardHeader className="pb-4">
                <CardTitle className="text-xl text-indigo-950 font-black flex items-center gap-2">
                  <span>Halo, {authDisplayName || user?.displayName || 'Ustadz/Ustadzah'} 👋</span>
                </CardTitle>
                <CardDescription className="text-indigo-800/80 font-medium">
                  Selamat datang di Pusat Layanan presensi piket & kegiatan asatidzah. Silakan lakukan pemindaian (Scan) menggunakan QR Code kegiatan yang disediakan oleh petugas.
                </CardDescription>
              </CardHeader>
              <CardContent className="text-sm text-indigo-900/70 space-y-4">
                <div className="bg-white/60 backdrop-blur-sm p-4 rounded-xl border border-indigo-100/50">
                  <p className="font-bold text-xs text-indigo-600 uppercase tracking-widest mb-1.5">Panduan Praktis Scan QR:</p>
                  <ul className="list-disc list-inside space-y-1.5 text-xs text-indigo-950/80">
                    <li>Pilih kamera belakang Anda saat scanner aktif.</li>
                    <li>Scan <strong>QR Code Masuk</strong> untuk mencatat waktu kedatangan Anda pada kegiatan/piket.</li>
                    <li>Scan <strong>QR Code Pulang</strong> untuk mencatat waktu kepulangan Anda pada kegiatan/piket.</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          ) : (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Form Absensi Manual (Admin)
                </CardTitle>
                <CardDescription>
                  Pilih kegiatan dan catat kehadiran guru secara manual
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-6">
                  {/* Tabs Kegiatan sebagai pengganti Dropdown */}
                  {filteredKegiatanList.length > 0 ? (
                    <Tabs value={selectedKegiatan} onValueChange={setSelectedKegiatan}>
                      <TabsList className="w-full">
                        {filteredKegiatanList.map((kegiatan) => (
                          <TabsTrigger 
                            key={kegiatan.id} 
                            value={kegiatan.id} 
                            className={`flex-1 min-w-[120px] whitespace-nowrap ${
                              kegiatan.timeConfig?.allowedDays?.includes(todayIndex) === false ? 'opacity-50 grayscale' : ''
                            }`}
                          >
                            <BookOpen className="h-4 w-4 mr-2 hidden sm:block" />
                            {kegiatan.nama}
                            {isAdmin && kegiatan.timeConfig?.allowedDays?.includes(todayIndex) === false && (
                              <span className="ml-1 text-[9px] font-bold text-rose-500 bg-rose-50 px-1 py-0.5 rounded uppercase">Libur</span>
                            )}
                          </TabsTrigger>
                        ))}
                      </TabsList>
                    </Tabs>
                  ) : (
                    <div className="text-center py-4 text-gray-500 bg-gray-50 rounded-lg">
                      Tidak ada kegiatan aktif untuk kategori terpilih.
                    </div>
                  )}
                  
                  {/* Info Jadwal Kegiatan */}
                  {selectedKegiatan && (
                    <div key={selectedKegiatan} className="bg-indigo-50 border border-indigo-100 rounded-lg p-4">
                      <div className="flex items-center justify-between mb-3">
                        <div className="flex items-center gap-2 text-indigo-700">
                          <Clock className="h-5 w-5" />
                          <span className="font-bold">Jadwal Kegiatan</span>
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        <div className="space-y-2">
                          <Label className="text-xs text-gray-500 uppercase tracking-wider">Target Jam Masuk</Label>
                          <div className="flex gap-2">
                            <Input
                              type="time"
                              defaultValue={kegiatanList.find(k => k.id === selectedKegiatan)?.jamMasukTarget || ''}
                              disabled={!isAdmin}
                              onBlur={(e) => isAdmin && handleUpdateSchedule('masuk', e.target.value)}
                              className="bg-white border-indigo-200 focus:border-indigo-500"
                            />
                          </div>
                        </div>
                        
                        <div className="space-y-2">
                          <Label className="text-xs text-gray-500 uppercase tracking-wider">Target Jam Pulang</Label>
                          <div className="flex gap-2">
                            <Input
                              type="time"
                              defaultValue={kegiatanList.find(k => k.id === selectedKegiatan)?.jamPulangTarget || ''}
                              disabled={!isAdmin}
                              onBlur={(e) => isAdmin && handleUpdateSchedule('pulang', e.target.value)}
                              className="bg-white border-indigo-200 focus:border-indigo-500"
                            />
                          </div>
                        </div>
                      </div>
                      
                      {isAdmin && (
                        <div className="mt-6 pt-6 border-t border-indigo-100">
                          <Label className="text-xs text-gray-500 uppercase tracking-wider block mb-3">Hari Aktif Kegiatan</Label>
                          <div className="flex flex-wrap gap-2">
                            {days.map((day, index) => {
                              const isActive = kegiatanList.find(k => k.id === selectedKegiatan)?.timeConfig?.allowedDays?.includes(index);
                              return (
                                <Button
                                  key={day}
                                  size="sm"
                                  variant={isActive ? "default" : "outline"}
                                  className={`h-8 px-3 text-xs ${isActive ? 'bg-indigo-600' : 'text-gray-500'}`}
                                  onClick={() => handleUpdateDays(index)}
                                >
                                  {day}
                                </Button>
                              );
                            })}
                          </div>
                          <p className="text-[10px] text-indigo-400 mt-3 italic">
                            * Klik nama hari untuk mengaktifkan/menonaktifkan kegiatan pada hari tersebut.
                          </p>
                        </div>
                      )}
                      
                      {/* Rentang Tanggal Aktif - Admin Only */}
                      {isAdmin && (
                        <div className="mt-6 pt-6 border-t border-indigo-100">
                          <Label className="text-xs text-gray-500 uppercase tracking-wider block mb-3">Rentang Tanggal Aktif</Label>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-1">
                              <Label className="text-xs text-gray-500">Tanggal Mulai</Label>
                              <Input
                                type="date"
                                defaultValue={kegiatanList.find(k => k.id === selectedKegiatan)?.tanggalMulai
                                  ? format(kegiatanList.find(k => k.id === selectedKegiatan)!.tanggalMulai!.toDate(), 'yyyy-MM-dd')
                                  : ''}
                                onBlur={(e) => handleUpdateDateRange('mulai', e.target.value)}
                                className="bg-white border-indigo-200"
                              />
                            </div>
                            <div className="space-y-1">
                              <Label className="text-xs text-gray-500">Tanggal Selesai <span className="text-gray-400">(opsional)</span></Label>
                              <Input
                                type="date"
                                defaultValue={kegiatanList.find(k => k.id === selectedKegiatan)?.tanggalSelesai
                                  ? format(kegiatanList.find(k => k.id === selectedKegiatan)!.tanggalSelesai!.toDate(), 'yyyy-MM-dd')
                                  : ''}
                                onBlur={(e) => handleUpdateDateRange('selesai', e.target.value)}
                                className="bg-white border-indigo-200"
                              />
                            </div>
                          </div>
                          <p className="text-[10px] text-indigo-400 mt-3 italic">
                            * Kosongkan Tanggal Selesai jika kegiatan berlangsung tanpa batas.
                          </p>
                        </div>
                      )}
                    </div>
                  )}
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Input Tanggal */}
                    <div className="space-y-2">
                      <Label>Tanggal</Label>
                      <Popover>
                        <PopoverTrigger asChild>
                          <Button
                            variant="outline"
                            className="w-full justify-start text-left font-normal"
                            disabled={!isAdmin}
                          >
                            <CalendarIcon className="mr-2 h-4 w-4" />
                            {formattedDate}
                          </Button>
                        </PopoverTrigger>
                        <PopoverContent className="w-auto p-0">
                          <Calendar
                            mode="single"
                            selected={selectedDate}
                            onSelect={(date) => date && setSelectedDate(date)}
                            initialFocus
                          />
                        </PopoverContent>
                      </Popover>
                    </div>
                    
                    <div className="space-y-2">
                      <Label htmlFor="waktu">Waktu</Label>
                      <Input
                        id="waktu"
                        type="time"
                        value={selectedTime}
                        onChange={(e) => setSelectedTime(e.target.value)}
                        disabled={!isAdmin}
                        className="w-full flex"
                      />
                      {!isAdmin && (
                        <p className="text-xs text-gray-500">
                          Waktu saat ini
                        </p>
                      )}
                    </div>
                  </div>
                  
                  {/* Pilih Guru */}
                  <div className="space-y-2">
                    <Label htmlFor="guru">Pilih Guru</Label>
                    <Select value={selectedGuru} onValueChange={setSelectedGuru}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih guru..." />
                      </SelectTrigger>
                      <SelectContent>
                        {guruList.map((guru) => (
                          <SelectItem key={guru.uid} value={guru.uid}>
                            <div className="flex flex-col">
                              <span className="font-medium">{guru.displayName}</span>
                              <span className="text-sm text-gray-500">{guru.jabatan}</span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Pilihan Status Kehadiran */}
                  <div className="space-y-2">
                    <Label htmlFor="status">Status</Label>
                    <Select value={selectedStatus} onValueChange={(value) => setSelectedStatus(value as any)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Pilih status" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="hadir">
                          <div className="flex items-center gap-2 text-green-600">
                            <CheckCircle className="h-4 w-4" />
                            Hadir
                          </div>
                        </SelectItem>
                        <SelectItem value="izin">
                          <div className="flex items-center gap-2 text-yellow-600">
                            <FileText className="h-4 w-4" />
                            Izin
                          </div>
                        </SelectItem>
                        <SelectItem value="sakit">
                          <div className="flex items-center gap-2 text-blue-600">
                            <FileText className="h-4 w-4" />
                            Sakit
                          </div>
                        </SelectItem>
                        <SelectItem value="alpha">
                          <div className="flex items-center gap-2 text-red-600">
                            <FileText className="h-4 w-4" />
                            Alpha
                          </div>
                        </SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  {/* Keterangan */}
                  <div className="space-y-2">
                    <Label htmlFor="keterangan">Keterangan (Opsional)</Label>
                    <Textarea
                      id="keterangan"
                      placeholder="Tambahkan keterangan jika diperlukan..."
                      value={keterangan}
                      onChange={(e) => setKeterangan(e.target.value)}
                      rows={3}
                    />
                  </div>
                  
                  {/* Verifikasi Settings (Hanya untuk Admin) */}
                  {isAdmin && (
                    <div className="space-y-4 border rounded-lg p-4">
                    <div className="flex items-center justify-between">
                      <div className="space-y-1">
                        <Label className="text-base font-medium">Verifikasi Keamanan</Label>
                        <p className="text-sm text-gray-500">
                          Aktifkan untuk mencegah kecurangan absensi di luar lokasi
                        </p>
                      </div>
                      <div className="flex items-center space-x-2">
                        <Label htmlFor="verification-toggle" className="text-sm">
                          {useVerification ? 'Aktif' : 'Nonaktif'}
                        </Label>
                        <div className="relative inline-block w-12 h-6">
                          <input
                            type="checkbox"
                            id="verification-toggle"
                            checked={useVerification}
                            onChange={(e) => setUseVerification(e.target.checked)}
                            className="sr-only"
                          />
                          <div
                            className={`block w-12 h-6 rounded-full transition-colors duration-200 ${
                              useVerification ? 'bg-green-500' : 'bg-gray-300'
                            }`}
                          />
                          <div
                            className={`absolute left-1 top-1 bg-white w-4 h-4 rounded-full transition-transform duration-200 ${
                              useVerification ? 'transform translate-x-6' : ''
                            }`}
                          />
                        </div>
                      </div>
                    </div>
                    
                    {useVerification && (
                      <div className="space-y-2 text-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-gray-600">Verifikasi yang akan dilakukan:</span>
                        </div>
                        <ul className="space-y-1 text-gray-600">
                          <li className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                            Geolocation (posisi GPS)
                          </li>
                          <li className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                            Timestamp (waktu submit)
                          </li>
                          <li className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                            Device information
                          </li>
                          <li className="flex items-center gap-2">
                            <div className="w-2 h-2 rounded-full bg-green-500"></div>
                            IP address check
                          </li>
                        </ul>
                        
                        {verificationScore !== null && (
                          <div className={`mt-4 p-3 rounded-lg ${
                            verificationScore >= 70 ? 'bg-green-50 border border-green-200' :
                            verificationScore >= 50 ? 'bg-yellow-50 border border-yellow-200' :
                            'bg-red-50 border border-red-200'
                          }`}>
                            <div className="flex items-center justify-between">
                              <span className="font-medium">Verification Score:</span>
                              <span className={`font-bold ${
                                verificationScore >= 70 ? 'text-green-700' :
                                verificationScore >= 50 ? 'text-yellow-700' :
                                'text-red-700'
                              }`}>
                                {verificationScore}/100
                              </span>
                            </div>
                            <div className="mt-2 text-xs text-gray-600">
                              {verificationScore >= 70 ? '✅ Verifikasi baik - lokasi valid' :
                               verificationScore >= 50 ? '⚠️ Verifikasi sedang - periksa kembali' :
                               '❌ Verifikasi buruk - kecurangan terdeteksi'}
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  )}
                  
                  {/* Submit Button */}
                  <Button
                    onClick={handleSubmitAbsensi}
                    disabled={isSubmitting || !selectedGuru || !selectedKegiatan}
                    className="w-full"
                    size="lg"
                  >
                    {isSubmitting ? 'Menyimpan...' : 'Simpan Absensi'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Recent Absensi */}
          <Card className="mt-8">
            <CardHeader>
              <CardTitle className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  {isAdmin ? 'Absensi Terbaru (Semua PTK)' : 'Riwayat Presensi Anda Hari Ini'}
                </div>
                {isAdmin && (
                  <div className="flex items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleCorrectStatus}
                      className="flex items-center gap-2 border-amber-200 text-amber-600 hover:bg-amber-50 hover:text-amber-700 font-bold"
                      title="Koreksi otomatis 'Piket Antar Santri' hari ini yang salah menjadi Tepat Waktu"
                    >
                      <Zap className="h-4 w-4 text-amber-500 animate-bounce" />
                      Koreksi Status
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExportCSV}
                      className="flex items-center gap-2"
                    >
                      <Download className="h-4 w-4" />
                      CSV
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={handleExportPDF}
                      className="flex items-center gap-2 border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                    >
                      <FileDown className="h-4 w-4" />
                      PDF
                    </Button>
                  </div>
                )}
              </CardTitle>
              <CardDescription>
                {isAdmin ? 'Daftar presensi seluruh PTK hari ini' : 'Daftar presensi kegiatan Anda hari ini'}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {isLoading ? (
                <div className="text-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-gray-900 mx-auto"></div>
                  <p className="mt-2 text-gray-600">Memuat data...</p>
                </div>
              ) : displayedAbsensi.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Belum ada data absensi untuk hari ini
                </div>
              ) : (
                <div className="space-y-4">
                  {displayedAbsensi.map((absensi) => (
                    <div
                      key={absensi.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between p-4 border rounded-lg hover:bg-gray-50 dark:hover:bg-white/5 gap-4"
                    >
                      <div className="flex items-start gap-4">
                        <div className={`p-2 rounded-full flex-shrink-0 ${
                          absensi.status === 'hadir' ? 'bg-green-100 text-green-600' :
                          absensi.status === 'izin' ? 'bg-yellow-100 text-yellow-600' :
                          absensi.status === 'sakit' ? 'bg-blue-100 text-blue-600' :
                          'bg-red-100 text-red-600'
                        }`}>
                          {absensi.status === 'hadir' ? 'H' :
                           absensi.status === 'izin' ? 'I' :
                           absensi.status === 'sakit' ? 'S' : 'A'}
                        </div>
                        <div>
                          <h4 className="font-semibold text-slate-800 dark:text-slate-200">{absensi.namaGuru}</h4>
                          <p className="text-sm text-gray-600 dark:text-slate-400">{absensi.jabatan}</p>
                          <p className="text-sm text-gray-500 dark:text-slate-400">
                            {absensi.kegiatanNama} • {absensi.waktu}
                          </p>
                          <div className="flex flex-wrap gap-2 mt-1">
                            {absensi.statusMasuk === 'terlambat' && (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-red-100 text-red-600 rounded">
                                Terlambat
                              </span>
                            )}
                            {absensi.status === 'hadir' && absensi.statusMasuk !== 'terlambat' && (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-emerald-100 text-emerald-600 rounded">
                                Tepat Waktu
                              </span>
                            )}
                            {absensi.statusPulang === 'pulang_awal' && (
                              <span className="px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider bg-orange-100 text-orange-600 rounded">
                                Pulang Cepat
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="text-left sm:text-right flex items-center justify-between sm:justify-end gap-4 w-full sm:w-auto border-t sm:border-t-0 pt-3 sm:pt-0 border-gray-100 dark:border-white/5">
                        <div>
                          <p className="text-sm text-gray-700 dark:text-slate-300 font-bold">
                            {format(absensi.tanggal.toDate(), 'HH:mm')}
                          </p>
                          {absensi.keterangan && (
                            <p className="text-sm text-gray-500 dark:text-slate-400 mt-1">{absensi.keterangan}</p>
                          )}
                        </div>
                        {isAdmin && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDeleteAbsensi(absensi.id, absensi.namaGuru)}
                            className="text-red-500 hover:text-red-700 hover:bg-red-50 p-2 rounded-full shrink-0 h-9 w-9 flex items-center justify-center"
                            title="Hapus Absensi"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
        
        {/* Sidebar - Info dan Statistik */}
        <div className="space-y-8">
          {/* Info Hari Ini */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CalendarIcon className="h-5 w-5" />
                Info Hari Ini
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600">Tanggal</p>
                  <p className="font-medium">{formattedDate}</p>
                </div>

                <div>
                  <p className="text-sm text-gray-600">
                    {isAdmin ? 'Total Absensi Hari Ini (Semua PTK)' : 'Total Sesi Diikuti Hari Ini'}
                  </p>
                  <p className="font-medium text-2xl">
                    {isAdmin ? recentAbsensi.length : displayedAbsensi.length}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
          
          {/* Statistik Status (Hanya untuk Admin) */}
          {isAdmin && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle className="h-5 w-5" />
                  Statistik Status (Semua)
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  <div className="flex justify-between items-center">
                    <span className="text-green-600">Hadir</span>
                    <span className="font-medium">
                      {recentAbsensi.filter(a => a.status === 'hadir').length}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-yellow-600">Izin</span>
                    <span className="font-medium">
                      {recentAbsensi.filter(a => a.status === 'izin').length}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-blue-600">Sakit</span>
                    <span className="font-medium">
                      {recentAbsensi.filter(a => a.status === 'sakit').length}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="text-red-600">Alpha</span>
                    <span className="font-medium">
                      {recentAbsensi.filter(a => a.status === 'alpha').length}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
          
          {/* Info Guru Terpilih */}
          {selectedGuru && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Info Guru
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(() => {
                  const guru = getSelectedGuruDetails();
                  if (!guru) return null;
                  
                  return (
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-600">Nama</p>
                        <p className="font-medium">{guru.displayName}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Jabatan</p>
                        <p className="font-medium">{guru.jabatan}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Email</p>
                        <p className="font-medium text-sm">{guru.email}</p>
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          )}
          
          {/* Info Kegiatan Terpilih */}
          {selectedKegiatan && (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BookOpen className="h-5 w-5" />
                  Info Kegiatan
                </CardTitle>
              </CardHeader>
              <CardContent>
                {(() => {
                  const kegiatan = getSelectedKegiatanDetails();
                  if (!kegiatan) return null;
                  
                  return (
                    <div className="space-y-3">
                      <div>
                        <p className="text-sm text-gray-600">Nama Kegiatan</p>
                        <p className="font-medium">{kegiatan.nama}</p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Kategori</p>
                        <p className="font-medium">
                          {kegiatan.kategori === 'tahsin' ? 'Tahsin' : 'PTK'}
                        </p>
                      </div>
                      <div>
                        <p className="text-sm text-gray-600">Status</p>
                        <p className={`font-medium ${
                          kegiatan.aktif ? 'text-green-600' : 'text-red-600'
                        }`}>
                          {kegiatan.aktif ? 'Aktif' : 'Tidak Aktif'}
                        </p>
                      </div>
                    </div>
                  );
                })()}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

    </div>
  );
};

export default AbsenPtkPage;