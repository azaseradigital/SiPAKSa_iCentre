import React, { useState, useEffect, useMemo } from 'react';
import { Piket as MonicaPiket } from '@/components/MonicaPiket';
import { useAuth } from '@/contexts/AuthContext';
import { AdminDataService } from '@/services/adminDataService';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { fmt, AREAS, PRAYER_MAP, fetchAladhan } from '@/utils/monicaShared';
// Laporan piket harian (checklist area, catatan shalat, daftar muroqobah) disimpan di
// collection D1 `piketData` melalui rtdbShim; riwayat pelanggaran pusat memakai
// pelanggaranApi (tabel D1 `pelanggaran`); absensi petugas memakai tabel
// piket_attendance / staff_attendance. Firebase tinggal untuk auth.
import { ref, onValue, set, remove } from '@/services/d1/rtdbShim';
import { staffAttendanceApi, piketAttendanceApi } from '@/services/attendanceService';
import { useJadwalPiket } from '@/hooks/useJadwalPiket';
import { useStudentData } from '@/hooks/useStudentData';
import { RadarPetugas } from '@/components/RadarPetugas';
import { PedomanService } from '@/services/pedomanService';
import { SanctionService } from '@/services/sanctionService';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { Trash2 } from 'lucide-react';

interface PiketReportPageProps {
  /** Disematkan di halaman lain — pembungkus halaman disembunyikan. */
  embedded?: boolean;
  /** Batasi tab yang tampil (default: semua tab petugas). */
  allowedTabs?: string[];
}

