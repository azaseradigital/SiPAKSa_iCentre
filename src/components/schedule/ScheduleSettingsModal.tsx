import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Clock, Settings, Save, Plus, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import type { PengaturanJadwal, SlotWaktu, HariAktif, Institusi, Semester, TipeSlot } from '@/lib/scheduler/types';
import { HARI_LIST } from '@/lib/scheduler/types';
import { savePengaturanJadwal } from '@/services/jadwalService';
import { useToast } from '@/components/ui/use-toast';

interface ScheduleSettingsModalProps {
  open: boolean;
  onClose: () => void;
  pengaturan: PengaturanJadwal;
  onSuccess: (updated: PengaturanJadwal) => void;
}

export const ScheduleSettingsModal: React.FC<ScheduleSettingsModalProps> = ({
  open, onClose, pengaturan, onSuccess
}) => {
  const { toast } = useToast();
  const [saving, setSaving] = useState(false);

  // Mode: 'standar' (semua hari sama) vs 'per_hari' (hari beda jam/JP)
  const [modeBedaHari, setModeBedaHari] = useState<boolean>(
    Boolean(pengaturan.slotWaktuPerHari && Object.keys(pengaturan.slotWaktuPerHari).length > 0)
  );

  // Selected Day tab for editing slots
  const [selectedDayTab, setSelectedDayTab] = useState<HariAktif | 'STANDAR'>('STANDAR');

  // Form State
  const [hariAktif, setHariAktif] = useState<HariAktif[]>(pengaturan.hariAktif || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
  const [slotWaktuStandar, setSlotWaktuStandar] = useState<SlotWaktu[]>(pengaturan.slotWaktu || []);
  const [slotWaktuPerHari, setSlotWaktuPerHari] = useState<Partial<Record<HariAktif, SlotWaktu[]>>>(
    pengaturan.slotWaktuPerHari || {}
  );
  const [jpPrioritasPagi, setJpPrioritasPagi] = useState<number[]>(pengaturan.jpPrioritasPagi || [1, 2, 3]);

  useEffect(() => {
    if (pengaturan) {
      setHariAktif(pengaturan.hariAktif || ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat']);
      setSlotWaktuStandar(pengaturan.slotWaktu || []);
      setSlotWaktuPerHari(pengaturan.slotWaktuPerHari || {});
      setJpPrioritasPagi(pengaturan.jpPrioritasPagi || [1, 2, 3]);
      setModeBedaHari(Boolean(pengaturan.slotWaktuPerHari && Object.keys(pengaturan.slotWaktuPerHari).length > 0));
    }
  }, [pengaturan]);

  const toggleHari = (h: HariAktif) => {
    setHariAktif(prev =>
      prev.includes(h) ? prev.filter(x => x !== h) : [...prev, h]
    );
  };

  // Get current active slots depending on selectedDayTab
  const currentSlots: SlotWaktu[] = selectedDayTab === 'STANDAR' || !modeBedaHari
    ? slotWaktuStandar
    : (slotWaktuPerHari[selectedDayTab] || slotWaktuStandar);

  const updateCurrentSlots = (newSlots: SlotWaktu[]) => {
    if (selectedDayTab === 'STANDAR' || !modeBedaHari) {
      setSlotWaktuStandar(newSlots);
    } else {
      setSlotWaktuPerHari(prev => ({
        ...prev,
        [selectedDayTab]: newSlots
      }));
    }
  };

  const handleSlotChange = (index: number, field: keyof SlotWaktu, value: any) => {
    const next = [...currentSlots];
    next[index] = { ...next[index], [field]: value };
    updateCurrentSlots(next);
  };

  const handleAddSlot = () => {
    const nextJp = currentSlots.length > 0 ? Math.max(...currentSlots.map(s => s.jpKe)) + 1 : 1;
    const lastSlot = currentSlots[currentSlots.length - 1];
    const mulai = lastSlot ? lastSlot.selesai : '07:00';
    updateCurrentSlots([
      ...currentSlots,
      { jpKe: nextJp, mulai, selesai: '07:45', tipe: 'belajar', label: `JP ${nextJp}` }
    ]);
  };

  const handleDeleteSlot = (index: number) => {
    updateCurrentSlots(currentSlots.filter((_, i) => i !== index));
  };

  const handleCopyFromDay = (targetDay: HariAktif | 'STANDAR', sourceDay: HariAktif | 'STANDAR') => {
    let sourceSlots: SlotWaktu[] = [];
    if (sourceDay === 'STANDAR') {
      sourceSlots = slotWaktuStandar;
    } else {
      sourceSlots = slotWaktuPerHari[sourceDay] || slotWaktuStandar;
    }

    if (!sourceSlots || sourceSlots.length === 0) {
      toast({ title: 'Tidak Ada Data', description: `Hari ${sourceDay} belum memiliki data jam/slot`, variant: 'destructive' });
      return;
    }

    const copied = JSON.parse(JSON.stringify(sourceSlots));

    if (targetDay === 'STANDAR') {
      setSlotWaktuStandar(copied);
      toast({ title: '📋 Ter-copy', description: `Jam slot dari hari ${sourceDay} berhasil disalin ke Jam Standar` });
    } else {
      setSlotWaktuPerHari(prev => ({
        ...prev,
        [targetDay]: copied
      }));
      toast({ title: '📋 Ter-copy', description: `Jam slot dari hari ${sourceDay} berhasil disalin ke hari ${targetDay}` });
    }
  };

  const handleSave = async () => {
    if (hariAktif.length === 0) {
      toast({ title: 'Hari Aktif Kosong', description: 'Pilih minimal 1 hari aktif sekolah', variant: 'destructive' });
      return;
    }
    if (slotWaktuStandar.length === 0) {
      toast({ title: 'Slot Waktu Kosong', description: 'Tambahkan minimal 1 slot waktu standar', variant: 'destructive' });
      return;
    }

    setSaving(true);
    try {
      const updated: PengaturanJadwal = {
        ...pengaturan,
        hariAktif,
        slotWaktu: slotWaktuStandar.sort((a, b) => a.jpKe - b.jpKe),
        slotWaktuPerHari: modeBedaHari ? slotWaktuPerHari : {},
        jpPrioritasPagi,
      };
      await savePengaturanJadwal(updated);
      toast({ title: '⚙️ Pengaturan Tersimpan', description: 'Pengaturan jam & hari sekolah berhasil diperbarui' });
      onSuccess(updated);
      onClose();
    } catch (err: any) {
      toast({ title: 'Gagal Menyimpan', description: err?.message || 'Gagal menyimpan ke Firestore', variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="w-[95vw] sm:max-w-3xl max-h-[85vh] sm:max-h-[90vh] flex flex-col p-4 sm:p-6 overflow-hidden gap-3 sm:gap-4">
        <DialogHeader className="space-y-1">
          <DialogTitle className="flex items-center gap-2 text-base sm:text-lg">
            <Clock className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
            Pengaturan Jam &amp; Hari Sekolah ({pengaturan.institusi})
          </DialogTitle>
          <DialogDescription className="text-xs sm:text-sm text-left">
            Atur jam mulai, jam selesai per JP, serta jumlah JP khusus per hari (misal Jumat lebih sedikit JP).
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-5 overflow-y-auto max-h-[calc(85vh-160px)] pr-1 sm:pr-2 py-1">
          {/* 1. Hari Sekolah Aktif */}
          <div className="space-y-2">
            <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              1. Hari Sekolah Aktif
            </Label>
            <div className="flex flex-wrap gap-1.5 sm:gap-2">
              {HARI_LIST.map(h => {
                const isActive = hariAktif.includes(h as HariAktif);
                return (
                  <button
                    key={h}
                    type="button"
                    onClick={() => toggleHari(h as HariAktif)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all flex items-center gap-1.5 ${
                      isActive
                        ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                        : 'bg-background text-muted-foreground border-input hover:bg-muted'
                    }`}
                  >
                    {isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : null}
                    {h}
                  </button>
                );
              })}
            </div>
            <p className="text-[11px] text-muted-foreground">
              Terpilih: <b>{hariAktif.join(', ')}</b> ({hariAktif.length} hari per pekan)
            </p>
          </div>

          {/* 2. Mode Pengaturan JP (Sama Semua Hari vs Beda Per Hari) */}
          <div className="space-y-3 pt-2 border-t">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                2. Pengaturan Jam &amp; Jumlah JP Per Hari
              </Label>

              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
                <button
                  type="button"
                  onClick={() => { setModeBedaHari(false); setSelectedDayTab('STANDAR'); }}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${!modeBedaHari ? 'bg-white dark:bg-slate-700 text-blue-600 shadow-sm' : 'text-slate-500 hover:text-slate-700'}`}
                >
                  ⚙️ Jam Sama Semua Hari
                </button>
                <button
                  type="button"
                  onClick={() => { setModeBedaHari(true); setSelectedDayTab(hariAktif[0] || 'Senin'); }}
                  className={`px-3 py-1 rounded-md text-xs font-bold transition-all ${modeBedaHari ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-600 dark:text-slate-300 hover:text-slate-700'}`}
                >
                  📅 Mode Jam/JP Berbeda Per Hari
                </button>
              </div>
            </div>

            {/* Tab Pilihan Hari Jika Mode Beda Hari Aktif */}
            {modeBedaHari && (
              <div className="p-2.5 rounded-xl bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900 space-y-2">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <span className="text-xs font-bold text-blue-900 dark:text-blue-200">
                    Pilih Hari Untuk Diatur:
                  </span>

                  {/* Dropdown Salin Jam Dari Hari Mana Saja */}
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] font-semibold text-blue-800 dark:text-blue-300">📋 Salin Jam Dari:</span>
                    <Select onValueChange={(srcDay) => handleCopyFromDay(selectedDayTab, srcDay as any)}>
                      <SelectTrigger className="h-7 text-xs w-[160px] bg-white dark:bg-slate-800 border-blue-300 text-blue-900 dark:text-blue-100 font-semibold shadow-xs">
                        <SelectValue placeholder="Pilih Hari Sumber..." />
                      </SelectTrigger>
                      <SelectContent>
                        {selectedDayTab !== 'STANDAR' && <SelectItem value="STANDAR">Jam Standar (Default)</SelectItem>}
                        {hariAktif.filter(h => h !== selectedDayTab).map(h => (
                          <SelectItem key={h} value={h}>Hari {h}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDayTab('STANDAR')}
                    className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all ${selectedDayTab === 'STANDAR' ? 'bg-primary text-primary-foreground border-primary' : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-300 dark:border-border hover:bg-slate-100 dark:hover:bg-muted'}`}
                  >
                    Jam Standar (Default)
                  </button>

                  {hariAktif.map(h => {
                    const hasCustom = Boolean(slotWaktuPerHari[h] && slotWaktuPerHari[h]!.length > 0);
                    const isSelected = selectedDayTab === h;
                    return (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setSelectedDayTab(h)}
                        className={`px-3 py-1 rounded-lg text-xs font-bold border transition-all flex items-center gap-1 ${
                          isSelected
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : hasCustom
                            ? 'bg-blue-100 text-blue-800 border-blue-300 dark:bg-blue-900/50 dark:text-blue-200'
                            : 'bg-white dark:bg-card text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border hover:bg-slate-50 dark:hover:bg-muted/50'
                        }`}
                      >
                        {h}
                        {hasCustom && <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" title="Ada jam khusus" />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Sub-header & Tombol Tambah JP */}
            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                {selectedDayTab === 'STANDAR' || !modeBedaHari
                  ? '⏰ Waktu JP Standar (Berlaku untuk semua hari yang tidak punya jadwal khusus)'
                  : `⏰ Waktu & JP Khusus Hari ${selectedDayTab}`}
              </span>

              <Button size="sm" variant="outline" className="h-7 text-xs shrink-0" onClick={handleAddSlot}>
                <Plus className="w-3.5 h-3.5 mr-1" /> Tambah JP
              </Button>
            </div>

            {/* Tabel Slot Waktu */}
            <div className="border rounded-xl overflow-x-auto text-xs shadow-sm">
              <div className="min-w-[540px] divide-y">
                <div className="grid grid-cols-12 bg-slate-100 dark:bg-slate-800/80 px-3 py-2 font-bold text-slate-700 dark:text-slate-300">
                  <span className="col-span-1 text-center">JP #</span>
                  <span className="col-span-3">Label</span>
                  <span className="col-span-2">Jam Mulai</span>
                  <span className="col-span-2">Jam Selesai</span>
                  <span className="col-span-3">Tipe Slot</span>
                  <span className="col-span-1 text-center">Hapus</span>
                </div>

                {currentSlots.map((slot, idx) => (
                  <div key={idx} className="grid grid-cols-12 px-3 py-2 items-center gap-2 hover:bg-slate-50 dark:hover:bg-slate-900/40">
                    <div className="col-span-1 font-bold text-center bg-slate-100 dark:bg-slate-800 rounded py-1 text-slate-800 dark:text-slate-200">
                      {slot.jpKe}
                    </div>
                    <div className="col-span-3">
                      <Input
                        className="h-8 text-xs"
                        value={slot.label || `JP ${slot.jpKe}`}
                        onChange={e => handleSlotChange(idx, 'label', e.target.value)}
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        className="h-8 text-xs font-mono"
                        type="time"
                        value={slot.mulai}
                        onChange={e => handleSlotChange(idx, 'mulai', e.target.value)}
                      />
                    </div>
                    <div className="col-span-2">
                      <Input
                        className="h-8 text-xs font-mono"
                        type="time"
                        value={slot.selesai}
                        onChange={e => handleSlotChange(idx, 'selesai', e.target.value)}
                      />
                    </div>
                    <div className="col-span-3">
                      <Select
                        value={slot.tipe}
                        onValueChange={v => handleSlotChange(idx, 'tipe', v as TipeSlot)}
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="belajar">📖 Belajar (KBM)</SelectItem>
                          <SelectItem value="eskul">⚽ Ekstrakurikuler (Eskul)</SelectItem>
                          <SelectItem value="istirahat">☕ Istirahat</SelectItem>
                          <SelectItem value="shalat">🕌 Shalat Dzuhur</SelectItem>
                          <SelectItem value="upacara">🚩 Upacara</SelectItem>
                          <SelectItem value="khusus">⭐ Khusus</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="col-span-1 text-center">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-red-500 dark:text-red-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/40"
                        onClick={() => handleDeleteSlot(idx)}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-900 rounded-lg p-3 text-xs text-blue-900 dark:text-blue-200 space-y-1">
              <p className="font-bold flex items-center gap-1.5">
                💡 Ringkasan Waktu Sekolah ({selectedDayTab === 'STANDAR' || !modeBedaHari ? 'Standar' : `Hari ${selectedDayTab}`}):
              </p>
              <p>
                • <b>Jam Mulai:</b> {currentSlots[0]?.mulai || '07:00'} | <b>Jam Selesai:</b> {currentSlots[currentSlots.length - 1]?.selesai || '14:00'}
              </p>
              <p>
                • <b>Jumlah JP KBM (Belajar):</b> {currentSlots.filter(s => s.tipe === 'belajar').length} JP per hari ini
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t">
          <Button variant="outline" onClick={onClose} disabled={saving} className="w-full sm:w-auto h-9 text-xs">Batal</Button>
          <Button onClick={handleSave} disabled={saving} className="w-full sm:w-auto h-9 text-xs bg-blue-600 hover:bg-blue-700 font-bold">
            {saving ? <Save className="w-4 h-4 mr-1 animate-spin" /> : <Save className="w-4 h-4 mr-1" />}
            Simpan Pengaturan Jam
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
