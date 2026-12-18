import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from 'react-router-dom';
import { 
  Trash2, Zap, MessageCircle, Filter, X, Settings2, Database, 
  ChevronDown, ChevronUp, Search, Calendar, Shield, CheckCircle2, AlertCircle, MapPin, Navigation2, Clock as ClockIcon 
} from "lucide-react";
import { G, GL, BG, BORDER, TEXT, MUTED, OK, DANGER, A, HARI_LIST, cardStyle, btnStyle, sbStyle, inpStyle, TODAY_DAY, SHADOW, TODAY_H } from "@/utils/monicaShared";
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/hooks/use-toast';
// Absensi piket/staf dibaca-tulis lewat tabel D1 (piket_attendance /
// staff_attendance). Penghapusan jadwal tetap memakai rtdbShim agar collection
// D1 `jadwal`-nya identik dengan penulis jadwal di halaman lain.
import { ref, remove } from '@/services/d1/rtdbShim';
import { staffAttendanceApi, piketAttendanceApi } from '@/services/attendanceService';
import { useJadwalPiket } from '@/hooks/useJadwalPiket';
import { getLogicalDate, getDayName, dateKeyLokal, haversine, LOCATIONS, MAX_DIST, PONDOK, loadSettings } from '@/utils/monicaShared';
import { AdminDataService } from '@/services/adminDataService';
import ScheduleBuilder from "@/components/admin/ScheduleBuilder";
import ExcelImportTool from "@/components/admin/ExcelImportTool";
import ManualScheduleForm from "@/components/admin/ManualScheduleForm";

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni", 
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

