import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData } from '@/hooks/useStudentData';
import { useAttendanceSettings } from '@/hooks/useAttendanceSettings';
import { useNfcScanner } from '@/hooks/useNfcScanner';
import { useNotifications } from '@/contexts/NotificationContext';
import { recordAttendance, type Activity } from '@/services/absensiService';
import { normalizeUid, matchNfcUids } from '@/services/nfcService';
import { attendanceApi } from '@/services/sipaksaApi';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import {
  Wifi, WifiOff, Usb, Smartphone, ChevronLeft, Maximize2, Minimize2,
  RotateCcw, CheckCircle2, AlertTriangle, XCircle, Clock, Users, Nfc,
  CreditCard, Calendar, Activity as ActivityIcon, Camera, QrCode,
} from 'lucide-react';
import { QrScannerCard } from '@/components/QrScannerCard';
import { useAuth } from '@/contexts/AuthContext';

// ─── Types ────────────────────────────────────────────────────────────────────

interface ScanEvent {
  id: string;
  uid: string;
  namaSantri: string | null;
  status: 'hadir' | 'terlambat' | 'sudah-absen' | 'tidak-dikenal';
  jamMasuk: string;
  kelas?: string;
  activity: Activity;
}

type ScanFeedback = {
  type: 'success' | 'late' | 'duplicate' | 'unknown' | 'idle';
  namaSantri?: string;
  jamMasuk?: string;
  kelas?: string;
  uid?: string;
  message?: string;
};

const ACTIVITIES: Activity[] = ['Pagi', 'KBM', 'Kembali Pondok'];
const ACTIVITY_ICONS: Record<Activity, string> = {
  Pagi: '🌅', KBM: '📚', 'Kembali Pondok': '🏠',
};
const FEEDBACK_DURATION_MS = 3000;
const SCAN_COOLDOWN_MS = 2000;

// ─── Component ────────────────────────────────────────────────────────────────

