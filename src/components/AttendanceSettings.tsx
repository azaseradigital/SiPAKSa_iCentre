import React, { useState, useEffect } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAttendanceSettings, AttendanceSettingsData, KembaliPondokSchedule, DAYS_OF_WEEK } from '@/hooks/useAttendanceSettings';
import { Save, Plus, Edit2, Trash2, Calendar, Clock, Lock, BookOpen, Sparkles, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { useConfirm } from '@/components/layout';
import { akademikApi, type AkademikKelas } from '@/services/sipaksaApi';
import { getStudents } from '@/services/globalStudentCache';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Checkbox } from '@/components/ui/checkbox';
import { Switch } from '@/components/ui/switch';

export const AttendanceSettings = () => {
  const { settings, loading, updateSettings } = useAttendanceSettings();
  const [formState, setFormState] = useState<AttendanceSettingsData>({});
  const [isSaving, setIsSaving] = useState(false);
  const { toast } = useToast();
  const confirm = useConfirm();

  const [classroomList, setClassroomList] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingSchedule, setEditingSchedule] = useState<Partial<KembaliPondokSchedule> | null>(null);

  useEffect(() => {
    if (!loading) {
      setFormState(settings);
    }
  }, [settings, loading]);

  useEffect(() => {
    const fetchClassrooms = async () => {
      try {
        const names: string[] = [];

        // 1. Rombel pada tahun ajaran aktif (Cloudflare D1)
        const [years, kelasTahunAktif] = await Promise.all([
          akademikApi.listTahunAjaran(),
          akademikApi.listKelas()
        ]);
        const activeYearId = (years.find(y => y.isActive) || {}).id || '';

        if (activeYearId) {
          kelasTahunAktif.forEach((c: AkademikKelas) => {
            if (c.academicYearId === activeYearId && c.name) {
              names.push(c.name.trim());
            }
          });
        }

        // 2. Kelas dari data induk santri agar tetap lengkap (Cloudflare D1)
        const students = await getStudents(true);
        students.forEach((s: any) => {
          if (s.status !== 'Lulus' && s.status !== 'Non-Aktif' && s.kelas) {
            const isBoarding = s.dormitory && s.dormitory.trim() !== '' && s.dormitory.toLowerCase() !== 'non asrama';
            const tingkatUp = (s.tingkat || '').toUpperCase().trim();
            const isTargetTingkat = tingkatUp.includes('SMP') || tingkatUp.includes('SMA') || tingkatUp === 'MTA' || ['SMPITA', 'SMAITA', 'MTA'].includes(tingkatUp);

            if (isBoarding && isTargetTingkat) {
              const cleanedClass = s.kelas.trim();
              if (cleanedClass) {
                names.push(cleanedClass);
              }
            }
          }
        });

        // 3. Keep unique names and sort them
        const uniqueNames = Array.from(new Set(names)).sort((a, b) =>
          a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
        );
        setClassroomList(uniqueNames);
      } catch (err) {
        console.error("Error fetching classrooms:", err);
      }
    };
    fetchClassrooms();
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormState(prev => ({
      ...prev,
      [name]: value === '' ? undefined : Number(value),
    }));
  };

  const handleToggleDaySchedule = (dayKey: string, enabled: boolean) => {
    setFormState(prev => {
      const currentDaily = { ...(prev.absenPagi_dailySchedules || {}) };
      const existing = currentDaily[dayKey] || {
        enabled: false,
        deadlineHour: prev.absenPagi_deadlineHour ?? 7,
        deadlineMinute: prev.absenPagi_deadlineMinute ?? 10,
        violationPoints: prev.absenPagi_violationPoints ?? 1,
      };

      currentDaily[dayKey] = {
        ...existing,
        enabled,
      };

      return {
        ...prev,
        absenPagi_dailySchedules: currentDaily,
      };
    });
  };

  const handleDayScheduleChange = (dayKey: string, field: 'deadlineHour' | 'deadlineMinute' | 'violationPoints', value: string) => {
    const numVal = value === '' ? 0 : Number(value);
    setFormState(prev => {
      const currentDaily = { ...(prev.absenPagi_dailySchedules || {}) };
      const existing = currentDaily[dayKey] || {
        enabled: true,
        deadlineHour: prev.absenPagi_deadlineHour ?? 7,
        deadlineMinute: prev.absenPagi_deadlineMinute ?? 10,
        violationPoints: prev.absenPagi_violationPoints ?? 1,
      };

      currentDaily[dayKey] = {
        ...existing,
        [field]: numVal,
      };

      return {
        ...prev,
        absenPagi_dailySchedules: currentDaily,
      };
    });
  };

  const handleOpenAddModal = () => {
    setEditingSchedule({
      id: `schedule_${Date.now()}`,
      name: '',
      targetClasses: [],
      startDate: '',
      startTime: '07:30',
      endDate: '',
      endTime: '17:00',
      violationPoints: 5,
      violationSanction: '',
      isActive: true
    });
    setIsModalOpen(true);
  };

  const handleOpenEditModal = (schedule: KembaliPondokSchedule) => {
    setEditingSchedule({ ...schedule });
    setIsModalOpen(true);
  };

  const handleDeleteSchedule = async (scheduleId: string) => {
    const confirmed = await confirm({
      title: 'Hapus jadwal kedatangan?',
      description: 'Jadwal ini akan dihapus dari daftar. Simpan pengaturan untuk menerapkan perubahan.',
      confirmLabel: 'Hapus',
      tone: 'danger',
    });
    if (!confirmed) return;
    const currentSchedules = formState.kembaliPondokSchedules || [];
    const updated = currentSchedules.filter(s => s.id !== scheduleId);
    setFormState(prev => ({
      ...prev,
      kembaliPondokSchedules: updated
    }));
  };

  const handleToggleScheduleActive = (scheduleId: string, currentActive: boolean) => {
    const currentSchedules = formState.kembaliPondokSchedules || [];
    const updated = currentSchedules.map(s => {
      if (s.id === scheduleId) {
        return { ...s, isActive: !currentActive };
      }
      return s;
    });
    setFormState(prev => ({
      ...prev,
      kembaliPondokSchedules: updated
    }));
  };

  const handleSaveSchedule = () => {
    if (!editingSchedule?.name || !editingSchedule?.startDate || !editingSchedule?.endDate) {
      toast({ title: 'Mohon lengkapi data wajib (Nama, Tanggal Mulai, Tanggal Selesai)', variant: 'warning' });
      return;
    }
    if (!editingSchedule.targetClasses || editingSchedule.targetClasses.length === 0) {
      toast({ title: 'Mohon pilih minimal satu target kelas!', variant: 'warning' });
      return;
    }

    const currentSchedules = [...(formState.kembaliPondokSchedules || [])];
    const index = currentSchedules.findIndex(s => s.id === editingSchedule.id);

    if (index >= 0) {
      currentSchedules[index] = editingSchedule as KembaliPondokSchedule;
    } else {
      currentSchedules.push(editingSchedule as KembaliPondokSchedule);
    }

    setFormState(prev => ({
      ...prev,
      kembaliPondokSchedules: currentSchedules
    }));
    setIsModalOpen(false);
    setEditingSchedule(null);
  };

  const handleToggleClass = (className: string) => {
    if (!editingSchedule) return;
    const currentClasses = editingSchedule.targetClasses || [];
    const updated = currentClasses.includes(className)
      ? currentClasses.filter(c => c !== className)
      : [...currentClasses, className];
    setEditingSchedule(prev => ({
      ...prev,
      targetClasses: updated
    }));
  };

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await updateSettings(formState);
      toast({
        title: 'Pengaturan berhasil disimpan',
        variant: 'success'
      });
    } catch (error) {
      console.error("Error saving attendance settings:", error);
      toast({
        title: 'Gagal menyimpan pengaturan',
        variant: 'destructive',
      });
    } finally {
      setIsSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/4" />
        <Skeleton className="h-24 w-full" />
        <Skeleton className="h-8 w-1/4" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* CARD 1: ABSEN PAGI */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span>Pengaturan Keterlambatan Absen Pagi</span>
          </CardTitle>
          <CardDescription>
            Atur batas waktu standar dan jadwal khusus per hari (Senin s.d. Ahad) untuk keterlambatan absen pagi santri.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* 1. Jam Standar / Default */}
          <div className="bg-slate-50 dark:bg-slate-900/50 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200">Jam Batas Standar (Default)</h4>
                <p className="text-xs text-slate-500">Berlaku untuk semua hari yang tidak memiliki pengaturan khusus.</p>
              </div>
              <Badge variant="outline" className="bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border-emerald-300">
                Default: {String(formState.absenPagi_deadlineHour ?? 7).padStart(2, '0')}:{String(formState.absenPagi_deadlineMinute ?? 10).padStart(2, '0')} WIB
              </Badge>
            </div>
            
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="absenPagi_deadlineHour">Batas Jam</Label>
                <Input
                  id="absenPagi_deadlineHour"
                  name="absenPagi_deadlineHour"
                  type="number"
                  min="0"
                  max="23"
                  value={formState.absenPagi_deadlineHour ?? ''}
                  onChange={handleInputChange}
                  placeholder="Contoh: 7"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="absenPagi_deadlineMinute">Batas Menit</Label>
                <Input
                  id="absenPagi_deadlineMinute"
                  name="absenPagi_deadlineMinute"
                  type="number"
                  min="0"
                  max="59"
                  value={formState.absenPagi_deadlineMinute ?? ''}
                  onChange={handleInputChange}
                  placeholder="Contoh: 10"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="absenPagi_violationPoints">Poin Pelanggaran</Label>
                <Input
                  id="absenPagi_violationPoints"
                  name="absenPagi_violationPoints"
                  type="number"
                  min="0"
                  value={formState.absenPagi_violationPoints ?? ''}
                  onChange={handleInputChange}
                  placeholder="Contoh: 1"
                />
              </div>
            </div>
          </div>

          {/* 2. Jadwal Khusus per Hari */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-sm font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Calendar className="w-4 h-4 text-emerald-600" />
                  <span>Jadwal Khusus Hari Tertentu (Opsional)</span>
                </h4>
                <p className="text-xs text-slate-500">
                  Aktifkan switch pada hari yang memerlukan batas waktu berbeda (misal: Jumat jam 06:45 atau Senin jam 07:00).
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5">
              {DAYS_OF_WEEK.map(day => {
                const daySched = formState.absenPagi_dailySchedules?.[day.key];
                const isEnabled = daySched?.enabled ?? false;
                const dHour = daySched?.deadlineHour ?? formState.absenPagi_deadlineHour ?? 7;
                const dMin = daySched?.deadlineMinute ?? formState.absenPagi_deadlineMinute ?? 10;
                const dPoints = daySched?.violationPoints ?? formState.absenPagi_violationPoints ?? 1;

                return (
                  <div
                    key={day.key}
                    className={`p-3.5 rounded-xl border transition-all ${
                      isEnabled
                        ? 'bg-emerald-50/70 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800/60 shadow-sm'
                        : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-slate-300'
                    }`}
                  >
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <Switch
                          id={`switch_day_${day.key}`}
                          checked={isEnabled}
                          onCheckedChange={checked => handleToggleDaySchedule(day.key, checked)}
                        />
                        <div>
                          <Label htmlFor={`switch_day_${day.key}`} className="font-bold text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                            Hari {day.label}
                          </Label>
                          <div className="text-[11px] text-slate-500">
                            {isEnabled ? (
                              <span className="text-emerald-700 dark:text-emerald-400 font-semibold">
                                Batas Khusus: {String(dHour).padStart(2, '0')}:{String(dMin).padStart(2, '0')} WIB (+{dPoints} poin)
                              </span>
                            ) : (
                              <span>Mengikuti jam standar default</span>
                            )}
                          </div>
                        </div>
                      </div>

                      {isEnabled && (
                        <div className="flex items-center gap-3 pt-2 md:pt-0 border-t md:border-t-0 border-emerald-200/60">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Jam:</span>
                            <Input
                              type="number"
                              min="0"
                              max="23"
                              value={dHour}
                              onChange={e => handleDayScheduleChange(day.key, 'deadlineHour', e.target.value)}
                              className="w-16 h-8 text-xs text-center font-bold bg-white dark:bg-slate-950"
                            />
                            <span className="font-bold text-slate-400">:</span>
                            <Input
                              type="number"
                              min="0"
                              max="59"
                              value={dMin}
                              onChange={e => handleDayScheduleChange(day.key, 'deadlineMinute', e.target.value)}
                              className="w-16 h-8 text-xs text-center font-bold bg-white dark:bg-slate-950"
                            />
                            <span className="text-[11px] font-semibold text-slate-500">WIB</span>
                          </div>

                          <div className="flex items-center gap-1.5">
                            <span className="text-xs text-slate-600 dark:text-slate-400 font-medium">Poin:</span>
                            <Input
                              type="number"
                              min="0"
                              value={dPoints}
                              onChange={e => handleDayScheduleChange(day.key, 'violationPoints', e.target.value)}
                              className="w-16 h-8 text-xs text-center font-bold bg-white dark:bg-slate-950"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {/* CARD 2: KEMBALI PONDOK (MULTI-SCHEDULE) */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
          <div>
            <CardTitle>Pengaturan Kehadiran Kembali ke Pondok (Asrama)</CardTitle>
            <CardDescription>Kelola beberapa jadwal kedatangan santri asrama kembali ke pondok secara dinamis.</CardDescription>
          </div>
          <Button onClick={handleOpenAddModal} size="sm" className="bg-emerald-600 hover:bg-emerald-700 text-white flex items-center gap-1.5 rounded-xl px-4 py-2 font-bold text-xs shadow-lg shadow-emerald-500/10">
            <Plus className="h-4 w-4" />
            Tambah Jadwal
          </Button>
        </CardHeader>
        <CardContent className="space-y-4">
          {(!formState.kembaliPondokSchedules || formState.kembaliPondokSchedules.length === 0) ? (
            <div className="text-center py-8 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <Calendar className="mx-auto h-8 w-8 text-slate-400 mb-2" />
              <p className="text-sm font-bold text-slate-500">Belum ada jadwal kedatangan dikonfigurasi.</p>
              <p className="text-xs text-slate-400 mt-1">Klik tombol "Tambah Jadwal" untuk membuat jadwal baru.</p>
            </div>
          ) : (
            <div className="overflow-hidden border border-slate-100 rounded-2xl shadow-sm">
              <div className="overflow-x-auto">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-[9px] font-black uppercase text-slate-450 tracking-wider border-b border-slate-100">
                    <tr>
                      <th className="px-4 py-3">Nama Jadwal</th>
                      <th className="px-4 py-3">Target Kelas</th>
                      <th className="px-4 py-3">Mulai Absen</th>
                      <th className="px-4 py-3">Batas Absen (Deadline)</th>
                      <th className="px-4 py-3 text-center">Poin</th>
                      <th className="px-4 py-3">Sanksi Tambahan</th>
                      <th className="px-4 py-3 text-center">Status</th>
                      <th className="px-4 py-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-bold">
                    {formState.kembaliPondokSchedules.map((schedule) => {
                      const isScheduleActive = schedule.isActive !== false;
                      return (
                      <tr key={schedule.id} className={`hover:bg-slate-50/30 transition-colors ${isScheduleActive ? 'text-slate-700' : 'text-slate-400 opacity-60 bg-slate-50/50'}`}>
                        <td className="px-4 py-3 text-slate-800 font-extrabold max-w-[150px] truncate" title={schedule.name}>
                          {schedule.name}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap gap-1 max-w-[200px]">
                            {schedule.targetClasses.map((cls) => (
                              <span key={cls} className="text-[8px] font-black bg-slate-100 text-slate-500 border border-slate-200/50 px-1.5 py-0.5 rounded-lg">
                                {cls}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-650">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-400" />
                            {schedule.startDate}
                          </div>
                          <div className="flex items-center gap-1.5 text-[9px] text-slate-400 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {schedule.startTime} WIB
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-650">
                          <div className="flex items-center gap-1.5">
                            <Calendar className="h-3.5 w-3.5 text-slate-450" />
                            {schedule.endDate}
                          </div>
                          <div className="flex items-center gap-1.5 text-[9px] text-slate-400 mt-0.5">
                            <Clock className="h-3 w-3" />
                            {schedule.endTime} WIB
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="inline-block bg-rose-50 text-rose-500 border border-rose-100 px-2 py-0.5 rounded-full font-black text-[10px]">
                            {schedule.violationPoints} pt
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-500 max-w-[150px] truncate" title={schedule.violationSanction}>
                          {schedule.violationSanction || '-'}
                        </td>
                        <td className="px-4 py-3 text-center">
                          <Switch 
                            checked={isScheduleActive} 
                            onCheckedChange={() => handleToggleScheduleActive(schedule.id, isScheduleActive)} 
                          />
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleOpenEditModal(schedule)}
                              className="h-7 w-7 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-lg"
                            >
                              <Edit2 className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => handleDeleteSchedule(schedule.id)}
                              className="h-7 w-7 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    )})}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* SAVE SETTINGS BUTTON */}
      <div className="flex justify-end">
        <Button onClick={handleSave} disabled={isSaving} className="bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-bold shadow-lg shadow-blue-500/10 active:scale-95 transition-all">
          <Save className="mr-2 h-4 w-4" />
          {isSaving ? 'Menyimpan...' : 'Simpan Semua Pengaturan'}
        </Button>
      </div>

      {/* ADD/EDIT SCHEDULE DIALOG */}
      <Dialog open={isModalOpen} onOpenChange={setIsModalOpen}>
        <DialogContent className="sm:max-w-[500px] max-h-[85vh] overflow-y-auto rounded-3xl p-6 border-slate-100 shadow-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-extrabold text-slate-800">
              {editingSchedule?.id && formState.kembaliPondokSchedules?.some(s => s.id === editingSchedule.id)
                ? 'Edit Jadwal Kedatangan'
                : 'Tambah Jadwal Kedatangan'}
            </DialogTitle>
          </DialogHeader>

          {editingSchedule && (
            <div className="space-y-4 py-4 text-xs font-bold text-slate-700">
              {/* Nama Jadwal */}
              <div className="space-y-1.5">
                <Label htmlFor="sched_name" className="text-slate-600 font-extrabold">Nama Jadwal</Label>
                <Input
                  id="sched_name"
                  type="text"
                  placeholder="Contoh: Jadwal Kembali Kelas 7 & MTA 1"
                  value={editingSchedule.name || ''}
                  onChange={(e) => setEditingSchedule(prev => ({ ...prev, name: e.target.value }))}
                  className="rounded-xl border-slate-200/80 text-xs font-bold"
                />
              </div>

              {/* Range Mulai */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sched_startDate" className="text-slate-600 font-extrabold">Tanggal Mulai Absen</Label>
                  <Input
                    id="sched_startDate"
                    type="date"
                    value={editingSchedule.startDate || ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, startDate: e.target.value }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sched_startTime" className="text-slate-600 font-extrabold">Jam Mulai Absen</Label>
                  <Input
                    id="sched_startTime"
                    type="time"
                    value={editingSchedule.startTime || ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, startTime: e.target.value }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Range Deadline */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sched_endDate" className="text-slate-600 font-extrabold">Tanggal Batas Absen</Label>
                  <Input
                    id="sched_endDate"
                    type="date"
                    value={editingSchedule.endDate || ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, endDate: e.target.value }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sched_endTime" className="text-slate-600 font-extrabold">Jam Batas Absen</Label>
                  <Input
                    id="sched_endTime"
                    type="time"
                    value={editingSchedule.endTime || ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, endTime: e.target.value }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Poin & Sanksi */}
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <Label htmlFor="sched_points" className="text-slate-600 font-extrabold">Poin Pelanggaran</Label>
                  <Input
                    id="sched_points"
                    type="number"
                    min="0"
                    placeholder="5"
                    value={editingSchedule.violationPoints ?? ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, violationPoints: Number(e.target.value) }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="sched_sanction" className="text-slate-600 font-extrabold">Sanksi Tambahan</Label>
                  <Input
                    id="sched_sanction"
                    type="text"
                    placeholder="Contoh: Bawa 1 sak semen"
                    value={editingSchedule.violationSanction || ''}
                    onChange={(e) => setEditingSchedule(prev => ({ ...prev, violationSanction: e.target.value }))}
                    className="rounded-xl border-slate-200/80 text-xs font-bold"
                  />
                </div>
              </div>

              {/* Status Aktif */}
              <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-2">
                <div className="space-y-0.5">
                  <Label className="text-slate-600 font-extrabold">Status Jadwal</Label>
                  <p className="text-[10px] text-slate-500">Jadwal yang dinonaktifkan tidak akan berlaku bagi santri.</p>
                </div>
                <Switch
                  checked={editingSchedule.isActive !== false}
                  onCheckedChange={(checked) => setEditingSchedule(prev => ({ ...prev, isActive: checked }))}
                />
              </div>

              {/* Target Kelas */}
              <div className="space-y-2 border-t border-slate-100 pt-3">
                <Label className="text-slate-600 font-extrabold">Pilih Target Kelas</Label>
                {classroomList.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground">Tidak ada kelas aktif ditemukan.</p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5 max-h-[140px] overflow-y-auto p-2 bg-slate-50/50 border border-slate-100 rounded-2xl">
                    {classroomList.map((cls) => {
                      const isChecked = editingSchedule.targetClasses?.includes(cls) || false;
                      return (
                        <div key={cls} className="flex items-center gap-1.5">
                          <Checkbox
                            id={`chk-${cls}`}
                            checked={isChecked}
                            onCheckedChange={() => handleToggleClass(cls)}
                          />
                          <label htmlFor={`chk-${cls}`} className="text-[10px] font-bold text-slate-650 cursor-pointer select-none">
                            {cls}
                          </label>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          <DialogFooter className="mt-4 gap-2">
            <Button variant="ghost" onClick={() => setIsModalOpen(false)} className="rounded-xl text-slate-500 font-bold hover:bg-slate-50">
              Batal
            </Button>
            <Button onClick={handleSaveSchedule} className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/10">
              Simpan Jadwal
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};