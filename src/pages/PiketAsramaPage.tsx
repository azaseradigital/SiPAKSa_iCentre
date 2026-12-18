import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { format, addDays, subDays, startOfWeek, isToday } from 'date-fns';
import { id as idLocale } from 'date-fns/locale';
import { jsPDF } from 'jspdf';
import { useNavigate } from 'react-router-dom';
import {
  Home,
  BedDouble,
  Sparkles,
  Trophy,
  Settings2,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  RotateCcw,
  XCircle,
  Save,
  Printer,
  Trash2,
  AlertTriangle,
  Loader2,
  ShieldAlert,
  CheckSquare,
  Square,
  UserCheck,
} from 'lucide-react';

import { useAuth } from '@/contexts/AuthContext';
import { useStudentData } from '@/hooks/useStudentData';
import { useToast } from '@/components/ui/use-toast';
import { AdminDataService, AsramaData } from '@/services/adminDataService';
import { piketAkses, PIKET_AKSES_PUBLIK_PESAN } from '@/lib/piketAccess';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  piketAsramaService,
  GEDUNG_ASRAMA_KEY,
  normalizeKamarKey,
  formatKamarLabel,
  getScheduledStudentsForKamar,
  getScheduledKamarForArea,
  slugAreaId,
  DEFAULT_KAMAR_TASKS,
  DEFAULT_AREA_TASKS,
  type KamarInfo,
  type PiketAsramaConfig,
  type PiketAsramaDailyLog,
  type PiketAsramaStatus,
  type KamarPiketEntry,
  type AreaPiketEntry,
} from '@/services/piketAsramaService';

type TabKey = 'kamar' | 'area' | 'rekap' | 'pengaturan';

const STATUS_META: Record<
  PiketAsramaStatus,
  { label: string; badgeClass: string; btnActive: string }
> = {
  pending: {
    label: 'Belum Dicek',
    badgeClass: 'bg-slate-100 text-slate-600 border-slate-200',
    btnActive: 'bg-primary text-primary-foreground',
  },
  tuntas: {
    label: 'Tuntas',
    badgeClass: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    btnActive: 'bg-emerald-600 text-white hover:bg-emerald-700',
  },
  ulang: {
    label: 'Ulang / Kurang Rapi',
    badgeClass: 'bg-amber-100 text-amber-800 border-amber-200',
    btnActive: 'bg-amber-500 text-white hover:bg-amber-600',
  },
  tidak_piket: {
    label: 'Tidak Piket',
    badgeClass: 'bg-rose-100 text-rose-700 border-rose-200',
    btnActive: 'bg-rose-600 text-white hover:bg-rose-700',
  },
};

