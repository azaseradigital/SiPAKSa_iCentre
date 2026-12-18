import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
// Kehadiran staf dibaca dari tabel D1 staff_attendance (pengganti RTDB
// staffAttendance/{tanggal}/{uid}); roster jadwal dari collection D1 `jadwal`
// lewat rtdbShim.
import { ref, get } from '@/services/d1/rtdbShim';
import { staffAttendanceApi } from '@/services/attendanceService';
import { izinPtkService, JENIS_IZIN_LABEL, type IzinPtkRecord, type JenisIzin } from '@/services/izinPtkService';
import { listUserProfiles } from '@/services/userProfileService';
import { format, parseISO, startOfMonth, endOfMonth, eachDayOfInterval, isWeekend, getDay } from 'date-fns';
import { id } from 'date-fns/locale';
import { Download, Calendar, Filter, Clock, ChevronLeft, CalendarDays, AlertTriangle, Search, MapPin, User, Info, FileSpreadsheet } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { 
  Dialog, 
  DialogContent, 
  DialogHeader, 
  DialogTitle, 
  DialogDescription,
  DialogTrigger
} from '@/components/ui/dialog';

interface AttendanceRecord {
  checkIn: string;
  checkOut?: string;
  date: string;
  userName: string;
  userRole: string;
  userPosition?: string;
  institution?: string;
  uid: string;
  locationName?: string;
  distance?: number;
  locationNameOut?: string;
  distanceOut?: number;
  izin?: IzinPtkRecord;
}

// Badge izin dipakai di tabel harian dan detail bulanan.
const IZIN_BADGE: Record<JenisIzin, string> = {
  sakit: 'border-rose-200 bg-rose-50 text-rose-700',
  izin: 'border-sky-200 bg-sky-50 text-sky-700',
  cuti: 'border-violet-200 bg-violet-50 text-violet-700',
  dinas: 'border-amber-200 bg-amber-50 text-amber-700',
};