export default function PiketReportPage({ embedded = false, allowedTabs }: PiketReportPageProps = {}) {
  const { currentUser, role, institution, displayName } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  
  // 1. Hook for shared roster & attendance data
  const { guruHariIni, piketAttendance: attendance, jadwalSource } = useJadwalPiket();
  const { allStudentsList: masterSantri } = useStudentData({ ignoreIsolation: true });
  
  // 2. States for report data
  const [piketTab, setPiketTab] = useState<string>("kebersihan");
  const [areas, setAreas] = useState<any[]>([]);
  const [dynamicAreasDef, setDynamicAreasDef] = useState<any[]>([]);
  const dynamicAreasDefRef = React.useRef<any[]>([]);
  const [violations, setViolations] = useState<any[]>([]);
  const [showVioForm, setShowVioForm] = useState(false);
  const [vioForm, setVioForm] = useState<any>({name: "", kelas: "", kat: "ringan", desc: "", points: 0});
  const [prayerState, setPrayerState] = useState<any[]>([]);
  const [prayerTimes, setPrayerTimes] = useState<any>(null);
  const [prayerLoading, setPrayerLoading] = useState(false);
  const [prayerLoc] = useState("Ponpes IC At Tauhid (Ikhwan)");
  
  const [masterGuru, setMasterGuru] = useState<any[]>([]);
  const [vioTypes, setVioTypes] = useState<any[]>([]);
  const [pedomanData, setPedomanData] = useState<any>(null);
  
  // Radar UI states
  const [attendanceTargetId, setAttendanceTargetId] = useState<string | null>(null);
  const [gps, setGps] = useState<any>(null);
  const [gpsLoading, setGpsLoading] = useState(false);

  // Auto-open the current user's session panel when they arrive (e.g. after redirect from /absen)
  useEffect(() => {
    if (!currentUser || isAdmin || attendanceTargetId) return;
    // Find the user's session key in piketAttendance
    const uid = currentUser.uid;
    const myKey = Object.keys(attendance || {}).find(k => {
      const rec: any = attendance[k];
      // Match by key prefix or by name
      if (k.startsWith(uid + '_')) return true;
      const rName = (rec?.nama || '').toLowerCase().trim();
      const myName = (currentUser.displayName || '').toLowerCase().trim();
      return myName && rName === myName && (rec?.waktuCheckIn || rec?.in);
    });
    if (myKey) {
      setAttendanceTargetId(myKey);
    } else if (guruHariIni.length > 0) {
      // If no piket record yet, pre-select the first session for this user
      const mySession = guruHariIni.find((g: any) => {
        const nm = (g.nama || '').toLowerCase().trim();
        const myNm = (currentUser.displayName || '').toLowerCase().trim();
        return nm === myNm || g.jadwalUserId === uid;
      });
      if (mySession) {
        setAttendanceTargetId(`${uid}_${mySession.id}`);
      }
    }
  // Only run once when attendance data first loads
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attendance, guruHariIni]);

  // 3. Effect for Master Data & Daily Report Data
  useEffect(() => {
    const curDate = new Date().toISOString().split('T')[0];
    
    // Daily Records — collection D1 `piketData`, id '{tanggal}/areas' dst.
    const aRef = ref(null, `piketData/${curDate}/areas`);
    const pStateRef = ref(null, `piketData/${curDate}/prayer`);
    const vRef = ref(null, `piketData/${curDate}/violations`);

    // OPTIMIZED: Static master data - one-time fetch with cache
    Promise.all([
      AdminDataService.getViolationTypes(),
      AdminDataService.getPiketAreas()
    ]).then(([vTypesData, defData]) => {
      if (vTypesData && vTypesData.length > 0) {
        setVioTypes(vTypesData);
      }
      if (defData && defData.length > 0) {
        dynamicAreasDefRef.current = defData;
        setDynamicAreasDef(defData);
      } else {
        dynamicAreasDefRef.current = AREAS;
        setDynamicAreasDef(AREAS);
      }
    });

    // KEEP real-time: area & prayer & violations berubah saat piket berlangsung

    const unsubAreas = onValue(aRef, (snap) => {
      let areasToUse = dynamicAreasDefRef.current.length > 0 ? dynamicAreasDefRef.current : AREAS;
      
      // Auto-inject default KBM (Class) areas if they are missing from admin_piket_areas
      const hasRealClasses = areasToUse.some(a => {
        const n = String(a.name).toLowerCase();
        return a.type === 'kbm' || (n.includes('kelas') && !n.includes('wc'));
      });

      if (!hasRealClasses) {
        const defaultClasses = AREAS.filter(a => {
          const n = String(a.name).toLowerCase();
          return a.type === 'kbm' || (n.includes('kelas') && !n.includes('wc'));
        });
        areasToUse = [...areasToUse, ...defaultClasses];
      }

      if (snap.exists()) {
        const cloudData = snap.val();
        // Handle both array and object formats from the D1 document
        const cloudDataArr = Array.isArray(cloudData) ? cloudData : Object.values(cloudData || {});

        const synced = areasToUse.map(def => {
          // Find matching cloud data strictly by ID or pId
          const existing = cloudDataArr.find((c: any) => {
            if (!c) return false;
            const cId = String(c.id || "").trim();
            const cpId = String(c.pId || "").trim();
            const dId = String(def.id || "").trim();
            const dpId = String(def.pId || "").trim();
            
            // Priority 1: Match by ID
            if (cId && dId && cId === dId) return true;
            // Priority 2: Match by pId (legacy/admin created)
            if (cpId && dpId && cpId === dpId) return true;
            // Priority 3: Cross-match ID and pId
            if (cId && dpId && cId === dpId) return true;
            if (cpId && dId && cpId === dId) return true;
            
            return false;
          });

          // Fallback to name match ONLY if no ID match found AND name is unique
          const nameMatch = !existing ? cloudDataArr.find((c: any) => c && c.name === def.name) : null;
          const finalMatch = existing || nameMatch;

          if (finalMatch) {
            // DEEP CLONE to ensure isolation
            return {
              ...def, // Take defaults (icon, items, etc)
              ...JSON.parse(JSON.stringify(finalMatch)), // Overlay cloud data (results, notes)
              id: def.id, // Ensure we keep the local ID for consistent toggleClean lookup
              items: def.items, // Ensure items definition is consistent
              name: def.name // Ensure name is consistent
            };
          }
          return { ...def, results: {} };
        });
        setAreas(synced);
      }
      else setAreas(areasToUse.map(a => ({ ...a, results: {} })));
    });

    const unsubPState = onValue(pStateRef, (snap) => {
      if (snap.exists()) setPrayerState(snap.val());
      else setPrayerState(PRAYER_MAP.map(p => ({ id: p.key, jamaah: 0, masbuk: 0 })));
    });

    const unsubViolations = onValue(vRef, (snap) => {
      if (snap.exists()) {
          const val = snap.val();
          setViolations(Array.isArray(val) ? val : Object.values(val));
      } else {
          setViolations([]);
      }
    });

    // OPTIMIZED: Roster guru - cached one-time fetch
    AdminDataService.getRoster().then(setMasterGuru);
    const unsubPedoman = PedomanService.subscribeToPedoman(setPedomanData);

    // Fetch Prayer Times
    setPrayerLoading(true);
    fetchAladhan(-2.1215256, 106.0636576)
      .then(res => setPrayerTimes(res))
      .catch(() => {})
      .finally(() => setPrayerLoading(false));

    return () => {
      unsubAreas();
      unsubPState();
      unsubViolations();
      unsubPedoman();
    };
  }, []);

  // 4. Cloud Persistence Logic — dokumen D1 collection `piketData` id '{tanggal}/{bagian}'
  const updateAreasToCloud = (newArr: any[]) => {
      setAreas(newArr);
      const curDate = new Date().toISOString().split('T')[0];
      set(ref(null, `piketData/${curDate}/areas`), newArr);
  };

  const resetTodayChecklist = async () => {
      const ok = await confirm({
          title: 'Hapus seluruh data checklist hari ini?',
          description: 'Tindakan ini tidak bisa dibatalkan.',
          confirmLabel: 'Hapus',
          tone: 'danger',
      });
      if (!ok) return;
      const curDate = new Date().toISOString().split('T')[0];
      try {
          await remove(ref(null, `piketData/${curDate}/areas`));
          const baseAreas = dynamicAreasDef.length > 0 ? dynamicAreasDef : AREAS;
          setAreas(baseAreas.map(a => ({ ...a, results: {} })));
          toast({ title: "Checklist Direset", description: "Semua data checklist hari ini telah dihapus." });
      } catch (e) {
          toast({ title: "Gagal Reset", variant: "destructive" });
      }
  };
  const updatePrayerToCloud = (newArr: any[]) => {
      setPrayerState(newArr);
      const curDate = new Date().toISOString().split('T')[0];
      set(ref(null, `piketData/${curDate}/prayer`), newArr);
  };
  const updateViolationsToCloud = (newArr: any[]) => {
      setViolations(newArr);
      const curDate = new Date().toISOString().split('T')[0];
      set(ref(null, `piketData/${curDate}/violations`), newArr);
  };

  const handleLogViolation = async (v: any) => {
    if (!currentUser) return;
    try {
      const student = masterSantri.find(s => s.nama === v.name);
      if (!student) throw new Error("Santri tidak ditemukan");

      const currentPoints = student.points || 0;
      const newPoints = Math.min(100, currentPoints + v.points);

      // Riwayat pelanggaran ditulis ke tabel D1 `pelanggaran` (pengganti RTDB
      // `pelanggaran/{key}`); id balikan Worker dipakai sebagai kunci daftar muroqobah.
      const { id: vioId } = await pelanggaranApi.create({
        studentId: student.id,
        namaSantri: v.name,
        tanggal: new Date().toISOString(),
        kelas: v.kelas,
        lembaga: (student as any).lembaga || institution || '',
        jenisPelanggaran: v.desc, // This is it.n + quickNote
        keterangan: "Muroqobah Masjid",
        pointsAdded: v.points,
        pencatatId: currentUser.uid,
        pencatatNama: currentUser.displayName || currentUser.email,
        status: 'applied',
        isDraft: false,
      } as any);

      invalidateStudentCache();

      const newArr = [...violations, { ...v, id: vioId }];
      updateViolationsToCloud(newArr);
      await SanctionService.checkAndTriggerSanction(student.id, v.name, newPoints);
      toast({ title: "Pelanggaran Dicatatkan ke Sistem Pusat", variant: "success" });
    } catch (err) {
      console.error(err);
      toast({ title: "Gagal mencatat ke database pusat", variant: "destructive" });
    }
  };

  // 5. Shared Handlers
  const toggleClean = (aid: any, it: string, status: 'yes' | 'partial' | 'no') => {
      const newAreas = areas.map(a => {
         if (String(a.id) === String(aid)) {
            const results = { ...(a.results || {}) };
            if (results[it] === status) delete results[it];
            else results[it] = status;
            return { ...a, results };
         }
         return a;
      });
      updateAreasToCloud(newAreas);
  };

  const addAreaNote = (aid: any, txt: string) => {
      const newAreas = areas.map(a => {
         if (String(a.id) === String(aid)) {
             const nts = Array.isArray(a.notes) ? [...a.notes] : [];
             nts.push(txt);
             return { ...a, notes: nts };
         }
         return a;
      });
      updateAreasToCloud(newAreas);
  };

  const getGPS = (cb?: any) => {
    setGpsLoading(true);
    if (!navigator.geolocation) { setGps("error"); setGpsLoading(false); return; }
    navigator.geolocation.getCurrentPosition(
      pos => { 
        setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude, locName: "Area Terdeteksi" }); 
        setGpsLoading(false); 
        cb && cb(pos.coords); 
      },
      () => { setGps("denied"); setGpsLoading(false); }, { timeout: 8000 }
    );
  };

  const handleAbsenCloud = async (uid: string, record: { in: string|null, out: string|null }) => {
    const curDate = new Date().toISOString().split('T')[0];
    // Kunci lama `piketAttendance/{tanggal}/{uid}_{sesi}` = baris piket_attendance.
    const updates: any = {};
    if (record.in && !record.out) {
       updates.waktuCheckIn = record.in;
       updates.timestamp = Date.now();
       if (activeUserMatch?.nama) updates.nama = activeUserMatch.nama;
    } else if (record.out) {
       updates.waktuCheckOut = record.out;
       updates.updatedAt = Date.now();
    }
    await piketAttendanceApi.patchMerged(curDate, uid, updates);

    // AUTO-SYNC: If checking IN for picket, also check in for Staff Attendance (Absen PTK)
    if (record.in && !record.out) {
       try {
         const realUid = uid.split('_')[0]; // Extract UID from composite key (UID_GID)
         const existingStaff = await staffAttendanceApi.get(curDate, realUid);

         if (!existingStaff) {
           await staffAttendanceApi.upsert({
             date: curDate,
             uid: realUid,
             checkIn: new Date().toISOString(),
             userName: activeUserMatch?.nama || currentUser?.displayName || "Staf",
             userRole: role || "Staff",
             locationName: "Sync via Piket",
             isSynced: true
           });
         }
       } catch (e) {
         console.warn("Failed to auto-sync with Staff Attendance", e);
       }
    }
  };

  // 6. Identity & Permissions
  const activeUserMatch = useMemo(() => {
    if (!currentUser) return null;
    const name = (displayName || currentUser.displayName || currentUser.email || "").toLowerCase().replace(/\s/g, '');
    
    // Check by authUid first, then fallback to name matching (accounting for .name and .nama)
    const found = masterGuru.find(g => String(g.authUid) === String(currentUser.uid) || String(g.id) === String(currentUser.uid)) || 
                  masterGuru.find(g => (g.name || g.nama || "").toLowerCase().replace(/\s/g, '') === name);
    
    if (found) return found;
    
    // Fallback for Admins not in roster
    return {
      id: currentUser.uid,
      nama: displayName || currentUser.displayName || currentUser.email || 'Admin',
      role: role
    };
  }, [masterGuru, currentUser, role, displayName]);

  const isAdmin = role === 'admin' || role === 'super_admin';
  
  // Logic to lock/unlock form based on attendance
  // Attendance keys can be uid_jadwalId OR plain uid, so check both
  const targetId = attendanceTargetId || currentUser?.uid;
  const userAttendance = useMemo(() => {
    if (!targetId) return null;
    // 1. Exact key match
    if (attendance[targetId]) return attendance[targetId];
    // 2. Key starts with uid (e.g. uid_jadwalId)
    const byPrefix = Object.entries(attendance).find(([k]) => k.startsWith(targetId + '_'));
    if (byPrefix) return byPrefix[1];
    // 3. Match by name (Sync via PTK)
    const myName = (activeUserMatch?.nama || currentUser?.displayName || '').toLowerCase().trim();
    if (myName) {
      const byName = Object.values(attendance).find((a: any) =>
        (a.nama || '').toLowerCase().trim() === myName
      );
      if (byName) return byName;
    }
    return null;
  }, [attendance, targetId, activeUserMatch, currentUser]);
  const hasCheckedIn = !!userAttendance?.waktuCheckIn || !!userAttendance?.in;
  const isCheckedOut = !!userAttendance?.waktuCheckOut || !!userAttendance?.out;

  const filteredAreas = useMemo(() => {
    if (isAdmin) return areas;
    
    const sditaKeywords = ['7C', 'VII C', '7D', 'VII D', '8C', 'VIII C', '9C', 'IX C', '10B', 'X B'];
    const ponpesKeywords = ['7A', 'VII A', '7B', 'VII B', '8A', 'VIII A', '8B', 'VIII B', '9A', 'IX A', '9B', 'IX B', '10A', 'X A', '11A', 'XI A', '12A', 'XII A', 'MTA'];
    
    const isSditaUser = String(institution).toUpperCase() === 'SDITA';
    
    return areas.filter(a => {
      // Area non-kelas (type !== 'kbm' or not including 'Kelas') always shown for everyone
      const isClassArea = a.type === 'kbm' || String(a.name).toLowerCase().includes('kelas');
      if (!isClassArea) return true;
      
      const nameUpper = String(a.name).toUpperCase();
      const isExplicitSdita = sditaKeywords.some(c => nameUpper.includes(c));
      const isExplicitPonpes = ponpesKeywords.some(c => nameUpper.includes(c));
      
      if (isSditaUser) {
        // SDITA user sees explicit SDITA classes. If not matched by either, hide it just in case.
        return isExplicitSdita || (!isExplicitPonpes && !isExplicitSdita); 
      } else {
        // Ponpes user sees explicit Ponpes classes. If not matched by either, show it by default.
        return isExplicitPonpes || (!isExplicitPonpes && !isExplicitSdita);
      }
    });
  }, [areas, institution, isAdmin]);

  return (
    <div>
       <div className={embedded ? 'relative z-10 w-full' : 'relative z-10 w-full max-w-2xl mx-auto'}>
            <div className="flex items-center gap-2">
               {isAdmin && (
                  <Button variant="outline" size="sm" onClick={resetTodayChecklist} className="text-destructive dark:text-red-300 border-destructive/20 hover:bg-destructive/10">
                     <Trash2 className="w-4 h-4 mr-1" /> Reset
                  </Button>
               )}
               <div className="bg-white/10 px-3 py-1.5 rounded-full flex items-center gap-2">
                  <div className="w-2 h-2 bg-emerald-400 rounded-full animate-pulse"></div>
                  <span className="text-[10px] font-bold text-white uppercase tracking-wider">Live System</span>
               </div>
            </div>
          <RadarPetugas
            gps={gps}
            gpsLoading={gpsLoading}
            getGPS={getGPS}
            attendance={attendance}
            onAbsen={handleAbsenCloud}
            activeUser={activeUserMatch}
            attendanceTargetId={attendanceTargetId}
            setAttendanceTargetId={setAttendanceTargetId}
            guruHariIni={guruHariIni}
            masterGuru={masterGuru}
            isAdmin={isAdmin}
            jadwalSource={jadwalSource}
          />
       </div>

       {(isAdmin || (hasCheckedIn && !isCheckedOut)) ? (
          <MonicaPiket 
            piketTab={piketTab}
            setPiketTab={setPiketTab}
            areas={filteredAreas}
            setAreas={updateAreasToCloud}
            violations={violations}
            setViolations={handleLogViolation}
            masterSantri={masterSantri}
            pedomanData={pedomanData}
            fmt={fmt}
            masterGuru={masterGuru}
            showVioForm={showVioForm}
            setShowVioForm={setShowVioForm}
            vioForm={vioForm}
            setVioForm={setVioForm}
            prayerState={prayerState}
            setPrayerState={updatePrayerToCloud}
            prayerTimes={prayerTimes}
            prayerLoading={prayerLoading}
            prayerLoc={prayerLoc}
            toggleClean={toggleClean}
            handlePhoto={() => toast({ title: 'Upload foto belum tersedia' })}
            photoLoading={null}
            totalSantri={masterSantri.length || 100}
            addAreaNote={addAreaNote}
            activeUserId={activeUserMatch?.id || currentUser?.uid || null}
            guruHariIni={guruHariIni}
            isAdmin={isAdmin}
            vioTypes={vioTypes}
            setTab={() => {}}
            allowedTabs={allowedTabs ?? ['kebersihan', 'kbm', 'sambut', 'sholat']}
          />
       ) : (
          <div className="p-8 text-center">
            <div className="text-4xl mb-3">🔒</div>
            <p className="text-gray-500 text-sm font-semibold mb-4">Form laporan terkunci.</p>
            <p className="text-gray-400 text-xs mb-5">Klik "Mulai Bertugas" di panel Radar Petugas di atas, atau pastikan Anda sudah absen masuk hari ini.</p>
            {guruHariIni.some((g: any) => {
              const nm = (g.nama || '').toLowerCase().replace(/\s/g, '');
              const myNm = (currentUser?.displayName || '').toLowerCase().replace(/\s/g, '');
              return nm === myNm || g.jadwalUserId === currentUser?.uid;
            }) && (
              <>
                 <h3 className="text-slate-800 font-bold text-lg mb-2">Form laporan terkunci.</h3>
                 <p className="text-slate-500 text-sm mb-8 leading-relaxed">
                    {attendanceTargetId 
                      ? "Silakan tekan tombol 'Mulai Bertugas (Absen Masuk)' di panel atas untuk membuka laporan."
                      : "Klik \"Mulai Bertugas\" di panel Radar Petugas di atas, atau pastikan Anda sudah absen masuk hari ini."}
                 </p>
                 {!attendanceTargetId && (
                   <Button 
                      onClick={() => {
                         const nameMe = (activeUserMatch?.nama || "").toLowerCase().replace(/\s/g, '');
                         const firstPending = guruHariIni.find(g => {
                            const nameX = (g.nama || "").toLowerCase().replace(/\s/g, '');
                            // Check if already attended
                            const attended = Object.values(attendance || {}).some((a: any) => 
                              (a.nama || "").toLowerCase().replace(/\s/g, '') === nameX && (a.waktuCheckIn || a.in)
                            );
                            return nameX === nameMe && !attended;
                         });
                         if (firstPending) {
                            // Match the key format used in RadarPetugas: uid_sessionid
                            setAttendanceTargetId(`${activeUserMatch.id}_${firstPending.id}`);
                         } else {
                            window.scrollTo({ top: 0, behavior: 'smooth' });
                         }
                      }}
                      className="w-full bg-[#0A5A45] hover:bg-[#084837] text-white rounded-xl h-12 font-bold"
                   >
                      ↑ Mulai Bertugas
                   </Button>
                 )}
              </>
            )}
          </div>
       )}
    </div>
  );
}
