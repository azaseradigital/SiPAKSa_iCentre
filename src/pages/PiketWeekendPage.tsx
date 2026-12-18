import React, { useState, useEffect, useMemo, useCallback } from 'react';
// Checklist/shalat/pelanggaran muroqobah akhir pekan → collection D1 `piketData`
// (id 'weekend/{tanggal}/bagian') lewat rtdbShim. Absensi petugas → tabel D1
// piket_attendance (date 'weekend/{tanggal}'). Riwayat pelanggaran pusat →
// pelanggaranApi (tabel D1 `pelanggaran`). Firebase hanya untuk auth.
import { ref, onValue, set, get } from '@/services/d1/rtdbShim';
import { piketAttendanceApi } from '@/services/attendanceService';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { useNotifications } from '@/contexts/NotificationContext';
import { getLogicalDate, getDayName, dateKeyLokal, LOCATIONS, MAX_DIST, haversine, fmt, AREAS, PRAYER_MAP } from '@/utils/monicaShared';
import { useJadwalPiket } from '@/hooks/useJadwalPiket';
import { useStudentData } from '@/hooks/useStudentData';
import { Piket as MonicaPiket } from '@/components/MonicaPiket';
import styles from './PiketWeekend.module.css';
import { PedomanService, PedomanData } from '@/services/pedomanService';
import { SanctionService } from '@/services/sanctionService';
import { AdminDataService } from '@/services/adminDataService';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { invalidateStudentCache } from '@/services/globalStudentCache';
import { Button } from '@/components/ui/button';
import { generateWeekendPiketPDF, WeekendChecklistEntry } from '@/utils/weekendPiketPdfGenerator';

/* ─── Helpers ─── */
const initials = (name: string) =>
  (name || '?').split(' ').map(w => w[0]).join('').toUpperCase().slice(0, 2);

const getPekanBerjalan = (date: Date): number => {
  const raw = Math.ceil(date.getDate() / 7);
  return raw > 5 ? 1 : raw;
};

