import React, { useState, useEffect, useMemo } from 'react';
import { 
  Zap, 
  Settings2, 
  Calendar, 
  ChevronRight, 
  Lock, 
  Unlock, 
  RefreshCw,
  Search,
  FileText,
  Trash2,
  Database,
  Check,
  Clock,
  CheckCircle2,
  Pencil,
  X,
  ChevronUp,
  ChevronDown
} from 'lucide-react';
import { 
  G, 
  GL, 
  BG, 
  BORDER, 
  TEXT, 
  MUTED, 
  OK, 
  DANGER, 
  cardStyle, 
  btnStyle, 
  inpStyle, 
  lblStyle, 
  SHADOW 
} from '@/utils/monicaShared';
import { AdminDataService } from '@/services/adminDataService';
// settings/manualExclusions, roster/{id}/order & jadwal/{id} dipindah ke
// Cloudflare D1 (app_documents) lewat pengganti RTDB (rtdbShim) — tanpa
// instance rtdb asli; ref(path) saja sudah cukup untuk shim.
import { ref, update, remove } from '@/services/d1/rtdbShim';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import * as XLSX from 'xlsx';

interface ScheduleBuilderProps {
  masterGuru: any[];
  jadwal: any[];
  onRefresh: () => void;
}

const MONTH_NAMES = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni", 
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

const HARI_LIST = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Ahad"];