export default function StaffAttendanceReportPage() {
  const { currentUser, role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin';
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [attendanceData, setAttendanceData] = useState<Record<string, Record<string, AttendanceRecord>>>({});
  const [rosterData, setRosterData] = useState<any[]>([]);
  const [usersData, setUsersData] = useState<Record<string, any>>({});
  const [izinData, setIzinData] = useState<IzinPtkRecord[]>([]);
  
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [viewMode, setViewMode] = useState<'harian' | 'bulanan'>('harian');
  
  // Bulanan Filters
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth().toString());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [searchQuery, setSearchQuery] = useState('');
  
  // Drill-down State
  const [selectedUserDetail, setSelectedUserDetail] = useState<any | null>(null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  useEffect(() => {
    const fetchData = async () => {
      setLoading(true);
      try {
        // Fetch Attendance — seluruh tanggal dari tabel D1 staff_attendance
        // (dulu get(ref(rtdb,'staffAttendance')) yang membawa semua hari).
        const rows = await staffAttendanceApi.list();
        let attObj: Record<string, any> = {};
        rows.forEach((r: any) => {
          const tanggal = String(r.date || '');
          const uid = String(r.uid || '');
          if (!tanggal || !uid) return;
          (attObj[tanggal] ||= {})[uid] = r;
        });

        // Fetch Roster — collection D1 `jadwal`
        const rosterRef = ref(null, 'jadwal');
        const rosterSnap = await get(rosterRef);
        let rosterArr: any[] = [];
        if (rosterSnap.exists()) {
          const rData = rosterSnap.val();
          rosterArr = Object.keys(rData).map(k => ({ id: k, ...rData[k] }));
        }

        // Fetch Users (for base employee list)
        const users = await listUserProfiles();
        const uObj = users.reduce<Record<string, any>>((acc, user) => {
          acc[user.uid] = user;
          return acc;
        }, {});

        // Izin PTK (sakit/izin/cuti/dinas) — status pengganti alpa. Kegagalan
        // endpoint izin tidak boleh menggagalkan seluruh laporan presensi.
        let izinRows: IzinPtkRecord[] = [];
        try {
          izinRows = await izinPtkService.list();
        } catch (izinErr) {
          console.warn('Gagal memuat izin PTK:', izinErr);
        }

        setAttendanceData(attObj);
        setRosterData(rosterArr);
        setUsersData(uObj);
        setIzinData(izinRows);
      } catch (error) {
        console.error("Error fetching report data:", error);
        toast({ title: 'Gagal memuat data', variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    };

    fetchData();
  }, [toast]);

  // --- Logic Helpers ---

  // Detect if a user is Piket on a specific date string (YYYY-MM-DD)
  const isPiketOnDate = (userName: string, dateObj: Date, uid?: string, usersDataObj?: Record<string, any>) => {
    if (!userName || !rosterData.length) return false;
    
    const dayNames = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"];
    const dayName = dayNames[dateObj.getDay()];
    
    // We only count "Piket Harian" (Mon-Fri) for the 06:45 rule in this report
    if (dayName === "Sabtu" || dayName === "Ahad") return false;

    const rawPekan = Math.ceil(dateObj.getDate() / 7);
    const pekanBerjalan = rawPekan > 5 ? 1 : rawPekan;
    const months = ["jan", "feb", "mar", "apr", "mei", "jun", "jul", "agu", "sep", "okt", "nov", "des"];
    const curMonthKey = months[dateObj.getMonth()];
    const fullMonthName = ["januari", "februari", "maret", "april", "mei", "juni", "juli", "agustus", "september", "oktober", "november", "desember"][dateObj.getMonth()];

    // Get possible real names from usersData if available
    const userData = uid && usersDataObj ? usersDataObj[uid] : null;
    const possibleNames = [
      userName.toLowerCase().trim(),
      (userData?.nama || "").toLowerCase().trim(),
      (userData?.name || "").toLowerCase().trim(),
      (userData?.displayName || "").toLowerCase().trim()
    ].filter(n => n.length > 0);

    return rosterData.some(r => {
      // 1. Name Match (Case Insensitive) or UID Match
      const rNama = r.nama?.toLowerCase().trim();
      const nameMatch = possibleNames.includes(rNama);
      const uidMatch = uid ? (r.jadwalUserId === uid || r.id === uid) : false;
      
      if (!nameMatch && !uidMatch) return false;

      // 2. Day Match
      const gHariRaw = String(r.hari_raw || "").toLowerCase();
      const gHariArr = (r.hari || []).map((h: any) => String(h).toLowerCase());
      const dayMatch = gHariArr.includes(dayName.toLowerCase()) || gHariRaw.includes(dayName.toLowerCase());
      if (!dayMatch) return false;

      // 3. Month Match (Optional, if specified)
      if (r.bulan) {
          const bStr = r.bulan.toLowerCase().trim();
          if (bStr !== "" && !bStr.includes(curMonthKey) && !bStr.includes(fullMonthName)) return false;
      }

      // 4. Week Match / "Harian" Match
      const p = String(r.pekan || "").toLowerCase();
      const isHarian = p.includes("harian") || p.includes("tiap") || p.includes("setiap");
      const isSpecificWeek = p.includes(String(pekanBerjalan)) || p === String(pekanBerjalan);
      
      return isHarian || isSpecificWeek;
    });
  };

  const getAttendanceStatus = (checkInStr?: string, checkOutStr?: string, dateStr?: string, userName?: string, locationName?: string, institution?: string, uid?: string) => {
    if (!checkInStr || !dateStr || !userName) return { statusIn: 'Kosong', statusOut: 'Kosong', inColor: 'text-gray-400', outColor: 'text-gray-400' };

    const dateObj = parseISO(dateStr);
    const timeIn = parseISO(checkInStr);
    const timeOut = checkOutStr ? parseISO(checkOutStr) : null;

    const isPiket = isPiketOnDate(userName, dateObj, uid, usersData);
    const locName = locationName?.toUpperCase() || '';
    const isSDITA = locName === 'SDITA' || institution?.toUpperCase() === 'SDITA';
    
    // Deadlines
    const deadlineIn = new Date(dateObj);
    if (isPiket) {
      if (timeIn.getHours() >= 11) { // Sesi 2
        if (isSDITA) {
          deadlineIn.setHours(15, 40, 0, 0); // Sesi 2 SDITA
        } else {
          deadlineIn.setHours(13, 0, 0, 0); // Sesi 2 Ponpes/Other (misal Piket Antar Santri)
        }
      } else {
        deadlineIn.setHours(6, 45, 0, 0); // Sesi 1 Pagi
      }
    } else {
      deadlineIn.setHours(7, 5, 0, 0);
    }

    const deadlineOut = new Date(dateObj);
    deadlineOut.setHours(16, 0, 0, 0);

    let statusIn = timeIn <= deadlineIn ? 'Tepat Waktu' : 'Terlambat';
    let inColor = timeIn <= deadlineIn ? 'text-emerald-600' : 'text-red-500 font-bold';

    let statusOut = 'Belum Keluar';
    let outColor = 'text-amber-500';

    if (timeOut) {
      statusOut = timeOut >= deadlineOut ? 'Tepat Waktu' : 'Pulang Cepat';
      outColor = timeOut >= deadlineOut ? 'text-emerald-600' : 'text-red-500 font-bold';
    }

    return { 
      statusIn, inColor, 
      statusOut, outColor,
      timeInStr: format(timeIn, 'HH:mm'),
      timeOutStr: timeOut ? format(timeOut, 'HH:mm') : '--:--',
      isPiket
    };
  };

  // Peta {tanggal: {uid: izin}} — satu izin multi-hari dipecah per tanggal
  // supaya laporan harian/bulanan cukup melakukan lookup O(1).
  const izinByDate = useMemo(() => {
    const map: Record<string, Record<string, IzinPtkRecord>> = {};
    izinData.forEach((row) => {
      const mulai = parseISO(row.tanggalMulai);
      const selesai = parseISO(row.tanggalSelesai);
      if (isNaN(mulai.getTime()) || isNaN(selesai.getTime()) || selesai < mulai) return;
      eachDayOfInterval({ start: mulai, end: selesai }).forEach((hari) => {
        const kunci = format(hari, 'yyyy-MM-dd');
        (map[kunci] ||= {})[row.uid] = row;
      });
    });
    return map;
  }, [izinData]);

  // --- HARIAN VIEW ---
  const harianData = useMemo(() => {
    const dateStr = format(selectedDate, 'yyyy-MM-dd');
    const recordsObj = attendanceData[dateStr] || {};
    const izinHariIni = izinByDate[dateStr] || {};

    // Group by normalized username to prevent duplicates
    const uniqueMap = new Map<string, AttendanceRecord>();
    Object.values(recordsObj).forEach(rec => {
        const uKey = (rec.userName || "").toLowerCase().trim();
        const existing = uniqueMap.get(uKey);
        // Prefer regular check-in over Piket auto-sync, or earlier check-in
        if (!existing || 
            (existing.locationName === 'Sync via Piket' && rec.locationName !== 'Sync via Piket') ||
            (new Date(rec.checkIn) < new Date(existing.checkIn) && existing.locationName === rec.locationName)) {
            uniqueMap.set(uKey, rec as AttendanceRecord);
        }
    });

    // PTK yang izin hari ini tetapi tidak punya baris presensi tetap muncul,
    // agar harinya terbaca sebagai izin, bukan pautan tanpa keterangan.
    const uidHadir = new Set<string>();
    uniqueMap.forEach(rec => { if (rec.uid) uidHadir.add(String(rec.uid)); });
    Object.values(izinHariIni).forEach(izin => {
      if (uidHadir.has(String(izin.uid))) return;
      uniqueMap.set(`izin:${izin.uid}`, {
        uid: izin.uid,
        userName: izin.userName,
        userRole: '',
        userPosition: izin.userPosition || 'Staf',
        institution: izin.institution || undefined,
        date: dateStr,
        checkIn: '',
        izin,
      });
    });

    let data = Array.from(uniqueMap.values()).map(rec => ({
      ...rec,
      izin: izinHariIni[rec.uid] || rec.izin,
    }));
    if (!isAdmin) {
      data = data.filter(rec => rec.uid === currentUser?.uid);
    }
    return data.sort((a, b) => a.userName.localeCompare(b.userName));
  }, [selectedDate, attendanceData, izinByDate, isAdmin, currentUser]);


  // --- BULANAN VIEW ---
  const bulananData = useMemo(() => {
    const monthInt = parseInt(selectedMonth);
    const yearInt = parseInt(selectedYear);
    const startDate = new Date(yearInt, monthInt, 1);
    const endDate = endOfMonth(startDate);
    const daysInMonth = eachDayOfInterval({ start: startDate, end: endDate });

    // Identify all unique users who have attendance this month
    const usersInMonth = new Map<string, any>();

    // PTK yang hanya izin sepanjang bulan tetap harus muncul di rekap.
    daysInMonth.forEach(d => {
      const dStr = format(d, 'yyyy-MM-dd');
      const izinHariIni = izinByDate[dStr] || {};
      Object.values(izinHariIni).forEach(izin => {
        // Sudah terwakili baris presensi/izin lain dengan uid yang sama.
        if (Array.from(usersInMonth.values()).some(u => u.uid === izin.uid)) return;
        const uKey = (izin.userName || '').toLowerCase().trim() || izin.uid;
        usersInMonth.set(uKey, {
          uid: izin.uid,
          userName: izin.userName,
          userPosition: izin.userPosition || 'Staf',
          institution: usersData[izin.uid]?.institution || izin.institution || 'Yayasan',
          records: {},
        });
      });
    });
    
    daysInMonth.forEach(d => {
      const dStr = format(d, 'yyyy-MM-dd');
      const dailyRecs = attendanceData[dStr] || {};
      Object.values(dailyRecs).forEach((rec: any) => {
        const namaKey = (rec.userName || "").toLowerCase().trim();
        // Bila uid ini sudah punya entri (mis. dari izin dengan ejaan nama
        // berbeda), pakai entri itu agar tidak muncul dua baris per orang.
        const entriUid = Array.from(usersInMonth.entries()).find(([, u]) => u.uid === rec.uid);
        const uKey = entriUid ? entriUid[0] : namaKey;
        if (!usersInMonth.has(uKey)) {
          usersInMonth.set(uKey, {
            uid: rec.uid,
            userName: rec.userName,
            userPosition: rec.userPosition || 'Pengajar',
            institution: usersData[rec.uid]?.institution || rec.institution || 'Yayasan',
            records: {}
          });
        }
        
        const existing = usersInMonth.get(uKey).records[dStr];
        if (!existing || 
            (existing.locationName === 'Sync via Piket' && rec.locationName !== 'Sync via Piket') ||
            (new Date(rec.checkIn) < new Date(existing.checkIn) && existing.locationName === rec.locationName)) {
            usersInMonth.get(uKey).records[dStr] = rec;
        }
      });
    });

    const result = Array.from(usersInMonth.values()).map(user => {
      let totalHadir = 0;
      let totalTerlambat = 0;
      let totalPulangCepat = 0;
      let totalIzin = 0;

      daysInMonth.forEach(d => {
        const dStr = format(d, 'yyyy-MM-dd');

        // Hari izin dihitung terpisah dan tidak dihitung sebagai hadir.
        if (izinByDate[dStr]?.[user.uid]) totalIzin++;

        // Skip weekends for counting if no attendance (as usually weekends are off)
        if (isWeekend(d) && !user.records[dStr]) return;

        const rec = user.records[dStr];
        if (rec) {
          totalHadir++;
          const status = getAttendanceStatus(rec.checkIn, rec.checkOut, rec.date, rec.userName, rec.locationName, user.institution, rec.uid);
          if (status.statusIn === 'Terlambat') totalTerlambat++;
          if (status.statusOut === 'Pulang Cepat') totalPulangCepat++;
        }
      });

      return {
        ...user,
        totalHadir,
        totalTerlambat,
        totalPulangCepat,
        totalIzin
      };
    });

    let finalResult = result;
    if (!isAdmin) {
      finalResult = finalResult.filter(u => u.uid === currentUser?.uid);
    }
    
    if (searchQuery) {
      finalResult = finalResult.filter(u => 
        u.userName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        u.userPosition.toLowerCase().includes(searchQuery.toLowerCase())
      );
    }
    
    return finalResult.sort((a, b) => a.userName.localeCompare(b.userName));
  }, [selectedMonth, selectedYear, attendanceData, izinByDate, usersData, isAdmin, currentUser, searchQuery]);


  const exportCSV = () => {
    const monthName = format(new Date(parseInt(selectedYear), parseInt(selectedMonth)), 'MMMM yyyy', { locale: id });
    let csvContent = `Laporan Kehadiran PTK - ${monthName}\n\n`;
    csvContent += "Nama,Lembaga,Jabatan/Posisi,Total Hadir,Tot. Terlambat,Tot. Pulang Cepat,Total Izin\n";
    
    bulananData.forEach(row => {
      csvContent += `"${row.userName}","${row.institution}","${row.userPosition}","${row.totalHadir} Hari","${row.totalTerlambat} Kali","${row.totalPulangCepat} Kali","${row.totalIzin} Hari"\n`;
    });

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Rekap_PTK_${monthName}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between mb-2">
        <div className="flex items-center gap-4 mb-4 md:mb-0">
          <button 
            onClick={() => window.history.back()} 
            className="w-10 h-10 rounded-full bg-slate-200/50 text-slate-600 flex items-center justify-center hover:bg-slate-300 transition-all"
          >
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-emerald-800">{isAdmin ? 'Laporan Absen PTK' : 'Riwayat Absensiku'}</h1>
            <p className="text-gray-500">{isAdmin ? 'Rekapitulasi kehadiran guru dan staf.' : 'Rekapitulasi kehadiran pribadi Anda.'}</p>
          </div>
        </div>
        
        <div className="flex bg-slate-100 p-1.5 rounded-[1rem] border border-slate-200 w-full md:w-auto">
          <button 
            onClick={() => setViewMode('harian')} 
            className={cn("flex-1 px-6 py-2 rounded-[0.8rem] text-xs font-bold transition-all", viewMode === 'harian' ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500")}
          >
            HARIAN
          </button>
          <button 
            onClick={() => setViewMode('bulanan')} 
            className={cn("flex-1 px-6 py-2 rounded-[0.8rem] text-xs font-bold transition-all", viewMode === 'bulanan' ? "bg-white text-emerald-700 shadow-sm" : "text-gray-500")}
          >
            BULANAN
          </button>
        </div>
      </div>

      <Card className="border-none shadow-lg">
        <CardHeader className="bg-emerald-50/50 rounded-t-xl border-b border-emerald-100 pb-6">
          {viewMode === 'harian' ? (
            <div className="flex items-center gap-4">
              <Calendar size={20} className="text-emerald-600" />
              <input 
                type="date" 
                value={format(selectedDate, 'yyyy-MM-dd')}
                onChange={(e) => setSelectedDate(new Date(e.target.value))}
                className="bg-white border border-emerald-200 text-sm font-bold text-emerald-900 rounded-lg px-4 py-2 outline-none focus:ring-2 ring-emerald-500/20"
              />
            </div>
          ) : (
            <div className="flex flex-col md:flex-row items-center gap-4 justify-between w-full">
              <div className="flex flex-col md:flex-row items-center gap-3 w-full md:w-auto">
                 {isAdmin && (
                   <div className="relative w-full md:w-[250px]">
                     <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
                     <Input 
                       placeholder="Cari nama staf..." 
                       value={searchQuery}
                       onChange={(e) => setSearchQuery(e.target.value)}
                       className="pl-10 bg-white border-emerald-200 focus:ring-emerald-500/20"
                     />
                   </div>
                 )}
                 <div className="flex gap-2 w-full md:w-auto">
                   <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                     <SelectTrigger className="w-full md:w-[130px] bg-white">
                       <SelectValue placeholder="Pilih Bulan" />
                     </SelectTrigger>
                     <SelectContent>
                       {Array.from({length: 12}).map((_, i) => (
                         <SelectItem key={i} value={i.toString()}>{format(new Date(2020, i, 1), 'MMMM', { locale: id })}</SelectItem>
                       ))}
                     </SelectContent>
                   </Select>
                   <Select value={selectedYear} onValueChange={setSelectedYear}>
                     <SelectTrigger className="w-full md:w-[100px] bg-white">
                       <SelectValue placeholder="Pilih Tahun" />
                     </SelectTrigger>
                     <SelectContent>
                       {[2023, 2024, 2025, 2026, 2027].map(y => (
                         <SelectItem key={y} value={y.toString()}>{y}</SelectItem>
                       ))}
                     </SelectContent>
                   </Select>
                 </div>
              </div>
              {isAdmin && (
                <Button onClick={exportCSV} className="w-full md:w-auto bg-emerald-600 hover:bg-emerald-700 gap-2">
                  <FileSpreadsheet size={16} /> Unduh CSV
                </Button>
              )}
            </div>
          )}
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-auto w-full relative scrollbar-custom touch-pan-x rounded-b-[2rem] max-h-[70vh]">
            <Table className="min-w-[880px] w-full">
              <TableHeader className="bg-gray-50/50">
                <TableRow>
                  <TableHead className="w-[300px] py-4 px-6 text-xs font-black uppercase text-gray-400 sticky left-0 top-0 bg-gray-50 z-30 border-r border-b border-gray-100">Nama Lengkap</TableHead>
                  {viewMode === 'harian' ? (
                     <>
                        <TableHead className="py-4 text-xs font-black uppercase text-gray-400 sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Jam Masuk</TableHead>
                        <TableHead className="py-4 text-xs font-black uppercase text-gray-400 sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Jam Keluar</TableHead>
                        <TableHead className="py-4 px-6 text-xs font-black uppercase text-gray-400 text-right sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Lokasi</TableHead>
                     </>
                  ) : (
                     <>
                        <TableHead className="py-4 px-6 text-xs font-black uppercase text-gray-400 text-center sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Total Hadir</TableHead>
                        <TableHead className="py-4 px-6 text-xs font-black uppercase text-gray-400 text-center text-red-500 sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Tot. Terlambat</TableHead>
                        <TableHead className="py-4 px-6 text-xs font-black uppercase text-gray-400 text-center text-amber-500 sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Tot. Pulang Cepat</TableHead>
                        <TableHead className="py-4 px-6 text-xs font-black uppercase text-gray-400 text-center text-sky-500 sticky top-0 bg-gray-50 z-20 border-b border-gray-100">Total Izin</TableHead>
                     </>
                  )}
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-8 text-gray-500">Memuat data...</TableCell></TableRow>
                ) : viewMode === 'harian' && harianData.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-gray-400 flex flex-col items-center gap-2"><Clock size={32} className="opacity-20"/><p>Belum ada data absensi hari ini.</p></TableCell></TableRow>
                ) : viewMode === 'bulanan' && bulananData.length === 0 ? (
                  <TableRow><TableCell colSpan={5} className="text-center py-12 text-gray-400">Tidak ada kehadiran tercatat bulan ini.</TableCell></TableRow>
                ) : viewMode === 'harian' ? (
                  harianData.map((rec, i) => {
                    const st = getAttendanceStatus(rec.checkIn, rec.checkOut, rec.date, rec.userName, rec.locationName, usersData[rec.uid]?.institution || rec.institution, rec.uid);
                    const izin = rec.izin;
                    const izinOnly = Boolean(izin) && !rec.checkIn;
                    const izinLabel = izin ? JENIS_IZIN_LABEL[izin.jenis] : '';
                    return (
                      <TableRow key={rec.uid || i} className="hover:bg-emerald-50/30 transition-colors">
                        <TableCell className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <div className="font-semibold text-gray-900">{rec.userName}</div>
                            {izin && (
                              <span className={cn('text-[9px] font-black px-1.5 py-0.5 rounded-md border uppercase tracking-tight', IZIN_BADGE[izin.jenis])}>
                                {izinLabel}
                              </span>
                            )}
                            {st.isPiket && (
                              <span className="bg-amber-100 text-amber-700 text-[9px] font-black px-1.5 py-0.5 rounded-md border border-amber-200 uppercase tracking-tight">
                                Piket Sambut Santri
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-gray-500">
                            {(usersData[rec.uid]?.institution || rec.institution || 'Yayasan')} • {rec.userPosition || 'Staf'}
                          </div>
                        </TableCell>

                        <TableCell className="py-4">
                           <div className={cn("text-sm", izinOnly ? "text-sky-600 font-semibold" : st.inColor)}>{izinOnly ? '—' : st.timeInStr}</div>
                           <div className="text-[10px] uppercase font-bold opacity-60 text-gray-500">{izinOnly ? izinLabel : st.statusIn}</div>
                        </TableCell>
                        <TableCell className="py-4">
                           <div className={cn("text-sm", izinOnly ? "text-sky-600 font-semibold" : st.outColor)}>{izinOnly ? '—' : st.timeOutStr}</div>
                           <div className="text-[10px] uppercase font-bold opacity-60 text-gray-500">{izinOnly ? izinLabel : st.statusOut}</div>
                        </TableCell>
                        <TableCell className="px-6 py-4 text-right">
                           {izinOnly && izin ? (
                             <>
                               <div className="text-xs font-bold text-gray-700">{izinLabel}</div>
                               {izin.buktiUrl ? (
                                 <a
                                   href={izin.buktiUrl}
                                   target="_blank"
                                   rel="noopener noreferrer"
                                   className="text-[10px] font-bold text-emerald-600 underline underline-offset-2"
                                 >
                                   Lihat bukti
                                 </a>
                               ) : (
                                 <div className="text-[10px] text-gray-400 italic">Tanpa bukti</div>
                               )}
                             </>
                           ) : (
                             <>
                               <div className="text-xs font-bold text-gray-700">{rec.locationName || '-'}</div>
                               <div className="text-[10px] text-gray-400 italic">Dist: {rec.distance ? `${rec.distance}m` : '-'}</div>
                             </>
                           )}
                        </TableCell>
                      </TableRow>
                    );
                  })
                ) : (
                  bulananData.map((rec, i) => (
                    <TableRow 
                      key={rec.uid || i} 
                      className="hover:bg-emerald-50/30 transition-colors cursor-pointer group"
                      onClick={() => {
                        setSelectedUserDetail(rec);
                        setIsDialogOpen(true);
                      }}
                    >
                      <TableCell className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-700 font-bold text-xs uppercase">
                            {rec.userName.substring(0, 2)}
                          </div>
                          <div>
                            <div className="font-semibold text-gray-900 group-hover:text-emerald-700 transition-colors">{rec.userName}</div>
                            <div className="text-xs text-gray-500">
                              {(usersData[rec.uid]?.institution || rec.institution || 'Yayasan')} • {rec.userPosition || 'Staf'}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                         <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-emerald-50 text-emerald-700 font-bold border border-emerald-100">{rec.totalHadir}</span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                         <span className={cn("inline-flex items-center justify-center w-8 h-8 rounded-full font-bold", rec.totalTerlambat > 0 ? "bg-red-100 text-red-600" : "bg-gray-100 text-gray-400")}>
                           {rec.totalTerlambat}
                         </span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                         <span className={cn("inline-flex items-center justify-center w-8 h-8 rounded-full font-bold", rec.totalPulangCepat > 0 ? "bg-amber-100 text-amber-600" : "bg-gray-100 text-gray-400")}>
                           {rec.totalPulangCepat}
                         </span>
                      </TableCell>
                      <TableCell className="px-6 py-4 text-center">
                         <span className={cn("inline-flex items-center justify-center w-8 h-8 rounded-full font-bold", rec.totalIzin > 0 ? "bg-sky-100 text-sky-600" : "bg-gray-100 text-gray-400")}>
                           {rec.totalIzin}
                         </span>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>
      
      <div className="bg-orange-50 border border-orange-100 p-4 rounded-xl flex items-start gap-3">
        <AlertTriangle size={18} className="text-orange-500 shrink-0 mt-0.5" />
        <div className="text-xs text-orange-800 leading-relaxed">
          <strong className="block mb-1 text-sm">Aturan Kehadiran & Piket Sambut Santri:</strong>
          <ul className="list-disc ml-4 space-y-1">
            <li><strong>Piket Sambut Santri:</strong> Data diambil otomatis dari Jadwal Harian (Senin-Jumat). Jika seorang staf dijadwalkan piket hari itu, batas kehadiran (Check-in) maju menjadi <strong>06:45 WIB</strong>.</li>
            <li><strong>SDITA (Sesi 2):</strong> Khusus jenjang SDITA, jika check-in dilakukan mulai pukul 11:00 ke atas, maka dianggap Sesi 2 dengan batas waktu <strong>15:40 WIB</strong>.</li>
            <li><strong>Reguler:</strong> Jika tidak sedang bertugas Piket, batas kehadiran reguler adalah <strong>07:05 WIB</strong>.</li>
            <li><strong>Jam Pulang:</strong> Batas minimal kepulangan adalah <strong>16:00 WIB</strong> untuk semua kategori.</li>
            <li><strong>Izin PTK:</strong> Tanggal yang tercatat sebagai sakit, izin, cuti, atau dinas tampil menggantikan status alpa dan tidak dihitung sebagai hadir.</li>
          </ul>
        </div>
      </div>

      {/* Detail Drill-down Dialog */}
      {selectedUserDetail && (
        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogContent className="max-w-4xl max-h-[85vh] flex flex-col p-0 overflow-hidden border-none shadow-2xl">
            <DialogHeader className="p-6 bg-emerald-800 text-white">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center text-xl font-bold">
                  {selectedUserDetail.userName.substring(0, 2).toUpperCase()}
                </div>
                <div>
                  <DialogTitle className="text-xl md:text-2xl font-bold text-white">
                    {selectedUserDetail.userName}
                  </DialogTitle>
                  <DialogDescription className="text-emerald-100 flex items-center gap-2">
                    <CalendarDays size={14} /> {format(new Date(parseInt(selectedYear), parseInt(selectedMonth), 1), 'MMMM yyyy', { locale: id })}
                  </DialogDescription>
                </div>
              </div>
            </DialogHeader>
            
            <div className="flex-1 overflow-y-auto p-4 md:p-6 bg-slate-50">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                 <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] uppercase font-black text-slate-400 mb-1">Hadir</div>
                    <div className="text-2xl font-black text-emerald-600">{selectedUserDetail.totalHadir} <span className="text-xs text-slate-400 font-normal">Hari</span></div>
                 </div>
                 <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] uppercase font-black text-slate-400 mb-1">Terlambat</div>
                    <div className="text-2xl font-black text-red-500">{selectedUserDetail.totalTerlambat} <span className="text-xs text-slate-400 font-normal">Kali</span></div>
                 </div>
                 <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] uppercase font-black text-slate-400 mb-1">P. Cepat</div>
                    <div className="text-2xl font-black text-orange-500">{selectedUserDetail.totalPulangCepat} <span className="text-xs text-slate-400 font-normal">Kali</span></div>
                 </div>
                 <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm">
                    <div className="text-[10px] uppercase font-black text-slate-400 mb-1">Izin</div>
                    <div className="text-2xl font-black text-sky-600">{selectedUserDetail.totalIzin} <span className="text-xs text-slate-400 font-normal">Hari</span></div>
                 </div>
              </div>

              <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-100">
                    <TableRow>
                      <TableHead className="text-[10px] font-black uppercase text-slate-500">Tanggal</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-500">Masuk</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-500">Keluar</TableHead>
                      <TableHead className="text-[10px] font-black uppercase text-slate-500 text-right">Lokasi</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {(() => {
                      const startDate = new Date(parseInt(selectedYear), parseInt(selectedMonth), 1);
                      const endDate = endOfMonth(startDate);
                      const days = eachDayOfInterval({ start: startDate, end: endDate });
                      
                      return days.map(day => {
                        const dStr = format(day, 'yyyy-MM-dd');
                        const rec = selectedUserDetail.records[dStr];
                        const isWknd = isWeekend(day);
                        const izin = izinByDate[dStr]?.[selectedUserDetail.uid];
                        
                        if (!rec) {
                          if (izin) {
                            return (
                              <TableRow key={dStr} className="bg-sky-50/50">
                                <TableCell className="py-3">
                                  <div className="text-xs font-bold text-slate-600">{format(day, 'dd/MM')}</div>
                                  <div className="text-[9px] text-slate-400">{format(day, 'EEEE', { locale: id })}</div>
                                </TableCell>
                                <TableCell colSpan={3} className="py-3">
                                  <div className="flex flex-wrap items-center gap-2">
                                    <span className={cn('text-[9px] font-black px-1.5 py-0.5 rounded-md border uppercase tracking-tight', IZIN_BADGE[izin.jenis])}>
                                      {JENIS_IZIN_LABEL[izin.jenis]}
                                    </span>
                                    <span className="text-[11px] text-slate-600">{izin.alasan}</span>
                                    {izin.buktiUrl && (
                                      <a
                                        href={izin.buktiUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-[10px] font-bold text-emerald-600 underline underline-offset-2"
                                      >
                                        Lihat bukti
                                      </a>
                                    )}
                                  </div>
                                </TableCell>
                              </TableRow>
                            );
                          }
                          return (
                            <TableRow key={dStr} className={cn(isWknd ? "bg-slate-50/50" : "")}>
                               <TableCell className="py-3">
                                 <div className="text-xs font-bold text-slate-600">{format(day, 'dd/MM')}</div>
                                 <div className="text-[9px] text-slate-400">{format(day, 'EEEE', { locale: id })}</div>
                               </TableCell>
                               <TableCell colSpan={3} className="text-center text-[10px] text-slate-300 italic">
                                 {isWknd ? 'Libur Weekend' : 'Tanpa Keterangan'}
                               </TableCell>
                            </TableRow>
                          );
                        }

                        const status = getAttendanceStatus(rec.checkIn, rec.checkOut, rec.date, rec.userName, rec.locationName, selectedUserDetail.institution, rec.uid);

                        return (
                          <TableRow key={dStr} className="hover:bg-slate-50 transition-colors">
                             <TableCell className="py-3">
                               <div className="text-xs font-bold text-slate-700">{format(day, 'dd/MM')}</div>
                               <div className="text-[9px] text-slate-400">{format(day, 'EEEE', { locale: id })}</div>
                               {izin && (
                                 <span className={cn('mt-1 inline-flex text-[8px] font-black px-1 py-0.5 rounded border uppercase tracking-tight', IZIN_BADGE[izin.jenis])}>
                                   {JENIS_IZIN_LABEL[izin.jenis]}
                                 </span>
                               )}
                             </TableCell>
                             <TableCell className="py-3">
                                <div className={cn("text-xs font-bold", status.inColor)}>{status.timeInStr}</div>
                                <div className="text-[9px] text-slate-400 uppercase tracking-tighter">{status.statusIn}</div>
                             </TableCell>
                             <TableCell className="py-3">
                                <div className={cn("text-xs font-bold", status.outColor)}>{status.timeOutStr}</div>
                                <div className="text-[9px] text-slate-400 uppercase tracking-tighter">{status.statusOut}</div>
                             </TableCell>
                             <TableCell className="py-3 text-right">
                                <div className="text-[10px] font-bold text-slate-600 flex items-center justify-end gap-1">
                                  <MapPin size={10} className="text-rose-500" /> {rec.locationName || '-'}
                                </div>
                                <div className="text-[9px] text-slate-400 italic">
                                  {rec.distance ? `${rec.distance}m` : '-'}
                                </div>
                             </TableCell>
                          </TableRow>
                        );
                      });
                    })()}
                  </TableBody>
                </Table>
              </div>
            </div>
            
            <div className="p-4 bg-white border-t border-slate-200 flex justify-end">
               <Button onClick={() => setIsDialogOpen(false)} variant="outline">Tutup</Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
