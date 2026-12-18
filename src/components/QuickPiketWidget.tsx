import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useJadwalPiket } from '@/hooks/useJadwalPiket';
import { MapPin, Navigation2, Zap, RotateCw, CheckCircle2, Clock, X } from 'lucide-react';
import { haversine, PONDOK, MAX_DIST, getLogicalDate, dateKeyLokal } from '@/utils/monicaShared';
// Absensi one-tap ditulis ke tabel D1 piket_attendance + staff_attendance
// (dulu multi-path update() pada RTDB).
import { staffAttendanceApi, piketAttendanceApi } from '@/services/attendanceService';
import { cn } from '@/lib/utils';
import { useNavigate, useLocation } from 'react-router-dom';

export const QuickPiketWidget = () => {
  const { currentUser, role, displayName } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [processingPiket, setProcessingPiket] = useState(false);
  const [isRefreshingGPS, setIsRefreshingGPS] = useState(false);
  const [isError, setIsError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [gps, setGps] = useState<any>(null);
  const [locationName, setLocationName] = useState<string | null>(null);
  const [dist, setDist] = useState<number | null>(null);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
  const [isDismissed, setIsDismissed] = useState(false);

  const { guruHariIni, piketAttendance } = useJadwalPiket();
  
  const myPiketSessions = useMemo(() => {
    if (!currentUser || !guruHariIni.length) return [];
    const userName = (displayName || currentUser.displayName || currentUser.email || "").toLowerCase().trim();
    return guruHariIni.filter(g => {
      const gName = (g.nama || "").toLowerCase().trim();
      return gName === userName || g.jadwalUserId === currentUser.uid;
    });
  }, [guruHariIni, currentUser, displayName]);

  const getSesiAttendance = useCallback((session: any) => {
    if (!currentUser || !piketAttendance) return null;
    return piketAttendance[`${currentUser.uid}_${session.id}`] || piketAttendance[currentUser.uid] || null;
  }, [piketAttendance, currentUser]);

  const hasAutoTriggered = useRef(false);

  const fetchLocationName = async (lat: number, lng: number) => {
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`, {
        headers: { 'Accept-Language': 'id' }
      });
      const data = await res.json();
      if (data.display_name) {
        const addr = data.address;
        const shortName = addr.road || addr.suburb || addr.village || addr.city_district || addr.city || "Lokasi Terdeteksi";
        setLocationName(shortName);
      }
    } catch (err) {
      setLocationName("Area Terdeteksi");
    }
  };

  const getGPS = useCallback((manual = false) => {
    if (!navigator.geolocation) return;
    if (manual) setIsRefreshingGPS(true);
    
    navigator.geolocation.getCurrentPosition(
      pos => {
        const { latitude, longitude } = pos.coords;
        const d = Math.round(haversine(latitude, longitude, PONDOK.lat, PONDOK.lng));
        setDist(d);
        setGps({ lat: latitude, lng: longitude });
        fetchLocationName(latitude, longitude);
        
        if (manual) {
          setTimeout(() => setIsRefreshingGPS(false), 1000);
          toast({ title: "Lokasi Diperbarui", description: `📍 Berhasil mendapatkan lokasi terbaru.` });
        }
      },
      () => {
        setGps("denied");
        if (manual) setIsRefreshingGPS(false);
      },
      { timeout: 10000, enableHighAccuracy: true }
    );
  }, [toast]);

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (myPiketSessions.length > 0) {
      const anyPending = myPiketSessions.some(s => !getSesiAttendance(s));
      if (anyPending) getGPS();
    }
  }, [myPiketSessions, getSesiAttendance, getGPS]);

  // NEW: Auto-Attendance Logic
  useEffect(() => {
    const session = myPiketSessions[0];
    const isAdmin = role === 'admin' || role === 'super_admin';
    const isOut = dist !== null && dist > MAX_DIST;

    if (!session || processingPiket || dist === null || (isOut && !isAdmin) || hasAutoTriggered.current) return;

    const attendance = getSesiAttendance(session);
    if (!attendance) {
      hasAutoTriggered.current = true;
      toast({ 
        title: "📍 Lokasi Sesuai!", 
        description: "Sedang melakukan Absen Otomatis...", 
        variant: "success" 
      });
      setTimeout(() => handleQuickPiketAbsen(session, 'checkIn'), 1500);
    }
  }, [dist, myPiketSessions, getSesiAttendance, processingPiket, toast]);

  const triggerErrorFeedback = (msg: string) => {
    setIsError(true);
    setErrorMessage(msg);
    if ('vibrate' in navigator) navigator.vibrate([100, 50, 100]);
    setTimeout(() => setIsError(false), 500);
    setTimeout(() => setErrorMessage(null), 5000);
  };

  const handleQuickPiketAbsen = async (session: any, type: 'checkIn' | 'checkOut' = 'checkIn') => {
    if (!session || !currentUser) return;
    
    if (type === 'checkIn' && (dist === null || dist > MAX_DIST) && role !== 'admin' && role !== 'super_admin') {
      const msg = `📍 Jarak Antum (${dist ?? '?' }m) di luar radius sekolah.`;
      triggerErrorFeedback(msg);
      toast({ title: "Lokasi Tidak Akurat", description: msg, variant: "destructive" });
      getGPS();
      return;
    }

    setProcessingPiket(true);
    try {
      const d = getLogicalDate();
      const todayISO = dateKeyLokal(d);
      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
      const piketKey = `${currentUser.uid}_${session.id}`;

      if (type === 'checkIn') {
        // piket_attendance: satu baris per (tanggal, uid_sesiJadwal).
        await piketAttendanceApi.patchMerged(todayISO, piketKey, {
          nama: session.nama,
          uid: currentUser.uid,
          waktuCheckIn: timeStr,
          sesi: session.sesi || "General",
          lokasi: session.lokasi || "Sekolah",
          timestamp: Date.now(),
          isQuickAbsen: true,
        });

        // staff_attendance hanya dibuat bila belum ada absen hari itu.
        const existingStaff = await staffAttendanceApi.get(todayISO, currentUser.uid);
        if (!existingStaff) {
          await staffAttendanceApi.upsert({
            date: todayISO,
            uid: currentUser.uid,
            userName: currentUser.displayName || currentUser.email,
            userRole: role || 'Staff',
            checkIn: new Date().toISOString(),
            locationName: "One-Tap Piket",
            isSynced: true,
          });
        }
      } else {
        await piketAttendanceApi.patchMerged(todayISO, piketKey, {
          waktuCheckOut: timeStr,
          updatedAt: Date.now(),
        });

        const existingStaff = await staffAttendanceApi.get(todayISO, currentUser.uid);
        if (existingStaff && !existingStaff.checkOut) {
          await staffAttendanceApi.patchMerged(todayISO, currentUser.uid, {
            checkOut: new Date().toISOString(),
            locationNameOut: "One-Tap Piket Out",
          });
        }
      }
      
      if ('vibrate' in navigator) navigator.vibrate(50);
      
      toast({ 
        title: type === 'checkIn' ? "Absen Berhasil!" : "Tugas Selesai!", 
        description: type === 'checkIn' ? "Membuka halaman laporan..." : "Syukron wa jazakumullahu khairan.", 
        variant: "success" 
      });

      if (type === 'checkIn') {
        setTimeout(() => navigate('/piket'), 1000);
      }
    } catch (err) {
      triggerErrorFeedback("Gagal menghubungkan ke server.");
      toast({ title: "Gagal Absen", variant: "destructive" });
    } finally {
      setProcessingPiket(false);
    }
  };

  if (myPiketSessions.length === 0) return null;

  const activeSession = myPiketSessions[0];
  const attendance = getSesiAttendance(activeSession);
  const isDone = !!attendance?.waktuCheckIn;
  
  // Do not show widget on /absen or /piket pages as they have dedicated UI
  const isExcludedPage = location.pathname.includes('/absen') || location.pathname.includes('/piket');
  
  if (isDone || isDismissed || isExcludedPage) return null;

  const inRange = dist !== null && dist <= MAX_DIST;

  return (
    <div className="fixed inset-0 z-[9999] flex items-end justify-center p-4 pb-20 pointer-events-none bg-black/10 backdrop-blur-[1px] animate-in fade-in duration-300">
      <div className={cn(
        "pointer-events-auto w-full max-w-[340px] bg-white rounded-[28px] shadow-[0_20px_60px_rgba(0,0,0,0.15)] overflow-hidden border border-slate-100 transition-all duration-500 animate-in slide-in-from-bottom-20",
        isError && "animate-shake border-red-500"
      )}>
        
        {/* COMPACT HEADER */}
        <div className="relative bg-gradient-to-r from-[#0A5A45] to-[#1D9E75] p-4 pb-3 overflow-hidden">
          <div className="absolute -top-6 -right-6 w-20 h-20 bg-white/5 rounded-full" />
          
          <button 
            onClick={() => setIsDismissed(true)}
            className="absolute top-3 right-3 p-1.5 bg-black/10 hover:bg-black/20 rounded-full text-white transition-colors z-20"
          >
            <X size={14} />
          </button>
          
          <div className="flex items-center justify-between mb-2 relative z-10">
            <div className="flex items-center gap-1.5">
              <div className="w-7 h-7 bg-white/20 rounded-lg flex items-center justify-center">
                <MapPin size={14} className="text-white" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">Panggilan Piket</span>
            </div>
            <span className="px-2 py-0.5 bg-white/20 rounded-full text-[9px] font-black text-white border border-white/10 uppercase tracking-widest">
              {activeSession.sesi || "Sesi 1"}
            </span>
          </div>
          
          <div className="flex items-baseline gap-2 relative z-10">
            <h1 className="text-xl font-black text-white tracking-tight uppercase leading-none">MULAI TUGAS</h1>
            <p className="text-[11px] font-medium text-white/60">
              {activeSession.lokasi || "Sekolah"}
            </p>
          </div>
        </div>

        {/* COMPACT BODY */}
        <div className="p-4 relative">
          {errorMessage && (
            <div className="absolute inset-0 z-20 bg-red-600/95 backdrop-blur-sm flex flex-col items-center justify-center p-4 text-center animate-in fade-in duration-300">
              <Zap size={24} className="text-white mb-2" />
              <p className="text-white font-black text-[11px] uppercase tracking-widest">{errorMessage}</p>
              <Button 
                variant="link" 
                size="sm" 
                onClick={() => setErrorMessage(null)}
                className="mt-2 text-white/70 text-[9px] font-bold"
              >
                TUTUP
              </Button>
            </div>
          )}

          {/* Inline Info Strip */}
          <div className="flex flex-col gap-2 mb-4">
            <div className="flex items-center justify-between gap-2">
              <div 
                onClick={() => getGPS(true)}
                className={cn(
                  "flex-1 rounded-xl p-2.5 flex items-center gap-2 border transition-all active:scale-[0.97] cursor-pointer group",
                  inRange ? "bg-emerald-50 border-emerald-100" : "bg-amber-50 border-amber-100"
                )}
              >
                <div className={cn(
                  "w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0 transition-transform duration-700",
                  inRange ? "bg-emerald-100 text-emerald-600" : "bg-amber-100 text-amber-600",
                  isRefreshingGPS && "animate-spin"
                )}>
                  {isRefreshingGPS ? <RotateCw size={14} /> : <Navigation2 size={14} className="group-hover:translate-y-[-1px] transition-transform" />}
                </div>
                <div>
                  <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Jarak</p>
                  <p className={cn("text-xs font-black", inRange ? "text-emerald-700" : "text-amber-700")}>
                    {dist !== null ? `${dist}m` : "..."} <span className="ml-1 opacity-50 font-bold">{inRange ? "DEKAT" : "JAUH"}</span>
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-100 rounded-xl p-2.5 flex items-center gap-2 min-w-[95px]">
                <Clock size={14} className="text-slate-400" />
                <div>
                  <p className="text-[8px] font-bold text-slate-400 uppercase tracking-widest leading-none mb-1">Jam</p>
                  <p className="text-xs font-black text-slate-800 tabular-nums">{currentTime}</p>
                </div>
              </div>
            </div>

            {/* NEW: Current Location Name Display */}
            <div className="bg-slate-50 border border-slate-100 rounded-xl p-2 px-3 flex items-center justify-between min-h-[32px]">
              <div className="flex items-center gap-2 overflow-hidden">
                <div className="w-5 h-5 bg-slate-200 rounded flex items-center justify-center flex-shrink-0">
                  <MapPin size={10} className="text-slate-500" />
                </div>
                <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider flex-shrink-0">Lokasi Anda:</span>
                <p className="text-[10px] font-bold text-slate-600 truncate">
                  {locationName || (gps ? "Mengidentifikasi area..." : "Mencari...")}
                </p>
              </div>
            </div>
          </div>

          {/* Main Action */}
          <Button 
            onClick={() => handleQuickPiketAbsen(activeSession, attendance ? 'checkOut' : 'checkIn')}
            disabled={processingPiket || (!attendance && !inRange && role !== 'admin' && role !== 'super_admin')}
            className={cn(
              "w-full h-12 rounded-xl font-black text-xs tracking-[0.1em] flex items-center justify-center gap-2 transition-all active:scale-[0.98] shadow-md uppercase",
              (attendance || inRange)
                ? "bg-[#0F6E56] hover:bg-[#0A5A45] text-white" 
                : "bg-slate-100 text-slate-400 cursor-not-allowed border border-slate-200"
            )}
          >
            {processingPiket ? (
              <RotateCw className="animate-spin h-4 w-4 opacity-70" />
            ) : (
              <>
                <span>{attendance ? "TUGAS SELESAI" : "KONFIRMASI ABSEN"}</span>
                <CheckCircle2 size={14} className="opacity-50" />
              </>
            )}
          </Button>
          
          <p className="text-center text-[9px] font-bold text-slate-400 mt-3 uppercase tracking-tighter opacity-70">
            {inRange ? "Antum sudah di lokasi, silakan absen" : "Silakan mendekat ke lokasi sekolah"}
          </p>
        </div>
      </div>
    </div>
  );
};