export default function PiketAsramaPage() {
  const navigate = useNavigate();
  const { currentUser, role, roles, position, positions, displayName } = useAuth();
  const { toast } = useToast();
  const { allStudentsList } = useStudentData({ ignoreIsolation: true });

  const akses = useMemo(
    () => piketAkses({ role, roles, position, positions }),
    [role, roles, position, positions]
  );

  const [rawAsramaList, setRawAsramaList] = useState<AsramaData[]>([]);
  const [selectedKamarFilter, setSelectedKamarFilter] = useState<string>('all');
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [activeTab, setActiveTab] = useState<TabKey>('kamar');

  const [config, setConfig] = useState<PiketAsramaConfig | null>(null);
  const [dailyLog, setDailyLog] = useState<PiketAsramaDailyLog | null>(null);
  const [weeklyLogs, setWeeklyLogs] = useState<Record<string, PiketAsramaDailyLog>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [newKamarTask, setNewKamarTask] = useState('');
  const [newAreaTask, setNewAreaTask] = useState('');

  const ymdStr = useMemo(() => format(selectedDate, 'yyyy-MM-dd'), [selectedDate]);
  const isSunday = selectedDate.getDay() === 0;

  // Muat daftar 7 kamar (tersimpan sebagai AsramaData di Manajemen Asrama & Kamar)
  useEffect(() => {
    const unsub = AdminDataService.subscribeToAsrama((list) => {
      setRawAsramaList(list.filter((a) => a.isActive !== false));
    });
    return () => unsub();
  }, []);

  // Bangun daftar 7 Kamar lengkap dengan penghuni santri + musyrif pembina
  const kamars = useMemo<KamarInfo[]>(() => {
    const studentsByKamar = new Map<string, string[]>();
    const rawNamesByKey = new Map<string, string>();

    for (const s of allStudentsList) {
      const key = normalizeKamarKey(s.dormitory);
      if (!key || key === 'non_asrama') continue;
      if (!studentsByKamar.has(key)) studentsByKamar.set(key, []);
      studentsByKamar.get(key)!.push(s.id);
      if (!rawNamesByKey.has(key)) rawNamesByKey.set(key, s.dormitory);
    }

    const list: KamarInfo[] = [];
    const seen = new Set<string>();

    for (const a of rawAsramaList) {
      const key = normalizeKamarKey(a.name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      list.push({
        id: key,
        name: formatKamarLabel(a.name),
        musyrif: a.musyrif || '-',
        studentIds: studentsByKamar.get(key) || [],
        petugasPerHari: config?.petugasPerHariByRoom?.[key] ?? 2,
      });
    }

    // Fallback jika AdminDataService belum mengembalikan data, ambil dari dormitory santri
    if (list.length === 0) {
      for (const [key, sids] of studentsByKamar.entries()) {
        list.push({
          id: key,
          name: formatKamarLabel(rawNamesByKey.get(key) || key),
          musyrif: '-',
          studentIds: sids,
          petugasPerHari: config?.petugasPerHariByRoom?.[key] ?? 2,
        });
      }
    }

    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [rawAsramaList, allStudentsList, config]);

  const studentById = useMemo(() => {
    const map = new Map<string, (typeof allStudentsList)[number]>();
    for (const s of allStudentsList) map.set(s.id, s);
    return map;
  }, [allStudentsList]);

  const totalSantriAsrama = useMemo(
    () => kamars.reduce((sum, k) => sum + k.studentIds.length, 0),
    [kamars]
  );

  // Bangun log harian dari daftar 7 kamar + rotasi deterministik
  const buildDefaultDailyLog = useCallback(
    (
      cfg: PiketAsramaConfig,
      kamarList: KamarInfo[],
      tgl: string,
      existing?: PiketAsramaDailyLog | null
    ): PiketAsramaDailyLog => {
      const kamarPiket: Record<string, KamarPiketEntry> = {};
      for (const kamar of kamarList) {
        const prev = existing?.kamarPiket?.[kamar.id];
        const scheduledIds =
          prev?.assignedStudentIds && prev.assignedStudentIds.length > 0
            ? prev.assignedStudentIds
            : getScheduledStudentsForKamar(kamar, tgl);
        const assignedNames = scheduledIds.map(
          (id) => studentById.get(id)?.nama || 'Santri'
        );
        const checklist: Record<string, boolean> = {};
        for (const task of cfg.kamarTasks) {
          checklist[task] = prev?.checklist?.[task] ?? false;
        }
        kamarPiket[kamar.id] = {
          roomId: kamar.id,
          roomName: kamar.name,
          musyrif: kamar.musyrif,
          assignedStudentIds: scheduledIds,
          assignedNames,
          checklist,
          status: prev?.status || 'pending',
          absentStudentIds: prev?.absentStudentIds || [],
          catatan: prev?.catatan || '',
          verifiedBy: prev?.verifiedBy,
          verifiedAt: prev?.verifiedAt,
        };
      }

      const areaPiket: Record<string, AreaPiketEntry> = {};
      cfg.areaTasks.forEach((areaName, idx) => {
        const areaId = slugAreaId(areaName, idx);
        const prev = existing?.areaPiket?.[areaId];
        const scheduledKamar = getScheduledKamarForArea(kamarList, idx, tgl);
        areaPiket[areaId] = {
          areaId,
          areaName,
          assignedRoomId: prev?.assignedRoomId || scheduledKamar?.id || '',
          assignedRoomName: prev?.assignedRoomName || scheduledKamar?.name || '-',
          status: prev?.status || 'pending',
          catatan: prev?.catatan || '',
          verifiedBy: prev?.verifiedBy,
          verifiedAt: prev?.verifiedAt,
        };
      });

      return {
        tanggal: tgl,
        gedungKey: GEDUNG_ASRAMA_KEY,
        isRoan: existing?.isRoan ?? new Date(tgl + 'T00:00:00').getDay() === 0,
        kamarPiket,
        areaPiket,
      };
    },
    [studentById]
  );

  // Muat config + log harian + log 7 hari terakhir
  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const cfg = await piketAsramaService.getConfig();
      setConfig(cfg);

      const existing = await piketAsramaService.getDailyLog(ymdStr);
      setDailyLog(buildDefaultDailyLog(cfg, kamars, ymdStr, existing));

      const last7 = Array.from({ length: 7 }, (_, i) =>
        format(subDays(selectedDate, 6 - i), 'yyyy-MM-dd')
      );
      const logs = await piketAsramaService.getLogsForDates(last7);
      setWeeklyLogs(logs);
    } catch (err) {
      console.error('[PiketAsramaPage] loadData error:', err);
      toast({
        title: 'Gagal memuat data piket asrama',
        variant: 'destructive',
      });
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ymdStr]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Sinkronkan ulang saat daftar kamar/santri selesai dimuat
  useEffect(() => {
    if (config && kamars.length > 0) {
      setDailyLog((prev) => buildDefaultDailyLog(config, kamars, ymdStr, prev));
    }
  }, [config, kamars, ymdStr, buildDefaultDailyLog]);

  const handleSaveDailyLog = async (nextLog?: PiketAsramaDailyLog) => {
    const target = nextLog || dailyLog;
    if (!target) return;
    if (!akses.canSusun) {
      toast({ title: 'Akses terbatas', description: PIKET_AKSES_PUBLIK_PESAN, variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      await piketAsramaService.saveDailyLog(target);
      setWeeklyLogs((prev) => ({ ...prev, [target.tanggal]: target }));
      toast({ title: 'Tersimpan', description: `Verifikasi piket asrama (${target.tanggal}) disimpan.` });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menyimpan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const updateKamarStatus = (roomId: string, status: PiketAsramaStatus) => {
    if (!akses.canSusun || !dailyLog) return;
    const entry = dailyLog.kamarPiket[roomId];
    if (!entry) return;
    const verifier = displayName || currentUser?.email || 'Musyrif';
    const updatedChecklist = { ...entry.checklist };
    if (status === 'tuntas' && config) {
      config.kamarTasks.forEach((t) => {
        updatedChecklist[t] = true;
      });
    }
    setDailyLog({
      ...dailyLog,
      kamarPiket: {
        ...dailyLog.kamarPiket,
        [roomId]: {
          ...entry,
          status,
          checklist: updatedChecklist,
          verifiedBy: verifier,
          verifiedAt: new Date().toISOString(),
        },
      },
    });
  };

  const toggleKamarTask = (roomId: string, taskName: string) => {
    if (!akses.canSusun || !dailyLog) return;
    const entry = dailyLog.kamarPiket[roomId];
    if (!entry) return;
    const nextChecklist = {
      ...entry.checklist,
      [taskName]: !entry.checklist[taskName],
    };
    const allChecked =
      config && config.kamarTasks.length > 0 && config.kamarTasks.every((t) => nextChecklist[t]);
    setDailyLog({
      ...dailyLog,
      kamarPiket: {
        ...dailyLog.kamarPiket,
        [roomId]: {
          ...entry,
          checklist: nextChecklist,
          status: allChecked ? 'tuntas' : entry.status,
        },
      },
    });
  };

  const toggleAbsentStudent = (roomId: string, studentId: string) => {
    if (!akses.canSusun || !dailyLog) return;
    const entry = dailyLog.kamarPiket[roomId];
    if (!entry) return;
    const cur = new Set(entry.absentStudentIds || []);
    if (cur.has(studentId)) cur.delete(studentId);
    else cur.add(studentId);
    setDailyLog({
      ...dailyLog,
      kamarPiket: {
        ...dailyLog.kamarPiket,
        [roomId]: {
          ...entry,
          absentStudentIds: Array.from(cur),
        },
      },
    });
  };

  const updateKamarNote = (roomId: string, catatan: string) => {
    if (!dailyLog) return;
    const entry = dailyLog.kamarPiket[roomId];
    if (!entry) return;
    setDailyLog({
      ...dailyLog,
      kamarPiket: {
        ...dailyLog.kamarPiket,
        [roomId]: { ...entry, catatan },
      },
    });
  };

  const updateAreaStatus = (areaId: string, status: PiketAsramaStatus) => {
    if (!akses.canSusun || !dailyLog) return;
    const entry = dailyLog.areaPiket[areaId];
    if (!entry) return;
    const verifier = displayName || currentUser?.email || 'Musyrif';
    setDailyLog({
      ...dailyLog,
      areaPiket: {
        ...dailyLog.areaPiket,
        [areaId]: {
          ...entry,
          status,
          verifiedBy: verifier,
          verifiedAt: new Date().toISOString(),
        },
      },
    });
  };

  const updateAreaNote = (areaId: string, catatan: string) => {
    if (!dailyLog) return;
    const entry = dailyLog.areaPiket[areaId];
    if (!entry) return;
    setDailyLog({
      ...dailyLog,
      areaPiket: {
        ...dailyLog.areaPiket,
        [areaId]: { ...entry, catatan },
      },
    });
  };

  const saveConfigToServer = async (nextCfg: PiketAsramaConfig) => {
    if (!akses.canSusun) return;
    setSaving(true);
    try {
      const payload: PiketAsramaConfig = {
        ...nextCfg,
        updatedBy: displayName || currentUser?.email || 'Musyrif',
      };
      await piketAsramaService.saveConfig(payload);
      setConfig(payload);
      toast({ title: 'Pengaturan piket asrama disimpan' });
    } catch (err) {
      console.error(err);
      toast({ title: 'Gagal menyimpan pengaturan', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const visibleKamars = useMemo(() => {
    if (selectedKamarFilter === 'all') return kamars;
    if (selectedKamarFilter === 'mine') {
      const myName = (displayName || '').toLowerCase().trim();
      const mine = myName
        ? kamars.filter((k) => k.musyrif.toLowerCase().includes(myName))
        : [];
      return mine.length > 0 ? mine : kamars;
    }
    return kamars.filter((k) => k.id === selectedKamarFilter);
  }, [kamars, selectedKamarFilter, displayName]);

  // Rekap & Kamar Terbersih (7 Hari Terakhir)
  const rekapStats = useMemo(() => {
    const roomScores: Record<
      string,
      { roomName: string; musyrif: string; tuntas: number; ulang: number; tidakPiket: number; total: number }
    > = {};
    for (const k of kamars) {
      roomScores[k.id] = {
        roomName: k.name,
        musyrif: k.musyrif,
        tuntas: 0,
        ulang: 0,
        tidakPiket: 0,
        total: 0,
      };
    }

    const absentMap = new Map<string, { nama: string; kamar: string; count: number; dates: string[] }>();

    Object.entries(weeklyLogs).forEach(([tgl, log]) => {
      Object.values(log.kamarPiket || {}).forEach((entry) => {
        if (!roomScores[entry.roomId]) {
          roomScores[entry.roomId] = {
            roomName: entry.roomName,
            musyrif: entry.musyrif || '-',
            tuntas: 0,
            ulang: 0,
            tidakPiket: 0,
            total: 0,
          };
        }
        if (entry.status !== 'pending') {
          roomScores[entry.roomId].total += 1;
          if (entry.status === 'tuntas') roomScores[entry.roomId].tuntas += 1;
          if (entry.status === 'ulang') roomScores[entry.roomId].ulang += 1;
          if (entry.status === 'tidak_piket') roomScores[entry.roomId].tidakPiket += 1;
        }
        (entry.absentStudentIds || []).forEach((sid) => {
          const nama = studentById.get(sid)?.nama || 'Santri';
          const cur = absentMap.get(sid) || {
            nama,
            kamar: entry.roomName,
            count: 0,
            dates: [],
          };
          cur.count += 1;
          cur.dates.push(tgl);
          absentMap.set(sid, cur);
        });
      });
    });

    const ranking = Object.entries(roomScores)
      .map(([roomId, s]) => ({
        roomId,
        ...s,
        score: s.total > 0 ? Math.round((s.tuntas / s.total) * 100) : 0,
      }))
      .sort((a, b) => b.score - a.score || b.tuntas - a.tuntas);

    return {
      ranking,
      absentees: Array.from(absentMap.entries())
        .map(([id, v]) => ({ id, ...v }))
        .sort((a, b) => b.count - a.count),
    };
  }, [kamars, weeklyLogs, studentById]);

  // Cetak PDF Jadwal Tempel 7 Hari (Senin–Ahad) untuk 7 Kamar + Area Bersama
  const handlePrintWeeklyPdf = () => {
    if (!config || kamars.length === 0) return;
    const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
    const weekStart = startOfWeek(selectedDate, { weekStartsOn: 1 });
    const weekDates = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));

    doc.setFontSize(15);
    doc.text('JADWAL PIKET ASRAMA & 7 KAMAR PONPES IC AT-TAUHID', 14, 16);
    doc.setFontSize(10);
    doc.text(
      `Periode: ${format(weekDates[0], 'dd MMM', { locale: idLocale })} - ${format(weekDates[6], 'dd MMM yyyy', { locale: idLocale })}`,
      14,
      23
    );

    let y = 32;
    doc.setFontSize(11);
    doc.text('A. Jadwal Piket Internal per Kamar (Senin - Ahad)', 14, y);
    y += 6;

    const colW = 36;
    const startX = 14;
    doc.setFontSize(8);

    doc.setFont('helvetica', 'bold');
    doc.text('Kamar', startX, y);
    weekDates.forEach((d, i) => {
      doc.text(format(d, 'EEE dd/MM', { locale: idLocale }), startX + 30 + i * colW, y);
    });
    y += 4;
    doc.line(startX, y, startX + 30 + 7 * colW, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    kamars.forEach((kamar) => {
      doc.setFont('helvetica', 'bold');
      doc.text(kamar.name.slice(0, 16), startX, y);
      doc.setFont('helvetica', 'normal');

      let maxLines = 1;
      weekDates.forEach((d, i) => {
        const ymd = format(d, 'yyyy-MM-dd');
        const sids = getScheduledStudentsForKamar(kamar, ymd);
        const names = sids.map((id) =>
          (studentById.get(id)?.nama || '-').split(' ').slice(0, 2).join(' ')
        );
        maxLines = Math.max(maxLines, names.length);
        names.forEach((nm, lineIdx) => {
          doc.text(nm.slice(0, 18), startX + 30 + i * colW, y + lineIdx * 4);
        });
      });

      y += maxLines * 4 + 4;
      if (y > 180) {
        doc.addPage();
        y = 20;
      }
    });

    y += 4;
    doc.setFontSize(11);
    doc.setFont('helvetica', 'bold');
    doc.text('B. Rotasi Piket Area Bersama Asrama (Antar-Kamar)', 14, y);
    y += 6;
    doc.setFontSize(8);
    config.areaTasks.forEach((areaName, aIdx) => {
      doc.setFont('helvetica', 'bold');
      doc.text(areaName.slice(0, 24), startX, y);
      doc.setFont('helvetica', 'normal');
      weekDates.forEach((d, i) => {
        const km = getScheduledKamarForArea(kamars, aIdx, format(d, 'yyyy-MM-dd'));
        doc.text(km ? km.name.replace(/^Kamar\s+/i, '') : '-', startX + 44 + i * 34, y);
      });
      y += 6;
    });

    doc.save(`Jadwal_Piket_Asrama_${ymdStr}.pdf`);
  };

  const todayProgress = useMemo(() => {
    if (!dailyLog) return { done: 0, total: 0 };
    const all = [
      ...Object.values(dailyLog.kamarPiket),
      ...Object.values(dailyLog.areaPiket),
    ];
    const done = all.filter((e) => e.status === 'tuntas').length;
    return { done, total: all.length };
  }, [dailyLog]);

  return (
    <div className="pb-24">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-5">
        {/* Header Utama */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
              <Home className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">Piket Asrama & Kamar</h1>
              <p className="text-xs text-slate-500">
                1 Gedung Asrama ({kamars.length} Kamar · {totalSantriAsrama} Santri Mukim) · Rotasi 7 Hari Penuh
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <Select value={selectedKamarFilter} onValueChange={setSelectedKamarFilter}>
              <SelectTrigger className="w-[190px] bg-slate-50">
                <SelectValue placeholder="Filter Kamar" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kamar ({kamars.length})</SelectItem>
                <SelectItem value="mine">Kamar Binaan Saya</SelectItem>
                {kamars.map((k) => (
                  <SelectItem key={k.id} value={k.id}>
                    {k.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <div className="flex items-center bg-slate-100 rounded-xl p-1 border border-slate-200">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setSelectedDate((d) => subDays(d, 1))}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <button
                type="button"
                onClick={() => setSelectedDate(new Date())}
                className="px-3 text-xs font-semibold text-slate-700 hover:text-emerald-700"
              >
                {format(selectedDate, 'EEEE, dd MMM yyyy', { locale: idLocale })}
                {isToday(selectedDate) && (
                  <span className="ml-1.5 text-[10px] bg-emerald-100 text-emerald-700 px-1.5 py-0.5 rounded-full">
                    Hari Ini
                  </span>
                )}
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setSelectedDate((d) => addDays(d, 1))}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        </div>

        {/* Strip Ringkasan & Aksi */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <Card className="border-slate-200">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Progres Piket Gedung Asrama</p>
                <p className="font-semibold text-slate-800">
                  {todayProgress.done} / {todayProgress.total} Tuntas
                </p>
              </div>
              <Badge
                variant="outline"
                className={
                  isSunday
                    ? 'bg-amber-50 text-amber-700 border-amber-200'
                    : 'bg-blue-50 text-blue-700 border-blue-200'
                }
              >
                {isSunday ? "Hari Ro'an Ahad" : 'Piket Harian'}
              </Badge>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-4 flex items-center justify-between">
              <div>
                <p className="text-xs text-slate-500">Sumber Data Kamar & Santri</p>
                <p className="font-semibold text-slate-800 text-sm">
                  Sinkron Otomatis Manajemen Asrama
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                className="text-xs text-emerald-700"
                onClick={() => navigate('/asrama-management')}
              >
                Kelola →
              </Button>
            </CardContent>
          </Card>

          <Card className="border-slate-200">
            <CardContent className="p-4 flex items-center justify-between gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handlePrintWeeklyPdf}
                disabled={!config || kamars.length === 0}
                className="gap-1.5"
              >
                <Printer className="w-4 h-4" />
                Cetak Jadwal (PDF)
              </Button>
              {akses.canSusun && (
                <Button
                  size="sm"
                  onClick={() => handleSaveDailyLog()}
                  disabled={saving || !dailyLog}
                  className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  Simpan
                </Button>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Navigasi Tab */}
        <div className="flex flex-wrap gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-sm">
          {[
            { id: 'kamar' as TabKey, label: `Piket Kamar (${kamars.length})`, icon: BedDouble },
            { id: 'area' as TabKey, label: 'Area Bersama Asrama', icon: Sparkles },
            { id: 'rekap' as TabKey, label: 'Rekap & Kamar Terbersih', icon: Trophy },
            { id: 'pengaturan' as TabKey, label: 'Pengaturan Tugas & Petugas', icon: Settings2 },
          ].map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                activeTab === id
                  ? 'bg-emerald-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="w-4 h-4" />
              {label}
            </button>
          ))}
        </div>

        {!akses.canSusun && (
          <div className="bg-amber-50 border border-amber-200 text-amber-800 rounded-xl px-4 py-3 text-xs flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>Mode baca: {PIKET_AKSES_PUBLIK_PESAN}</span>
          </div>
        )}

        {loading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 flex flex-col items-center justify-center text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-emerald-600" />
            <p className="text-sm">Memuat data 7 kamar asrama...</p>
          </div>
        ) : (
          <>
            {/* ── TAB 1: PIKET 7 KAMAR ── */}
            {activeTab === 'kamar' && config && dailyLog && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {visibleKamars.map((kamar) => {
                  const entry = dailyLog.kamarPiket[kamar.id];
                  if (!entry) return null;
                  const meta = STATUS_META[entry.status];
                  return (
                    <Card key={kamar.id} className="border-slate-200 shadow-sm">
                      <CardHeader className="pb-3 border-b border-slate-100">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <CardTitle className="text-base flex items-center gap-2">
                              <BedDouble className="w-4 h-4 text-emerald-600" />
                              {kamar.name}
                            </CardTitle>
                            <CardDescription className="text-xs mt-1 space-y-0.5">
                              <span className="flex items-center gap-1 text-slate-500">
                                <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                                Musyrif: <strong className="text-slate-700">{kamar.musyrif}</strong> ·{' '}
                                {kamar.studentIds.length} santri
                              </span>
                              <span className="block">
                                Piket hari ini:{' '}
                                <strong className="text-emerald-700">
                                  {entry.assignedNames.length > 0
                                    ? entry.assignedNames.join(', ')
                                    : 'Belum ada penghuni'}
                                </strong>
                              </span>
                            </CardDescription>
                          </div>
                          <Badge variant="outline" className={meta.badgeClass}>
                            {meta.label}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="pt-3 space-y-3">
                        <div className="space-y-1.5">
                          {config.kamarTasks.map((task) => {
                            const checked = !!entry.checklist[task];
                            return (
                              <button
                                key={task}
                                type="button"
                                disabled={!akses.canSusun}
                                onClick={() => toggleKamarTask(kamar.id, task)}
                                className="w-full flex items-center gap-2 text-left text-xs py-1 px-2 rounded-lg hover:bg-slate-50"
                              >
                                {checked ? (
                                  <CheckSquare className="w-4 h-4 text-emerald-600 shrink-0" />
                                ) : (
                                  <Square className="w-4 h-4 text-slate-300 shrink-0" />
                                )}
                                <span className={checked ? 'line-through text-slate-400' : 'text-slate-700'}>
                                  {task}
                                </span>
                              </button>
                            );
                          })}
                        </div>

                        {akses.canSusun && (
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            <Button
                              size="sm"
                              variant={entry.status === 'tuntas' ? 'default' : 'outline'}
                              className={entry.status === 'tuntas' ? STATUS_META.tuntas.btnActive : 'text-xs'}
                              onClick={() => updateKamarStatus(kamar.id, 'tuntas')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Tuntas
                            </Button>
                            <Button
                              size="sm"
                              variant={entry.status === 'ulang' ? 'default' : 'outline'}
                              className={entry.status === 'ulang' ? STATUS_META.ulang.btnActive : 'text-xs'}
                              onClick={() => updateKamarStatus(kamar.id, 'ulang')}
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" />
                              Ulang
                            </Button>
                            <Button
                              size="sm"
                              variant={entry.status === 'tidak_piket' ? 'default' : 'outline'}
                              className={
                                entry.status === 'tidak_piket' ? STATUS_META.tidak_piket.btnActive : 'text-xs'
                              }
                              onClick={() => updateKamarStatus(kamar.id, 'tidak_piket')}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              Tidak Piket
                            </Button>
                          </div>
                        )}

                        {entry.status === 'tidak_piket' && entry.assignedStudentIds.length > 0 && (
                          <div className="bg-rose-50 border border-rose-200 rounded-xl p-2.5 space-y-2">
                            <p className="text-[11px] font-semibold text-rose-800">
                              Tandai santri yang tidak piket:
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {entry.assignedStudentIds.map((sid) => {
                                const nama = studentById.get(sid)?.nama || 'Santri';
                                const isAbsent = (entry.absentStudentIds || []).includes(sid);
                                return (
                                  <button
                                    key={sid}
                                    type="button"
                                    onClick={() => toggleAbsentStudent(kamar.id, sid)}
                                    className={`text-xs px-2.5 py-1 rounded-full border ${
                                      isAbsent
                                        ? 'bg-rose-600 text-white border-rose-600'
                                        : 'bg-white text-rose-700 border-rose-200'
                                    }`}
                                  >
                                    {nama}
                                  </button>
                                );
                              })}
                            </div>
                            <Button
                              size="sm"
                              variant="link"
                              className="h-auto p-0 text-[11px] text-rose-700"
                              onClick={() => navigate('/pelanggaran')}
                            >
                              Catat ke Pelanggaran & Disiplin →
                            </Button>
                          </div>
                        )}

                        <Input
                          placeholder="Catatan musyrif (opsional)..."
                          value={entry.catatan || ''}
                          disabled={!akses.canSusun}
                          onChange={(e) => updateKamarNote(kamar.id, e.target.value)}
                          className="text-xs h-8 bg-slate-50"
                        />
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* ── TAB 2: AREA BERSAMA ASRAMA ── */}
            {activeTab === 'area' && config && dailyLog && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {Object.values(dailyLog.areaPiket).map((area) => {
                  const meta = STATUS_META[area.status];
                  return (
                    <Card key={area.areaId} className="border-slate-200 shadow-sm">
                      <CardHeader className="pb-2">
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <CardTitle className="text-base">{area.areaName}</CardTitle>
                            <CardDescription className="text-xs">
                              Giliran kamar:{' '}
                              <span className="font-semibold text-emerald-700">
                                {area.assignedRoomName}
                              </span>
                            </CardDescription>
                          </div>
                          <Badge variant="outline" className={meta.badgeClass}>
                            {meta.label}
                          </Badge>
                        </div>
                      </CardHeader>
                      <CardContent className="space-y-3">
                        {akses.canSusun && (
                          <div className="flex flex-wrap gap-1.5">
                            <Button
                              size="sm"
                              variant={area.status === 'tuntas' ? 'default' : 'outline'}
                              className={area.status === 'tuntas' ? STATUS_META.tuntas.btnActive : 'text-xs'}
                              onClick={() => updateAreaStatus(area.areaId, 'tuntas')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                              Tuntas
                            </Button>
                            <Button
                              size="sm"
                              variant={area.status === 'ulang' ? 'default' : 'outline'}
                              className={area.status === 'ulang' ? STATUS_META.ulang.btnActive : 'text-xs'}
                              onClick={() => updateAreaStatus(area.areaId, 'ulang')}
                            >
                              <RotateCcw className="w-3.5 h-3.5 mr-1" />
                              Ulang
                            </Button>
                            <Button
                              size="sm"
                              variant={area.status === 'tidak_piket' ? 'default' : 'outline'}
                              className={
                                area.status === 'tidak_piket' ? STATUS_META.tidak_piket.btnActive : 'text-xs'
                              }
                              onClick={() => updateAreaStatus(area.areaId, 'tidak_piket')}
                            >
                              <XCircle className="w-3.5 h-3.5 mr-1" />
                              Tidak Piket
                            </Button>
                          </div>
                        )}
                        <Input
                          placeholder="Temuan fasilitas / catatan (misal kran bocor)..."
                          value={area.catatan || ''}
                          disabled={!akses.canSusun}
                          onChange={(e) => updateAreaNote(area.areaId, e.target.value)}
                          className="text-xs h-8 bg-slate-50"
                        />
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}

            {/* ── TAB 3: REKAP & KAMAR TERBERSIH ── */}
            {activeTab === 'rekap' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-amber-500" />
                      Peringkat 7 Kamar Terbersih (7 Hari Terakhir)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Dihitung dari persentase verifikasi Tuntas harian
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {rekapStats.ranking.map((r, idx) => (
                      <div
                        key={r.roomId}
                        className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100"
                      >
                        <div className="flex items-center gap-3">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold ${
                              idx === 0
                                ? 'bg-amber-100 text-amber-700'
                                : 'bg-slate-200 text-slate-700'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{r.roomName}</p>
                            <p className="text-[11px] text-slate-500">
                              Musyrif: {r.musyrif} · Tuntas: {r.tuntas} · Ulang: {r.ulang} · Alpa:{' '}
                              {r.tidakPiket}
                            </p>
                          </div>
                        </div>
                        <Badge className="bg-emerald-600 text-white">{r.score}%</Badge>
                      </div>
                    ))}
                  </CardContent>
                </Card>

                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-base flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-500" />
                      Catatan Tidak Piket (7 Hari Terakhir)
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Santri yang perlu pembinaan atau tindak lanjut kedisiplinan
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-2.5">
                    {rekapStats.absentees.length === 0 ? (
                      <p className="text-xs text-emerald-700 bg-emerald-50 p-3 rounded-xl">
                        Alhamdulillah, belum ada santri yang tercatat tidak piket dalam 7 hari terakhir.
                      </p>
                    ) : (
                      rekapStats.absentees.map((a) => (
                        <div
                          key={a.id}
                          className="flex items-center justify-between p-3 rounded-xl bg-rose-50/60 border border-rose-100"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-800">
                              {a.nama} <span className="text-xs font-normal text-slate-500">({a.kamar})</span>
                            </p>
                            <p className="text-[11px] text-slate-500">Tanggal: {a.dates.join(', ')}</p>
                          </div>
                          <Badge variant="destructive">{a.count}x</Badge>
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              </div>
            )}

            {/* ── TAB 4: PENGATURAN TUGAS & PETUGAS ── */}
            {activeTab === 'pengaturan' && config && (
              <div className="space-y-5">
                <Card className="border-slate-200">
                  <CardHeader>
                    <CardTitle className="text-base">Jumlah Petugas Piket Harian per Kamar</CardTitle>
                    <CardDescription className="text-xs">
                      Anggota kamar tersinkron otomatis dari Manajemen Asrama &amp; Kamar. Atur berapa santri
                      yang piket per hari di masing-masing dari 7 kamar.
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                      {kamars.map((k) => (
                        <div
                          key={k.id}
                          className="flex items-center justify-between p-3 rounded-xl border border-slate-200 bg-white"
                        >
                          <div>
                            <p className="text-sm font-semibold text-slate-800">{k.name}</p>
                            <p className="text-[11px] text-slate-500">
                              {k.studentIds.length} santri · {k.musyrif}
                            </p>
                          </div>
                          <Select
                            disabled={!akses.canSusun}
                            value={String(config.petugasPerHariByRoom?.[k.id] ?? 2)}
                            onValueChange={(v) =>
                              setConfig({
                                ...config,
                                petugasPerHariByRoom: {
                                  ...config.petugasPerHariByRoom,
                                  [k.id]: Number(v),
                                },
                              })
                            }
                          >
                            <SelectTrigger className="w-24 h-8 text-xs">
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {[1, 2, 3, 4].map((n) => (
                                <SelectItem key={n} value={String(n)}>
                                  {n} org/hari
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ))}
                    </div>

                    {akses.canSusun && (
                      <div className="flex justify-end pt-2">
                        <Button
                          onClick={() => saveConfigToServer(config)}
                          disabled={saving}
                          className="bg-emerald-600 hover:bg-emerald-700 gap-1.5"
                        >
                          <Save className="w-4 h-4" />
                          Simpan Pengaturan
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Checklist Internal Kamar</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {config.kamarTasks.map((t, i) => (
                        <div key={i} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg">
                          <span>{t}</span>
                          {akses.canSusun && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfig({
                                  ...config,
                                  kamarTasks: config.kamarTasks.filter((_, idx) => idx !== i),
                                })
                              }
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {akses.canSusun && (
                        <div className="flex gap-2 pt-1">
                          <Input
                            placeholder="Tambah item tugas kamar..."
                            value={newKamarTask}
                            onChange={(e) => setNewKamarTask(e.target.value)}
                            className="h-8 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (!newKamarTask.trim()) return;
                              setConfig({
                                ...config,
                                kamarTasks: [...config.kamarTasks, newKamarTask.trim()],
                              });
                              setNewKamarTask('');
                            }}
                          >
                            Tambah
                          </Button>
                        </div>
                      )}
                      {akses.canSusun && config.kamarTasks.length === 0 && (
                        <Button
                          size="sm"
                          variant="link"
                          onClick={() => setConfig({ ...config, kamarTasks: [...DEFAULT_KAMAR_TASKS] })}
                        >
                          Pulihkan default tugas kamar
                        </Button>
                      )}
                    </CardContent>
                  </Card>

                  <Card className="border-slate-200">
                    <CardHeader className="pb-2">
                      <CardTitle className="text-sm">Daftar Area Bersama Asrama</CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-2">
                      {config.areaTasks.map((t, i) => (
                        <div key={i} className="flex items-center justify-between text-xs bg-slate-50 px-3 py-2 rounded-lg">
                          <span>{t}</span>
                          {akses.canSusun && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfig({
                                  ...config,
                                  areaTasks: config.areaTasks.filter((_, idx) => idx !== i),
                                })
                              }
                              className="text-rose-500 hover:text-rose-700"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))}
                      {akses.canSusun && (
                        <div className="flex gap-2 pt-1">
                          <Input
                            placeholder="Tambah area bersama asrama..."
                            value={newAreaTask}
                            onChange={(e) => setNewAreaTask(e.target.value)}
                            className="h-8 text-xs"
                          />
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => {
                              if (!newAreaTask.trim()) return;
                              setConfig({
                                ...config,
                                areaTasks: [...config.areaTasks, newAreaTask.trim()],
                              });
                              setNewAreaTask('');
                            }}
                          >
                            Tambah
                          </Button>
                        </div>
                      )}
                      {akses.canSusun && config.areaTasks.length === 0 && (
                        <Button
                          size="sm"
                          variant="link"
                          onClick={() => setConfig({ ...config, areaTasks: [...DEFAULT_AREA_TASKS] })}
                        >
                          Pulihkan default area asrama
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
