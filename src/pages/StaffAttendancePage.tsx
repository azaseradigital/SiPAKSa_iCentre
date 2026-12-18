import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
// Presensi PTK sudah pindah ke Cloudflare D1 (tabel staff_attendance &
// piket_attendance lewat /api/attendance). Roster jadwal piket dibaca dari
// koleksi D1 `jadwal` melalui rtdbShim.
import { ref, get } from '@/services/d1/rtdbShim';
import { staffAttendanceApi, piketAttendanceApi } from '@/services/attendanceService';
import { Html5Qrcode } from 'html5-qrcode';
import { useToast } from '@/components/ui/use-toast';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { MapPin, Clock, CheckCircle2, ChevronLeft, Bell, User, QrCode, X, LogOut } from 'lucide-react';
import { cn } from '@/lib/utils';
import { LOCATIONS, MAX_DIST, haversine } from '@/utils/monicaShared';
import styles from './AbsenPTK.module.css';

interface AttendanceRecord {
  checkIn: string;
  checkOut?: string;
  date: string;
  userName: string;
  userRole: string;
  jenisAbsen?: string;
  jenisAbsenLabel?: string;
  locationName?: string;
}

// Jenis absen MASUK (scan pertama hari itu)
const JENIS_ABSEN_MASUK = [
  { id: 'masuk_pagi', label: 'Masuk Pagi', icon: '☀️', color: '#059669' },
  { id: 'piket_pagi', label: 'Piket Pagi', icon: '📋', color: '#7C3AED' },
  { id: 'tahsin', label: 'Tahsin', icon: '📖', color: '#2563EB' },
  { id: 'piket_antar_santri', label: 'Piket Antar Santri', icon: '🚶', color: '#D97706' },
  { id: 'kegiatan_lain', label: 'Kegiatan Lain', icon: '📌', color: '#64748B' },
];

// Jenis absen KEGIATAN TAMBAHAN (scan setelah sudah check-in, tapi belum pulang)
const KEGIATAN_TAMBAHAN = [
  { id: 'tahsin', label: 'Tahsin', icon: '📖', color: '#2563EB' },
  { id: 'piket_pagi', label: 'Piket Pagi', icon: '📋', color: '#7C3AED' },
  { id: 'piket_antar_santri', label: 'Piket Antar Santri', icon: '🚶', color: '#D97706' },
  { id: 'dauroh', label: 'Dauroh', icon: '🎓', color: '#0891B2' },
  { id: 'kegiatan_lain', label: 'Kegiatan Lain', icon: '📌', color: '#64748B' },
];

const PULANG_OPTION = { id: 'pulang', label: 'Pulang (Check-Out)', icon: '🏠', color: '#DC2626' };

// Gabungan semua jenis untuk referensi label
const ALL_JENIS = [...JENIS_ABSEN_MASUK, ...KEGIATAN_TAMBAHAN, PULANG_OPTION];

const QR_SCANNER_ID = "sipaksa-qr-scanner";