/* ─── Component ─── */
export default function PiketWeekendPage() {
  const { currentUser, role } = useAuth();
  const { toast } = useToast();
  const confirm = useConfirm();
  const { notifyAdmins } = useNotifications();

  const d = getLogicalDate();
  
  useEffect(() => {
    PedomanService.seedDataIfEmpty();
  }, []);
  const todayISO = dateKeyLokal(d);
  const dayName = getDayName(d);
  const pekan = getPekanBerjalan(d);
  const displayDate = d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

  // ─── States ───
  // ─── Fetch data from Hook ───
  // ─── Fetch data from Hook ───
  const { jadwal, guruHariIni, loading } = useJadwalPiket();
  const { allStudentsList: masterSantri } = useStudentData({ ignoreIsolation: true });
  const [attendance, setAttendance] = useState<Record<string, any>>({});
  const [gps, setGps] = useState<{ lat: number; lng: number } | null>(null);
  const [gpsLoading, setGpsLoading] = useState(false);
  const [loadingKey, setLoadingKey] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'absen' | 'laporan' | 'rekap'>('absen');

  // ─── Rekap Bulanan States ───
  const [rekapBulanan, setRekapBulanan] = useState<Record<string, Record<string, any>>>({});
  const [rekapMonth, setRekapMonth] = useState(new Date().getMonth());
  const [rekapYear, setRekapYear] = useState(new Date().getFullYear());
  const [loadingRekap, setLoadingRekap] = useState(false);

  // ─── Monica Report States ───
  const [piketTab, setPiketTab] = useState<string>("kebersihan");
  const [areasPagi, setAreasPagi] = useState<any[]>([]);
  const [areasSiang, setAreasSiang] = useState<any[]>([]);
  const [dynamicAreasDef, setDynamicAreasDef] = useState<any[]>([]);
  // FIX: use ref to avoid stale closure in syncAreas
  const dynamicAreasDefRef = React.useRef<any[]>([]);
  const [showVioForm, setShowVioForm] = useState(false);
  const [vioForm, setVioForm] = useState<any>({name: "", kelas: "", kat: "ringan", desc: "", points: 0});
  const [prayerState, setPrayerState] = useState<any[]>([]);
  const [masterGuru, setMasterGuru] = useState<any[]>([]);
  const [vioTypes, setVioTypes] = useState<any[]>([]);
  const [pedomanData, setPedomanData] = useState<PedomanData | null>(null);
  const [violations, setViolations] = useState<any[]>([]);
  const [selectedDetailDate, setSelectedDetailDate] = useState<{ date: string, data: any, sesi: 'pagi' | 'siang' } | null>(null);
  // FIX: activeSesi as state so Laporan tab always shows correct sesi
  const [activeSesi, setActiveSesi] = useState<'pagi' | 'siang'>(new Date().getHours() < 12 ? 'pagi' : 'siang');

  const areas = activeSesi === 'pagi' ? areasPagi : areasSiang;

  // ─── OPTIMIZED: Static master data - cached one-time fetch ───
  useEffect(() => {
    Promise.all([
      AdminDataService.getViolationTypes(),
      AdminDataService.getRoster(),
      AdminDataService.getPiketAreas()
    ]).then(([vtData, gData, defData]) => {
      if (vtData && vtData.length > 0) {
        setVioTypes(vtData);
      }
      if (gData && gData.length > 0) {
        setMasterGuru(gData);
      }
      if (defData && defData.length > 0) {
        dynamicAreasDefRef.current = defData;
        setDynamicAreasDef(defData);
      } else {
        dynamicAreasDefRef.current = AREAS;
        setDynamicAreasDef(AREAS);
      }
    });

    const unsubPedoman = PedomanService.subscribeToPedoman((data) => {
      setPedomanData(data);
    });

    return () => {
      unsubPedoman();
    };
  }, []);

  // ─── OPTIMIZED: Attendance listener (only when activeTab === 'absen') ───
  useEffect(() => {
    if (activeTab !== 'absen') return;

    // Tabel D1 piket_attendance dengan date = 'weekend/{tanggal}' (pengganti
    // RTDB piketAttendance/weekend/{tanggal}); polling 20 detik seperti onValue.
    let berhenti = false;
    const tarik = async () => {
      try {
        const map = await piketAttendanceApi.mapForDate(`weekend/${todayISO}`);
        if (!berhenti) setAttendance(map);
      } catch (e) {
        console.warn('Gagal memuat absensi piket weekend', e);
      }
    };
    tarik();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') tarik();
    }, 20_000);

    return () => {
      berhenti = true;
      window.clearInterval(timer);
    };
  }, [todayISO, activeTab]);

  // ─── OPTIMIZED: Report listeners (only when activeTab === 'laporan') ───
  useEffect(() => {
    if (activeTab !== 'laporan') return;

    const aPagiRef  = ref(null, `piketData/weekend/${todayISO}/areas_pagi`);
    const aSiangRef = ref(null, `piketData/weekend/${todayISO}/areas_siang`);
    const pRef = ref(null, `piketData/weekend/${todayISO}/prayer`);
    const vRef = ref(null, `piketData/weekend/${todayISO}/violations`);

    const isWeekendArea = (a: any) => {
      if (a.type === 'kbm' || a.type === 'sambut') return false;
      const nameL = String(a.name || '').toLowerCase();
      if (nameL.startsWith('kelas') && !nameL.includes('wc')) return false;
      return true;
    };

    const syncAreas = (snap: any, setter: (v: any[]) => void) => {
      const areasToUse = (dynamicAreasDefRef.current.length > 0 ? dynamicAreasDefRef.current : AREAS)
        .filter(isWeekendArea);
      if (snap.exists()) {
        const cloudData = snap.val();
        const cloudDataArr = Array.isArray(cloudData) ? cloudData : Object.values(cloudData || {});

        const synced = areasToUse.map((def: any) => {
          const existing = cloudDataArr.find((c: any) => {
            if (!c) return false;
            const cId = String(c.id || c.pId || '');
            const dId = String(def.id || def.pId || '');
            if (cId && dId && cId === dId) return true;
            return c.name === def.name;
          });

          if (existing) return { 
            ...existing, 
            items: def.items, 
            name: def.name, 
            icon: def.icon,
            results: { ...(existing.results || {}) }
          };
          return { ...def, results: {} };
        });
        setter(synced);
      } else {
        setter(areasToUse.map((a: any) => ({ ...a, results: {} })));
      }
    };

    const unsubAreasPagi  = onValue(aPagiRef,  snap => syncAreas(snap, setAreasPagi));
    const unsubAreasSiang = onValue(aSiangRef, snap => syncAreas(snap, setAreasSiang));
    const unsubPrayer = onValue(pRef, snap => {
      if (snap.exists()) setPrayerState(snap.val());
      else setPrayerState(PRAYER_MAP.map(p => ({ id: p.key, jamaah: 0, masbuk: 0 })));
    });
    const unsubViolations = onValue(vRef, snap => {
      if (snap.exists()) setViolations(snap.val());
      else setViolations([]);
    });

    return () => { 
      unsubAreasPagi();
      unsubAreasSiang();
      unsubPrayer();
      unsubViolations();
    };
  }, [todayISO, activeTab]);

  // ─── Weekend: hanya area umum (bukan kelas) ───
  const isWeekendArea = (a: any) => {
    if (a.type === 'kbm' || a.type === 'sambut') return false;
    const nameL = String(a.name || '').toLowerCase();
    if (nameL.startsWith('kelas') && !nameL.includes('wc')) return false;
    return true;
  };

  // ─── Persistence Handlers ───
  const getFreshAreas = () => {
    const base = (dynamicAreasDef.length > 0 ? dynamicAreasDef : AREAS).filter(isWeekendArea);
    return base.map((a: any) => ({ ...a, results: {}, notes: [] }));
  };

  const updateAreasToCloud = (newArr: any[], forceSesi?: 'pagi' | 'siang') => {
    const sesi = forceSesi || activeSesi;
    if (sesi === 'pagi') setAreasPagi(newArr);
    else setAreasSiang(newArr);
    
    set(ref(null, `piketData/weekend/${todayISO}/areas_${sesi}`), newArr)
      .then(() => {
        // Optional: toast({ title: "Tersimpan", duration: 1000 });
      })
      .catch(err => {
        console.error(err);
        toast({ title: "Gagal menyimpan checklist", variant: "destructive" });
      });
  };
  const updatePrayerToCloud = (newArr: any[]) => {
    setPrayerState(newArr);
    set(ref(null, `piketData/weekend/${todayISO}/prayer`), newArr)
      .catch(err => {
        console.error(err);
        toast({ title: "Gagal menyimpan data sholat", variant: "destructive" });
      });
  };
  const updateViolationsToCloud = (newArr: any[]) => {
    setViolations(newArr);
    set(ref(null, `piketData/weekend/${todayISO}/violations`), newArr)
      .catch(err => {
        console.error(err);
        toast({ title: "Gagal menyimpan data pelanggaran", variant: "destructive" });
      });
  };

  const handleLogViolation = async (v: any) => {
    if (!currentUser) return;
    
    try {
      // 1. Cari santrinya; riwayat ditulis ke tabel D1 `pelanggaran` (pengganti
      //    RTDB `pelanggaran/{key}`), id balikan Worker jadi kunci daftar muroqobah.
      const student = masterSantri.find(s => s.nama === v.name);
      if (!student) throw new Error("Santri tidak ditemukan");

      const currentPoints = student.points || 0;
      const newPoints = Math.min(100, currentPoints + v.points);

      // 2. Simpan pelanggaran + naikkan poin santri — keduanya di Cloudflare D1.
      const { id: vioId } = await pelanggaranApi.create({
        studentId: student.id,
        namaSantri: v.name,
        tanggal: new Date().toISOString(),
        kelas: v.kelas,
        lembaga: (student as any).lembaga || '',
        jenisPelanggaran: v.desc, // This is it.n + quickNote
        keterangan: "Muroqobah Masjid",
        pointsAdded: v.points,
        pencatatId: currentUser.uid,
        pencatatNama: currentUser.displayName || currentUser.email,
        status: 'applied',
        isDraft: false,
      } as any);

      invalidateStudentCache();

      // 3. Update Local & Monitor Piket Data
      const newArr = [...violations, { ...v, id: vioId }];
      updateViolationsToCloud(newArr);

      // 4. Trigger Sanction Check
      await SanctionService.checkAndTriggerSanction(student.id, v.name, newPoints);
      
      toast({ title: "Pelanggaran Dicatatkan ke Sistem Pusat", variant: "success" });
    } catch (err) {
      console.error(err);
      toast({ title: "Gagal mencatat ke database pusat", variant: "destructive" });
    }
  };

  const toggleClean = (aid: number | string, it: string, status: 'yes' | 'partial' | 'no') => {
    const newAreas = areas.map(a => {
      if (String(a.id) === String(aid)) {
        const res = { ...(a.results || {}) };
        if (res[it] === status) delete res[it];
        else res[it] = status;
        return { ...a, results: res };
      }
      return a;
    });
    updateAreasToCloud(newAreas);
  };

  const addAreaNote = (aid: number | string, txt: string) => {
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

  // ─── GPS ───
  const getGPS = () => {
    setGpsLoading(true);
    navigator.geolocation.getCurrentPosition(
      pos => { setGps({ lat: pos.coords.latitude, lng: pos.coords.longitude }); setGpsLoading(false); },
      () => { setGps(null); setGpsLoading(false); },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  useEffect(() => { getGPS(); }, []);

  // ─── GPS validation ───
  const locationData = useMemo(() => {
    if (!gps) return null;
    const dists = LOCATIONS.map(loc => ({
      name: loc.name,
      dist: Math.round(haversine(gps.lat, gps.lng, loc.lat, loc.lng))
    }));
    return dists.sort((a, b) => a.dist - b.dist)[0];
  }, [gps]);

  const inRange = locationData !== null && locationData.dist <= MAX_DIST;

  // ─── Filter Petugas Hari Ini ───
  const petugasHariIni = useMemo(() => {
    if (!jadwal || jadwal.length === 0) return [];
    const isWeekend = dayName === 'Sabtu' || dayName === 'Ahad';
    if (!isWeekend) return [];

    const curMonthName = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"][d.getMonth()].toLowerCase();
    
    return jadwal.filter((g: any) => {
      if (g.aktif === false) return false;
      
      // Match Day
      const matchDay = (g.hari || []).some((h: string) => h.trim().toLowerCase() === dayName.toLowerCase()) || 
                       String(g.hari_raw || "").toLowerCase().includes(dayName.toLowerCase());
      if (!matchDay) return false;

      // Match Month (April, etc)
      const gBulan = String(g.bulan || "").toLowerCase();
      const matchMonth = gBulan.includes(curMonthName) || gBulan.includes(curMonthName.substring(0,3)) || gBulan === "";
      if (!matchMonth) return false;

      // Match Pekan (Pekan 3, etc)
      const gPekan = String(g.pekan || "").toLowerCase();
      const matchPekan = gPekan.includes(String(pekan)) || gPekan.includes("tiap");
      
      return matchPekan;
    });
  }, [jadwal, dayName, pekan, todayISO]);

  // ─── My attendance keys ───
  const myPagiKey  = `${currentUser?.uid}_pagi`;
  const mySiangKey = `${currentUser?.uid}_siang`;
  const myPagiRecord  = attendance[myPagiKey];
  const mySiangRecord = attendance[mySiangKey];

  const handleAbsen = async (sesi: 'pagi' | 'siang', action: 'in' | 'out') => {
    if (!currentUser) return;
    if (!inRange && !gpsLoading) {
      toast({ title: '📍 Di luar radius sekolah', description: 'Anda harus berada di lokasi sekolah untuk absen.', variant: 'destructive' });
      return;
    }

    if (action === 'out') {
      const ok = await confirm({
        title: 'Absen pulang sekarang?',
        description: 'Tugas piket akan diselesaikan dan tindakan ini tidak dapat dibatalkan.',
        confirmLabel: 'Absen Pulang',
        tone: 'danger',
      });
      if (!ok) return;
    }

    const key = sesi === 'pagi' ? myPagiKey : mySiangKey;
    setLoadingKey(`${key}_${action}`);

    try {
      const existing = attendance[key] || {};
      const record = action === 'in'
        ? { uid: currentUser.uid, nama: currentUser.displayName || currentUser.email, sesi, in: fmt(new Date()), out: null, tanggal: todayISO }
        : { ...existing, out: fmt(new Date()) };

      await piketAttendanceApi.upsert({
        ...record,
        date: `weekend/${todayISO}`,
        piketId: key,
        waktuCheckIn: record.in || null,
      });

      const namaGuru = currentUser.displayName || currentUser.email || 'Guru piket';
      const sesiLabel = sesi === 'pagi' ? 'Sesi 1' : 'Sesi 2';
      const actionLabel = action === 'in' ? 'masuk' : 'pulang';
      await notifyAdmins(
        `Piket weekend: ${namaGuru} — ${sesiLabel} ${actionLabel}`,
        action === 'out' ? 'success' : 'info',
        '/piket-weekend'
      );

      // FIX: Jika Sesi 1 Absen Pulang → SELALU inisialisasi checklist Sesi 2 yang bersih
      // (reset dilakukan agar checklist Sesi 2 tidak mewarisi data Sesi 1)
      if (sesi === 'pagi' && action === 'out') {
        const siangRef = ref(null, `piketData/weekend/${todayISO}/areas_siang`);
        const fresh = getFreshAreas();
        setAreasSiang(fresh);
        await set(siangRef, fresh);
        // FIX: switch active sesi indicator to siang after Sesi 1 checkout
        setActiveSesi('siang');
        toast({ title: '✅ Absen Sesi 1 selesai', description: '🧹 Checklist Sesi 2 sudah direset & siap diisi!', duration: 4000 });
      } else {
        toast({ title: `✅ Absen ${sesi === 'pagi' ? 'Sesi 1' : 'Sesi 2'} berhasil dicatat`, duration: 2000 });
      }
    } catch (e) {
      toast({ title: 'Gagal menyimpan absen', variant: 'destructive' });
    } finally {
      setLoadingKey(null);
    }
  };



  // ─── Rekap: all who attended today ───
  const rekapList = Object.entries(attendance).map(([k, v]: [string, any]) => ({
    key: k, ...v
  })).sort((a, b) => (a.in || '').localeCompare(b.in || ''));

  const isWeekendDay = dayName === 'Sabtu' || dayName === 'Ahad';

  // ─── Rekap Bulanan Loader ───
  const MONTH_NAMES = ["Januari","Februari","Maret","April","Mei","Juni","Juli","Agustus","September","Oktober","November","Desember"];

  const loadRekapBulanan = useCallback(async () => {
    setLoadingRekap(true);
    try {
      // Absensi akhir pekan dibaca dari tabel D1 piket_attendance (per tanggal),
      // checklist-nya dari collection `piketData` id 'weekend/{tanggal}/...'.
      const [allData, piketDataSnap] = await Promise.all([
        piketAttendanceApi.weekendByDate(),
        get(ref(null, 'piketData/weekend')),
      ]);

      const allPiketData = piketDataSnap.exists() ? piketDataSnap.val() as Record<string, any> : {};

      const startStr = `${rekapYear}-${String(rekapMonth + 1).padStart(2, '0')}-01`;
      const endDate = new Date(rekapYear, rekapMonth + 1, 0);
      const endStr = `${rekapYear}-${String(rekapMonth + 1).padStart(2, '0')}-${String(endDate.getDate()).padStart(2, '0')}`;

      // Helper: kalkulasi skor dari array areas
      const calcScore = (areasArr: any[]): number | null => {
        if (!areasArr || areasArr.length === 0) return null;
        let total = 0, score = 0;
        areasArr.forEach((a: any) => {
          (a.items || []).forEach((item: string) => {
            total++;
            const res = (a.results || {})[item];
            if (res === 'yes') score += 1;
            else if (res === 'partial') score += 0.5;
          });
        });
        return total === 0 ? null : Math.round((score / total) * 100);
      };

      const filtered: Record<string, Record<string, any>> = {};
      Object.entries(allData).forEach(([dateKey, records]) => {
        if (dateKey >= startStr && dateKey <= endStr) {
          const dayOfWeek = new Date(dateKey).getDay();
          if (dayOfWeek === 0 || dayOfWeek === 6) {
            const dateData = allPiketData[dateKey] || {};
            filtered[dateKey] = {
              ...records,
              _scorePagi:  calcScore(dateData.areas_pagi  || []),
              _scoreSiang: calcScore(dateData.areas_siang || []),
              areas_pagi:  dateData.areas_pagi  || [],
              areas_siang: dateData.areas_siang || [],
            };
          }
        }
      });
      setRekapBulanan(filtered);
    } catch (e) {
      console.error('Gagal memuat rekap bulanan', e);
    } finally {
      setLoadingRekap(false);
    }
  }, [rekapMonth, rekapYear]);

  useEffect(() => {
    if (activeTab === 'rekap') loadRekapBulanan();
  }, [activeTab, loadRekapBulanan]);

  const exportRekapToCSV = () => {
    const monthName = MONTH_NAMES[rekapMonth];
    const entries = Object.entries(rekapBulanan).sort(([a], [b]) => a.localeCompare(b));

    // ── Helper: status label ──
    const statusLabel = (res: string | undefined) =>
      res === 'yes' ? 'Ya' : res === 'partial' ? 'Sebagian' : 'Tidak';

    // ── Build CSV ──
    let csv = `LAPORAN CHECKLIST PIKET WEEKEND\nBulan: ${monthName} ${rekapYear}\nDibuat: ${new Date().toLocaleString('id-ID')}\n\n`;

    entries.forEach(([dateKey, records]) => {
      const d2 = new Date(dateKey);
      const hariNama = ['Ahad','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][d2.getDay()];
      const tglLabel = d2.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

      const scorePagi  = (records as any)._scorePagi  ?? '-';
      const scoreSiang = (records as any)._scoreSiang ?? '-';
      // Filter area kelas dari laporan weekend
      const isWeekendAreaCSV = (a: any) => {
        if (a.type === 'kbm' || a.type === 'sambut') return false;
        const nameL = String(a.name || '').toLowerCase();
        if (nameL.startsWith('kelas') && !nameL.includes('wc')) return false;
        return true;
      };
      const areasPagiData  = ((records as any).areas_pagi  || []).filter(isWeekendAreaCSV);
      const areasSiangData = ((records as any).areas_siang || []).filter(isWeekendAreaCSV);

      const recs = Object.entries(records)
        .filter(([k]) => !k.startsWith('_') && !['areas_pagi','areas_siang'].includes(k))
        .map(([, v]) => v) as any[];

      const sesi1 = recs.filter(r => r.sesi === 'pagi');
      const sesi2 = recs.filter(r => r.sesi === 'siang');

      csv += `=== ${hariNama.toUpperCase()}, ${tglLabel} ===\n`;

      // ── SESI 1 ──
      csv += `\n--- SESI 1 (Pagi 08.00-12.00)  |  Skor Kebersihan: ${scorePagi !== '-' ? scorePagi + '%' : 'Belum Ada Data'} ---\n`;
      if (sesi1.length > 0) {
        csv += `Petugas,Jam Masuk,Jam Keluar,Status\n`;
        sesi1.forEach(r => {
          const st = r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum');
          csv += `"${r.nama || '-'}","${r.in || '-'}","${r.out || '-'}","${st}"\n`;
        });
      } else {
        csv += `(Tidak ada petugas tercatat)\n`;
      }

      if (areasPagiData.length > 0) {
        csv += `\nRincian Checklist Sesi 1:\n`;
        csv += `Area,Indikator,Status\n`;
        areasPagiData.forEach((area: any) => {
          (area.items || []).forEach((item: string) => {
            const res = (area.results || {})[item];
            csv += `"${area.name || ''}","${item}","${statusLabel(res)}"\n`;
          });
        });
      }

      // ── SESI 2 ──
      csv += `\n--- SESI 2 (Siang 13.00-17.00)  |  Skor Kebersihan: ${scoreSiang !== '-' ? scoreSiang + '%' : 'Belum Ada Data'} ---\n`;
      if (sesi2.length > 0) {
        csv += `Petugas,Jam Masuk,Jam Keluar,Status\n`;
        sesi2.forEach(r => {
          const st = r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum');
          csv += `"${r.nama || '-'}","${r.in || '-'}","${r.out || '-'}","${st}"\n`;
        });
      } else {
        csv += `(Tidak ada petugas tercatat)\n`;
      }

      if (areasSiangData.length > 0) {
        csv += `\nRincian Checklist Sesi 2:\n`;
        csv += `Area,Indikator,Status\n`;
        areasSiangData.forEach((area: any) => {
          (area.items || []).forEach((item: string) => {
            const res = (area.results || {})[item];
            csv += `"${area.name || ''}","${item}","${statusLabel(res)}"\n`;
          });
        });
      }

      csv += '\n';
    });

    const BOM = "\uFEFF";
    const blob = new Blob([BOM + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `LaporanChecklist_Weekend_${monthName}_${rekapYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast({ title: "✅ Laporan berhasil diunduh", duration: 2000 });
  };

  const exportRekapToPDF = async () => {
    const monthLabel = `${MONTH_NAMES[rekapMonth]} ${rekapYear}`;
    const sortedEntries = Object.entries(rekapBulanan).sort(([a], [b]) => a.localeCompare(b));

    const isWeekendAreaCSV = (a: any) => {
      if (a.type === 'kbm' || a.type === 'sambut') return false;
      const nameL = String(a.name || '').toLowerCase();
      if (nameL.startsWith('kelas') && !nameL.includes('wc')) return false;
      return true;
    };

    const pdfData: WeekendChecklistEntry[] = sortedEntries.map(([dateKey, records]) => {
      const d2 = new Date(dateKey);
      const hariNama = ['Ahad','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'][d2.getDay()];
      const tglLabel = d2.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
      const pekan = getPekanBerjalan(d2);

      const scorePagi  = (records as any)._scorePagi  ?? null;
      const scoreSiang = (records as any)._scoreSiang ?? null;
      
      const areasPagi  = ((records as any).areas_pagi  || []).filter(isWeekendAreaCSV);
      const areasSiang = ((records as any).areas_siang || []).filter(isWeekendAreaCSV);

      const recs = Object.entries(records)
        .filter(([k]) => !k.startsWith('_') && !['areas_pagi','areas_siang'].includes(k))
        .map(([, v]) => v) as any[];

      const sesi1 = recs.filter(r => r.sesi === 'pagi').map(r => ({ nama: r.nama, in: r.in, out: r.out }));
      const sesi2 = recs.filter(r => r.sesi === 'siang').map(r => ({ nama: r.nama, in: r.in, out: r.out }));

      return {
        dateKey,
        hariNama,
        tglLabel,
        pekan,
        scorePagi,
        scoreSiang,
        sesi1,
        sesi2,
        areasPagi,
        areasSiang
      };
    });

    try {
      await generateWeekendPiketPDF(pdfData, monthLabel);
      toast({ title: "✅ Laporan PDF berhasil dibuat", variant: "success" });
    } catch (e) {
      console.error(e);
      toast({ title: "Gagal membuat PDF", variant: "destructive" });
    }
  };

  return (
    <div className={styles.screen}>
      {/* Header */}
      <div className={styles.header}>
        <button className={styles.backBtn} onClick={() => window.history.back()}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="15 18 9 12 15 6"/></svg>
        </button>
        <span className={styles.appTitle}>PiSAH - Piket Sabtu Ahad</span>
        <div className={styles.headerIcons}>
          <button className={styles.iconBtn} onClick={() => window.location.reload()}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 1 1 1.5 6.3"/></svg>
          </button>
          <button className={styles.iconBtn} onClick={getGPS}>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"><circle cx="12" cy="10" r="3"/><path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 13 8 13s8-7.75 8-13a8 8 0 0 0-8-8z"/></svg>
          </button>
        </div>
      </div>

      <div className={styles.body}>
        {/* Tab Switcher */}
        <div className={styles.tabContainer}>
          <button 
            className={`${styles.tabItem} ${activeTab === 'absen' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('absen')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            Absensi
          </button>
          <button 
            className={`${styles.tabItem} ${activeTab === 'laporan' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('laporan')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
            Laporan
          </button>
          <button 
            className={`${styles.tabItem} ${activeTab === 'rekap' ? styles.tabActive : ''}`}
            onClick={() => setActiveTab('rekap')}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
            Rekap
          </button>
        </div>

        {activeTab === 'absen' && (
          <>
            {/* Date Card */}
            <div className={styles.dateCard}>
              <div className={styles.dateLeft}>
                <h1 className={styles.dateDay}>{dayName}</h1>
                <p className={styles.dateFull}>{displayDate}</p>
              </div>
              <div className={styles.pekanBadge}>Pekan {pekan}</div>
            </div>
          </>
        )}

        {!isWeekendDay && activeTab === 'absen' && (
          <div className={styles.emptyState}>
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#B4B2A9" strokeWidth="1.4"><circle cx="12" cy="12" r="10"/><path d="M12 8v4m0 4h.01"/></svg>
            <p>Halaman ini hanya aktif pada hari Sabtu dan Ahad.</p>
          </div>
        )}

        {isWeekendDay && activeTab === 'absen' && (
          <>
            {/* Petugas Terjadwal */}
            <p className={styles.sectionTitle}>Petugas Piket Hari Ini</p>
            <div className={styles.petugasCard}>
              {loading ? (
                <div className={styles.emptyState}>
                  <div className={styles.spinner} />
                  <p>Memuat jadwal...</p>
                </div>
              ) : petugasHariIni.length === 0 ? (
                <div className={styles.emptyState}>
                  <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="#B4B2A9" strokeWidth="1.4"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
                  <p>Tidak ada jadwal untuk hari ini.</p>
                </div>
              ) : (
                petugasHariIni.map((g, i) => {
                  const nama = g.nama || '–';
                  const sesiLabel = String(g.sesi || '').toLowerCase().includes('1') ? 'Sesi 1 (Pagi)' : String(g.sesi || '').toLowerCase().includes('2') ? 'Sesi 2 (Siang)' : g.sesi || '–';
                  const sesiTime = String(g.sesi || '').toLowerCase().includes('1') ? '08.00 - 12.00' : String(g.sesi || '').toLowerCase().includes('2') ? '13.00 - 17.00' : '';
                  
                  // Detail status: Belum, Bertugas, atau Selesai
                  const userRecords = Object.values(attendance).filter((a: any) => (a.nama || '').toLowerCase() === nama.toLowerCase());
                  const isDuty = userRecords.some((a: any) => a.in && !a.out);
                  const isDone = userRecords.some((a: any) => a.in && a.out);
                  const hasAny = userRecords.length > 0;
                  
                  const statusText = isDone ? 'Selesai' : (isDuty ? 'Bertugas' : (hasAny ? 'Hadir' : 'Belum'));
                  const statusClass = isDone ? styles.statusPillBlue : (isDuty ? styles.statusPillGreen : '');
                  const dotClass = isDone ? styles.statusDotBlue : (isDuty ? styles.statusDotGreen : '');
                  
                  return (
                    <div key={g.id || i}>
                      <div className={styles.petugasRow}>
                        <div className={styles.petugasAvatar}>{initials(nama)}</div>
                        <div className={styles.petugasInfo}>
                          <p className={styles.petugasName}>{nama}</p>
                          <p className={styles.petugasSesi}>{sesiLabel} {sesiTime ? `· ${sesiTime}` : ''}</p>
                        </div>
                        <div className={`${styles.statusPill} ${statusClass}`}>
                          <span className={`${styles.statusDot} ${dotClass}`} />
                          {statusText}
                        </div>
                      </div>
                      {i < petugasHariIni.length - 1 && <div className={styles.rowDivider} />}
                    </div>
                  );
                })
              )}
            </div>

            {/* Absen Saya */}
            <p className={styles.sectionTitle}>Absen Saya</p>
            <div className={styles.sesiGrid}>
              {/* Sesi 1 */}
              <div className={styles.sesiCard}>
                <div className={styles.sesiHeader}>
                  <div className={`${styles.sesiIcon} ${styles.sesiIconPagi}`}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#92630A" strokeWidth="2"><circle cx="12" cy="12" r="5"/><path d="M12 1v2M12 21v2M4.22 4.22l1.42 1.42M18.36 18.36l1.42 1.42M1 12h2M21 12h2M4.22 19.78l1.42-1.42M18.36 5.64l1.42-1.42"/></svg>
                  </div>
                  <span className={`${styles.sesiLabel} ${styles.sesiLabelPagi}`}>Sesi 1</span>
                </div>
                <div>
                  <p className={styles.sesiTime}>{myPagiRecord?.in || '--:--'}</p>
                  <p className={styles.sesiSub}>
                    {myPagiRecord?.in ? (myPagiRecord.out ? `Keluar ${myPagiRecord.out}` : 'Sedang bertugas') : 'Belum absen'}
                    <br />
                    <span className="opacity-60">08.00 - 12.00</span>
                  </p>
                </div>
                <div className={styles.absenRow}>
                  {!myPagiRecord?.in ? (
                    <button
                      className={`${styles.absenBtn} ${inRange ? styles.pagi : styles.absenBtnDisabled}`}
                      onClick={() => handleAbsen('pagi', 'in')}
                      disabled={!inRange || loadingKey === 'pagi_in' || !isWeekendDay}
                    >
                      {loadingKey === 'pagi_in' ? '...' : 'Sesi 1 Masuk'}
                    </button>
                  ) : !myPagiRecord?.out ? (
                    <button
                      className={`${styles.absenBtn} ${inRange ? styles.absenBtnOut : styles.absenBtnDisabled}`}
                      onClick={() => handleAbsen('pagi', 'out')}
                      disabled={!inRange || loadingKey === 'pagi_out' || !isWeekendDay}
                    >
                      {loadingKey === 'pagi_out' ? '...' : 'ABSEN PULANG'}
                    </button>
                  ) : (
                      <button className={styles.absenBtnDone} style={{ width: '100%' }} disabled>✓ Selesai</button>
                  )}
                </div>
              </div>

              {/* Sesi 2 */}
              <div className={styles.sesiCard}>
                <div className={styles.sesiHeader}>
                  <div className={`${styles.sesiIcon} ${styles.sesiIconSiang}`}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#993C1D" strokeWidth="2"><path d="M17 18a5 5 0 0 0-10 0"/><line x1="12" y1="2" x2="12" y2="9"/><line x1="4.22" y1="10.22" x2="5.64" y2="11.64"/><line x1="1" y1="18" x2="3" y2="18"/><line x1="21" y1="18" x2="23" y2="18"/><line x1="18.36" y1="11.64" x2="19.78" y2="10.22"/></svg>
                  </div>
                  <span className={`${styles.sesiLabel} ${styles.sesiLabelSiang}`}>Sesi 2</span>
                </div>
                <div>
                  <p className={styles.sesiTime}>{mySiangRecord?.in || '--:--'}</p>
                  <p className={styles.sesiSub}>
                    {mySiangRecord?.in ? (mySiangRecord.out ? `Keluar ${mySiangRecord.out}` : 'Sedang bertugas') : 'Belum absen'}
                    <br />
                    <span className="opacity-60">13.00 - 17.00</span>
                  </p>
                </div>
                <div className={styles.absenRow}>
                  {!mySiangRecord?.in ? (
                    <button
                      className={`${styles.absenBtn} ${inRange ? styles.siang : styles.absenBtnDisabled}`}
                      onClick={() => handleAbsen('siang', 'in')}
                      disabled={!inRange || loadingKey === 'siang_in' || !isWeekendDay}
                    >
                      {loadingKey === 'siang_in' ? '...' : 'Sesi 2 Masuk'}
                    </button>
                  ) : !mySiangRecord?.out ? (
                    <button
                      className={`${styles.absenBtn} ${inRange ? styles.absenBtnOut : styles.absenBtnDisabled}`}
                      onClick={() => handleAbsen('siang', 'out')}
                      disabled={!inRange || loadingKey === 'siang_out' || !isWeekendDay}
                    >
                      {loadingKey === 'siang_out' ? '...' : 'ABSEN PULANG'}
                    </button>
                  ) : (
                      <button className={styles.absenBtnDone} style={{ width: '100%' }} disabled>✓ Selesai</button>
                  )}
                </div>
              </div>
            </div>

            {/* GPS Info */}
            {gps && !inRange && (
              <p className={styles.gpsWarn}>
                📍 Jarak: {locationData?.dist}m dari sekolah — Maks. {MAX_DIST}m
              </p>
            )}
            {!gps && !gpsLoading && (
              <p className={`${styles.gpsWarn} ${styles.gpsWarnAmber}`}>
                ⚠ Lokasi belum terdeteksi — tap ikon 📍 di pojok kanan atas
              </p>
            )}

            {/* Rekap Kehadiran */}
            {rekapList.length > 0 && (
              <>
                <p className={styles.sectionTitle}>Rekap Kehadiran Hari Ini</p>
                <div className={styles.rekapCard}>
                  <div className={styles.rekapHeader}>
                    <h2 className={styles.rekapTitle}>Daftar Hadir</h2>
                    <p className={styles.rekapMeta}>{rekapList.length} guru sudah absen</p>
                  </div>
                  {rekapList.map((r, i) => (
                    <div key={r.key}>
                      <div className={styles.rekapRow}>
                        <div className={styles.rekapAvatar}>{initials(r.nama || '?')}</div>
                        <span className={styles.rekapName}>{r.nama || '–'}</span>
                        <span className={`${styles.rekapSesiTag} ${r.sesi === 'pagi' ? styles.rekapSesiPagi : styles.rekapSesiSiang}`}>
                          {r.sesi === 'pagi' ? '☀ Sesi 1' : '🌤 Sesi 2'}
                        </span>
                        <span className={styles.rekapTime}>{r.in}</span>
                      </div>
                      {i < rekapList.length - 1 && <div className={styles.rowDivider} />}
                    </div>
                  ))}
                </div>
              </>
            )}
          </>
        )}

        {/* Laporan Tab Content */}
        {activeTab === 'laporan' && (
          <div className={styles.laporanContainer}>
            <div className={styles.laporanHeader}>
              <div className={styles.laporanHeaderLeft}>
                <div className={`${styles.laporanIndicator} ${activeSesi === 'pagi' ? styles.laporanIndicatorPagi : styles.laporanIndicatorSiang}`}></div>
                <span className={styles.laporanLabel}>
                  📂 Laporan Aktif: {activeSesi === 'pagi' ? 'Sesi 1 (Pagi)' : 'Sesi 2 (Siang)'}
                </span>
              </div>
              {/* Tombol reset checklist aktif */}
              <button
                onClick={async () => {
                  const ok = await confirm({
                    title: `Reset semua checklist ${activeSesi === 'pagi' ? 'Sesi 1' : 'Sesi 2'} hari ini?`,
                    description: 'Semua centangan akan dihapus dan dimulai dari awal.',
                    confirmLabel: 'Reset',
                    tone: 'danger',
                  });
                  if (!ok) return;
                  const fresh = getFreshAreas();
                  if (activeSesi === 'pagi') {
                    setAreasPagi(fresh);
                    await set(ref(null, `piketData/weekend/${todayISO}/areas_pagi`), fresh);
                  } else {
                    setAreasSiang(fresh);
                    await set(ref(null, `piketData/weekend/${todayISO}/areas_siang`), fresh);
                  }
                  toast({ title: '🧹 Checklist Direset', description: `Checklist ${activeSesi === 'pagi' ? 'Sesi 1' : 'Sesi 2'} sudah bersih.`, variant: 'success' });
                }}
                className={styles.resetBtn}
              >
                🔄 Reset
              </button>
            </div>
            <MonicaPiket 
              piketTab={piketTab}
              setPiketTab={setPiketTab}
              areas={areas.filter(a => a.type !== 'kbm')}
              setAreas={updateAreasToCloud}
              violations={violations}
              setViolations={handleLogViolation}
              showVioForm={showVioForm}
              setShowVioForm={setShowVioForm}
              vioForm={vioForm}
              setVioForm={setVioForm}
              prayerState={prayerState}
              setPrayerState={updatePrayerToCloud}
              prayerTimes={null}
              prayerLoading={false}
              prayerLoc="Ponpes IC At Tauhid"
              toggleClean={toggleClean}
              handlePhoto={() => toast({ title: 'Dalam Pengembangan', description: 'Fitur upload foto segera hadir.', variant: 'default' })}
              photoLoading={null}
              fmt={fmt}
              masterSantri={masterSantri}
              totalSantri={masterSantri.length || 100}
              addAreaNote={addAreaNote}
              activeUserId={currentUser?.uid || null}
              masterGuru={masterGuru}
              guruHariIni={petugasHariIni}
              isAdmin={role === 'admin' || role === 'super_admin' || role === 'superadmin'} 
              vioTypes={vioTypes}
              setTab={() => setActiveTab('absen')}
              pedomanData={pedomanData}
              allowedTabs={['kebersihan', 'sholat']}
            />
          </div>
        )}

        {/* Rekap Tab Content */}
        {activeTab === 'rekap' && (
          <div className={styles.rekapContainer}>
            {/* Filter Bulan & Tahun */}
            <div className={styles.rekapFilterRow}>
              <div className={styles.rekapFilterIcon}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#3B6D11" strokeWidth="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
              </div>
              <select
                value={rekapMonth}
                onChange={e => setRekapMonth(Number(e.target.value))}
                className={styles.rekapMonthSelect}
              >
                {MONTH_NAMES.map((m, i) => <option key={i} value={i}>{m}</option>)}
              </select>
              <select
                value={rekapYear}
                onChange={e => setRekapYear(Number(e.target.value))}
                className={styles.rekapYearSelect}
              >
                {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
              </select>

              <button
                onClick={exportRekapToCSV}
                disabled={Object.keys(rekapBulanan).length === 0}
                className={styles.exportBtn}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>
                CSV
              </button>
              <button
                onClick={exportRekapToPDF}
                disabled={Object.keys(rekapBulanan).length === 0}
                className={`${styles.exportBtn} ${styles.exportBtnPdf}`}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><polyline points="10 9 9 9 8 9"/></svg>
                PDF
              </button>
            </div>

            {/* Summary Card */}
            {(() => {
              const allRecs = Object.values(rekapBulanan).flatMap(recs => 
                Object.entries(recs).filter(([k]) => !k.startsWith('_')).map(([, v]) => v)
              );
              const uniqueNames = new Set<string>(allRecs.map((r: any) => r?.nama).filter(Boolean));
              const totalSesi = allRecs.length;
              const totalHariAktif = Object.keys(rekapBulanan).length;
              
              // Calculate average score
              const allScores = Object.values(rekapBulanan).flatMap(rec => {
                const scores = [];
                if ((rec as any)._scorePagi !== null) scores.push((rec as any)._scorePagi);
                if ((rec as any)._scoreSiang !== null) scores.push((rec as any)._scoreSiang);
                return scores;
              });
              const avgScore = allScores.length > 0 
                ? Math.round(allScores.reduce((a, b) => a + b, 0) / allScores.length) 
                : 0;
              
              return (
                <div className={styles.summaryGrid}>
                  <div className={styles.summaryCard}>
                    <div className={styles.summaryValue} style={{ color: '#3B6D11' }}>{totalHariAktif}</div>
                    <div className={styles.summaryLabel}>Hari Aktif</div>
                  </div>
                  <div className={styles.summaryCard}>
                    <div className={styles.summaryValue} style={{ color: '#534AB7' }}>{totalSesi}</div>
                    <div className={styles.summaryLabel}>Total Sesi</div>
                  </div>
                  <div className={styles.summaryCard}>
                    <div className={styles.summaryValue} style={{ color: '#92630A' }}>{uniqueNames.size}</div>
                    <div className={styles.summaryLabel}>Total Petugas</div>
                  </div>
                </div>
              );
            })()}

            {/* Per-Tanggal Rekap */}
            {loadingRekap ? (
              <div className={styles.emptyState}><div className={styles.spinner} /><p>Memuat rekap...</p></div>
            ) : Object.keys(rekapBulanan).length === 0 ? (
              <div className={styles.emptyState}>
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#B4B2A9" strokeWidth="1.4"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/></svg>
                <p>Tidak ada data absensi weekend di bulan ini.</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                {(() => {
                  let lastPekan = -1;
                  return Object.entries(rekapBulanan)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([dateKey, records]) => {
                      const d2 = new Date(dateKey);
                      const currentPekan = getPekanBerjalan(d2);
                      const showPekanHeader = currentPekan !== lastPekan;
                      lastPekan = currentPekan;

                      const hariNama = ['Ahad', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'][d2.getDay()];
                      const tglLabel = d2.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });
                      const scorePagi  = (records as any)._scorePagi  ?? null;
                      const scoreSiang = (records as any)._scoreSiang ?? null;
                      
                      const recs = Object.entries(records)
                        .filter(([k]) => !k.startsWith('_'))
                        .map(([, v]) => v) as any[];
                      const sesi1 = recs.filter(r => r.sesi === 'pagi');
                      const sesi2 = recs.filter(r => r.sesi === 'siang');

                      return (
                        <React.Fragment key={dateKey}>
                          {showPekanHeader && (
                            <div className={styles.pekanHeader}>
                              <span className={styles.pekanLabel}>Minggu ke-{currentPekan}</span>
                            </div>
                          )}
                          <div className={styles.dateCard}>
                            {/* Header tanggal */}
                            <div className={styles.dateCardHeader}>
                              <div className={styles.dateCardHeaderRow}>
                                <div className={styles.dateCardTitle}>{hariNama}, {tglLabel}</div>
                                <div className={styles.dateCardBadge}>{recs.length} Petugas</div>
                              </div>
                              {/* Skor Checklist */}
                              {(scorePagi !== null || scoreSiang !== null) && (
                                <div className={styles.scoreRow}>
                                  {scorePagi !== null && (
                                    <button 
                                      onClick={() => setSelectedDetailDate({ date: dateKey, data: records, sesi: 'pagi' })}
                                      className={styles.scoreBtn}
                                    >
                                      <span className={styles.scoreBtnLabel}>☀ Sesi 1</span>
                                      <span className={styles.scoreBtnValue}>{scorePagi}%</span>
                                    </button>
                                  )}
                                  {scoreSiang !== null && (
                                    <button 
                                      onClick={() => setSelectedDetailDate({ date: dateKey, data: records, sesi: 'siang' })}
                                      className={styles.scoreBtn}
                                    >
                                      <span className={styles.scoreBtnLabel}>🌤 Sesi 2</span>
                                      <span className={styles.scoreBtnValue}>{scoreSiang}%</span>
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                        {/* Sesi 1 */}
                        {sesi1.length > 0 && (
                          <div className={`${styles.sesiSection}`}>
                            <div className={`${styles.sesiTitle} ${styles.sesiTitlePagi}`}>☀ Sesi 1 (08.00-12.00)</div>
                            {/* Column Headers */}
                            <div className={styles.tableHeader}>
                              <div className={styles.tableHeaderCell}>Nama</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Masuk</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Keluar</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Status</div>
                            </div>
                            {sesi1.map((r, i) => {
                              const statusLabel = r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum');
                              const statusClass = r.out ? styles.statusBadgeSelesai : (r.in ? styles.statusBadgeBertugas : styles.statusBadgeBelum);
                              return (
                                <div key={i} className={styles.tableRow}>
                                  <div className={styles.tableRowName}>
                                    <div className={`${styles.tableAvatar} ${styles.tableAvatarPagi}`}>
                                      {initials(r.nama || '?')}
                                    </div>
                                    <span className={styles.tableName}>{r.nama || '–'}</span>
                                  </div>
                                  <div className={`${styles.tableTime} ${styles.tableTimeIn}`}>{r.in || '–'}</div>
                                  <div className={`${styles.tableTime} ${r.out ? styles.tableTimeOut : styles.tableTimeEmpty}`}>{r.out || '–'}</div>
                                  <div className={styles.tableStatus}>
                                    <span className={`${styles.statusBadge} ${statusClass}`}>{statusLabel}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Sesi 2 */}
                        {sesi2.length > 0 && (
                          <div className={styles.sesiSection}>
                            <div className={`${styles.sesiTitle} ${styles.sesiTitleSiang}`}>🌤 Sesi 2 (13.00-17.00)</div>
                            {/* Column Headers */}
                            <div className={styles.tableHeader}>
                              <div className={styles.tableHeaderCell}>Nama</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Masuk</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Keluar</div>
                              <div className={`${styles.tableHeaderCell} ${styles.tableHeaderCellCenter}`}>Status</div>
                            </div>
                            {sesi2.map((r, i) => {
                              const statusLabel = r.out ? 'Selesai' : (r.in ? 'Bertugas' : 'Belum');
                              const statusClass = r.out ? styles.statusBadgeSelesai : (r.in ? styles.statusBadgeBertugas : styles.statusBadgeBelum);
                              return (
                                <div key={i} className={styles.tableRow}>
                                  <div className={styles.tableRowName}>
                                    <div className={`${styles.tableAvatar} ${styles.tableAvatarSiang}`}>
                                      {initials(r.nama || '?')}
                                    </div>
                                    <span className={styles.tableName}>{r.nama || '–'}</span>
                                  </div>
                                  <div className={`${styles.tableTime} ${styles.tableTimeIn}`}>{r.in || '–'}</div>
                                  <div className={`${styles.tableTime} ${r.out ? styles.tableTimeOut : styles.tableTimeEmpty}`}>{r.out || '–'}</div>
                                  <div className={styles.tableStatus}>
                                    <span className={`${styles.statusBadge} ${statusClass}`}>{statusLabel}</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                        </div>
                      </React.Fragment>
                    );
                  })
                })()}
              </div>
            )}
          </div>
        )}
      {/* Checklist Detail Modal */}
      {selectedDetailDate && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={`${styles.modalHeader} ${selectedDetailDate.sesi === 'pagi' ? styles.modalHeaderPagi : styles.modalHeaderSiang}`}>
              <div>
                <h3 className={styles.modalTitle}>Rincian Checklist {selectedDetailDate.sesi === 'pagi' ? 'Sesi 1' : 'Sesi 2'}</h3>
                <p className={styles.modalSubtitle}>{new Date(selectedDetailDate.date).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
              <button onClick={() => setSelectedDetailDate(null)} className={styles.modalCloseBtn}>✕</button>
            </div>
            
            <div className={styles.modalBody}>
              {(() => {
                const dateKey = selectedDetailDate.date;
                const sesi = selectedDetailDate.sesi;
                const record = selectedDetailDate.data;
                const areas = sesi === 'pagi' ? record.areas_pagi : record.areas_siang;
                
                if (!areas || areas.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '40px 0' }}>
                      <p style={{ color: '#94a3b8', fontSize: 13 }}>Belum ada data checklist untuk sesi ini.</p>
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                    <div style={{ textAlign: 'center', paddingBottom: 15, borderBottom: '1px solid #f1f5f9' }}>
                      <div style={{ fontSize: 44, fontWeight: 900, color: selectedDetailDate.sesi === 'pagi' ? '#92630A' : '#3B6D11' }}>
                        {record[sesi === 'pagi' ? '_scorePagi' : '_scoreSiang']}%
                      </div>
                      <p style={{ fontSize: 10, fontWeight: 800, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.1em', margin: 0 }}>Skor Kepatuhan Kebersihan</p>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                      {areas.map((area: any, idx: number) => (
                        <div key={idx} style={{ background: '#f8fafc', borderRadius: 16, padding: 16, border: '1px solid #f1f5f9' }}>
                          <h4 style={{ fontSize: 13, fontWeight: 900, color: '#1e293b', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 8 }}>
                             <span style={{ width: 6, height: 6, borderRadius: '50%', background: selectedDetailDate.sesi === 'pagi' ? '#92630A' : '#3B6D11' }} />
                             {area.name}
                          </h4>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            {area.items.map((item: string, i: number) => {
                              const res = (area.results || {})[item];
                              const statusColor = res === 'yes' ? '#059669' : (res === 'partial' ? '#d97706' : '#dc2626');
                              const statusBg = res === 'yes' ? '#ecfeff' : (res === 'partial' ? '#fffbeb' : '#fef2f2');
                              return (
                                <div key={i} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: 'white', padding: '8px 12px', borderRadius: 10, border: '1px solid #f1f5f9' }}>
                                  <span style={{ fontSize: 12, fontWeight: 700, color: '#475569' }}>{item}</span>
                                  <span style={{ 
                                    fontSize: 9, 
                                    fontWeight: 900, 
                                    textTransform: 'uppercase', 
                                    background: statusBg, 
                                    color: statusColor,
                                    padding: '3px 8px',
                                    borderRadius: 8,
                                    minWidth: 50,
                                    textAlign: 'center'
                                  }}>
                                    {res === 'yes' ? 'OK' : (res === 'partial' ? '½ OK' : 'NO')}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                          {area.notes && (
                            <div style={{ marginTop: 10, padding: 10, background: 'white', borderRadius: 10, border: '1px dashed #e2e8f0' }}>
                              <p style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', margin: 0 }}>"{area.notes}"</p>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>

                    <Button 
                      onClick={() => setSelectedDetailDate(null)}
                      style={{ marginTop: 10, borderRadius: 16, height: 48, fontWeight: 900, textTransform: 'uppercase', letterSpacing: '0.1em' }}
                    >
                      Tutup Laporan
                    </Button>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}
      </div>
    </div>
  );
}