export default function JadwalPiketPage() {
  const { role, currentUser, displayName } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const navigate = useNavigate();

  const { jadwal, guruHariIni, piketAttendance, loading } = useJadwalPiket();
  const { toast } = useToast();
  
  const [masterGuru, setMasterGuru] = useState<any[]>([]);
  const [jadwalFilter, setJadwalFilter] = useState("semua");
  const [showIkhwanOnly, setShowIkhwanOnly] = useState(false);
  const [showAdminTools, setShowAdminTools] = useState(false);
  
  // Location States
  const [gps, setGps] = useState<any>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [dist, setDist] = useState<number | null>(null);

  const getGPS = (cb?: any) => {
    setGpsLoading(true);
    if (!navigator.geolocation) { 
      setGps("error"); 
      setGpsLoading(false); 
      return; 
    }
    navigator.geolocation.getCurrentPosition(
      pos => { 
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setGps({ lat, lng });
        
        // Calculate distance from PONDOK
        const d = Math.round(haversine(lat, lng, PONDOK.lat, PONDOK.lng));
        setDist(d);
        
        setGpsLoading(false); 
        cb && cb(pos.coords); 
      },
      () => { 
        setGps("denied"); 
        setGpsLoading(false); 
      }, 
      { timeout: 10000, enableHighAccuracy: true }
    );
  };

  // Check if current user is scheduled today
  const mySchedule = useMemo(() => {
    if (!currentUser) return null;
    const userName = (displayName || currentUser.displayName || currentUser.email || "").toLowerCase().trim();
    return guruHariIni.find(g => {
      const gName = (g.nama || "").toLowerCase().trim();
      return gName === userName || g.jadwalUserId === currentUser.uid;
    });
  }, [guruHariIni, currentUser, displayName]);

  const myAttendanceToday = useMemo(() => {
    if (!currentUser || !piketAttendance || !mySchedule) return null;
    // Look for both uid and uid_id formats for compatibility
    return piketAttendance[`${currentUser.uid}_${mySchedule.id}`] || piketAttendance[currentUser.uid] || null;
  }, [piketAttendance, currentUser, mySchedule]);

  const hasCheckedIn = !!myAttendanceToday;
  const hasCheckedOut = !!myAttendanceToday?.waktuCheckOut;

  const handlePiketCheckIn = async () => {
    if (!mySchedule || !currentUser) return;

    // Radius Validation
    if ((dist === null || dist > MAX_DIST) && role !== 'admin' && role !== 'super_admin') {
       toast({ 
         title: "Gagal Absen", 
         description: `📍 Afwan, Antum berada di luar jangkauan (${dist ?? '?'}m). Silahkan menuju area sekolah.`, 
         variant: "destructive" 
       });
       getGPS(); // Reload GPS
       return;
    }

    try {
      const d = getLogicalDate();
      const todayISO = dateKeyLokal(d);
      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      
      // Kehadiran piket = baris piket_attendance (D1), kunci {uid}_{idJadwal}.
      const piketKey = `${currentUser.uid}_${mySchedule.id}`;
      await piketAttendanceApi.upsert({
        date: todayISO,
        piketId: piketKey,
        nama: mySchedule.nama,
        uid: currentUser.uid,
        waktuCheckIn: timeStr,
        sesi: mySchedule.sesi || "General",
        lokasi: mySchedule.lokasi || "Sekolah",
        timestamp: Date.now()
      });

      // AUTO-SYNC TO STAFF ATTENDANCE (Absen PTK) — staff_attendance di D1.
      const staffLama = await staffAttendanceApi.get(todayISO, currentUser.uid);
      if (!staffLama) {
        await staffAttendanceApi.upsert({
          checkIn: new Date().toISOString(),
          date: todayISO,
          userName: currentUser.displayName || currentUser.email,
          userRole: role || 'Staff',
          uid: currentUser.uid,
          locationName: "Sync from Piket",
          isSynced: true
        });
      }

      toast({ title: "Berhasil Check-in!", description: "Selamat bertugas, Akhi.", variant: "success" });
    } catch (error) {
       toast({ title: "Gagal Check-in", variant: "destructive" });
    }
  };

  const handlePiketCheckOut = async () => {
    if (!currentUser || !hasCheckedIn) return;

    // Radius Validation
    if ((dist === null || dist > MAX_DIST) && role !== 'admin' && role !== 'super_admin') {
       toast({ 
         title: "Gagal Check-out", 
         description: `📍 Jarak Antum (${dist ?? '?'}m) masih di luar radius sekolah.`, 
         variant: "destructive" 
       });
       getGPS();
       return;
    }

    try {
      const d = getLogicalDate();
      const todayISO = dateKeyLokal(d);
      const timeStr = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      
      const piketKey = `${currentUser.uid}_${mySchedule.id}`;
      await piketAttendanceApi.patchMerged(todayISO, piketKey, {
        waktuCheckOut: timeStr,
        updatedAt: Date.now()
      });

      // AUTO-SYNC TO STAFF ATTENDANCE (Absen PTK Check-out)
      const staffHariIni = await staffAttendanceApi.get(todayISO, currentUser.uid);
      if (staffHariIni && !staffHariIni.checkOut) {
        await staffAttendanceApi.patch(todayISO, currentUser.uid, {
          checkOut: new Date().toISOString(),
          locationNameOut: "Sync from Piket"
        });
      }

      toast({ title: "Tugas Selesai!", description: "Syukron wa jazaakallahu khair, Akhi.", variant: "success" });
    } catch (error) {
       toast({ title: "Gagal Check-out", variant: "destructive" });
    }
  };
  const [adminToolTab, setAdminToolTab] = useState<"builder" | "import" | "manual">("builder");
  const [confirmDel, setConfirmDel] = useState<number | null>(null);
  const [jadwalMode, setJadwalMode] = useState<"harian" | "weekend">("harian");
  const [selectedMonth, setSelectedMonth] = useState(new Date().toLocaleDateString("id-ID", { month: "long" }));
  const norm = (v: any) => String(v || "").toLowerCase().trim();

  useEffect(() => {
    loadSettings(); // Sync PONDOK/MAX_DIST globals
    const unsubRoster = AdminDataService.subscribeToRoster(setMasterGuru);
    
    // Auto detect location on mount
    getGPS();
    const t = setInterval(getGPS, 60000); // Check every minute

    return () => {
      unsubRoster();
      clearInterval(t);
    };
  }, []);

  const slotCountMap: Record<string, number> = {};
  const nameDayCountMap: Record<string, number> = {};
  (jadwal || []).forEach((g: any) => {
    const keySlot = [norm(g.bulan), norm(g.pekan), norm(g.hari?.[0] || g.hari_raw), norm(g.sesi)].join("|");
    const keyName = [norm(g.bulan), norm(g.pekan), norm(g.hari?.[0] || g.hari_raw), norm(g.nama)].join("|");
    slotCountMap[keySlot] = (slotCountMap[keySlot] || 0) + 1;
    nameDayCountMap[keyName] = (nameDayCountMap[keyName] || 0) + 1;
  });
  
  const staffPerSession = 1;
  const slotConflictTotal = Object.values(slotCountMap).filter(v => v > staffPerSession).length;
  const nameConflictTotal = Object.values(nameDayCountMap).filter(v => v > 1).length;

  // Helper filter gender (Monica Style)
  const isWeekendEligible = (nama: string, gender?: string) => {
    const jk = String(gender || "").toLowerCase();
    if (jk.includes("perempuan") || jk.includes("akhwat") || jk.startsWith("p")) return false;
    if (jk.includes("ikhwan") || jk.includes("laki") || jk.startsWith("l")) return true;

    const n = String(nama || "").toLowerCase();
    const blacklist = ["ipika", "naysya", "naysha", "sofura", "nada", "desi", "ratnapury", "aulia", "aprilia", "sari", "fitri"];
    if (blacklist.some(k => n.includes(k))) return false;

    const keywords = ["ustadzah", "ustz", "iik", "buk", "umm", "siti", "nur", "fatimah", "aisyah", "maryam"];
    if (keywords.some(k => n.includes(k))) return false;

    const suffixMatch = n.endsWith("ah") || n.endsWith("at") || n.endsWith("ia");
    const maleExceptions = ["hidayat", "rahmat", "mamat", "slamet", "abdullah", "sholeh", "setia", "surya", "arya", "satya"];
    
    if (maleExceptions.some(m => n.includes(m))) return true;
    if (suffixMatch) return false;
    
    return true;
  };

  const filteredJadwal = useMemo(() => {
    let list = (jadwal || []).filter(g => g.aktif !== false);
    
    if (showIkhwanOnly) {
      list = list.filter(g => isWeekendEligible(g.nama, g.jenisKelamin));
    }

    if (jadwalFilter === "semua") return list;
    if (jadwalFilter === "hari-ini") return list.filter(g => guruHariIni.some(x => x.id === g.id));
    
    if (jadwalFilter.startsWith("search:")) {
      const q = jadwalFilter.replace("search:", "").toLowerCase();
      return list.filter(g => (g.nama || "").toLowerCase().includes(q) || (g.jabatan || "").toLowerCase().includes(q));
    }
    
    return list.filter(g => 
      (g.hari || []).includes(jadwalFilter) || 
      String(g.hari_raw || "").includes(jadwalFilter)
    );
  }, [jadwal, jadwalFilter, guruHariIni, showIkhwanOnly]);

  const deleteJadwal = (id: any) => { 
    if(!isAdmin) return;
    remove(ref(null, `jadwal/${id}`)); 
    setConfirmDel(null); 
  };


  const harianRaw = filteredJadwal.filter(g => !g.hari?.includes("Sabtu") && !g.hari?.includes("Ahad") && !(g.hari_raw||"").includes("Sabtu") && !(g.hari_raw||"").includes("Ahad"));
  const weekendRaw = filteredJadwal.filter(g => g.hari?.includes("Sabtu") || g.hari?.includes("Ahad") || (g.hari_raw||"").includes("Sabtu") || (g.hari_raw||"").includes("Ahad"));

  const groupHarian: any = {};
  HARI_LIST.filter(h => h!=="Sabtu" && h!=="Ahad").forEach(h => {
     groupHarian[h] = harianRaw.filter(g => g.hari?.includes(h) || String(g.hari_raw||"").includes(h));
  });

  const groupWeekendByMonth: any = {};
  weekendRaw.forEach(g => {
     const monthLabel = String(g.bulan || "").trim() || "Tidak Ada Bulan";
     if (!groupWeekendByMonth[monthLabel]) groupWeekendByMonth[monthLabel] = [];
     groupWeekendByMonth[monthLabel].push(g);
  });

  const shareToWA = (month: string) => {
     const list = groupWeekendByMonth[month] || [];
     if (list.length === 0) return;
     const sorted = [...list].sort((a,b) => {
        const getP = (v: any) => Number(String(v.pekan).match(/(\d+)/)?.[0] || 0);
        const pa = getP(a); const pb = getP(b);
        if (pa !== pb) return pa - pb;
        const days = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
        const da = days.indexOf(String(a.hari_raw || a.hari?.[0]));
        const db = days.indexOf(String(b.hari_raw || b.hari?.[0]));
        if (da !== db) return da - db;
        const sa = (a.sesi || "").includes("2") ? 2 : 1;
        const sb = (b.sesi || "").includes("2") ? 2 : 1;
        return sa - sb;
     });

     let txt = `*JADWAL PIKET WEEKEND - ${month.toUpperCase()}*\n\n`;
     sorted.forEach((g: any) => {
       txt += `• *${g.pekan}* | ${g.hari_raw || g.hari?.[0]} | ${g.sesi}: ${g.nama}\n`;
     });
     window.open(`https://wa.me/?text=${encodeURIComponent(txt)}`, "_blank");
  };

  return (
    <div className="space-y-6 pb-32">
      {/* Page Header */}
      <div className="flex items-center justify-between mb-6 px-1 mt-2">
        <div>
          <p className="text-[10px] font-semibold tracking-[0.14em] uppercase text-slate-500 dark:text-[#50566e] mb-1">Sistem Informasi</p>
          <h1 className="font-serif text-[26px] text-slate-800 dark:text-[#f0f2f7] leading-tight">{isAdmin ? 'Admin Jadwal' : 'Guru Piket'}</h1>
        </div>
        <div className="flex items-center gap-2">
          <span className="bg-white border-[0.5px] border-slate-200 text-slate-500 dark:bg-[#1e2235] dark:border-white/10 dark:text-[#8a90a8] rounded-full px-4 py-1.5 text-xs font-medium shadow-sm">
            {filteredJadwal.length} {isAdmin ? 'Data' : 'Terjadwal'}
          </span>
          <button 
            onClick={() => navigate(-1)} 
            className="w-10 h-10 rounded-full bg-slate-200/50 dark:bg-white/10 text-slate-600 dark:text-gray-300 flex items-center justify-center hover:bg-slate-300 dark:hover:bg-white/20 transition-all"
          >
            <X size={20} />
          </button>
        </div>
      </div>

      {/* Admin Tools Toggle */}
      {isAdmin && (
        <div className="mb-6">
        <button 
          onClick={() => setShowAdminTools(!showAdminTools)}
          className={`w-full flex items-center justify-between p-4 rounded-[1.5rem] transition-all ${showAdminTools ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-200' : 'bg-white text-gray-700 border border-gray-100 shadow-sm'}`}
        >
          <div className="flex items-center gap-3">
            <Settings2 size={18} className={showAdminTools ? 'text-white' : 'text-emerald-600'} />
            <span className="text-xs font-black uppercase tracking-widest">Peralatan Admin</span>
          </div>
          {showAdminTools ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
        </button>

        {showAdminTools && (
          <div className="mt-3 space-y-4 animate-in slide-in-from-top-4 duration-300">
            <div className="flex bg-gray-100/50 p-1.5 rounded-2xl border border-gray-100">
               <button 
                 onClick={() => setAdminToolTab("builder")}
                 className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${adminToolTab === "builder" ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
               >
                 <Zap size={14} /> Auto Builder
               </button>
               <button 
                 onClick={() => setAdminToolTab("import")}
                 className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${adminToolTab === "import" ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
               >
                 <Database size={14} /> Upload File
               </button>
               <button 
                 onClick={() => setAdminToolTab("manual")}
                 className={`flex-1 flex items-center justify-center gap-2 py-2.5 rounded-xl text-[10px] font-black uppercase transition-all ${adminToolTab === "manual" ? 'bg-white text-emerald-700 shadow-sm' : 'text-gray-400 hover:text-gray-600'}`}
               >
                 <Search size={14} /> Input Manual
               </button>
            </div>

            {adminToolTab === "builder" ? (
              <div className="bg-white border border-gray-100 rounded-[2.5rem] p-6 shadow-sm">
                <ScheduleBuilder masterGuru={masterGuru} jadwal={jadwal} onRefresh={() => {}} />
              </div>
            ) : adminToolTab === "import" ? (
              <ExcelImportTool onRefresh={() => {}} />
            ) : (
              <div className="bg-white border border-gray-100 rounded-[2.5rem] p-6 shadow-sm">
                <ManualScheduleForm masterGuru={masterGuru} onRefresh={() => {}} />
              </div>
            )}
          </div>
        )}
        </div>
      )}

      {/* Search & Filter */}
      <div className="bg-white/80 backdrop-blur-md sticky top-4 z-20 p-2 rounded-[2rem] border border-white/50 shadow-xl shadow-emerald-900/5 mb-8">
        <div style={{...cardStyle, padding: "10px 16px", marginBottom: 8, display: "flex", alignItems: "center", gap: 10, background: "#f8fdfb", border: '1px solid #e2ece8', borderRadius: '1.25rem'}}>
          <Search size={16} color={G} strokeWidth={3} />
          <input 
            placeholder="Cari nama guru..." 
            className="w-full bg-transparent border-none outline-none text-sm font-bold text-gray-800 placeholder:text-gray-400"
            value={jadwalFilter.startsWith("search:") ? jadwalFilter.replace("search:", "") : ""}
            onChange={e => setJadwalFilter(e.target.value ? `search:${e.target.value}` : "semua")}
          />
          {jadwalFilter.startsWith("search:") && (
            <X size={16} className="text-gray-400 cursor-pointer" onClick={() => setJadwalFilter("semua")} />
          )}
        </div>
        <div className="no-scrollbar flex overflow-x-auto gap-2 px-1 py-1">
          <button 
            onClick={() => setShowIkhwanOnly(!showIkhwanOnly)}
            className={`flex items-center gap-2 px-6 py-2.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border-2 ml-auto ${
              showIkhwanOnly 
              ? 'bg-amber-500 border-amber-500 text-white shadow-lg shadow-amber-200' 
              : 'bg-white border-blue-100 text-blue-500 hover:border-blue-200 hover:text-blue-600'
            }`}
          >
            {showIkhwanOnly ? '✓ Saring Ikhwan' : '⚦ Saring Ikhwan'}
          </button>
          {[["semua", "Semua"], ["hari-ini", "Hari Ini"], ...HARI_LIST.map(h => [h, h])].map(([k, l]) => (
            <button 
              key={k} 
              onClick={() => setJadwalFilter(k)} 
              className={`px-6 py-2.5 rounded-full text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap border-2 ${
                jadwalFilter === k 
                ? 'bg-emerald-600 border-emerald-600 text-white shadow-lg shadow-emerald-200' 
                : 'bg-white border-gray-100 text-gray-400 hover:border-emerald-200 hover:text-emerald-500'
              }`}
            >
              {l}
            </button>
          ))}
        </div>
      </div>

      {/* Duty Status Cards (Conditional) */}
      {mySchedule && (
        <div className="mb-0 animate-in slide-in-from-top duration-500">
          {/* Location Indicator Banner */}
          <div className={`mb-4 flex items-center justify-between px-5 py-3 rounded-2xl border ${dist !== null && dist <= MAX_DIST ? 'bg-emerald-50 border-emerald-100 text-emerald-700' : 'bg-amber-50 border-amber-100 text-amber-700'}`}>
             <div className="flex items-center gap-3">
                <div className={`p-1.5 rounded-lg ${dist !== null && dist <= MAX_DIST ? 'bg-emerald-500 text-white' : 'bg-amber-500 text-white'}`}>
                   <Navigation2 size={12} fill="currentColor" />
                </div>
                <div>
                   <div className="text-[10px] font-black uppercase tracking-widest">{dist !== null && dist <= MAX_DIST ? 'Status Lokasi: Dalam Radius' : 'Status Lokasi: Menunggu/Luar Jangkauan'}</div>
                   <div className="text-[9px] font-bold opacity-80">{gps === "denied" ? "GPS Tidak Diizinkan" : (dist !== null ? `Jarak: ${dist}m dari Pusat Sekolah` : "Mencari Koordinat...")}</div>
                </div>
             </div>
             <button onClick={() => getGPS()} disabled={gpsLoading} className="p-2 hover:bg-black/5 rounded-xl transition-colors">
                <MapPin size={16} className={gpsLoading ? "animate-bounce" : ""} />
             </button>
          </div>

          {!hasCheckedIn ? (
            /* Check-in Card */
            <div className="bg-indigo-600 p-6 rounded-[2.5rem] text-white shadow-xl shadow-indigo-100">
               <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                     <div className="w-16 h-16 bg-white/20 rounded-3xl flex items-center justify-center border border-white/20 shadow-inner">
                        <Zap size={32} className="text-amber-300 animate-pulse" />
                     </div>
                     <div>
                        <h3 className="text-lg font-black tracking-tight">Afwan Akhi, {currentUser?.displayName}</h3>
                        <p className="text-xs font-bold text-indigo-100/80 uppercase tracking-widest">Antum Terjadwal Piket Hari ini ({mySchedule.sesi})</p>
                     </div>
                  </div>
                  <button 
                    onClick={handlePiketCheckIn}
                    className="w-full md:w-auto bg-white text-indigo-600 px-10 py-4 rounded-[1.25rem] font-black text-xs uppercase tracking-widest shadow-lg shadow-black/10 hover:scale-105 active:scale-95 transition-all"
                  >
                    Mulai Tugas Sekarang
                  </button>
               </div>
            </div>
          ) : !hasCheckedOut ? (
            /* On-Duty / Checkout Card */
            <div className="bg-emerald-600 p-6 rounded-[2.5rem] text-white shadow-xl shadow-emerald-100">
               <div className="flex flex-col md:flex-row items-center justify-between gap-6">
                  <div className="flex items-center gap-5">
                     <div className="w-16 h-16 bg-white/20 rounded-3xl flex items-center justify-center border border-white/20 shadow-inner">
                        <CheckCircle2 size={32} className="text-white" />
                     </div>
                     <div>
                        <h3 className="text-lg font-black tracking-tight">Antum Sedang Bertugas</h3>
                        <p className="text-xs font-bold text-emerald-100/80 uppercase tracking-widest">
                          Mulai: {myAttendanceToday?.waktuCheckIn} • Lokasi: {mySchedule.lokasi || "Sekolah"}
                        </p>
                     </div>
                  </div>
                  <button 
                    onClick={handlePiketCheckOut}
                    className="w-full md:w-auto bg-white text-emerald-600 px-10 py-4 rounded-[1.25rem] font-black text-xs uppercase tracking-widest shadow-lg shadow-black/10 hover:scale-105 active:scale-95 transition-all"
                  >
                    Selesai Tugas (Checkout)
                  </button>
               </div>
            </div>
          ) : (
            /* Done Card */
            <div className="bg-card p-6 rounded-[2.5rem] text-foreground border border-border shadow-xl shadow-gray-100 dark:shadow-none">
               <div className="flex items-center justify-between">
                  <div className="flex items-center gap-5">
                     <div className="w-16 h-16 bg-muted rounded-3xl flex items-center justify-center border border-border shadow-inner">
                        <Shield size={32} className="text-muted-foreground" />
                     </div>
                     <div>
                        <h3 className="text-lg font-black tracking-tight">Tugas Selesai Hari Ini</h3>
                        <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">
                          {myAttendanceToday?.waktuCheckIn} - {myAttendanceToday?.waktuCheckOut}
                        </p>
                     </div>
                  </div>
                  <div className="hidden md:block bg-muted px-4 py-2 rounded-xl border border-border">
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600 dark:text-emerald-400">Terverifikasi ✓</span>
                  </div>
               </div>
            </div>
          )}
        </div>
      )}

      {/* Roster View Toggle */}
      <div className="flex bg-slate-100/50 dark:bg-white/5 p-1.5 rounded-[1.75rem] border border-slate-100 dark:border-white/10 mb-8">
        <button 
          onClick={() => setJadwalMode("harian")} 
          className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-[1.5rem] font-black text-xs uppercase transition-all ${jadwalMode === "harian" ? 'bg-white dark:bg-[#181c27] text-emerald-800 dark:text-[#f0f2f7] shadow-sm border border-emerald-50 dark:border-white/10' : 'text-slate-400 dark:text-[#50566e]'}`}
        >
          🏢 Jadwal Harian
        </button>
        <button 
          onClick={() => setJadwalMode("weekend")} 
          className={`flex-1 flex items-center justify-center gap-2 py-4 rounded-[1.5rem] font-black text-xs uppercase transition-all ${jadwalMode === "weekend" ? 'bg-white dark:bg-[#181c27] text-emerald-800 dark:text-[#f0f2f7] shadow-sm border border-emerald-50 dark:border-white/10' : 'text-slate-400 dark:text-[#50566e]'}`}
        >
          🔄 Rotasi Weekend
        </button>
      </div>

      {/* Helper function for Card Themes */}
      {(() => {
        const getThemeClasses = (sesi: string) => {
          const s = String(sesi || "").toLowerCase();
          if (s.includes("1")) return {
            stripe: "from-[#EF9F27] to-[#FAC775]",
            avatar: "bg-[#EF9F27]/10 text-[#EF9F27] border-[#EF9F27]/25",
            badge: "bg-[#EF9F27]/10 text-[#EF9F27] border-[#EF9F27]/25",
            icon: "bg-[#EF9F27]/10 border-[#EF9F27]/25",
            svg: "#EF9F27"
          };
          if (s.includes("2")) return {
            stripe: "from-[#185FA5] to-[#4fa0e8]",
            avatar: "bg-[#4fa0e8]/10 text-[#4fa0e8] border-[#4fa0e8]/25",
            badge: "bg-[#4fa0e8]/10 text-[#4fa0e8] border-[#4fa0e8]/25",
            icon: "bg-[#4fa0e8]/10 border-[#4fa0e8]/25",
            svg: "#4fa0e8"
          };
          return {
            stripe: "from-[#3B6D11] to-[#5fba6f]",
            avatar: "bg-[#5fba6f]/10 text-[#5fba6f] border-[#5fba6f]/25",
            badge: "bg-[#5fba6f]/10 text-[#5fba6f] border-[#5fba6f]/25",
            icon: "bg-[#5fba6f]/10 border-[#5fba6f]/25",
            svg: "#5fba6f"
          };
        };

        return (
          <div className="space-y-6">
         {jadwalMode === "harian" ? (
             Object.keys(groupHarian).map(h => groupHarian[h].length > 0 && (
               <div key={h} className="animate-in fade-in slide-in-from-bottom-4 duration-500 mb-8">
                  <div className="flex items-center gap-2 px-2 mb-3">
                    <div className="h-[0.5px] flex-1 bg-slate-200 dark:bg-white/10" />
                    <div className="text-[10px] font-semibold tracking-[0.13em] uppercase text-slate-500 dark:text-[#50566e]">{h}</div>
                  </div>

                  <div className="flex flex-col gap-[10px]">
                    {groupHarian[h].map((g: any) => {
                      const displayName = g.nama || "--";
                      const initials = displayName.split(" ").map((n:any)=>n[0]).slice(0,2).join("").toUpperCase();
                      const isSel = g.sudahHadir;
                      const tc = getThemeClasses(g.sesi || "FULL DAY");

                      return (
                        <div key={g.id} className={`relative flex flex-col gap-3 p-[14px_16px] bg-white dark:bg-[#181c27] border-[0.5px] ${isSel ? 'border-emerald-500/50 shadow-[0_0_15px_rgba(16,185,129,0.1)]' : 'border-slate-200 dark:border-white/10'} rounded-2xl overflow-hidden shadow-sm animate-in fade-in`}>
                          {/* Stripe */}
                          <div className={`absolute left-0 top-0 bottom-0 w-[4px] rounded-r-[3px] bg-gradient-to-b ${tc.stripe} ${isSel ? 'opacity-100' : 'opacity-60'}`} />

                          {/* Header */}
                          <div className="flex items-center gap-3">
                            <div className={`flex items-center justify-center w-10 h-10 rounded-[11px] font-serif text-[13px] border-[0.5px] flex-shrink-0 shrink-0 ${isSel ? 'bg-emerald-500 text-white border-emerald-600' : tc.avatar}`}>
                              {isSel ? <CheckCircle2 size={18} /> : initials}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="text-[14px] font-semibold text-slate-800 dark:text-[#f0f2f7] mb-[2px] tracking-tight truncate">{displayName}</div>
                              <div className="text-[10px] font-medium tracking-[0.1em] uppercase text-slate-500 dark:text-[#50566e] truncate">
                                {g.lokasi ? `${g.jabatan} • ${g.lokasi}` : (g.jabatan || "PETUGAS")}
                              </div>
                            </div>
                            {isAdmin && (
                              <button onClick={() => setConfirmDel(g.id)} className="w-[28px] h-[28px] rounded-lg border-[0.5px] border-slate-200 dark:border-white/10 text-slate-400 dark:text-[#50566e] flex items-center justify-center flex-shrink-0 hover:bg-red-50 hover:text-red-500 hover:border-red-200 dark:hover:bg-red-500/10 dark:hover:text-red-400 dark:hover:border-red-400/30 transition-all" title="Hapus">
                                <Trash2 size={13} strokeWidth={1.4} />
                              </button>
                            )}
                          </div>

                          <div className="h-[0.5px] bg-slate-200 dark:bg-white/10 -mx-4" />

                          {/* Meta */}
                          <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-[9px]">
                              <div className={`w-[26px] h-[26px] rounded-[7px] border-[0.5px] flex items-center justify-center flex-shrink-0 ${tc.icon}`}>
                                 <ClockIcon size={13} strokeWidth={1.3} color={tc.svg} />
                              </div>
                              <span className="flex-1 text-[12px] text-slate-500 dark:text-[#50566e]">Sesi</span>
                              <span className={`px-[9px] py-[3px] rounded-md text-[11px] font-semibold tracking-[0.02em] border-[0.5px] ${tc.badge}`}>
                                {(g.sesi || "FULL DAY").toUpperCase()}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {confirmDel && groupHarian[h].some((x:any)=>x.id === confirmDel) && (
                    <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 p-4 rounded-2xl mt-3 flex justify-between items-center animate-in slide-in-from-top-2">
                       <div className="text-[10px] font-black">HAPUS JADWAL INI?</div>
                       <div className="flex gap-2">
                          <button onClick={() => setConfirmDel(null)} className="text-[10px] font-bold bg-white/50 dark:bg-white/5 h-8 px-3 rounded-lg">BATAL</button>
                          <button onClick={() => deleteJadwal(confirmDel as any)} className="text-[10px] font-bold bg-white dark:bg-red-500 text-red-600 dark:text-white h-8 px-3 rounded-lg shadow-sm">YA, HAPUS</button>
                       </div>
                    </div>
                  )}
               </div>
             ))
         ) : (
            <div className="animate-in fade-in duration-500">
               <div style={{...cardStyle, marginBottom: 20, display: "flex", justifyContent: "space-between", alignItems: "center", padding: "12px 16px"}}>
                  <div style={{display: "flex", alignItems: "center", gap: 10}}>
                     <Calendar size={18} color={G} />
                     <select 
                       value={selectedMonth} 
                       onChange={e => setSelectedMonth(e.target.value)} 
                       style={{background: "transparent", border: "none", fontSize: 14, fontWeight: 900, color: G, outline: "none", cursor: "pointer", textTransform: "uppercase"}}
                     >
                        <option value="Tidak Ada Bulan">Semua Periode</option>
                        {Object.keys(groupWeekendByMonth).sort((a,b) => MONTH_NAMES.indexOf(a) - MONTH_NAMES.indexOf(b)).map(m => <option key={m} value={m}>{m}</option>)}
                     </select>
                  </div>
                  <button onClick={() => shareToWA(selectedMonth)} style={{...btnStyle("#25D366", "#fff", "8px 16px"), fontSize: 10, fontWeight: 900, borderRadius: 12, display: "flex", alignItems: "center", gap: 6}}>
                     <MessageCircle size={14} fill="white" /> SHARE WA
                  </button>
               </div>
               
               {groupWeekendByMonth[selectedMonth] ? (
                  <div style={{display: "flex", flexDirection: "column", gap: 12}}>
                     {groupWeekendByMonth[selectedMonth].sort((a:any, b:any) => {
                        const getP = (v: any) => Number(String(v.pekan).match(/(\d+)/)?.[0] || 0);
                        const pa = getP(a); const pb = getP(b);
                        if (pa !== pb) return pa - pb;
                        const days = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
                        const da = days.indexOf(String(a.hari_raw || a.hari?.[0]));
                        const db = days.indexOf(String(b.hari_raw || b.hari?.[0]));
                        if (da !== db) return da - db;
                        const sa = (a.sesi || "").includes("2") ? 2 : 1;
                        const sb = (b.sesi || "").includes("2") ? 2 : 1;
                        return sa - sb;
                     }).map((g: any) => {
                        const displayName = g.nama || "--";
                        const initials = displayName.split(" ").map((n:any)=>n[0]).slice(0,2).join("").toUpperCase();
                        
                        // Date Calculation Logic (Monica Style)
                        const getTglLabel = () => {
                          const monMap: Record<string, number> = { januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5, juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11 };
                          const dMap: Record<string, number> = { ahad: 0, minggu: 0, sabtu: 6, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5 };
                          const y = new Date().getFullYear();
                          const mIdx = monMap[(g.bulan || "").toLowerCase()];
                          const dName = (g.hari_raw || g.hari?.[0] || "").toLowerCase();
                          const pNum = Number(String(g.pekan).match(/\d+/)?.[0] || 1);
                          if (mIdx === undefined) return "";
                          const first = new Date(y, mIdx, 1);
                          const offset = (dMap[dName] - first.getDay() + 7) % 7;
                          const dOfMonth = 1 + offset + (pNum - 1) * 7;
                          const res = new Date(y, mIdx, dOfMonth);
                          const shortMonths = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];
                          return res.getMonth() === mIdx ? `${res.getDate()} ${shortMonths[mIdx]} ${res.getFullYear()}` : "";
                        };

                        const tc = getThemeClasses(g.sesi);

                        return (
                          <div key={g.id} className="relative flex flex-col gap-3 p-[14px_16px] bg-white dark:bg-[#181c27] border-[0.5px] border-slate-200 dark:border-white/10 rounded-2xl overflow-hidden shadow-sm animate-in fade-in slide-in-from-bottom-4">
                             {/* Stripe */}
                             <div className={`absolute left-0 top-0 bottom-0 w-[4px] rounded-r-[3px] bg-gradient-to-b ${tc.stripe}`} />

                             {/* Header */}
                             <div className="flex items-center gap-3">
                               <div className={`flex items-center justify-center w-10 h-10 rounded-[11px] font-serif text-[13px] border-[0.5px] flex-shrink-0 shrink-0 ${tc.avatar}`}>
                                 {initials}
                               </div>
                               <div className="flex-1 min-w-0">
                                 <div className="text-[14px] font-semibold text-slate-800 dark:text-[#f0f2f7] mb-[2px] tracking-tight truncate">{displayName}</div>
                                 <div className="text-[10px] font-medium tracking-[0.1em] uppercase text-slate-500 dark:text-[#50566e] truncate">
                                 {g.lokasi ? `${g.jabatan} • ${g.lokasi}` : (g.jabatan || "PETUGAS")}
                               </div>
                               </div>
                               {isAdmin && (
                                 <button onClick={() => setConfirmDel(g.id)} className="w-[28px] h-[28px] rounded-lg border-[0.5px] border-slate-200 dark:border-white/10 text-slate-400 dark:text-[#50566e] flex items-center justify-center flex-shrink-0 hover:bg-red-50 hover:text-red-500 hover:border-red-200 dark:hover:bg-red-500/10 dark:hover:text-red-400 dark:hover:border-red-400/30 transition-all" title="Hapus">
                                   <Trash2 size={13} strokeWidth={1.4} />
                                 </button>
                               )}
                             </div>
                             
                             <div className="h-[0.5px] bg-slate-200 dark:bg-white/10 -mx-4" />
                             
                             {/* Meta */}
                             <div className="flex flex-col gap-2">
                               <div className="flex items-center gap-[9px]">
                                 <div className={`w-[26px] h-[26px] rounded-[7px] border-[0.5px] flex items-center justify-center flex-shrink-0 bg-[#5fba6f]/10 border-[#5fba6f]/25 dark:bg-[#5fba6f]/10 dark:border-[#5fba6f]/25`}>
                                    <Calendar size={13} strokeWidth={1.3} color="#5fba6f" />
                                 </div>
                                 <span className="flex-1 text-[12px] text-slate-500 dark:text-[#50566e]">Tanggal</span>
                                 <span className="text-[12px] font-medium text-slate-700 dark:text-[#8a90a8]">
                                   {getTglLabel() || `${(g.hari_raw || g.hari?.[0] || "HARI?").toUpperCase()}`}
                                 </span>
                               </div>
                               <div className="flex items-center gap-[9px]">
                                 <div className={`w-[26px] h-[26px] rounded-[7px] border-[0.5px] flex items-center justify-center flex-shrink-0 ${tc.icon}`}>
                                    <ClockIcon size={13} strokeWidth={1.3} color={tc.svg} />
                                 </div>
                                 <span className="flex-1 text-[12px] text-slate-500 dark:text-[#50566e]">Sesi</span>
                                 <span className={`px-[9px] py-[3px] rounded-md text-[11px] font-semibold tracking-[0.02em] border-[0.5px] ${tc.badge}`}>
                                   {(g.sesi || "").toUpperCase()} · {g.jam ? g.jam : ((g.sesi||"").includes("1") ? "08.00-12.00" : "13.00-17.00")}
                                 </span>
                               </div>
                             </div>

                             {/* Footer Pill */}
                             <div className="flex items-center gap-2 mt-1 -mb-1">
                               <div className="flex items-center gap-[5px] bg-slate-50 border-[0.5px] border-slate-200 text-slate-500 dark:bg-[#1e2235] dark:border-white/10 dark:text-[#50566e] rounded-full px-[10px] py-[4px] text-[11px] font-medium">
                                 <Calendar size={11} strokeWidth={1.3} />
                                 {(g.bulan || "").toUpperCase()} {(g.pekan || "").toUpperCase()}
                               </div>
                             </div>
                           </div>
                        );
                     })}

                     {confirmDel && (
                        <div className="bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/30 text-red-600 dark:text-red-400 p-4 rounded-2xl mt-4 flex justify-between items-center shadow-[0_10px_20px_rgba(220,38,38,0.1)]">
                           <div className="text-[11px] font-black">HAPUS JADWAL INI?</div>
                           <div className="flex gap-2">
                              <button onClick={() => setConfirmDel(null)} className="text-[11px] font-bold bg-white/50 dark:bg-white/5 h-9 px-4 rounded-xl">BATAL</button>
                              <button onClick={() => deleteJadwal(confirmDel as any)} className="text-[11px] font-bold bg-white dark:bg-red-500 text-red-600 dark:text-white h-9 px-4 rounded-xl shadow-sm">HAPUS</button>
                           </div>
                        </div>
                     )}
                  </div>
               ) : (
                  <div className="bg-white/50 dark:bg-white/5 border-[1.5px] border-dashed border-slate-200 dark:border-white/10 rounded-3xl p-14 text-center">
                    <div className="text-4xl mb-3">📅</div>
                    <div className="text-xs font-black text-slate-500 dark:text-[#50566e] uppercase tracking-[0.2em]">Data Kosong</div>
                    <p className="text-[10px] text-slate-400 dark:text-[#50566e] mt-1">Tidak ada jadwal piket untuk periode ini.</p>
                  </div>
               )}
            </div>
         )}
      </div>
        );
      })()}
      
      <div className="mt-16 text-center">
         <div className="inline-flex items-center gap-2 px-4 py-2 bg-slate-50 dark:bg-white/5 rounded-full border border-slate-100 dark:border-white/10">
            <Zap size={12} className="text-amber-500" />
            <span className="text-[9px] text-slate-400 dark:text-[#50566e] font-black uppercase tracking-widest">Sistem Manajemen Jadwal Aktif</span>
         </div>
      </div>
    </div>
  );
}