const StaffAttendancePage = () => {
  const { currentUser, role, position, dutyLocation, institution, displayName } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [todayRecord, setTodayRecord] = useState<AttendanceRecord | null>(null);
  
  const [gps, setGps] = useState<any>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [rosterData, setRosterData] = useState<any[]>([]);

  // QR Scanner states
  const [isScannerActive, setIsScannerActive] = useState(false);
  const [scanFeedback, setScanFeedback] = useState<{ text: string; label: string; type: 'success' | 'error' | 'info' } | null>(null);
  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const scanCooldownRef = useRef(false);

  // Pending scan: QR sudah divalidasi, menunggu user pilih jenis absen
  const [pendingScan, setPendingScan] = useState<{ locationName: string; distance: number } | null>(null);
  
  const isAdmin = role === 'admin' || role === 'super_admin';

  const todayStr = format(new Date(), 'yyyy-MM-dd');

  // Baca record kehadiran hari ini dari D1 (polling 20 detik — pengganti onValue RTDB)
  useEffect(() => {
    if (!currentUser) return;

    let berhenti = false;
    const tarik = async () => {
      try {
        const rec = await staffAttendanceApi.get(todayStr, currentUser.uid);
        if (berhenti) return;
        setTodayRecord(rec ? (rec as unknown as AttendanceRecord) : null);
      } catch (err) {
        console.warn('[StaffAttendance] gagal memuat kehadiran staf', err);
      } finally {
        if (!berhenti) setLoading(false);
      }
    };

    tarik();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') tarik();
    }, 20000);

    // Roster jadwal piket (koleksi D1 `jadwal`) untuk deteksi tugas hari ini
    get(ref(null, 'jadwal')).then(snapshot => {
      if (snapshot.exists()) {
        const data = snapshot.val();
        setRosterData(Object.keys(data).map(k => ({ id: k, ...data[k] })));
      }
    });

    return () => {
      berhenti = true;
      window.clearInterval(timer);
    };
  }, [currentUser, todayStr]);

  // GPS
  const getGPS = () => {
    setGpsLoading(true);
    if (!navigator.geolocation) { setGps("error"); setGpsLoading(false); return; }
    navigator.geolocation.getCurrentPosition(
      pos => { 
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: Math.round(pos.coords.accuracy) }); 
        setGpsLoading(false); 
      },
      (err) => { 
        if (err.code === 1) setGps("denied"); 
        else if (err.code === 2) setGps("unavailable");
        else setGps("timeout");
        setGpsLoading(false); 
      }, 
      { timeout: 15000, enableHighAccuracy: true, maximumAge: 30000 }
    );
  };

  useEffect(() => {
    getGPS();
    const t = setInterval(() => { getGPS(); }, 30000);
    return () => clearInterval(t);
  }, []);

  const locationData = gps && typeof gps === "object" ? (() => {
    const assignedLoc = LOCATIONS.find(l => l.name === dutyLocation);
    if (assignedLoc) {
      const d = Math.round(haversine(gps.lat, gps.lng, assignedLoc.lat, assignedLoc.lng));
      return { name: assignedLoc.name, dist: d, isCorrectLocation: d <= MAX_DIST, assignedName: assignedLoc.name };
    }
    const dists = LOCATIONS.map(loc => ({
      name: loc.name,
      dist: Math.round(haversine(gps.lat, gps.lng, loc.lat, loc.lng)),
      isCorrectLocation: Math.round(haversine(gps.lat, gps.lng, loc.lat, loc.lng)) <= MAX_DIST
    }));
    return dists.sort((a, b) => a.dist - b.dist)[0];
  })() : null;

  const dist = locationData?.dist || null;
  const inRange = dist !== null && dist <= MAX_DIST;

  // ─── QR Scanner ───
  useEffect(() => {
    if (!html5QrCodeRef.current) {
      html5QrCodeRef.current = new Html5Qrcode(QR_SCANNER_ID, false);
    }
    return () => {
      if (html5QrCodeRef.current?.isScanning) {
        html5QrCodeRef.current.stop().catch(err => console.error("Error stopping scanner:", err));
      }
    };
  }, []);

  useEffect(() => {
    const scanner = html5QrCodeRef.current;
    if (!scanner) return;
    if (isScannerActive && !scanner.isScanning) {
      scanner.start(
        { facingMode: "environment" },
        { 
          fps: 15, 
          qrbox: (vw, vh) => {
            const minEdge = Math.min(vw, vh);
            let s = Math.floor(minEdge * 0.75);
            if (s < 150) s = 150;
            if (s >= minEdge) s = Math.max(50, minEdge - 20);
            return { width: s, height: s };
          },
          videoConstraints: { width: { min: 640, ideal: 1280, max: 1920 }, height: { min: 480, ideal: 720, max: 1080 }, facingMode: "environment" },
          useBarCodeDetectorIfSupported: true,
          aspectRatio: 1.0
        } as any,
        (decodedText) => { if (!processing && !scanCooldownRef.current && !pendingScan) handleQrScan(decodedText); },
        () => {}
      ).catch((err: any) => {
        toast({ title: 'Gagal Buka Kamera', description: err.message || 'Pastikan kamera tersedia dan diizinkan.', variant: 'destructive' });
        setIsScannerActive(false);
      });
    } else if (!isScannerActive && scanner.isScanning) {
      scanner.stop().catch((err: any) => console.error("Gagal stop scanner:", err));
    }
  }, [isScannerActive]);

  const showFeedback = (text: string, label: string, type: 'success' | 'error' | 'info') => {
    setScanFeedback({ text, label, type });
    scanCooldownRef.current = true;
    setTimeout(() => { setScanFeedback(null); scanCooldownRef.current = false; }, 2500);
  };

  // ─── Step 1: Validasi QR + GPS, lalu tampilkan pilihan jenis absen ───
  const handleQrScan = async (decodedText: string) => {
    if (!currentUser || processing) return;
    
    // 1. Validate QR format
    const match = decodedText.match(/^SIPAKSA:(.+)$/i);
    if (!match) {
      showFeedback('QR Code tidak dikenal', 'Format Salah', 'error');
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
      return;
    }

    const qrLocationName = match[1].trim();
    const qrLocation = LOCATIONS.find(l => l.name.toLowerCase() === qrLocationName.toLowerCase());
    if (!qrLocation) {
      showFeedback(`Lokasi "${qrLocationName}" tidak terdaftar`, 'Lokasi Tidak Dikenal', 'error');
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
      return;
    }

    // 2. Validate GPS
    if (!gps || typeof gps !== 'object') {
      showFeedback('GPS belum tersedia. Tunggu sebentar lalu coba lagi.', 'GPS Belum Siap', 'error');
      getGPS();
      return;
    }

    const distToQrLoc = Math.round(haversine(gps.lat, gps.lng, qrLocation.lat, qrLocation.lng));
    if (distToQrLoc > MAX_DIST) {
      showFeedback(`Jarak ${distToQrLoc}m dari ${qrLocation.name} (maks: ${MAX_DIST}m)`, 'Di Luar Radius', 'error');
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
      return;
    }

    // 3. dutyLocation check
    if (dutyLocation && qrLocation.name !== dutyLocation) {
      showFeedback(`Lokasi tugas Anda: ${dutyLocation}`, 'Salah Lokasi', 'error');
      if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
      return;
    }

    // 4. QR valid & GPS valid → tampilkan pilihan jenis absen
    if ('vibrate' in navigator) navigator.vibrate(50);
    
    // Pause scanner dan tampilkan menu pilihan
    if (html5QrCodeRef.current?.isScanning) {
      try { html5QrCodeRef.current.pause(true); } catch {}
    }
    
    setPendingScan({ locationName: qrLocation.name, distance: distToQrLoc });
  };

  // ─── Step 2: User memilih jenis absen → simpan data ───
  const handleSelectJenisAbsen = async (jenisAbsen: typeof ALL_JENIS[number]) => {
    if (!currentUser || !pendingScan || processing) return;
    setProcessing(true);

    try {
      const now = new Date().toISOString();
      const jamOnly = format(new Date(), 'HH:mm');

      // Cek database (staff_attendance)
      const existingData: any = await staffAttendanceApi.get(todayStr, currentUser.uid);

      if (existingData?.checkIn && existingData?.checkOut) {
        showFeedback(
          `Masuk: ${format(new Date(existingData.checkIn), 'HH:mm')} — Pulang: ${format(new Date(existingData.checkOut), 'HH:mm')}`,
          'Sudah Selesai Hari Ini', 'info'
        );
        setPendingScan(null);
        resumeScanner();
        setProcessing(false);
        return;
      }

      if (existingData?.checkIn && !existingData?.checkOut) {
        if (jenisAbsen.id === 'pulang') {
          // CHECK-OUT
          await staffAttendanceApi.patch(todayStr, currentUser.uid, {
            checkOut: now,
            locationNameOut: pendingScan.locationName,
            distanceOut: pendingScan.distance,
            scanMethod: 'QR'
          });
          showFeedback(`🏠 Pulang tercatat pukul ${jamOnly}`, 'Check-Out Berhasil ✓', 'success');
          toast({ title: 'Check Out Berhasil', description: 'Jazakumullahu Khairan atas khidmahnya hari ini.', variant: 'success' });
        } else {
          // KEGIATAN TAMBAHAN — disimpan sebagai array `activities` di raw_json baris yang sama
          await staffAttendanceApi.addActivity(todayStr, currentUser.uid, {
            jenis: jenisAbsen.id,
            label: jenisAbsen.label,
            waktu: jamOnly,
            timestamp: now,
            locationName: pendingScan.locationName,
            distance: pendingScan.distance
          });
          showFeedback(`${jenisAbsen.icon} ${jenisAbsen.label} tercatat pukul ${jamOnly}`, 'Kegiatan Tercatat ✓', 'success');
          toast({ title: `${jenisAbsen.label} Tercatat ✓`, description: `Dicatat pukul ${jamOnly}. Semangat!`, variant: 'success' });
        }
      } else {
        // CHECK-IN
        await staffAttendanceApi.upsert({
          checkIn: now,
          date: todayStr,
          userName: currentUser.displayName || currentUser.email,
          userRole: role || 'Staff',
          userPosition: position || 'Pengajar',
          institution: institution || 'Yayasan',
          uid: currentUser.uid,
          locationName: pendingScan.locationName,
          distance: pendingScan.distance,
          jenisAbsen: jenisAbsen.id,
          jenisAbsenLabel: jenisAbsen.label,
          scanMethod: 'QR'
        });

        // SYNC CHECK-IN TO PIKET (piket_attendance: id = {tanggal}_{uid}_{jadwalId})
        const mySchedules = getTodayPiketSchedules();
        for (const s of mySchedules as any[]) {
          await piketAttendanceApi.upsert({
            date: todayStr,
            piketId: `${currentUser.uid}_${s.id}`,
            waktuCheckIn: `Sync PTK | ${jamOnly}`,
            timestamp: Date.now(),
            nama: currentUser.displayName || currentUser.email || "Staf",
            uid: currentUser.uid,
            isSynced: true,
          });
        }

        showFeedback(`${jenisAbsen.icon} ${jenisAbsen.label} — Masuk pukul ${jamOnly}`, 'Check-In Berhasil ✓', 'success');
        toast({ 
          title: 'Check In Berhasil ✓', 
          description: `${jenisAbsen.label} — ${mySchedules.length > 0 ? 'Mengarahkan ke Piket...' : 'Semangat berkhidmah!'}`, 
          variant: 'success' 
        });

        if (mySchedules.length > 0) {
          setTimeout(() => { navigate('/piket'); }, 1200);
        }
      }
    } catch (error) {
      console.error("Attendance error:", error);
      showFeedback('Gagal mencatat presensi', 'Error', 'error');
      toast({ title: 'Gagal mencatat presensi', variant: 'destructive' });
    } finally {
      setPendingScan(null);
      resumeScanner();
      setProcessing(false);
    }
  };

  const resumeScanner = () => {
    try { if (html5QrCodeRef.current?.isScanning) html5QrCodeRef.current.resume(); } catch {}
  };

  const cancelPendingScan = () => {
    setPendingScan(null);
    resumeScanner();
  };

  // Admin manual check-in/check-out
  const handleAdminAction = async (type: 'checkIn' | 'checkOut') => {
    if (!currentUser) return;
    setProcessing(true);
    try {
      const now = new Date().toISOString();
      const jamOnly = format(new Date(), 'HH:mm');

      if (type === 'checkIn') {
        const existing = await staffAttendanceApi.get(todayStr, currentUser.uid);
        if (existing?.checkIn) {
          toast({ title: 'Sudah Absen Masuk', description: `Sudah terdaftar masuk pada pukul ${format(new Date(existing.checkIn as string), 'HH:mm')}.`, variant: 'default' });
          setProcessing(false);
          return;
        }
        await staffAttendanceApi.upsert({
          checkIn: now, date: todayStr,
          userName: currentUser.displayName || currentUser.email,
          userRole: role || 'Staff', userPosition: position || 'Pengajar',
          institution: institution || 'Yayasan', uid: currentUser.uid,
          locationName: locationData?.name || "Mode Admin", distance: dist || 0,
          jenisAbsen: 'admin_manual', jenisAbsenLabel: 'Manual (Admin)',
          scanMethod: 'Manual (Admin)'
        });
        const mySchedules = getTodayPiketSchedules();
        for (const s of mySchedules as any[]) {
          await piketAttendanceApi.upsert({
            date: todayStr,
            piketId: `${currentUser.uid}_${s.id}`,
            waktuCheckIn: `Sync PTK | ${jamOnly}`,
            timestamp: Date.now(),
            nama: currentUser.displayName || currentUser.email || "Staf",
            uid: currentUser.uid,
            isSynced: true,
          });
        }
        toast({ title: 'Check In Berhasil ✓', variant: 'success' });
        if (mySchedules.length > 0) setTimeout(() => { navigate('/piket'); }, 1200);
      } else {
        if (!todayRecord) return;
        await staffAttendanceApi.patch(todayStr, currentUser.uid, {
          checkOut: now, locationNameOut: locationData?.name || "Mode Admin",
          distanceOut: dist || 0, scanMethod: 'Manual (Admin)'
        });
        toast({ title: 'Check Out Berhasil', description: 'Jazakumullahu Khairan.', variant: 'success' });
      }
    } catch (error) {
      console.error("Attendance error:", error);
      toast({ title: 'Gagal mencatat presensi', variant: 'destructive' });
    } finally {
      setProcessing(false);
    }
  };

  const getTodayPiketSchedules = () => {
    if (!currentUser || !rosterData.length) return [];
    const dateObj = new Date();
    const dayNames = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const dayName = dayNames[dateObj.getDay()];
    if (dayName === "Sabtu" || dayName === "Ahad") return [];
    const rawPekan = Math.ceil(dateObj.getDate() / 7);
    const pekanBerjalan = rawPekan > 5 ? 1 : rawPekan;
    const months = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
    const curMonthKey = months[dateObj.getMonth()];
    const fullMonthName = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"][dateObj.getMonth()];
    const userName = (displayName || currentUser.displayName || currentUser.email || "").toLowerCase().trim();
    return rosterData.filter(r => {
      const matchName = (r.nama || "").toLowerCase().trim() === userName || (r.jadwalUserId === currentUser.uid);
      if (!matchName) return false;
      const gHariRaw = String(r.hari_raw || "").toLowerCase();
      const gHariArr = (r.hari || []).map((h: any) => String(h).toLowerCase());
      if (!gHariArr.includes(dayName.toLowerCase()) && !gHariRaw.includes(dayName.toLowerCase())) return false;
      if (r.bulan) {
        const bStr = r.bulan.toLowerCase().trim();
        if (bStr !== "" && !bStr.includes(curMonthKey) && !bStr.includes(fullMonthName)) return false;
      }
      const p = String(r.pekan || "").toLowerCase();
      return p.includes("harian") || p.includes("tiap") || p.includes("setiap") || p.includes(String(pekanBerjalan)) || p === String(pekanBerjalan);
    });
  };

  const checkPiketStatus = () => getTodayPiketSchedules().length > 0;

  const getStatusText = () => {
    if (!todayRecord?.checkIn) return { text: 'Belum masuk', color: styles.textMuted };
    const isPiket = checkPiketStatus();
    const timeIn = new Date(todayRecord.checkIn);
    const deadline = new Date(timeIn);
    const locName = todayRecord.locationName?.toUpperCase() || dutyLocation?.toUpperCase() || '';
    const isSDITA = locName === 'SDITA' || institution?.toUpperCase() === 'SDITA';
    if (isPiket) {
      if (timeIn.getHours() >= 11) { deadline.setHours(isSDITA ? 15 : 13, isSDITA ? 40 : 0, 0, 0); }
      else { deadline.setHours(6, 45, 0, 0); }
    } else { deadline.setHours(7, 5, 0, 0); }
    if (timeIn <= deadline) {
      if (isPiket && timeIn.getHours() >= 11) return { text: isSDITA ? 'Tepat Waktu (Sesi 2)' : 'Tepat Waktu (Piket Siang)', color: styles.textIn };
      if (isPiket && isSDITA) return { text: 'Tepat Waktu (Sesi 1)', color: styles.textIn };
      return { text: isPiket ? 'Tepat Waktu (Piket)' : 'Tepat Waktu', color: styles.textIn };
    }
    if (isPiket && timeIn.getHours() >= 11) return { text: isSDITA ? 'Terlambat (Sesi 2)' : 'Terlambat (Piket Siang)', color: styles.textOut };
    if (isPiket && isSDITA) return { text: 'Terlambat (Sesi 1)', color: styles.textOut };
    return { text: isPiket ? 'Terlambat (Piket)' : 'Terlambat', color: styles.textOut };
  };

  const stIn = getStatusText();

  if (!currentUser) return <div className="p-8 text-center text-gray-500">Silakan login terlebih dahulu.</div>;

  return (
    <div className={styles.screen}>
      <header className={styles.header}>
        <button className={styles.backBtn} onClick={() => window.history.back()}>
          <ChevronLeft size={20} />
        </button>
        <span className={styles.appTitle}>SiPAKSa</span>
        <div className={styles.headerIcons}>
          <button className={styles.iconBtn} onClick={() => window.location.reload()} title="Refresh Data">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
          </button>
          <button className={styles.iconBtn}><Bell size={18} /></button>
          <button className={styles.iconBtn}><User size={18} /></button>
        </div>
      </header>

      <main className={styles.body}>
        <div>
          <h1 className={styles.pageTitle}>Presensi PTK</h1>
          <p className={styles.pageDate}>{format(new Date(), 'EEEE, d MMMM yyyy', { locale: id }).replace(/minggu/i, 'Ahad')}</p>
        </div>

        <div className={styles.userCard}>
          <div className={styles.avatar}>{
            (displayName || currentUser?.displayName || currentUser?.email || "?")
              .split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2)
          }</div>
          <div className={styles.userInfo}>
            <p className={styles.userName}>{displayName || currentUser?.displayName || currentUser?.email || 'Pengguna'}</p>
            <p className={styles.userRole}>{position || role || 'Pengguna'}</p>
          </div>
          <div className={`${styles.statusPill} ${todayRecord?.checkIn && !todayRecord?.checkOut ? styles.statusActive : ''}`}>
             <span className={styles.statusDot}></span>
             <span>{!todayRecord?.checkIn ? 'Belum absen' : (!todayRecord?.checkOut ? 'Hadir' : 'Selesai')}</span>
          </div>
        </div>

        <div className={styles.timeGrid}>
          <div className={styles.timeCard}>
            <div className={styles.timeLabel}>
              <div className={`${styles.timeLabelIcon} ${styles.iconIn}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#3B6D11" strokeWidth="2.2"><polyline points="5 12 12 5 19 12"/><line x1="12" y1="5" x2="12" y2="19"/></svg>
              </div>
              <span className={`${styles.timeLabelText} ${styles.textIn}`}>Waktu Masuk</span>
            </div>
            <p className={styles.timeValue}>{loading ? '--:--' : (todayRecord?.checkIn ? format(new Date(todayRecord.checkIn), 'HH:mm') : '--:--')}</p>
            <p className={cn(styles.timeSub, stIn.color)}>{stIn.text}</p>
            {todayRecord?.jenisAbsen && !todayRecord?.jenisAbsenLabel?.includes('undefined') && (
              <p style={{ fontSize: 9, color: '#534AB7', fontWeight: 700, marginTop: 2, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                {ALL_JENIS.find(j => j.id === todayRecord.jenisAbsen)?.icon} {todayRecord.jenisAbsenLabel || todayRecord.jenisAbsen}
              </p>
            )}
          </div>

          <div className={styles.timeCard}>
            <div className={styles.timeLabel}>
              <div className={`${styles.timeLabelIcon} ${styles.iconOut}`}>
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#993C1D" strokeWidth="2.2"><polyline points="19 12 12 19 5 12"/><line x1="12" y1="5" x2="12" y2="19"/></svg>
              </div>
              <span className={`${styles.timeLabelText} ${styles.textOut}`}>Waktu Keluar</span>
            </div>
            <p className={styles.timeValue}>{loading ? '--:--' : (todayRecord?.checkOut ? format(new Date(todayRecord.checkOut), 'HH:mm') : '--:--')}</p>
            <p className={styles.timeSub}>{todayRecord?.checkOut ? 'Sudah keluar' : 'Belum keluar'}</p>
          </div>
        </div>

        {/* ─── Pilihan Jenis Absen (Muncul setelah QR valid) ─── */}
        {pendingScan && (
          <div style={{
            background: '#fff', borderRadius: 18, border: '2px solid #534AB7', padding: '16px',
            display: 'flex', flexDirection: 'column', gap: 10, animation: 'feedbackIn 0.15s ease-out'
          }}>
            <div style={{ textAlign: 'center' }}>
              <p style={{ fontSize: 10, fontWeight: 800, color: '#534AB7', textTransform: 'uppercase', letterSpacing: '0.1em', margin: '0 0 2px' }}>
                ✅ QR Valid — {pendingScan.locationName}
              </p>
              <p style={{ fontSize: 13, fontWeight: 700, color: '#1a1a2e', margin: 0 }}>
                {!todayRecord?.checkIn 
                  ? 'Pilih Jenis Absen Masuk:' 
                  : (todayRecord?.checkIn && !todayRecord?.checkOut)
                    ? 'Absen Kegiatan atau Pulang?'
                    : 'Sudah selesai hari ini'}
              </p>
              {todayRecord?.checkIn && !todayRecord?.checkOut && (
                <p style={{ fontSize: 10, color: '#888', margin: '4px 0 0' }}>
                  Sudah masuk pukul {format(new Date(todayRecord.checkIn), 'HH:mm')}
                </p>
              )}
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {/* Menu berbeda tergantung state */}
              {(!todayRecord?.checkIn ? JENIS_ABSEN_MASUK : KEGIATAN_TAMBAHAN).map(jenis => (
                <button
                  key={jenis.id}
                  onClick={() => handleSelectJenisAbsen(jenis)}
                  disabled={processing}
                  style={{
                    background: jenis.color + '10', border: `1.5px solid ${jenis.color}30`,
                    borderRadius: 14, padding: '14px 10px', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    transition: 'all 0.15s'
                  }}
                  onMouseDown={(e) => { (e.target as HTMLElement).style.transform = 'scale(0.95)'; }}
                  onMouseUp={(e) => { (e.target as HTMLElement).style.transform = 'scale(1)'; }}
                  onTouchStart={(e) => { (e.target as HTMLElement).style.transform = 'scale(0.95)'; }}
                  onTouchEnd={(e) => { (e.target as HTMLElement).style.transform = 'scale(1)'; }}
                >
                  <span style={{ fontSize: 22 }}>{jenis.icon}</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: jenis.color, textAlign: 'center' }}>{jenis.label}</span>
                </button>
              ))}
              
              {/* Tombol PULANG — hanya muncul jika sudah check-in */}
              {todayRecord?.checkIn && !todayRecord?.checkOut && (
                <button
                  onClick={() => handleSelectJenisAbsen(PULANG_OPTION)}
                  disabled={processing}
                  style={{
                    background: '#DC262610', border: '1.5px solid #DC262630',
                    borderRadius: 14, padding: '14px 10px', cursor: 'pointer',
                    display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                    gridColumn: '1 / -1'
                  }}
                >
                  <span style={{ fontSize: 22 }}>🏠</span>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#DC2626' }}>Pulang (Check-Out)</span>
                </button>
              )}
            </div>

            <button
              onClick={cancelPendingScan}
              style={{
                background: 'transparent', border: '1px solid #ddd', borderRadius: 12,
                padding: '10px', fontSize: 11, fontWeight: 600, color: '#888', cursor: 'pointer'
              }}
            >
              ✕ Batal
            </button>
          </div>
        )}

        {/* ─── QR Scanner Area ─── */}
        {!pendingScan && !isAdmin && (
          <div style={{ marginTop: 'auto', paddingTop: '6px' }}>
            {todayRecord?.checkIn && todayRecord?.checkOut ? (
              <div className={styles.doneCard}>
                <div className={styles.doneIcon}><CheckCircle2 size={22} /></div>
                <p className={styles.doneTitle}>Presensi Hari Ini Selesai</p>
                <p className={styles.doneSub}>
                  Masuk: {format(new Date(todayRecord.checkIn), 'HH:mm')} — Pulang: {format(new Date(todayRecord.checkOut), 'HH:mm')}
                </p>
              </div>
            ) : (
              <div className={styles.qrSection}>
                <p className={styles.qrSectionTitle}>
                  {!todayRecord?.checkIn ? '📷 Scan QR untuk Masuk' : '📷 Scan QR untuk Pulang'}
                </p>
                <div className={styles.qrScannerWrapper}>
                  <div id={QR_SCANNER_ID} style={{ width: '100%', height: '100%' }}>
                    {!isScannerActive && (
                      <div className={styles.qrScannerPlaceholder}>
                        <QrCode size={40} />
                        <p>Tekan tombol di bawah untuk membuka kamera</p>
                      </div>
                    )}
                  </div>
                  {scanFeedback && (
                    <div className={styles.scanFeedback}>
                      <div className={`${styles.scanFeedbackCard} ${
                        scanFeedback.type === 'success' ? styles.scanFeedbackSuccess :
                        scanFeedback.type === 'info' ? styles.scanFeedbackInfo : styles.scanFeedbackError
                      }`}>
                        <div className={styles.scanFeedbackIcon}>
                          {scanFeedback.type === 'success' ? <CheckCircle2 size={26} /> : 
                           scanFeedback.type === 'info' ? <Clock size={26} /> : <X size={26} />}
                        </div>
                        <p className={styles.scanFeedbackLabel}>{scanFeedback.label}</p>
                        <p className={styles.scanFeedbackText}>{scanFeedback.text}</p>
                      </div>
                    </div>
                  )}
                </div>
                <button onClick={() => setIsScannerActive(prev => !prev)} disabled={processing}
                  className={`${styles.scanBtn} ${isScannerActive ? styles.scanBtnStop : ''}`}>
                  {isScannerActive ? (<><X size={14} /> Hentikan Pindai</>) : (<><QrCode size={14} /> Mulai Pindai</>)}
                </button>
                <p className={styles.scanInstruction}>
                  {!todayRecord?.checkIn 
                    ? 'Pindai QR Code yang ditempel di lokasi sekolah untuk absen masuk'
                    : 'Pindai QR Code yang sama untuk mencatat jam pulang'}
                </p>
              </div>
            )}
          </div>
        )}

        {/* ─── Admin: QR Scanner + Manual Buttons ─── */}
        {!pendingScan && isAdmin && (
          <div style={{ marginTop: 'auto', paddingTop: '6px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            {/* Admin QR Scanner */}
            {!(todayRecord?.checkIn && todayRecord?.checkOut) && (
              <div className={styles.qrSection}>
                <p className={styles.qrSectionTitle}>
                  {!todayRecord?.checkIn ? '📷 Scan QR untuk Masuk' : '📷 Scan QR untuk Pulang'}
                </p>
                <div className={styles.qrScannerWrapper}>
                  <div id={QR_SCANNER_ID} style={{ width: '100%', height: '100%' }}>
                    {!isScannerActive && (
                      <div className={styles.qrScannerPlaceholder}>
                        <QrCode size={40} />
                        <p>Tekan tombol di bawah untuk membuka kamera</p>
                      </div>
                    )}
                  </div>
                  {scanFeedback && (
                    <div className={styles.scanFeedback}>
                      <div className={`${styles.scanFeedbackCard} ${
                        scanFeedback.type === 'success' ? styles.scanFeedbackSuccess :
                        scanFeedback.type === 'info' ? styles.scanFeedbackInfo : styles.scanFeedbackError
                      }`}>
                        <div className={styles.scanFeedbackIcon}>
                          {scanFeedback.type === 'success' ? <CheckCircle2 size={26} /> : 
                           scanFeedback.type === 'info' ? <Clock size={26} /> : <X size={26} />}
                        </div>
                        <p className={styles.scanFeedbackLabel}>{scanFeedback.label}</p>
                        <p className={styles.scanFeedbackText}>{scanFeedback.text}</p>
                      </div>
                    </div>
                  )}
                </div>
                <button onClick={() => setIsScannerActive(prev => !prev)} disabled={processing}
                  className={`${styles.scanBtn} ${isScannerActive ? styles.scanBtnStop : ''}`}>
                  {isScannerActive ? (<><X size={14} /> Hentikan Pindai</>) : (<><QrCode size={14} /> Mulai Pindai</>)}
                </button>
              </div>
            )}

            {/* Admin Manual Override */}
            <div style={{ borderTop: '1px solid #eee', paddingTop: 10 }}>
              <p style={{ fontSize: 9, color: '#888', textAlign: 'center', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.1em', fontWeight: 700 }}>
                Atau gunakan tombol manual (Admin)
              </p>
              {!todayRecord?.checkIn ? (
                <button onClick={() => handleAdminAction('checkIn')} disabled={processing || loading} className={styles.ctaBtn}>
                  {processing ? <div className={styles.spinner}></div> : (
                    <><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2"><polyline points="20 6 9 17 4 12"/></svg><span>MANUAL MASUK (ADMIN)</span></>
                  )}
                </button>
              ) : !todayRecord?.checkOut ? (
                <button onClick={() => handleAdminAction('checkOut')} disabled={processing} className={styles.ctaBtn}>
                  {processing ? <div className={styles.spinner}></div> : (
                    <><LogOut size={16} /><span>MANUAL KELUAR (ADMIN)</span></>
                  )}
                </button>
              ) : (
                <button disabled className={`${styles.ctaBtn} ${styles.ctaDisabled}`}>TUGAS SELESAI</button>
              )}
            </div>
          </div>
        )}

        {/* ─── Footer Info ─── */}
        <div className={styles.footerInfo}>
           <div className={styles.footerItem}>
             <MapPin size={12} color={inRange ? "#888780" : (gps === null ? "#F59E0B" : "#EF4444")} />
             <span style={{ color: inRange ? "#888780" : (gps === null ? "#F59E0B" : "#EF4444"), textTransform: 'capitalize' }}>
               {(gps && typeof gps === 'object' && inRange) ? 
                  (dutyLocation && locationData?.name !== dutyLocation ? `Salah Lokasi` : locationData?.name) : 
                  (gps === null ? "Mencari lokasi..." : "Di luar radius")}
             </span>
           </div>
           <div className={styles.footerItem}>
             <QrCode size={12} color="#534AB7" />
             <span style={{ color: "#534AB7", fontWeight: 700 }}>Scan QR</span>
           </div>
           <div className={styles.footerItem}>
             <Clock size={12} color="#888780" />
             <span style={{ color: "#888780" }}>Real-time RTDB</span>
           </div>
        </div>
        
        {/* GPS Error Banners */}
        {gps === 'denied' && (
          <div style={{ background: '#FEF2F2', border: '1.5px solid #FECACA', borderRadius: 16, padding: '12px 16px', marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p style={{ fontSize: 12, fontWeight: 800, color: '#DC2626', margin: 0 }}>⛔ Akses Lokasi Ditolak</p>
            <p style={{ fontSize: 11, color: '#B91C1C', margin: 0 }}>Buka pengaturan browser lalu izinkan akses lokasi untuk halaman ini.</p>
            <button onClick={getGPS} style={{ marginTop: 4, padding: '6px 14px', borderRadius: 10, background: '#DC2626', color: '#fff', border: 'none', fontWeight: 700, fontSize: 11, cursor: 'pointer' }}>🔄 Coba Lagi</button>
          </div>
        )}
        {(gps === 'timeout' || gps === 'unavailable') && (
          <div style={{ background: '#FFFBEB', border: '1.5px solid #FDE68A', borderRadius: 16, padding: '12px 16px', marginTop: 12, display: 'flex', flexDirection: 'column', gap: 6 }}>
            <p style={{ fontSize: 12, fontWeight: 800, color: '#D97706', margin: 0 }}>⚠️ Gagal Mendapatkan Lokasi</p>
            <p style={{ fontSize: 11, color: '#92400E', margin: 0 }}>Pastikan GPS/Lokasi aktif di HP Anda.</p>
            <button onClick={getGPS} style={{ marginTop: 4, padding: '6px 14px', borderRadius: 10, background: '#D97706', color: '#fff', border: 'none', fontWeight: 700, fontSize: 11, cursor: 'pointer' }} disabled={gpsLoading}>🔄 {gpsLoading ? 'Mencari...' : 'Coba Lagi'}</button>
          </div>
        )}
        {typeof gps === 'object' && gps?.accuracy && (
          <div style={{ textAlign: 'center', fontSize: '9px', marginTop: '4px', color: '#94A3B8' }}>Akurasi GPS: ±{gps.accuracy}m</div>
        )}
        {typeof gps === 'object' && dist !== null && !inRange && (
          <div style={{ textAlign: 'center', fontSize: '9px', marginTop: '6px', color: '#EF4444', fontWeight: 'bold' }}>Jarak: {dist}m dari {dutyLocation || 'lokasi tugas'} (Maks: {MAX_DIST}m)</div>
        )}
      </main>
    </div>
  );
};

export default StaffAttendancePage;