export default function NfcAbsenPage() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { notifyAdmins } = useNotifications();
  const { students, nfcUidMap, loading: loadingStudents } = useStudentData({ includeInactive: true });
  const { settings, loading: loadingSettings } = useAttendanceSettings();

  const { role, roles } = useAuth();
  const isSuperAdmin = useMemo(() => {
    const userRoles = roles || [];
    return role === 'super_admin' || role === 'superadmin' || userRoles.includes('super_admin') || userRoles.includes('superadmin');
  }, [role, roles]);

  const [showQrScanner, setShowQrScanner] = useState(false);
  const [activity, setActivity] = useState<Activity>('Pagi');
  const [date, setDate] = useState<Date>(new Date());
  const [isKioskMode, setIsKioskMode] = useState(false);
  const [clockTime, setClockTime] = useState<string>('');

  useEffect(() => {
    const updateClock = () => {
      setClockTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }) + ' WIB');
    };
    updateClock();
    const timer = setInterval(updateClock, 1000);
    return () => clearInterval(timer);
  }, []);

  const toggleKioskMode = useCallback(async () => {
    if (!isKioskMode) {
      setIsKioskMode(true);
      try {
        if (document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch (e) {}
    } else {
      setIsKioskMode(false);
      try {
        if (document.fullscreenElement && document.exitFullscreen) {
          await document.exitFullscreen();
        }
      } catch (e) {}
    }
  }, [isKioskMode]);
  const [todayAttendance, setTodayAttendance] = useState<any[]>([]);
  const [scanLog, setScanLog] = useState<ScanEvent[]>([]);
  const [feedback, setFeedback] = useState<ScanFeedback>({ type: 'idle' });
  const [isProcessing, setIsProcessing] = useState(false);
  const feedbackTimerRef = useRef<NodeJS.Timeout | null>(null);
  const cooldownRef = useRef<Set<string>>(new Set());
  const scannedTodaySetRef = useRef<Set<string>>(new Set());

  // ─── Ambil data absen hari ini ─────────────────────────────────────────────

  const fetchTodayAttendance = useCallback(async () => {
    const dateStr = format(date, 'yyyy-MM-dd');
    try {
      // Baca dari Cloudflare D1 lewat Worker — sama dengan sumber penulisannya
      // (recordAttendance). Koleksi Firestore `absensi` tidak lagi ditulis, jadi
      // scan terbaru tidak akan pernah tampak di sana.
      const records = await attendanceApi.list({
        date: dateStr,
        aktivitas: activity,
        limit: 2000,
      });
      const byActivity = (records as any[])
        .map(r => ({ ...r, tanggal: r.tanggal || dateStr }))
        .filter((r: any) => {
          if (activity === 'Kembali Pondok')
            return r.aktivitas === 'Kembali Pondok' || r.aktivitas === 'Kembali Asrama';
          if (activity === 'Pagi')
            return r.aktivitas === 'Pagi' || r.aktivitas === 'Masuk';
          return r.aktivitas === activity;
        });
      setTodayAttendance(byActivity);
    } catch (e) {
      console.error('Fetch absensi NFC error:', e);
    }
  }, [date, activity]);

  useEffect(() => { fetchTodayAttendance(); }, [fetchTodayAttendance]);

  // ─── Statistik ─────────────────────────────────────────────────────────────

  const stats = useMemo(() => {
    const totalSantri = students.filter(s => s.status !== 'Nonaktif').length;
    const hadirCount = todayAttendance.filter(r => r.status === 'Hadir').length;
    const terlambatCount = todayAttendance.filter(r => r.isLate).length;
    const registeredNfc = students.filter(s => s.nfcUid).length;
    return { totalSantri, hadirCount, terlambatCount, registeredNfc };
  }, [students, todayAttendance]);

  // ─── Feedback visual ───────────────────────────────────────────────────────

  const showFeedback = useCallback((fb: ScanFeedback) => {
    setFeedback(fb);
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = setTimeout(() => {
      setFeedback({ type: 'idle' });
    }, FEEDBACK_DURATION_MS);
  }, []);

  // ─── Handler scan ──────────────────────────────────────────────────────────

  const handleUidRead = useCallback(async (rawUid: string) => {
    if (isProcessing) return;

    const uid = normalizeUid(rawUid);

    // Cooldown — cegah tap berulang kartu yang sama
    if (cooldownRef.current.has(uid)) return;
    cooldownRef.current.add(uid);
    setTimeout(() => cooldownRef.current.delete(uid), SCAN_COOLDOWN_MS);

    setIsProcessing(true);

    try {
      if (loadingStudents && students.length === 0) {
        showFeedback({
          type: 'unknown',
          uid,
          message: 'Sedang memuat data santri dari server... Coba tap beberapa detik lagi.',
        });
        return;
      }

      // Lookup santri dari UID dengan multi-format & byte-reversal fallback
      const cleanUid = uid.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
      const bytes = cleanUid.match(/.{1,2}/g);
      const revClean = (bytes && (bytes.length === 4 || bytes.length === 7)) ? [...bytes].reverse().join('') : '';

      const student =
        nfcUidMap.get(uid) ??
        nfcUidMap.get(cleanUid) ??
        nfcUidMap.get(rawUid) ??
        (revClean ? nfcUidMap.get(revClean) : undefined) ??
        students.find(s => {
          if (s.id === rawUid || s.nama === rawUid || s.nis === rawUid) return true;
          if (!s.nfcUid || typeof s.nfcUid !== 'string') return false;
          return matchNfcUids(s.nfcUid, uid) || matchNfcUids(s.nfcUid, rawUid);
        });

      const jamSekarang = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });

      if (!student) {
        // Kartu tidak dikenal
        showFeedback({ type: 'unknown', uid, message: 'Kartu belum terdaftar di sistem' });
        setScanLog(prev => [{
          id: Date.now().toString(), uid, namaSantri: null,
          status: 'tidak-dikenal', jamMasuk: jamSekarang, activity,
        }, ...prev.slice(0, 49)]);
        return;
      }

      // Cek apakah sudah absen hari ini untuk aktivitas ini (state & in-memory instant lock)
      const docId = `${format(date, 'yyyy-MM-dd')}_${activity}_${student.nama}`;
      const alreadyInState = todayAttendance.find(r => r.id === docId && r.status === 'Hadir');
      const alreadyInSet = scannedTodaySetRef.current.has(docId);

      if (alreadyInState || alreadyInSet) {
        const jam = alreadyInState?.jamMasuk ?? jamSekarang;
        showFeedback({
          type: 'duplicate', namaSantri: student.nama, kelas: student.kelas,
          jamMasuk: jam,
          message: `${student.nama} (${student.kelas}) sudah tercatat hadir untuk kegiatan ${activity} pada pukul ${jam} WIB.`,
        });
        // Cukup perbarui atau simpan 1 log saja per santri
        setScanLog(prev => {
          const filtered = prev.filter(ev => (ev.namaSantri ? ev.namaSantri !== student.nama : ev.uid !== uid));
          return [{
            id: Date.now().toString(), uid, namaSantri: student.nama,
            status: 'sudah-absen', jamMasuk: jam,
            kelas: student.kelas, activity,
          }, ...filtered.slice(0, 49)];
        });
        return;
      }

      // Kunci secara lokal lebih dulu agar tap cepat berturut-turut langsung tertahan
      scannedTodaySetRef.current.add(docId);

      // Rekam absensi
      const result = await recordAttendance({
        studentName: student.nama,
        studentDetails: student,
        status: 'Hadir',
        activity,
        date,
        settings,
        source: 'NFC',
      });

      // Notif admin jika terlambat
      if (result.isLate && result.violationType) {
        const sanctionInfo = result.violationSanction ? ` (Sanksi: ${result.violationSanction})` : '';
        await notifyAdmins(
          `[NFC] Absen terlambat: ${student.nama} — ${activity} ${result.jamMasuk} (+${result.pointsAdded} poin)${sanctionInfo}`,
          'warning',
          `/students/${encodeURIComponent(student.nama)}`
        );
      }

      // Audio feedback
      const audio = new Audio(result.isLate ? '/siren.wav' : '/beep.mp3');
      audio.volume = 0.6;
      audio.play().catch(() => {});

      // Visual feedback
      showFeedback({
        type: result.isLate ? 'late' : 'success',
        namaSantri: student.nama,
        kelas: student.kelas,
        jamMasuk: result.jamMasuk ?? jamSekarang,
        message: result.isLate
          ? `Tercatat terlambat untuk kegiatan ${activity} (+${result.pointsAdded} poin kedisiplinan${result.violationSanction ? ` · Sanksi: ${result.violationSanction}` : ''}). Harap tingkatkan kedisiplinan!`
          : `Barakallahu fiik! Kehadiran ${student.nama} (${student.kelas}) telah sukses dicatat untuk kegiatan ${activity} tepat waktu.`,
      });

      setScanLog(prev => {
        const filtered = prev.filter(ev => (ev.namaSantri ? ev.namaSantri !== student.nama : ev.uid !== uid));
        return [{
          id: Date.now().toString(), uid, namaSantri: student.nama,
          status: result.isLate ? 'terlambat' : 'hadir',
          jamMasuk: result.jamMasuk ?? jamSekarang,
          kelas: student.kelas, activity,
        }, ...filtered.slice(0, 49)];
      });

      // Refresh daftar absen
      await fetchTodayAttendance();

    } catch (err: any) {
      toast({ title: 'Gagal mencatat absen', description: err?.message, variant: 'destructive' });
    } finally {
      setIsProcessing(false);
    }
  }, [isProcessing, nfcUidMap, todayAttendance, activity, date, settings, showFeedback, fetchTodayAttendance, notifyAdmins, toast]);

  const handleQrScanSuccess = useCallback(async (decodedText: string) => {
    const clean = decodedText.trim();
    const cleanUid = clean.replace(/[^0-9a-fA-F]/g, '').toUpperCase();
    const student =
      nfcUidMap.get(clean) ??
      nfcUidMap.get(cleanUid) ??
      students.find(s => s.id === clean || s.nama === clean || s.nis === clean);

    if (student) {
      await handleUidRead(student.nfcUid || student.id || student.nis || clean);
    } else {
      toast({
        title: 'QR Code Tidak Dikenal',
        description: `Data '${clean}' tidak ditemukan di database santri.`,
        variant: 'destructive',
      });
    }
  }, [students, nfcUidMap, handleUidRead, toast]);

  const [isManuallyStopped, setIsManuallyStopped] = useState(false);
  const { mode, isScanning, error: nfcError, hidDevice, startScan, stopScan, requestDevice } = useNfcScanner(handleUidRead);

  // Auto-start scanning saat halaman dibuka (hanya jika pengguna tidak mengeklik Stop secara manual)
  useEffect(() => {
    if (mode !== 'unsupported' && !isScanning && !nfcError && !isManuallyStopped) {
      startScan().catch(() => {});
    }
  }, [mode, isScanning, nfcError, isManuallyStopped, startScan]);

  // ─── Feedback color / icon ─────────────────────────────────────────────────

  const feedbackConfig = useMemo(() => {
    switch (feedback.type) {
      case 'success': return {
        bg: 'from-emerald-500/30 to-emerald-600/20', border: 'border-emerald-400/50',
        icon: <CheckCircle2 size={56} className="text-emerald-500" />,
        titleColor: 'text-emerald-700 dark:text-emerald-300',
      };
      case 'late': return {
        bg: 'from-red-500/30 to-orange-600/20', border: 'border-red-400/50',
        icon: <AlertTriangle size={56} className="text-red-500" />,
        titleColor: 'text-red-700 dark:text-red-300',
      };
      case 'duplicate': return {
        bg: 'from-yellow-500/20 to-amber-600/15', border: 'border-yellow-400/50',
        icon: <Clock size={56} className="text-amber-500" />,
        titleColor: 'text-amber-700 dark:text-amber-300',
      };
      case 'unknown': return {
        bg: 'from-slate-500/20 to-slate-600/15', border: 'border-slate-400/50',
        icon: <XCircle size={56} className="text-muted-foreground" />,
        titleColor: 'text-foreground',
      };
      default: return {
        bg: 'from-indigo-500/10 to-purple-600/10', border: 'border-border',
        icon: null, titleColor: 'text-foreground',
      };
    }
  }, [feedback.type]);

  // ─── Render ────────────────────────────────────────────────────────────────

  return (
    <div className={`min-h-screen bg-background p-4 md:p-6 ${
      isKioskMode ? 'fixed inset-0 z-50 overflow-y-auto w-screen h-screen p-6 bg-[#0b1120]' : ''
    }`}>

      {/* ── CLEAN FULLSCREEN SCAN OVERLAY MODAL (Pop-up Hasil Scan Bersih) ── */}
      {feedback.type && feedback.type !== 'idle' && (
        <div 
          className="fixed inset-0 z-[100] flex items-center justify-center p-4 md:p-8 bg-slate-950/90 backdrop-blur-lg animate-in fade-in zoom-in-95 duration-200"
          onClick={() => setFeedback({ type: 'idle' })}
        >
          <div
            className={`relative w-full max-w-2xl rounded-3xl border-2 p-8 md:p-12 text-center shadow-2xl flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br transition-all ${
              feedback.type === 'success'
                ? 'from-emerald-950/95 via-slate-900/95 to-emerald-900/60 border-emerald-400/80 shadow-emerald-500/40'
                : feedback.type === 'late'
                ? 'from-red-950/95 via-slate-900/95 to-orange-950/60 border-red-400/80 shadow-red-500/40'
                : feedback.type === 'duplicate'
                ? 'from-amber-950/95 via-slate-900/95 to-yellow-950/60 border-amber-400/80 shadow-amber-500/40'
                : 'from-slate-900/95 via-slate-900/95 to-slate-800/90 border-slate-400/60 shadow-slate-500/30'
            }`}
            onClick={e => e.stopPropagation()}
          >
            {/* Background Glow Ring */}
            <div className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 rounded-full blur-3xl opacity-40 pointer-events-none ${
              feedback.type === 'success' ? 'bg-emerald-500' :
              feedback.type === 'late' ? 'bg-red-500' :
              feedback.type === 'duplicate' ? 'bg-amber-500' : 'bg-slate-500'
            }`} />

            {/* Top Status Pill Badge */}
            <div className={`inline-flex items-center gap-2 px-5 py-2 rounded-full text-xs md:text-sm font-extrabold uppercase tracking-widest mb-6 border shadow-lg ${
              feedback.type === 'success' ? 'bg-emerald-500/30 text-emerald-200 border-emerald-400/50 shadow-emerald-500/20' :
              feedback.type === 'late' ? 'bg-red-500/30 text-red-200 border-red-400/50 shadow-red-500/20' :
              feedback.type === 'duplicate' ? 'bg-amber-500/30 text-amber-200 border-amber-400/50 shadow-amber-500/20' :
              'bg-slate-500/30 text-slate-200 border-slate-400/50 shadow-slate-500/20'
            }`}>
              {feedback.type === 'success' && '✅ HADIR TEPAT WAKTU'}
              {feedback.type === 'late' && '⚠️ ABSEN TERLAMBAT'}
              {feedback.type === 'duplicate' && '🔄 ABSEN SUDAH TERCATAT'}
              {feedback.type === 'unknown' && '❌ KARTU BELUM TERDAFTAR'}
            </div>

            {/* Big Animated Icon */}
            <div className="mb-6 scale-110 animate-bounce-once">
              {feedback.type === 'success' && <CheckCircle2 size={88} className="text-emerald-400 drop-shadow-[0_0_20px_rgba(52,211,153,0.6)]" />}
              {feedback.type === 'late' && <AlertTriangle size={88} className="text-red-400 drop-shadow-[0_0_20px_rgba(248,113,113,0.6)]" />}
              {feedback.type === 'duplicate' && <Clock size={88} className="text-amber-400 drop-shadow-[0_0_20px_rgba(251,191,36,0.6)]" />}
              {feedback.type === 'unknown' && <XCircle size={88} className="text-slate-400 drop-shadow-[0_0_20px_rgba(148,163,184,0.6)]" />}
            </div>

            {/* Student Name */}
            <h2 className="text-3xl md:text-5xl font-black text-white tracking-tight mb-2">
              {feedback.namaSantri ?? (feedback.type === 'unknown' ? 'Kartu Tidak Dikenal' : '')}
            </h2>

            {/* Class / Institution */}
            {feedback.kelas && (
              <p className="text-lg md:text-2xl font-extrabold text-indigo-200 mb-3">
                {feedback.kelas} · Ponpes At-Tauhid
              </p>
            )}

            {/* Time Badge */}
            {feedback.jamMasuk && (
              <div className="inline-block px-6 py-2 rounded-2xl bg-black/50 border border-white/20 text-2xl md:text-3xl font-black font-mono text-emerald-300 mb-6 shadow-inner">
                {feedback.jamMasuk} WIB
              </div>
            )}

            {/* Informative & Inspiring Message */}
            <p className={`text-base md:text-xl font-semibold max-w-lg leading-relaxed ${
              feedback.type === 'success' ? 'text-emerald-200' :
              feedback.type === 'late' ? 'text-red-200' :
              feedback.type === 'duplicate' ? 'text-amber-200' : 'text-slate-200'
            }`}>
              {feedback.message}
            </p>

            {feedback.uid && (
              <p className="text-xs font-mono text-slate-400 mt-4 bg-black/30 px-3 py-1 rounded-lg border border-white/10">
                UID: {feedback.uid}
              </p>
            )}

            {/* Touch/Click to dismiss note */}
            <p className="text-[11px] text-slate-400 mt-6 font-medium tracking-wide">
              (Klik di mana saja untuk menutup layar hasil scan)
            </p>
          </div>
        </div>
      )}

      {/* ── HEADER ── */}
      {!isKioskMode && (
        <div
          className="relative rounded-2xl overflow-hidden p-6 mb-6"
          style={{
            background: 'linear-gradient(135deg, #1e1b4b 0%, #312e81 40%, #4338ca 70%, #6366f1 100%)',
            boxShadow: '0 8px 40px -8px rgba(99,102,241,0.5)',
          }}
        >
          <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-400/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/4" />
          <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="px-2.5 py-0.5 rounded-md bg-indigo-500/20 text-indigo-300 text-[11px] font-bold tracking-widest uppercase border border-indigo-500/30">
                  Absen Santri
                </span>
                <span className="text-slate-400 text-xs font-medium">Pondok Pesantren At-Tauhid</span>
              </div>
              <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-tight">Pencatatan Kehadiran</h1>
              <p className="text-indigo-200 text-xs sm:text-sm mt-1">
                {format(date, 'EEEE, d MMMM yyyy', { locale: localeId })} · {ACTIVITY_ICONS[activity]} {activity}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => navigate('/absen')}
                title="Buka Halaman Absensi Manual & Daftar Santri"
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all shadow-md shadow-emerald-500/10"
              >
                <Users size={15} /> Absen Manual (Daftar Santri)
              </button>
              <button
                onClick={() => setShowQrScanner(prev => !prev)}
                title="Buka / Tutup Pemindai Kamera QR"
                className={`flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-bold transition-all border ${
                  showQrScanner
                    ? 'bg-teal-500 text-slate-950 border-teal-400 shadow-md shadow-teal-500/20'
                    : 'bg-teal-500/20 hover:bg-teal-500/30 text-teal-300 border-teal-500/30'
                }`}
              >
                <Camera size={15} /> {showQrScanner ? 'Tutup Kamera QR' : 'Pemindai QR'}
              </button>
              {isSuperAdmin && (
                <button
                  onClick={() => navigate('/nfc-registrasi')}
                  title="Registrasi / Pairing Kartu NFC"
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-400/30 text-xs font-bold transition-all shadow-md shadow-purple-500/10"
                >
                  <CreditCard size={15} /> Registrasi Kartu
                </button>
              )}
              <button
                onClick={toggleKioskMode}
                title="Mode TV / Fullscreen"
                className="flex items-center gap-2 px-3 py-2 rounded-xl bg-indigo-500/20 hover:bg-indigo-500/30 text-indigo-200 border border-indigo-400/30 text-xs font-bold transition-all shadow-md shadow-indigo-500/10"
              >
                <Maximize2 size={16} /> Mode TV / Fullscreen
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TV Kiosk Mode Header */}
      {isKioskMode && (
        <div className="flex items-center justify-between mb-6 p-4 rounded-2xl bg-indigo-950/70 border border-indigo-500/40 backdrop-blur-xl shadow-2xl">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-xl bg-indigo-500/20 text-indigo-300 border border-indigo-400/30">
              <Nfc size={28} className="animate-pulse" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-white uppercase tracking-wider">
                Absen NFC · {ACTIVITY_ICONS[activity]} {activity}
              </h1>
              <p className="text-indigo-200 text-xs sm:text-sm font-semibold mt-0.5">
                Pondok Pesantren At-Tauhid · {format(date, 'EEEE, d MMMM yyyy', { locale: localeId })}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden sm:flex flex-col items-end px-4 py-1.5 rounded-xl bg-black/30 border border-white/10">
              <span className="text-2xl font-black text-indigo-300 font-mono tracking-wider">{clockTime}</span>
              <span className="text-[10px] uppercase font-extrabold text-slate-400 tracking-widest">Waktu Real-time</span>
            </div>
            <button
              onClick={toggleKioskMode}
              title="Keluar Mode Fullscreen TV"
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/20 hover:bg-red-500/30 text-red-300 border border-red-500/30 text-xs font-bold transition-all shadow-lg shadow-red-500/10"
            >
              <Minimize2 size={16} /> Keluar Fullscreen
            </button>
          </div>
        </div>
      )}

      {/* ── ACTIVITY & DATE SELECTOR ── */}
      {!isKioskMode && (
        <div className="rounded-2xl border border-border bg-card p-5 mb-6 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Pilih Jenis Absensi</p>
            <div className="flex flex-wrap gap-2">
              {ACTIVITIES.map(act => (
                <button
                  key={act}
                  onClick={() => {
                    setActivity(act);
                    setFeedback({ type: 'idle' });
                  }}
                  className={[
                    'flex items-center gap-2 px-3.5 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all duration-200 shrink-0 whitespace-nowrap',
                    activity === act
                      ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-500/30 scale-105'
                      : 'bg-muted text-muted-foreground hover:bg-muted/70 border border-border',
                  ].join(' ')}
                >
                  <span>{ACTIVITY_ICONS[act]}</span> <span>{act}</span>
                </button>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">Tanggal</p>
            <input
              type="date"
              value={format(date, 'yyyy-MM-dd')}
              onChange={e => setDate(new Date(e.target.value + 'T12:00:00'))}
              className="bg-background border border-border text-foreground rounded-xl px-4 py-2 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>
        </div>
      )}

      {/* ── COLLAPSIBLE QR CAMERA SCANNER ── */}
      {showQrScanner && (
        <div className="mb-6 rounded-2xl overflow-hidden border border-teal-500/30 bg-card p-4 shadow-xl">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <Camera className="text-teal-600 dark:text-teal-400" size={18} />
              <span className="text-sm font-bold text-foreground">Pemindai QR Code Kamera</span>
            </div>
            <button
              onClick={() => setShowQrScanner(false)}
              className="text-xs text-muted-foreground hover:text-foreground px-2 py-1 bg-muted rounded-lg"
            >
              Tutup Kamera
            </button>
          </div>
          <QrScannerCard
            onScanSuccess={handleQrScanSuccess}
            onScanFailure={() => {}}
            isProcessing={isProcessing}
            isScannerPaused={false}
          />
        </div>
      )}

      {/* ── MAIN GRID ── */}
      <div className={`grid gap-6 ${isKioskMode ? 'grid-cols-1 lg:grid-cols-2 h-[calc(100vh-120px)]' : 'lg:grid-cols-5'}`}>

        {/* ── SCAN AREA (kiri/atas) ── */}
        <div className={`${isKioskMode ? 'lg:col-span-1' : 'lg:col-span-2'} flex flex-col gap-4`}>

          {/* Mode Info */}
          <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              {mode === 'web-nfc' ? (
                <Smartphone size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
              ) : (
                <Usb size={16} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
              )}
              <span className="text-xs text-muted-foreground font-medium">
                {mode === 'web-nfc' && 'Web NFC — HP Android'}
                {mode !== 'web-nfc' && 'USB Reader & Keyboard Plug-and-Play (Siap Tap)'}
              </span>
            </div>
            <div className="flex items-center gap-2 text-xs">
              <span className={loadingStudents ? "text-amber-600 dark:text-amber-400 font-bold animate-pulse" : "text-emerald-600 dark:text-emerald-400 font-bold"}>
                {loadingStudents ? "⏳ Memuat Santri..." : `✅ ${students.length} Santri`}
              </span>
              <div className={`w-2 h-2 rounded-full ${isScanning ? 'bg-emerald-500 animate-pulse' : 'bg-muted-foreground'}`} />
            </div>
          </div>

          {/* NFC SCAN ZONE (Desktop & Mobile UI - Fixed CSS Flexbox) */}
          <div
            className={[
              'relative w-full min-h-[300px] py-8 px-6 rounded-2xl border-2 flex flex-col items-center justify-center transition-all duration-300 cursor-pointer select-none overflow-hidden',
              'bg-gradient-to-br backdrop-blur-xl',
              feedbackConfig.bg,
              feedbackConfig.border,
              isScanning ? 'shadow-2xl shadow-indigo-500/20 border-indigo-500/50 bg-indigo-500/10' : 'border-border hover:border-muted-foreground/40 bg-card',
            ].join(' ')}
            onClick={() => {
              if (!isScanning && mode !== 'unsupported') {
                setIsManuallyStopped(false);
                startScan();
              }
            }}
          >
            {/* Ambient Background Glow Effect */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-64 h-64 bg-indigo-500/10 rounded-full blur-3xl pointer-events-none" />

            {/* Animasi ring saat scanning */}
            {isScanning && feedback.type === 'idle' && (
              <>
                <div className="absolute inset-0 rounded-2xl border-2 border-indigo-400/30 animate-ping opacity-40" />
                <div className="absolute inset-3 rounded-xl border border-indigo-400/20 animate-pulse" />
              </>
            )}

            {/* Render Idle State OR Active Feedback Fail-safe */}
            {feedback.type && feedback.type !== 'idle' ? (
              /* Feedback State */
              <div className="relative z-10 text-center px-6 py-4 flex flex-col items-center justify-center my-auto">
                <div className="mb-4 animate-bounce-once">
                  {feedbackConfig.icon}
                </div>
                <p className={`font-extrabold text-2xl ${feedbackConfig.titleColor}`}>
                  {feedback.namaSantri ?? (feedback.type === 'unknown' ? 'Kartu Tidak Dikenal' : '')}
                </p>
                {feedback.kelas && (
                  <p className="text-muted-foreground text-sm mt-1">{feedback.kelas}</p>
                )}
                {feedback.jamMasuk && (
                  <p className="text-foreground/70 text-lg font-bold mt-2">{feedback.jamMasuk}</p>
                )}
                <p className={`text-sm mt-3 font-medium ${feedbackConfig.titleColor} opacity-80`}>
                  {feedback.message}
                </p>
                {feedback.uid && (
                  <p className="text-muted-foreground text-xs mt-2 font-mono">{feedback.uid}</p>
                )}
              </div>
            ) : (
              /* Idle state (Default Fallback - Always Centered on Desktop) */
              <div className="relative z-10 flex flex-col items-center justify-center gap-4 text-center w-full my-auto">
                <div className={`p-5 rounded-full border-2 transition-all duration-300 ${
                  isScanning 
                    ? 'border-indigo-400/80 bg-indigo-500/20 text-indigo-600 dark:text-indigo-300 shadow-lg shadow-indigo-500/30 scale-105' 
                    : 'border-border bg-muted text-muted-foreground hover:scale-105'
                }`}>
                  <Nfc size={48} className={isScanning ? 'animate-pulse text-indigo-600 dark:text-indigo-300' : 'text-muted-foreground'} />
                </div>
                <div className="flex flex-col items-center justify-center">
                  {isScanning ? (
                    <>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-xs font-bold mb-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-ping" />
                        SENSOR NFC AKTIF
                      </div>
                      <h3 className="text-xl font-extrabold text-foreground tracking-tight">Siap Membaca Kartu</h3>
                      <p className="text-muted-foreground text-xs md:text-sm mt-1.5 max-w-xs">
                        {mode === 'web-nfc' ? 'Tempelkan kartu NFC ke belakang HP' : 'Tap kartu NFC ke USB Reader'}
                      </p>
                    </>
                  ) : (
                    <>
                      <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-700 dark:text-amber-300 text-xs font-bold mb-2">
                        SENSOR BELUM AKTIF
                      </div>
                      <h3 className="text-xl font-extrabold text-foreground tracking-tight">Klik untuk Aktifkan Scan</h3>
                      <p className="text-muted-foreground text-xs md:text-sm mt-1.5">
                        Tekan di sini untuk memulai pembacaan kartu NFC
                      </p>
                    </>
                  )}
                </div>
                {mode === 'unsupported' && (
                  <p className="text-red-700 dark:text-red-400 text-xs text-center max-w-xs bg-red-500/10 p-2 rounded-lg border border-red-500/20">
                    Gunakan Chrome di HP Android (Web NFC) atau Chrome di PC dengan USB NFC Reader
                  </p>
                )}
              </div>
            )}
          </div>

          {/* Control Buttons */}
          <div className="grid grid-cols-2 gap-3">
            {!isScanning ? (
              <button
                onClick={() => {
                  setIsManuallyStopped(false);
                  startScan();
                }}
                disabled={mode === 'unsupported' || (mode === 'web-hid' && !hidDevice)}
                className="col-span-2 flex items-center justify-center gap-2 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-sm transition-all shadow-lg shadow-indigo-500/20"
              >
                <Nfc size={18} /> Mulai Scan
              </button>
            ) : (
              <>
                <button
                  onClick={() => {
                    setIsManuallyStopped(true);
                    stopScan();
                  }}
                  className="flex items-center justify-center gap-2 py-3 rounded-xl bg-red-600/20 border border-red-500/30 hover:bg-red-500/30 text-red-700 dark:text-red-300 font-bold text-sm transition-all"
                >
                  <WifiOff size={16} /> Stop
                </button>
                <button
                  onClick={fetchTodayAttendance}
                  className="flex items-center justify-center gap-2 py-3 rounded-xl bg-muted hover:bg-muted/70 border border-border text-muted-foreground hover:text-foreground font-bold text-sm transition-all"
                >
                  <RotateCcw size={16} /> Refresh
                </button>
              </>
            )}
          </div>

          {/* Error */}
          {nfcError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-4 text-red-700 dark:text-red-300 text-sm">
              {nfcError}
            </div>
          )}

          {/* Stats */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: 'Hadir Hari Ini', value: stats.hadirCount, color: 'text-emerald-600 dark:text-emerald-400', icon: '✅' },
              { label: 'Terlambat', value: stats.terlambatCount, color: 'text-red-600 dark:text-red-400', icon: '⚠️' },
              { label: 'Total Santri', value: stats.totalSantri, color: 'text-foreground', icon: '👥' },
              { label: 'Kartu Terdaftar', value: stats.registeredNfc, color: 'text-indigo-600 dark:text-indigo-400', icon: '🪪' },
            ].map(s => (
              <div key={s.label} className="rounded-xl border border-border bg-card p-3 text-center">
                <span className="text-lg">{s.icon}</span>
                <p className={`text-2xl font-extrabold mt-1 ${s.color}`}>{s.value}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </div>

        {/* ── LOG & DAFTAR ABSEN (kanan) ── */}
        <div className={`${isKioskMode ? 'lg:col-span-1' : 'lg:col-span-3'} rounded-2xl border border-border bg-card overflow-hidden flex flex-col`}>
          <div className="px-5 py-4 border-b border-border bg-muted/40 flex items-center gap-3">
            <div className="p-2 rounded-xl bg-indigo-500/20">
              <ActivityIcon size={16} className="text-indigo-600 dark:text-indigo-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-foreground">Log Scan & Daftar Hadir</h2>
              <p className="text-xs text-muted-foreground">
                {ACTIVITY_ICONS[activity]} {activity} · {format(date, 'dd/MM/yyyy')}
              </p>
            </div>
          </div>

          {/* Scan Log (real-time, unik 1 santri 1 baris) */}
          {scanLog.length > 0 && (
            <div className="px-5 pt-4 pb-2">
              <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-2">Scan Terbaru</p>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {(() => {
                  const uniqueLog: ScanEvent[] = [];
                  const seenKeys = new Set<string>();
                  for (const ev of scanLog) {
                    const key = ev.namaSantri || ev.uid;
                    if (!seenKeys.has(key)) {
                      seenKeys.add(key);
                      uniqueLog.push(ev);
                    }
                  }
                  return uniqueLog.slice(0, 5);
                })().map(ev => (
                  <div key={ev.id} className={[
                    'flex items-center gap-3 p-3 rounded-xl border text-sm',
                    ev.status === 'hadir' ? 'bg-emerald-500/10 border-emerald-500/20' :
                    ev.status === 'terlambat' ? 'bg-red-500/10 border-red-500/20' :
                    ev.status === 'sudah-absen' ? 'bg-yellow-500/10 border-yellow-500/20' :
                    'bg-slate-500/10 border-slate-500/20',
                  ].join(' ')}>
                    <span className="text-lg">
                      {ev.status === 'hadir' ? '✅' : ev.status === 'terlambat' ? '⚠️' : ev.status === 'sudah-absen' ? '🔄' : '❓'}
                    </span>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground truncate">{ev.namaSantri ?? ev.uid}</p>
                      {ev.kelas && <p className="text-xs text-muted-foreground">{ev.kelas}</p>}
                    </div>
                    <span className="text-xs text-muted-foreground shrink-0">{ev.jamMasuk}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Divider */}
          <div className="border-t border-border mx-5 my-3" />

          {/* Daftar hadir hari ini */}
          <div className="flex-1 overflow-y-auto px-5 pb-5">
            <p className="text-xs font-bold uppercase tracking-widest text-muted-foreground mb-3">
              Absen {activity} Hari Ini ({todayAttendance.length} santri)
            </p>
            {todayAttendance.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground">
                <Users size={32} className="mx-auto mb-2 opacity-40" />
                <p className="text-sm">Belum ada yang absen</p>
              </div>
            ) : (
              <div className="space-y-2">
                {todayAttendance
                  .sort((a, b) => a.namaSantri?.localeCompare(b.namaSantri))
                  .map((r: any) => (
                    <div
                      key={r.id}
                      className={[
                        'flex items-center gap-3 p-3 rounded-xl border text-sm',
                        r.status === 'Hadir' ? 'bg-emerald-500/10 border-emerald-500/20' : 'bg-muted/50 border-border',
                      ].join(' ')}
                    >
                      <span className={`w-2 h-2 rounded-full shrink-0 ${r.status === 'Hadir' ? 'bg-emerald-500' : 'bg-muted-foreground'}`} />
                      <p className="flex-1 font-medium text-foreground truncate">{r.namaSantri}</p>
                      <span className="text-xs text-muted-foreground shrink-0">{r.jamMasuk ?? '—'}</span>
                      <span className={`text-xs font-bold shrink-0 ${
                        r.status === 'Hadir' ? 'text-emerald-600 dark:text-emerald-400' :
                        r.status === 'Sakit' ? 'text-amber-600 dark:text-amber-400' :
                        r.status === 'Izin' ? 'text-sky-600 dark:text-sky-400' : 'text-red-600 dark:text-red-400'
                      }`}>{r.status}</span>
                    </div>
                  ))}
              </div>
            )}
          </div>
        </div>
      </div>

    </div>
  );
}