export default function ScheduleBuilder({ masterGuru, jadwal, onRefresh }: ScheduleBuilderProps) {
  const { toast } = useToast();
  const confirm = useConfirm();

  const [loading, setLoading] = useState(false);
  const [buildMonth, setBuildMonth] = useState(new Date().getMonth());
  const [buildRounds, setBuildRounds] = useState(1);
  const [buildRoundsInput, setBuildRoundsInput] = useState<string>("1");
  const [startPekan, setStartPekan] = useState(1);
  const [buildDayMode, setBuildDayMode] = useState<"all" | "weekday" | "weekend">("all");
  const [fillMode, setFillMode] = useState<"wrap" | "once">("wrap");
  const [startGuruId, setStartGuruId] = useState<string>("");
  const [weekendCursorStart, setWeekendCursorStart] = useState(0);
  const [weekendLastGuruName, setWeekendLastGuruName] = useState("");
  const [lockedMonths, setLockedMonths] = useState<string[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [resultSearchQuery, setResultSearchQuery] = useState("");
  const [resultMonthFilter, setResultMonthFilter] = useState("ALL");
  
  const thisMonthName = MONTH_NAMES[new Date().getMonth()];

  // Load Settings
  useEffect(() => {
    const loadSettings = async () => {
      const settings = await AdminDataService.getGlobalSettings();
      setWeekendCursorStart(Number(settings.weekendCursor || 0));
      setWeekendLastGuruName(String(settings.weekendLastGuruName || ""));
      setLockedMonths(Array.isArray(settings.lockedScheduleMonths) ? settings.lockedScheduleMonths : []);
      setManualExclusions(Array.isArray(settings.manualExclusions) ? settings.manualExclusions : []);
    };
    loadSettings();
  }, []);

  const [draggedIdx, setDraggedIdx] = useState<number | null>(null);

  const getMasterGuruInDbOrder = () => {
    return [...masterGuru]
      .sort((a, b) => {
        const oa = a?.order !== undefined ? Number(a.order) : 999999;
        const ob = b?.order !== undefined ? Number(b.order) : 999999;
        return (oa - ob) || String(a?.nama).localeCompare(String(b?.nama));
      })
      .filter(g => (g.nama || "").trim().length > 0);
  };

  const [manualExclusions, setManualExclusions] = useState<string[]>([]);
  const [editingItem, setEditingItem] = useState<any>(null);
  
  const toggleExclusion = async (gid: string) => {
    const next = manualExclusions.includes(gid) 
      ? manualExclusions.filter(id => id !== gid) 
      : [...manualExclusions, gid];
    
    setManualExclusions(next);
    // Root ref kosong: kunci multi-path 'settings/manualExclusions' dipetakan shim
    // ke dokumen app_documents(settings, 'manualExclusions') — sama seperti sebelumnya.
    await update(ref(''), { "settings/manualExclusions": next });
  };
  const [includeAkhwatWeekend, setIncludeAkhwatWeekend] = useState(false);

  const getWeekendEligibleGuru = (list?: any[]) => {
    const raw = list || getMasterGuruInDbOrder();
    if (includeAkhwatWeekend) return raw;
    return raw.filter(g => {
      if (manualExclusions.includes(String(g.id))) return false;
      const jk = String(g.jenisKelamin || g.gender || "").toLowerCase();
      if (jk.includes("perempuan") || jk.includes("akhwat") || jk.startsWith("p")) return false;
      if (jk.includes("ikhwan") || jk.includes("laki") || jk.startsWith("l")) return true;
      const n = (g.nama || "").toLowerCase();
      const akhwatBlacklist = [
        "ipika", "naysya", "naysha", "sofura", "nada", "desi", "ratnapury", 
        "aulia", "aprilia", "nurul khairina", "kirana", "sari", "fitri", "admin"
      ];
      if (akhwatBlacklist.some(k => n.includes(k))) return false;
      const keywords = ["ustadzah", "ustadzh", "ustazah", "ustz", "iik", "buk", "umm", "siti", "nur", "fatimah", "aisyah", "maryam"];
      const isKeyword = keywords.some(k => n.includes(k));
      const suffixMatch = n.endsWith("ah") || n.endsWith("at") || n.endsWith("ia");
      const maleExceptions = [
        "hidayat", "rahmat", "mamat", "slamet", "abdullah", "sholeh", "setia", "surya", "arya", "satya"
      ];
      const isMaleException = maleExceptions.some(m => n.includes(m));
      if (isMaleException) return true;
      if (isKeyword) return false;
      if (suffixMatch) return false;
      return true;
    });
  };

  const [showIkhwanOnly, setShowIkhwanOnly] = useState(false);
  
  const getVisibleStaff = () => {
    let list = getMasterGuruInDbOrder();
    if (showIkhwanOnly || buildDayMode === 'weekend') {
      return getWeekendEligibleGuru(list);
    }
    return list;
  };

  const suggestedNextGuru = useMemo(() => {
    const ikhwanOnly = getWeekendEligibleGuru();
    if (!jadwal?.length || !ikhwanOnly.length) return null;
    const weekendJadwal = (jadwal || []).filter(j => 
      (j.hari?.includes("Sabtu") || j.hari?.includes("Ahad") || 
       (j.hari_raw||"").includes("Sabtu") || (j.hari_raw||"").includes("Ahad"))
    );
    if (!weekendJadwal.length) return null;
    const dayOrder = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
    const sorted = [...weekendJadwal].sort((a, b) => {
      const ma = MONTH_NAMES.indexOf(String(a.bulan || "").trim());
      const mb = MONTH_NAMES.indexOf(String(b.bulan || "").trim());
      if (ma !== mb) return ma - mb;
      const getP = (v: any) => Number(String(v.pekan).match(/(\d+)/)?.[1] || 0);
      const pa = getP(a); const pb = getP(b);
      if (pa !== pb) return pa - pb;
      const da = dayOrder.indexOf(String(a.hari_raw || a.hari?.[0] || ""));
      const db = dayOrder.indexOf(String(b.hari_raw || b.hari?.[0] || ""));
      if (da !== db) return da - db;
      const sa = (a.sesi || "").includes("2") ? 2 : 1;
      const sb = (b.sesi || "").includes("2") ? 2 : 1;
      return sa - sb;
    });
    const lastEntry = sorted[sorted.length - 1];
    let lastIdx = ikhwanOnly.findIndex(g => String(g.id) === String(lastEntry.guruId));
    if (lastIdx === -1) {
      lastIdx = ikhwanOnly.findIndex(g => String(g.nama).toLowerCase() === String(lastEntry.nama).toLowerCase());
    }
    if (lastIdx === -1) return null;
    const nextIdx = (lastIdx + 1) % ikhwanOnly.length;
    const nextGuru = ikhwanOnly[nextIdx];
    if (!nextGuru || !nextGuru.nama) return null;
    return { guru: nextGuru, index: nextIdx };
  }, [jadwal, masterGuru]);

  const weekendPlanInsight = useMemo(() => {
    const ikhwanOnly = getWeekendEligibleGuru();
    if (!(buildDayMode === "all" || buildDayMode === "weekend") || !ikhwanOnly.length) {
      return { duplicateMonths: [] as string[], unscheduledNames: [] as string[], workloadSpread: { min: 0, max: 0 }, startGuruName: "-", endGuruName: "-", monthsNeeded: 0, effectiveCursor: 0 };
    }
    let effectiveCursor = weekendCursorStart;
    if (startGuruId === "SEQUENCE_START") {
      effectiveCursor = 0;
    } else if (startGuruId) {
      const foundIdx = ikhwanOnly.findIndex(g => String(g.id) === String(startGuruId));
      if (foundIdx >= 0) effectiveCursor = foundIdx;
      else {
        const startGuruNameMatch = masterGuru.find(g => g.id === startGuruId)?.nama;
        if (startGuruNameMatch) {
          const nameIdx = ikhwanOnly.findIndex(g => g.nama === startGuruNameMatch);
          if (nameIdx >= 0) effectiveCursor = nameIdx;
        }
      }
    } else if (suggestedNextGuru) {
      effectiveCursor = suggestedNextGuru.index;
    }
    const getSlotsForMonth = (mIdx: number, startW: number = 1) => {
      const y = new Date().getFullYear();
      let count = 0;
      for (let d = 1; d <= 31; d++) {
        const dt = new Date(y, mIdx, d);
        if (dt.getMonth() !== mIdx) break;
        if (dt.getDay() === 0 || dt.getDay() === 6) {
          const wNum = Math.ceil((d + (new Date(y, mIdx, 1).getDay() || 7) - 1) / 7);
          if (wNum >= startW) count += 2; // 2 sessions per day
        }
      }
      return count;
    };

    const totalNeeded = ikhwanOnly.length * buildRounds;
    let monthsNeeded = 0;
    let accumulatedSlots = 0;
    while (accumulatedSlots < totalNeeded && monthsNeeded < 12) {
      const currentM = (buildMonth + monthsNeeded) % 12;
      accumulatedSlots += getSlotsForMonth(currentM, monthsNeeded === 0 ? Number(startPekan || 1) : 1);
      monthsNeeded++;
    }
    const monthsToBuild: number[] = [];
    for (let i = 0; i < monthsNeeded; i++) {
      monthsToBuild.push((buildMonth + i) % 12);
    }
    const assigned = new Set<string>();
    const countByGuru: Record<string, number> = {};
    const duplicateMonths: string[] = [];
    let simCursor = effectiveCursor;
    monthsToBuild.forEach((mIdx, mSeq) => {
      const monthAssigned: string[] = [];
      const slotsThisMonth = getSlotsForMonth(mIdx, mSeq === 0 ? Number(startPekan || 1) : 1);
      for (let i = 0; i < slotsThisMonth; i++) {
        const currentPos = simCursor;
        const isExceeding = fillMode === "once" && (currentPos - effectiveCursor) >= ikhwanOnly.length;
        if (!isExceeding) {
            const guruIdx = currentPos % ikhwanOnly.length;
            const guru = ikhwanOnly[guruIdx];
            if (guru) {
                const gid = String(guru.id);
                assigned.add(gid);
                monthAssigned.push(gid);
                countByGuru[gid] = (countByGuru[gid] || 0) + 1;
            }
        }
        simCursor++;
      }
      const uniqInMonth = new Set(monthAssigned).size;
      if (uniqInMonth < monthAssigned.length) {
        duplicateMonths.push(`${MONTH_NAMES[mIdx]}: ${monthAssigned.length - uniqInMonth} dobel`);
      }
    });
    const unscheduledNames = ikhwanOnly.filter(g => !assigned.has(String(g.id))).map(g => g.nama);
    const counts = Object.values(countByGuru);
    const workloadSpread = {
      min: counts.length ? Math.min(...counts) : 0,
      max: counts.length ? Math.max(...counts) : 0
    };
    const totalSlots = accumulatedSlots;
    const startGuruName = ikhwanOnly[effectiveCursor % ikhwanOnly.length]?.nama || "-";
    const lastPos = (effectiveCursor + totalSlots - 1);
    const endGuruName = ikhwanOnly[(lastPos % ikhwanOnly.length + ikhwanOnly.length) % ikhwanOnly.length]?.nama || "-";
    const getDLabel = (mOffset: number, pNum: number, dIdx: number) => {
      const targetMIdx = (buildMonth + mOffset) % 12;
      const mName = MONTH_NAMES[targetMIdx].toLowerCase();
      const dName = ["Sabtu", "Ahad"][dIdx];
      const monMap: Record<string, number> = { januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5, juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11 };
      const dMap: Record<string, number> = { ahad: 0, minggu: 0, sabtu: 6 };
      const y = new Date().getFullYear();
      const first = new Date(y, monMap[mName], 1);
      const offset = (dMap[dName.toLowerCase()] - first.getDay() + 7) % 7;
      const dayOfMonth = 1 + offset + (pNum - 1) * 7;
      const res = new Date(y, monMap[mName], dayOfMonth);
      if (res.getMonth() !== monMap[mName]) return "-";
      return res.toLocaleDateString("id-ID", { day: "2-digit", month: "short" });
    };
    const startDateLabel = getDLabel(0, startPekan, 0);
    const endDateLabel = getDLabel(monthsNeeded - 1, 4, 1);
    return { 
      duplicateMonths, unscheduledNames, workloadSpread, startGuruName, endGuruName, 
      monthsNeeded, effectiveCursor, startDateLabel, endDateLabel 
    };
  }, [buildDayMode, buildMonth, buildRounds, masterGuru, startPekan, weekendCursorStart, startGuruId, suggestedNextGuru, fillMode, includeAkhwatWeekend]);

  const handleSyncDatabaseOrder = async () => {
    const confirmed = await confirm({
      title: 'Sinkronkan urutan rotasi?',
      description: 'Urutan rotasi akan disesuaikan dengan Roster Guru di Data Kepegawaian saat ini.',
      confirmLabel: 'Sinkronkan',
      tone: 'danger',
    });
    if (!confirmed) return;
    setLoading(true);
    try {
      const updates: any = {};
      const items = getMasterGuruInDbOrder();
      items.forEach((g, i) => {
        updates[`roster/${g.id}/order`] = i + 1;
      });
      if (Object.keys(updates).length > 0) {
        // Kunci multi-path 'roster/{id}/order' -> dokumen app_documents(roster, ...)
        await update(ref(''), updates);
        toast({ title: `Sinkron Database Berhasil (${items.length} guru)`, variant: 'success' });
        onRefresh();
      }
    } catch (e) {
      toast({ title: 'Gagal Sinkron.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSaveOrder = async (newList: any[]) => {
    try {
      setLoading(true);
      const updates: any = {};
      newList.forEach((g, i) => {
        updates[`roster/${g.id}/order`] = i + 1;
      });
      await AdminDataService.bulkUpdateJadwal(updates);
      toast({ title: 'Urutan berhasil disimpan.', variant: 'success' });
    } catch (e) {
      toast({ title: 'Gagal menyimpan urutan.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedIdx(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === index) return;
    const items = getMasterGuruInDbOrder();
    const draggedItem = items[draggedIdx];
    items.splice(draggedIdx, 1);
    items.splice(index, 0, draggedItem);
  };

  const handleDrop = async (e: React.DragEvent, targetIdx: number) => {
    e.preventDefault();
    if (draggedIdx === null || draggedIdx === targetIdx) return;
    const items = getMasterGuruInDbOrder();
    const draggedItem = items[draggedIdx];
    items.splice(draggedIdx, 1);
    items.splice(targetIdx, 0, draggedItem);
    setDraggedIdx(null);
    await handleSaveOrder(items);
  };

  const handleGenerateMonthly = async () => {
    if (!masterGuru?.length) {
      toast({ title: 'Peringatan: Database Guru kosong!', variant: 'warning' });
      return;
    }
    setLoading(true);
    try {
      const monthsToBuild = [];
      for (let i = 0; i < weekendPlanInsight.monthsNeeded; i++) {
        monthsToBuild.push((buildMonth + i) % 12);
      }
      let effectiveLockedMonths = [...lockedMonths];
      const lockedInRange = monthsToBuild
        .map(m => MONTH_NAMES[m])
        .filter(mName => effectiveLockedMonths.includes(mName));
      if (lockedInRange.length > 0) {
        const unlock = await confirm({
          title: 'Buka lock bulan otomatis?',
          description: `Bulan berikut sedang terkunci: ${lockedInRange.join(", ")}. Buka lock otomatis lalu lanjut generate?`,
          confirmLabel: 'Buka Lock & Lanjut',
        });
        if (!unlock) { setLoading(false); return; }
        effectiveLockedMonths = effectiveLockedMonths.filter(m => !lockedInRange.includes(m));
        await AdminDataService.updateGlobalSettings({ lockedScheduleMonths: effectiveLockedMonths });
        setLockedMonths(effectiveLockedMonths);
      }
      const showWeekday = buildDayMode === "all" || buildDayMode === "weekday";
      const showWeekend = buildDayMode === "all" || buildDayMode === "weekend";
      const masterGuruOrdered = getMasterGuruInDbOrder();
      const ikhwanOnly = getWeekendEligibleGuru(masterGuruOrdered);
      let weekendCursor = weekendPlanInsight.effectiveCursor;
      let weekendSlotsAdvanced = 0;
      const updates: any = {};
      for (let mSeq = 0; mSeq < monthsToBuild.length; mSeq++) {
        const mIdx = monthsToBuild[mSeq];
        const buildMName = MONTH_NAMES[mIdx];
        const oldOnes = (jadwal || []).filter(j => {
          const b = String(j?.bulan || "").toLowerCase().trim();
          return b === buildMName.toLowerCase();
        });
        const isWeekendEntry = (j: any) => {
          const d = String(j?.hari_raw || j?.hari?.[0] || "");
          return d === "Sabtu" || d === "Ahad";
        };
        const getPekanNum = (j: any) => Number(String(j?.pekan || "").match(/(\d+)/)?.[1] || 0);
        const slotLocation: Record<string, string> = {};
        if (showWeekend) {
          oldOnes.filter(isWeekendEntry).forEach(o => {
            const pn = getPekanNum(o);
            if (!pn) return;
            const day = String(o?.hari_raw || o?.hari?.[0] || "");
            const sesi = String(o?.sesi || "").includes("2") ? "Sesi 2" : "Sesi 1";
            const loc = String(o?.jabatan || "").trim();
            if (loc && loc !== "Petugas Piket") {
              slotLocation[`${pn}-${day}-${sesi}`] = loc;
            }
          });
        }
        for (const o of oldOnes) {
          const wk = isWeekendEntry(o);
          if (wk) {
            if (!showWeekend) continue;
            if (mSeq === 0) {
              const pn = getPekanNum(o);
              if (pn > 0 && pn < startPekan) continue;
            }
          } else {
            if (!showWeekday) continue;
          }
          updates[`jadwal/${o.id}`] = null;
        }
        if (showWeekday) {
          for (let idx = 0; idx < masterGuruOrdered.length; idx++) {
             const g = masterGuruOrdered[idx];
             const dayIdx = idx % 5;
             const targetDay = ["Senin","Selasa","Rabu","Kamis","Jumat"][dayIdx];
             const id = `H-${mIdx}-${g.id}`;
             updates[`jadwal/${id}`] = {
                id, 
                guruId: String(g.id), 
                nama: g.nama, 
                jabatan: g.jabatan, 
                sesi: "Full Day", 
                pekan: "Tiap Pekan", 
                hari: [targetDay], 
                hari_raw: targetDay, 
                bulan: buildMName, 
                aktif: true
             };
          }
        }
        if (showWeekend && ikhwanOnly.length > 0) {
          const getMonthSlots = () => {
            const y = new Date().getFullYear();
            const slots: any[] = [];
            for (let d = 1; d <= 31; d++) {
              const dt = new Date(y, mIdx, d);
              if (dt.getMonth() !== mIdx) break;
              const dayName = ["Ahad", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"][dt.getDay()];
              if (dayName === "Sabtu" || dayName === "Ahad") {
                const wNum = Math.ceil((d + (new Date(y, mIdx, 1).getDay() || 7) - 1) / 7);
                if (mSeq === 0 && wNum < startPekan) continue;
                slots.push({ weekNum: wNum, day: dayName, sessions: ["Sesi 1", "Sesi 2"] });
              }
            }
            return slots;
          };

          const monthPick = [];
          const slotsThisMonth = getMonthSlots();
          const totalSlotsCount = slotsThisMonth.length * 2;

          for (let i = 0; i < totalSlotsCount; i++) {
            const currentPos = weekendCursor;
            const isExceeding = fillMode === "once" && (currentPos - weekendPlanInsight.effectiveCursor) >= ikhwanOnly.length;
            monthPick.push(isExceeding ? { id: "TBD", nama: "BELUM ADA PETUGAS", jabatan: "TBD" } : ikhwanOnly[currentPos % ikhwanOnly.length]);
            weekendCursor++;
          }

          let sIdx = 0;
          slotsThisMonth.forEach(slot => {
            slot.sessions.forEach(sesi => {
              const guru = monthPick[sIdx++];
              const preservedJabatan = slotLocation[`${slot.weekNum}-${slot.day}-${sesi}`];
              const jabatan = preservedJabatan || String(guru.jabatan || "Petugas Piket");
              const id = `W-${mIdx}-${slot.weekNum}-${slot.day}-${sesi === "Sesi 2" ? 2 : 1}`;
              
              updates[`jadwal/${id}`] = {
                id,
                guruId: String(guru.id),
                nama: guru.nama,
                jabatan,
                sesi,
                pekan: `Pekan ${slot.weekNum}`,
                hari: [slot.day],
                hari_raw: slot.day,
                bulan: buildMName,
                aktif: true
              };
            });
          });
          weekendSlotsAdvanced += totalSlotsCount;
        }
      }
      await AdminDataService.bulkUpdateJadwal(updates);
      if (showWeekend && ikhwanOnly.length > 0) {
        const nextCursor = weekendPlanInsight.effectiveCursor + weekendSlotsAdvanced;
        const endIdx = ((nextCursor - 1) % ikhwanOnly.length + ikhwanOnly.length) % ikhwanOnly.length;
        await AdminDataService.updateGlobalSettings({
          weekendCursor: nextCursor,
          weekendLastGuruName: ikhwanOnly[endIdx]?.nama || ""
        });
        setWeekendCursorStart(nextCursor);
        setWeekendLastGuruName(ikhwanOnly[endIdx]?.nama || "");
      }
      toast({ title: 'BERHASIL: Jadwal berhasil diterbitkan.', variant: 'success' });
      onRefresh();
    } catch (e) {
      console.error(e);
      toast({ title: 'Gagal generate jadwal.', variant: 'destructive' });
    } finally { setLoading(false); }
  };

  const handleBulkUpdatePekan = async (pekan: string) => {
    if (!selectedIds.length) return;
    setLoading(true);
    try {
      const updates: any = {};
      selectedIds.forEach(id => {
        updates[`jadwal/${id}/pekan`] = pekan;
      });
      await AdminDataService.bulkUpdateJadwal(updates);
      setSelectedIds([]);
      toast({ title: `BERHASIL: ${selectedIds.length} data diatur ke ${pekan}`, variant: 'success' });
      onRefresh();
    } catch (e) { toast({ title: 'Gagal update massal.', variant: 'destructive' }); }
    finally { setLoading(false); }
  };

  const handleSwapJadwal = async () => {
    if (selectedIds.length !== 2) return;
    const [id1, id2] = selectedIds;
    await performSwap(id1, id2);
    setSelectedIds([]);
  };

  const performSwap = async (id1: any, id2: any) => {
    const g1 = (jadwal || []).find(x => x.id === id1);
    const g2 = (jadwal || []).find(x => x.id === id2);
    if (!g1 || !g2) return;

    setLoading(true);
    try {
      const g1Personnel = { nama: g1.nama, jabatan: g1.jabatan || "", guruId: g1.guruId || "", jenisKelamin: g1.jenisKelamin || "" };
      const g2Personnel = { nama: g2.nama, jabatan: g2.jabatan || "", guruId: g2.guruId || "", jenisKelamin: g2.jenisKelamin || "" };

      // Swap personnel info while keeping the SAME slot-specific metadata (Pekan/Sesi/Hari) for that ID
      const updates: any = {};
      updates[`jadwal/${id1}/nama`] = g2Personnel.nama;
      updates[`jadwal/${id1}/jabatan`] = g2Personnel.jabatan;
      updates[`jadwal/${id1}/guruId`] = g2Personnel.guruId;
      updates[`jadwal/${id1}/jenisKelamin`] = g2Personnel.jenisKelamin;

      updates[`jadwal/${id2}/nama`] = g1Personnel.nama;
      updates[`jadwal/${id2}/jabatan`] = g1Personnel.jabatan;
      updates[`jadwal/${id2}/guruId`] = g1Personnel.guruId;
      updates[`jadwal/${id2}/jenisKelamin`] = g1Personnel.jenisKelamin;

      await AdminDataService.bulkUpdateJadwal(updates);
      onRefresh();
    } catch (e) {
      console.error("Swap error:", e);
      toast({ title: 'Gagal menukar jadwal.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleMoveOrder = async (index: number, direction: 'up' | 'down') => {
    const sorted = [...dataList].sort((a,b) => {
      const ma = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(a.bulan).toLowerCase());
      const mb = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(b.bulan).toLowerCase());
      if (ma !== mb) return ma - mb;

      const pa = Number(String(a.pekan).match(/\d+/)?.[0] || 0);
      const pb = Number(String(b.pekan).match(/\d+/)?.[0] || 0);
      if (pa !== pb) return pa - pb;
      const days = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
      const da = days.indexOf(String(a.hari_raw || a.hari?.[0]));
      const db = days.indexOf(String(b.hari_raw || b.hari?.[0]));
      if (da !== db) return da - db;
      return (a.sesi || "").localeCompare(b.sesi || "");
    });

    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= sorted.length) return;

    const current = sorted[index];
    const target = sorted[targetIndex];
    if (current && target) {
      await performSwap(current.id, target.id);
    }
  };

  const handleJumpToRank = async (fromIdx: number, toRank: number) => {
    const sorted = [...dataList].sort((a,b) => {
      const ma = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(a.bulan).toLowerCase());
      const mb = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(b.bulan).toLowerCase());
      if (ma !== mb) return ma - mb;

      const pa = Number(String(a.pekan).match(/\d+/)?.[0] || 0);
      const pb = Number(String(b.pekan).match(/\d+/)?.[0] || 0);
      if (pa !== pb) return pa - pb;
      const days = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
      const da = days.indexOf(String(a.hari_raw || a.hari?.[0]));
      const db = days.indexOf(String(b.hari_raw || b.hari?.[0]));
      if (da !== db) return da - db;
      return (a.sesi || "").localeCompare(b.sesi || "");
    });

    const toIdx = toRank - 1;
    if (toIdx < 0 || toIdx >= sorted.length || toIdx === fromIdx) return;

    setLoading(true);
    try {
      // Create a list of personnel data (names/positions/ids) in their current order
      const personnel = sorted.map(s => ({
        nama: s.nama,
        jabatan: s.jabatan || "",
        guruId: s.guruId || "",
        jenisKelamin: s.jenisKelamin || ""
      }));

      // Move the item in the local array
      const itemToMove = personnel.splice(fromIdx, 1)[0];
      personnel.splice(toIdx, 0, itemToMove);

      // Map back to the permanent slot IDs
      const updates: any = {};
      sorted.forEach((slot, i) => {
        const p = personnel[i];
        // Ensure metadata stays correct for the slot
        updates[`jadwal/${slot.id}/nama`] = p.nama;
        updates[`jadwal/${slot.id}/jabatan`] = p.jabatan;
        updates[`jadwal/${slot.id}/guruId`] = p.guruId;
        updates[`jadwal/${slot.id}/jenisKelamin`] = p.jenisKelamin;
        
        // Re-sync metadata just in case it was corrupted
        if (slot.id.startsWith("W-")) {
            const parts = slot.id.split("-"); // W-Month-Week-Day-SesiNum
            if (parts.length >= 5) {
                const mName = MONTH_NAMES[Number(parts[1])];
                if (mName) updates[`jadwal/${slot.id}/bulan`] = mName;
                updates[`jadwal/${slot.id}/pekan`] = `Pekan ${parts[2]}`;
                updates[`jadwal/${slot.id}/hari`] = [parts[3]];
                updates[`jadwal/${slot.id}/hari_raw`] = parts[3];
                updates[`jadwal/${slot.id}/sesi`] = parts[4] === "2" ? "Sesi 2" : "Sesi 1";
            }
        }
      });

      await AdminDataService.bulkUpdateJadwal(updates);
      onRefresh();
    } catch (e) {
      console.error("Jump to Rank error:", e);
      toast({ title: 'Gagal memindahkan urutan.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirmed = await confirm({
      title: `Hapus ${selectedIds.length} data terpilih?`,
      description: 'Data jadwal terpilih akan dihapus permanen dan tidak bisa dikembalikan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    setLoading(true);
    try {
      const updates: any = {};
      selectedIds.forEach(id => { updates[`jadwal/${id}`] = null; });
      await AdminDataService.bulkUpdateJadwal(updates);
      setSelectedIds([]);
      onRefresh();
      toast({ title: `BERHASIL: ${selectedIds.length} data telah dihapus.`, variant: 'success' });
    } catch (e) { toast({ title: 'Gagal menghapus massal.', variant: 'destructive' }); }
    finally { setLoading(false); }
  };

  const handleClearAll = async () => {
     const confirmed = await confirm({
       title: 'Kosongkan seluruh Database Jadwal?',
       description: 'PERINGATAN! Seluruh data jadwal akan dihapus. Tindakan ini tidak bisa dibatalkan.',
       confirmLabel: 'Kosongkan',
       tone: 'danger',
     });
     if (!confirmed) return;
     setLoading(true);
     try {
        const updates: any = {};
        (jadwal || []).forEach(j => { updates[`jadwal/${j.id}`] = null; });
        await AdminDataService.bulkUpdateJadwal(updates);
        toast({ title: 'Database Jadwal telah dikosongkan.', variant: 'success' });
        onRefresh();
     } catch (e) { toast({ title: 'Gagal mengosongkan database jadwal.', variant: 'destructive' }); }
    finally { setLoading(false); }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem) return;
    setLoading(true);
    try {
      const monMap: Record<string, number> = {
        "Januari":0,"Februari":1,"Maret":2,"April":3,"Mei":4,"Juni":5,
        "Juli":6,"Agustus":7,"September":8,"Oktober":9,"November":10,"Desember":11
      };
      const mIdx = monMap[editingItem.bulan] ?? 3;
      const sesiNum = editingItem.sesi?.includes("2") ? 2 : 1;
      const pekanNum = Number(String(editingItem.pekan).match(/\d+/)?.[0] || 1);
      const newId = `W-${mIdx}-${pekanNum}-${editingItem.hari_raw}-${sesiNum}`;

      const payload: any = {
        id: newId,
        guruId: String(editingItem.guruId),
        nama: editingItem.nama,
        jabatan: editingItem.jabatan,
        bulan: editingItem.bulan,
        pekan: editingItem.pekan,
        sesi: editingItem.sesi,
        hari: [editingItem.hari_raw],
        hari_raw: editingItem.hari_raw,
        aktif: true
      };

      const updates: any = {};
      // If the ID changes, delete old entry and write new one
      // (D1: node lama dihapus lewat remove(), bukan nilainya ditimpa null)
      if (newId !== editingItem.id) {
        await remove(ref(`jadwal/${editingItem.id}`));
      }
      updates[`jadwal/${newId}`] = payload;

      await AdminDataService.bulkUpdateJadwal(updates);
      toast({ title: 'Perubahan berhasil disimpan.', variant: 'success' });
      setEditingItem(null);
      onRefresh();
    } catch (e) {
      toast({ title: 'Gagal menyimpan.', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const toggleSelect = (id: string) => {
    setSelectedIds(prev => prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]);
  };

  const toggleLockThisMonth = async () => {
    try {
      const isLocked = lockedMonths.includes(thisMonthName);
      const next = isLocked
        ? lockedMonths.filter(m => m !== thisMonthName)
        : [...lockedMonths, thisMonthName];
      await AdminDataService.updateGlobalSettings({ lockedScheduleMonths: next });
      setLockedMonths(next);
    } catch {
      toast({ title: 'Gagal mengubah status kunci.', variant: 'destructive' });
    }
  };

  const dataList = (jadwal || []).filter(j => {
    const bName = String(j.bulan || "").toLowerCase();
    const gName = String(j.nama || "").toLowerCase();
    
    // 1. Filter Rentang Bulan dari Generator (semua bulan yang relevan)
    const targetMonths = [];
    const monthsToShow = Math.max(1, weekendPlanInsight?.monthsNeeded || 1);
    for (let i = 0; i < monthsToShow; i++) {
        targetMonths.push(MONTH_NAMES[(buildMonth + i) % 12].toLowerCase());
    }
    const isInGenerationRange = targetMonths.includes(bName);
    if (!isInGenerationRange) return false;

    // 2. Filter Dropdown Bulan Spesifik (jika dipilih)
    if (resultMonthFilter !== "ALL" && bName !== resultMonthFilter.toLowerCase()) return false;

    // 3. Filter Pencarian Nama
    if (resultSearchQuery && !gName.includes(resultSearchQuery.toLowerCase())) return false;

    return true;
  });

  const uniqueMonthsInResult = Array.from(new Set((jadwal || []).filter(j => {
      const targetMonths = [];
      const steps = Math.max(1, weekendPlanInsight?.monthsNeeded || 1);
      for (let i = 0; i < steps; i++) targetMonths.push(MONTH_NAMES[(buildMonth + i) % 12].toLowerCase());
      return targetMonths.includes(String(j.bulan || "").toLowerCase());
  }).map(j => j.bulan)));

  return (
    <div style={{...cardStyle, padding: 0, background: 'transparent', border: 'none', boxShadow: 'none'}}>
      {/* BUILDER SECTION (MONICA STYLE) */}
      <div style={{...cardStyle, marginBottom: 20}}>
          <div style={{fontSize: 16, fontWeight: 900, marginBottom: 20, display: "flex", alignItems: "center", gap: 10}}>
             <Calendar size={18} color={G} /> Builder Bulanan (Monica v2)
          </div>

          <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14}}>
             <div>
                <label style={lblStyle}>Mulai Bulan</label>
                <select value={buildMonth} onChange={e => {setBuildMonth(Number(e.target.value)); setStartPekan(1);}} style={inpStyle}>
                   {MONTH_NAMES.map((m, i) => <option key={i} value={i}>{m}</option>)}
                </select>
             </div>
             <div>
                <label style={lblStyle}>Putaran (Rounds)</label>
                <input type="number" value={buildRounds} onChange={e => setBuildRounds(Number(e.target.value))} style={inpStyle} />
             </div>
          </div>

          <div style={{marginBottom: 14}}>
             <label style={lblStyle}>Mulai Diteruskan Dari Petugas:</label>
             <select value={startGuruId} onChange={e => setStartGuruId(e.target.value)} style={inpStyle}>
                <option value="">{suggestedNextGuru ? `✨ Otomatis: ${suggestedNextGuru.guru.nama}` : "-- Ikuti Urutan Database --"}</option>
                <optgroup label="Tentukan Manual:">
                  {getWeekendEligibleGuru().map(g => <option key={g.id} value={g.id}>{g.nama}</option>)}
                </optgroup>
             </select>
          </div>

          <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 14}}>
             <div>
                <label style={lblStyle}>Mode Hari</label>
                <select value={buildDayMode} onChange={e => setBuildDayMode(e.target.value as any)} style={inpStyle}>
                   <option value="all">Senin - Ahad</option>
                   <option value="weekday">Senin - Jumat</option>
                   <option value="weekend">Sabtu - Ahad</option>
                </select>
             </div>
             <div>
                <label style={lblStyle}>Mulai Pekan</label>
                <select value={startPekan} onChange={e => setStartPekan(Number(e.target.value))} style={inpStyle}>
                   <option value={1}>Pekan 1</option>
                   <option value={2}>Pekan 2</option>
                   <option value={3}>Pekan 3</option>
                   <option value={4}>Pekan 4</option>
                </select>
             </div>
          </div>

          {(buildDayMode==="all" || buildDayMode==="weekend") && (
             <div style={{marginBottom: 14}}>
                <label style={lblStyle}>Strategi Weekend</label>
                <select value={fillMode} onChange={e => setFillMode(e.target.value as any)} style={inpStyle}>
                   <option value="wrap">Rotasi Terus (Mengulang)</option>
                   <option value="once">Satu Kali (Pas 1 Putaran)</option>
                </select>
             </div>
          )}

           <div style={{marginBottom: 14, display: "flex", alignItems: "center", gap: 8, background: "#fff", padding: "10px 14px", borderRadius: 12, border: `1px solid ${BORDER}44`}}>
              <input 
                type="checkbox" 
                id="includeAkhwat" 
                checked={includeAkhwatWeekend} 
                onChange={e => setIncludeAkhwatWeekend(e.target.checked)} 
              />
              <label htmlFor="includeAkhwat" style={{fontSize: 11, fontWeight: 800, color: TEXT, cursor: "pointer"}}>Sertakan Akhwat (Semua Guru) di Weekend</label>
           </div>

          {weekendPlanInsight && (
             <div style={{background: G+"11", border: `1px solid ${G}33`, borderRadius: 16, padding: 14, marginBottom: 14, display: "flex", flexDirection: "column", gap: 10}}>
                <div style={{fontSize: 12, fontWeight: 900, color: G, display: "flex", alignItems: "center", gap: 8}}>
                  <RefreshCw size={14} className={loading?"animate-spin":""} /> ANALISIS ROTASI ({weekendPlanInsight.monthsNeeded} BULAN)
                </div>
                <div style={{display: "flex", gap: 10, fontSize: 10, color: MUTED, fontWeight: 700}}>
                  <span>📅 Estimasi: {weekendPlanInsight.startDateLabel} - {weekendPlanInsight.endDateLabel}</span>
                  <span style={{color: OK}}>✅ Terakhir: {weekendLastGuruName || "-"}</span>
                </div>
                <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10}}>
                   <div>
                      <div style={{fontSize: 9, color: MUTED, fontWeight: 800}}>MULAI DARI</div>
                      <div style={{fontSize: 11, fontWeight: 900, color: TEXT}}>{weekendPlanInsight.startGuruName}</div>
                   </div>
                   <div>
                      <div style={{fontSize: 9, color: MUTED, fontWeight: 800}}>BERAKHIR DI</div>
                      <div style={{fontSize: 11, fontWeight: 900, color: TEXT}}>{weekendPlanInsight.endGuruName}</div>
                   </div>
                </div>
                {weekendPlanInsight.unscheduledNames.length > 0 && (
                  <div style={{fontSize: 10, color: DANGER, fontWeight: 800}}>
                    ❗ Belum dapat jadwal ({weekendPlanInsight.unscheduledNames.length}): {weekendPlanInsight.unscheduledNames.join(", ")}
                  </div>
                )}
              <div style={{marginBottom: 14, background: GL+"22", borderRadius: 12, padding: 10}}>
              <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8}}>
                <div style={{display: "flex", flexDirection: "column"}}>
                  <div style={{fontSize: 10, fontWeight: 900, color: G}}>URUTAN ROTASI AKTIF ({getWeekendEligibleGuru().length})</div>
                  {!includeAkhwatWeekend && masterGuru.length > getWeekendEligibleGuru().length && (
                    <div style={{fontSize: 8, color: MUTED, fontWeight: 700}}>*{masterGuru.length - getWeekendEligibleGuru().length} Akhwat difilter otomatis</div>
                  )}
                </div>
                <button onClick={handleSyncDatabaseOrder} style={{...btnStyle(G+"11", G, "2px 8px"), fontSize: 9, border: `1px solid ${G}33`}}>🔄 SINKRON DATABASE</button>
              </div>
              <div style={{display: "flex", flexWrap: "wrap", gap: 4, maxHeight: 120, overflowY: "auto", padding: 4, background: "#fff", borderRadius: 8, border: `1px solid ${BORDER}22`}}>
                 {(includeAkhwatWeekend ? getMasterGuruInDbOrder() : getWeekendEligibleGuru()).map((g, i) => {
                   const isExcluded = manualExclusions.includes(String(g.id));
                   return (
                    <div 
                      key={g.id} 
                      draggable={!isExcluded}
                      onDragStart={(e) => !isExcluded && handleDragStart(e, i)}
                      onDragOver={(e) => !isExcluded && handleDragOver(e, i)}
                      onDrop={(e) => !isExcluded && handleDrop(e, i)}
                      style={{
                        fontSize: 9, 
                        background: isExcluded ? "#F3F4F6" : "#fff", 
                        padding: "3px 8px", 
                        borderRadius: 6, 
                        color: isExcluded ? MUTED : TEXT, 
                        border: `1px solid ${isExcluded ? BORDER+"44" : G+"22"}`, 
                        cursor: isExcluded ? "not-allowed" : "move", 
                        fontWeight: 800,
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        opacity: isExcluded ? 0.6 : 1
                      }}
                    >
                       <span>{i+1}. {g.nama}</span>
                       <button 
                        onClick={() => toggleExclusion(String(g.id))}
                        title={isExcluded ? "Aktifkan Kembali" : "Sembunyikan dari Rotasi"}
                        style={{border: "none", background: "none", padding: 0, cursor: "pointer", display: "flex", color: isExcluded ? OK : DANGER}}
                       >
                         {isExcluded ? <CheckCircle2 size={10} /> : <X size={10} />}
                       </button>
                    </div>
                   );
                 })}
             </div>
          </div>
             </div>
          )}

          <div style={{display: "grid", gridTemplateColumns: "1fr", gap: 8, marginBottom: 14}}>
            <button
              onClick={toggleLockThisMonth}
              style={{...btnStyle(lockedMonths.includes(MONTH_NAMES[buildMonth]) ? DANGER : OK, "#fff", "10px 14px"), width: "100%", borderRadius: 12, fontWeight: 900}}
            >
              {lockedMonths.includes(MONTH_NAMES[buildMonth]) ? `🔓 Buka Lock Jadwal` : `🔒 Lock Jadwal Bulan Ini`}
            </button>
          </div>

          <button 
            onClick={handleGenerateMonthly} 
            disabled={loading} 
            style={{...btnStyle(loading?MUTED:G, "#fff", "14px"), width: "100%", borderRadius: 14, fontWeight: 900}}
          >
            {loading ? "MEMPROSES..." : "GENERATE RENTANG BULAN"}
          </button>
      </div>

      {/* RESULT SECTION (MONICA STYLE) */}
      <div style={cardStyle}>
          <div style={{marginBottom: 16, display: "flex", justifyContent: "space-between", alignItems: "center"}}>
            <div style={{fontSize: 14, fontWeight: 900}}>
              <input type="checkbox" checked={selectedIds.length === dataList.length && dataList.length > 0} onChange={() => {
                if (selectedIds.length === dataList.length) setSelectedIds([]);
                else setSelectedIds(dataList.map(d => d.id));
              }} style={{marginRight: 10}} /> HASIL GENERASI ({dataList.length})
            </div>
            <button onClick={handleClearAll} style={{...btnStyle(DANGER, "#fff", "8px 14px"), borderRadius: 10, fontSize: 10, fontWeight: 900}}>🗑️ KOSONGKAN</button>
          </div>

          <div style={{display: "flex", gap: 8, marginBottom: 16}}>
             <div style={{position: "relative", flex: 2}}>
                <Search size={14} style={{position: "absolute", left: 10, top: "50%", transform: "translateY(-50%)", color: MUTED}} />
                <input 
                  placeholder="Cari nama guru..." 
                  value={resultSearchQuery}
                  onChange={e => setResultSearchQuery(e.target.value)}
                  style={{...inpStyle, paddingLeft: 30, fontSize: 11}}
                />
             </div>
             <select 
               value={resultMonthFilter}
               onChange={e => setResultMonthFilter(e.target.value)}
               style={{...inpStyle, flex: 1, fontSize: 11}}
             >
                <option value="ALL">Semua Bulan</option>
                {uniqueMonthsInResult.map(m => (
                  <option key={m} value={m}>{m}</option>
                ))}
             </select>
          </div>
          
          {selectedIds.length > 0 && (
            <div style={{display: "flex", gap: 8, marginBottom: 16, background: G+"11", padding: 10, borderRadius: 12, alignItems: "center"}}>
                <div style={{fontSize: 10, fontWeight: 900, color: TEXT, flex: 1}}>{selectedIds.length} TERPILIH</div>
                {selectedIds.length === 2 && (
                  <button onClick={handleSwapJadwal} style={{...btnStyle(OK, "#fff", "6px 12px"), borderRadius: 8, fontSize: 9, fontWeight: 900}}>🔄 TUKAR JADWAL</button>
                )}
                <select 
                  onChange={e => handleBulkUpdatePekan(e.target.value)}
                  style={{...inpStyle, margin: 0, padding: "4px 8px", fontSize: 9, width: "auto"}}
                  defaultValue=""
                >
                  <option value="" disabled>PINDAH PEKAN</option>
                  {[1,2,3,4].map(p => <option key={p} value={`Pekan ${p}`}>Pekan {p}</option>)}
                </select>
                <button onClick={handleBulkDelete} style={{...btnStyle(DANGER, "#fff", "6px 12px"), borderRadius: 8, fontSize: 9, fontWeight: 900}}>HAPUS</button>
                <button onClick={() => setSelectedIds([])} style={{...btnStyle(BG, MUTED, "6px 12px"), borderRadius: 8, fontSize: 9, fontWeight: 900, border: `1px solid ${BORDER}44`}}>BATAL</button>
            </div>
          )}

          <div style={{maxHeight: 600, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8}}>
            {dataList
              .sort((a,b) => {
                const ma = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(a.bulan).toLowerCase());
                const mb = MONTH_NAMES.findIndex(m => m.toLowerCase() === String(b.bulan).toLowerCase());
                if (ma !== mb) return ma - mb;

                const pa = Number(String(a.pekan).match(/\d+/)?.[0] || 0);
                const pb = Number(String(b.pekan).match(/\d+/)?.[0] || 0);
                if (pa !== pb) return pa - pb;
                const days = ["Senin","Selasa","Rabu","Kamis","Jumat","Sabtu","Ahad"];
                const da = days.indexOf(String(a.hari_raw || a.hari?.[0]));
                const db = days.indexOf(String(b.hari_raw || b.hari?.[0]));
                if (da !== db) return da - db;
                return (a.sesi || "").localeCompare(b.sesi || "");
              })
              .map((item, idx, all) => {
                const isSel = selectedIds.includes(item.id);
                const displayName = item.nama || "--";
                const initials = displayName.split(" ").map((n:any)=>n[0]).slice(0,2).join("").toUpperCase();
                const isWeekend = item.hari?.includes("Sabtu") || item.hari?.includes("Ahad") || (item.hari_raw||"").includes("Sabtu") || (item.hari_raw||"").includes("Ahad");

                // Get date label like in Monica
                const getTglLabel = () => {
                  const monMap: Record<string, number> = { januari: 0, februari: 1, maret: 2, april: 3, mei: 4, juni: 5, juli: 6, agustus: 7, september: 8, oktober: 9, november: 10, desember: 11 };
                  const dMap: Record<string, number> = { ahad: 0, minggu: 0, sabtu: 6, senin: 1, selasa: 2, rabu: 3, kamis: 4, jumat: 5 };
                  const y = new Date().getFullYear();
                  const mIdx = monMap[(item.bulan || "").toLowerCase()];
                  const dName = (item.hari_raw || item.hari?.[0] || "").toLowerCase();
                  const pNum = Number(String(item.pekan).match(/\d+/)?.[0] || 1);
                  if (mIdx === undefined) return "";
                  const first = new Date(y, mIdx, 1);
                  const offset = (dMap[dName] - first.getDay() + 7) % 7;
                  const dOfMonth = 1 + offset + (pNum - 1) * 7;
                  const res = new Date(y, mIdx, dOfMonth);
                  return res.getMonth() === mIdx ? `(TGL ${res.getDate()})` : "";
                };

                return (
                  <div key={item.id} style={{padding: "12px 14px", background: isSel ? G+"08" : BG, borderRadius: 24, display: "flex", alignItems: "center", gap: 12, border: isSel ? `1.5px solid ${G}44` : `1px solid ${BORDER}11`, transition: "all 0.2s"}}>
                    <input type="checkbox" checked={isSel} onChange={() => toggleSelect(item.id)} style={{width: 18, height: 18, accentColor: G}} />
                    
                    <div style={{width: 44, height: 44, borderRadius: "50%", background: isSel ? G : "#F1F5F9", color: isSel ? "#fff" : "#64748B", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 13, flexShrink: 0, boxShadow: "inset 0 2px 4px rgba(0,0,0,0.05)"}}>
                      {initials}
                    </div>

                    <div style={{flex: 1, display: "flex", flexDirection: "column", gap: 2}}>
                        <div style={{display: "flex", justifyContent: "space-between", alignItems: "center"}}>
                          <div style={{fontSize: 15, fontWeight: 950, color: TEXT, letterSpacing: -0.3}}>{displayName}</div>
                          <div style={{display: "flex", alignItems: "center", gap: 4}}>
                             {/* Order Controls */}
                             <div style={{display: "flex", flexDirection: "column", gap: 2}}>
                                <button 
                                  onClick={() => handleMoveOrder(idx, 'up')}
                                  disabled={idx === 0}
                                  style={{width: 28, height: 28, borderRadius: "50%", border: `1px solid ${G}22`, background: "#fff", color: G, display: "flex", alignItems: "center", justifyContent: "center", opacity: idx === 0 ? 0.3 : 1}}
                                >
                                  <ChevronUp size={14} strokeWidth={3} />
                                </button>
                                <button 
                                  onClick={() => handleMoveOrder(idx, 'down')}
                                  disabled={idx === all.length - 1}
                                  style={{width: 28, height: 28, borderRadius: "50%", border: `1px solid ${G}22`, background: "#fff", color: G, display: "flex", alignItems: "center", justifyContent: "center", opacity: idx === all.length-1 ? 0.3 : 1}}
                                >
                                  <ChevronDown size={14} strokeWidth={3} />
                                </button>
                             </div>

                             {/* Edit Pencil icon as requested in screenshot */}
                              <button 
                                onClick={() => setEditingItem(item)}
                                style={{width: 40, height: 40, borderRadius: 14, background: G+"11", color: G, display: "flex", alignItems: "center", justifyContent: "center", marginLeft: 4}}
                              >
                                 <Pencil size={16} />
                              </button>
                          </div>
                        </div>
                        
                        <div style={{display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4, alignItems: "center"}}>
                           <div style={{fontSize: 10, color: MUTED, fontWeight: 950, textTransform: "uppercase", marginRight: 4}}>{item.jabatan || "PETUGAS"}</div>
                           <div style={{width: 3, height: 3, background: BORDER, borderRadius: "50%"}} />
                           
                           <div style={{ display: "flex", alignItems: "center", gap: 2, border: `1px solid ${G}33`, color: G, background: G+"05", padding: "1px 8px", borderRadius: 8 }}>
                                <span style={{fontSize: 9, fontWeight: 900}}>#</span>
                                <input 
                                  type="number"
                                  defaultValue={idx + 1}
                                  onBlur={(e) => {
                                    const val = parseInt(e.target.value);
                                    if (!isNaN(val) && val !== idx + 1) handleJumpToRank(idx, val);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      const val = parseInt((e.target as HTMLInputElement).value);
                                      if (!isNaN(val) && val !== idx + 1) handleJumpToRank(idx, val);
                                      (e.target as HTMLInputElement).blur();
                                    }
                                  }}
                                  style={{ background: "transparent", border: "none", width: 24, fontSize: 9, fontWeight: 950, color: G, outline: "none", padding: 0, textAlign: "center" }}
                                />
                           </div>

                           <div style={{ background: "#F3F4F6", color: "#4B5563", padding: "3px 8px", borderRadius: 8, fontSize: 9, fontWeight: 900 }}>
                               {(item.bulan || "BULAN?").toUpperCase()}: {(item.hari_raw || item.hari?.[0] || "HARI?").toUpperCase()} {(item.pekan || "").toUpperCase()} {getTglLabel()}
                           </div>
                           
                           <div style={{ border: "1.5px solid #F6AD5533", color: "#C05621", background: "#FFFBEB", padding: "3px 8px", borderRadius: 8, fontSize: 9, fontWeight: 900, textTransform: "uppercase" }}>
                               {item.sesi}
                           </div>
                        </div>
                    </div>
                  </div>
                );
              })}
          </div>
      </div>

      {/* MODAL EDIT SLOT */}
      {editingItem && (
        <div style={{position: "fixed", inset: 0, background: "rgba(0,0,0,0.5)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999, backdropFilter: "blur(4px)"}}>
          <div style={{...cardStyle, width: "90%", maxWidth: 450, padding: 24, boxShadow: "0 20px 25px -5px rgba(0,0,0,0.1), 0 10px 10px -5px rgba(0,0,0,0.04)"}}>
            <div style={{display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20}}>
               <div style={{fontSize: 16, fontWeight: 900, color: G}}>✏️ EDIT JADWAL MANUAL</div>
               <button onClick={() => setEditingItem(null)} style={{background: "none", border: "none", cursor: "pointer", color: MUTED}}><X size={20}/></button>
            </div>
            
            <form onSubmit={handleSaveEdit}>
              {/* === BARIS 1: BULAN & HARI === */}
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 12}}>
                <div>
                  <label style={lblStyle}>BULAN</label>
                  <select
                    value={editingItem.bulan}
                    onChange={e => setEditingItem({...editingItem, bulan: e.target.value})}
                    style={{...inpStyle, marginTop: 4, fontSize: 11}}
                  >
                    {MONTH_NAMES.map(m => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lblStyle}>HARI</label>
                  <select
                    value={editingItem.hari_raw}
                    onChange={e => setEditingItem({...editingItem, hari_raw: e.target.value, hari: [e.target.value]})}
                    style={{...inpStyle, marginTop: 4, fontSize: 11}}
                  >
                    {["Sabtu","Ahad"].map(h => <option key={h} value={h}>{h}</option>)}
                  </select>
                </div>
              </div>

              {/* === BARIS 2: PEKAN & SESI === */}
              <div style={{display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 16}}>
                <div>
                  <label style={lblStyle}>PEKAN</label>
                  <select
                    value={editingItem.pekan}
                    onChange={e => setEditingItem({...editingItem, pekan: e.target.value})}
                    style={{...inpStyle, marginTop: 4, fontSize: 11}}
                  >
                    {[1,2,3,4,5].map(n => <option key={n} value={`Pekan ${n}`}>Pekan {n}</option>)}
                  </select>
                </div>
                <div>
                  <label style={lblStyle}>SESI</label>
                  <select
                    value={editingItem.sesi}
                    onChange={e => setEditingItem({...editingItem, sesi: e.target.value})}
                    style={{...inpStyle, marginTop: 4, fontSize: 11}}
                  >
                    <option value="Sesi 1">Sesi 1</option>
                    <option value="Sesi 2">Sesi 2</option>
                  </select>
                </div>
              </div>

              <div style={{marginBottom: 16}}>
                <label style={lblStyle}>GURU / PETUGAS</label>
                <select 
                  value={editingItem.guruId}
                  onChange={e => {
                    const sid = e.target.value;
                    const g = masterGuru.find(x => String(x.id) === sid);
                    if (g) setEditingItem({...editingItem, guruId: sid, nama: g.nama, jabatan: g.jabatan});
                  }}
                  style={{...inpStyle, marginTop: 4}}
                >
                  {masterGuru.map(g => (
                    <option key={g.id} value={g.id}>{g.nama}</option>
                  ))}
                </select>
              </div>

              <div style={{marginBottom: 24}}>
                <label style={lblStyle}>JABATAN (OPTIONAL)</label>
                <input 
                  type="text"
                  value={editingItem.jabatan}
                  onChange={e => setEditingItem({...editingItem, jabatan: e.target.value})}
                  style={{...inpStyle, marginTop: 4}}
                  placeholder="Contoh: Musyrif, Keamanan, dll"
                />
              </div>

              <div style={{display: "flex", gap: 12}}>
                 <button type="button" onClick={() => setEditingItem(null)} style={{...btnStyle("#F3F4F6", TEXT, "12px"), flex: 1, borderRadius: 12}}>BATAL</button>
                 <button type="submit" disabled={loading} style={{...btnStyle(G, "#fff", "12px"), flex: 1, borderRadius: 12, fontWeight: 900}}>
                   {loading ? "MENYIMPAN..." : "SIMPAN PERUBAHAN"}
                 </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
