import React, { useState, useMemo, useEffect } from 'react';
import {
  X, Search, User, MapPin, CalendarDays, Check, Plus,
  AlertCircle, UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import {
  type PiketGuru,
  type PiketShift,
  type PiketLokasi,
  type PiketJadwal,
  HARI,
  lokasiCocokShift,
} from '@/hooks/usePiketScheduler';

interface PiketAddModalProps {
  open: boolean;
  onClose: () => void;
  initialHari: string;
  initialShiftId?: string;
  initialLokasiId?: string;
  initialGuruId?: string | null;
  gurus: PiketGuru[];
  shifts: PiketShift[];
  lokasis: PiketLokasi[];
  jadwals: PiketJadwal[];
  bebanPerGuru: Record<string, number>;
  onAssign: (guruId: string, hari: string, shiftId: string, lokasiId: string) => Promise<boolean>;
  onHariChange?: (hari: string) => void;
}

export default function PiketAddModal({
  open,
  onClose,
  initialHari,
  initialShiftId,
  initialLokasiId,
  initialGuruId,
  gurus,
  shifts,
  lokasis,
  jadwals,
  bebanPerGuru,
  onAssign,
  onHariChange,
}: PiketAddModalProps) {
  const { toast } = useToast();

  const [targetHari, setTargetHari] = useState(initialHari);
  const [targetShiftId, setTargetShiftId] = useState(initialShiftId || (shifts[0]?.id ?? ''));
  const [targetLokasiId, setTargetLokasiId] = useState(initialLokasiId || '');
  const [targetGuruId, setTargetGuruId] = useState<string | null>(initialGuruId || null);

  const [searchQuery, setSearchQuery] = useState('');
  const [genderFilter, setGenderFilter] = useState<'all' | 'L' | 'P'>('all');
  const [hanyaKosong, setHanyaKosong] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Sync state saat modal dibuka kembali
  useEffect(() => {
    if (open) {
      setTargetHari(initialHari);
      const validShiftId = initialShiftId || (shifts[0]?.id ?? '');
      setTargetShiftId(validShiftId);
      setTargetLokasiId(initialLokasiId || '');
      setTargetGuruId(initialGuruId || null);
      setSearchQuery('');
      setGenderFilter('all');
      setHanyaKosong(false);
      setIsSubmitting(false);
    }
  }, [open, initialHari, initialShiftId, initialLokasiId, initialGuruId, shifts]);

  // Handle escape key
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  const activeShift = useMemo(
    () => shifts.find(s => s.id === targetShiftId) || shifts[0],
    [shifts, targetShiftId]
  );

  // Filter lokasi yang valid untuk shift aktif
  const validLokasis = useMemo(() => {
    if (!activeShift) return [];
    return lokasis.filter(lok => lokasiCocokShift(lok, activeShift));
  }, [lokasis, activeShift]);

  // Pastikan lokasi terpilih valid untuk shift yang sedang aktif
  useEffect(() => {
    if (validLokasis.length > 0) {
      const exists = validLokasis.some(l => l.id === targetLokasiId);
      if (!exists) {
        setTargetLokasiId(validLokasis[0].id);
      }
    } else {
      setTargetLokasiId('');
    }
  }, [validLokasis, targetLokasiId]);

  // Daftar guru aktif
  const guruAktif = useMemo(() => gurus.filter(g => g.aktif), [gurus]);

  const jumlahBelumTerjadwal = useMemo(
    () => guruAktif.filter(g => (bebanPerGuru[g.id] || 0) === 0).length,
    [guruAktif, bebanPerGuru]
  );

  // Filter pencarian dan chip
  const filteredGurus = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    return guruAktif.filter(g => {
      if (q && !g.nama.toLowerCase().includes(q)) return false;
      if (genderFilter !== 'all' && g.gender !== genderFilter) return false;
      if (hanyaKosong && (bebanPerGuru[g.id] || 0) > 0) return false;
      return true;
    });
  }, [guruAktif, searchQuery, genderFilter, hanyaKosong, bebanPerGuru]);

  const selectedGuru = useMemo(
    () => (targetGuruId ? gurus.find(g => g.id === targetGuruId) || null : null),
    [targetGuruId, gurus]
  );

  const selectedLokasi = useMemo(
    () => (targetLokasiId ? lokasis.find(l => l.id === targetLokasiId) || null : null),
    [targetLokasiId, lokasis]
  );

  // Cek apakah guru yang dipilih sudah ditugaskan di slot hari + shift + lokasi ini
  const isAlreadyAssignedInThisSlot = useMemo(() => {
    if (!targetGuruId || !targetHari || !targetShiftId || !targetLokasiId) return false;
    return jadwals.some(
      j =>
        j.hari === targetHari &&
        j.shift_id === targetShiftId &&
        j.lokasi_id === targetLokasiId &&
        j.guru_id === targetGuruId
    );
  }, [jadwals, targetHari, targetShiftId, targetLokasiId, targetGuruId]);

  // Helper untuk melihat daftar petugas saat ini di suatu lokasi
  const getExistingAssignees = (lokasiId: string) => {
    return jadwals
      .filter(
        j =>
          j.hari === targetHari &&
          j.shift_id === targetShiftId &&
          j.lokasi_id === lokasiId
      )
      .map(j => {
        const g = gurus.find(guru => guru.id === j.guru_id);
        return {
          id: j.id,
          nama: g?.nama || 'Petugas',
          guru_id: j.guru_id,
        };
      });
  };

  const handleHariChange = (newHari: string) => {
    setTargetHari(newHari);
    if (onHariChange) onHariChange(newHari);
  };

  const handleSubmit = async () => {
    if (!targetGuruId) {
      toast({ title: 'Pilih guru terlebih dahulu', variant: 'destructive' });
      return;
    }
    if (!targetShiftId) {
      toast({ title: 'Pilih shift terlebih dahulu', variant: 'destructive' });
      return;
    }
    if (!targetLokasiId) {
      toast({ title: 'Pilih lokasi terlebih dahulu', variant: 'destructive' });
      return;
    }
    if (isAlreadyAssignedInThisSlot) {
      toast({
        title: 'Sudah Ditugaskan',
        description: `${selectedGuru?.nama} sudah bertugas di lokasi ini untuk shift tersebut.`,
        variant: 'destructive',
      });
      return;
    }

    try {
      setIsSubmitting(true);
      const success = await onAssign(targetGuruId, targetHari, targetShiftId, targetLokasiId);
      if (success) {
        onClose();
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-900/60 backdrop-blur-sm animate-in fade-in duration-200">
      {/* Backdrop click to close */}
      <div
        className="fixed inset-0 cursor-default"
        aria-hidden="true"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="relative w-full sm:max-w-2xl md:max-w-3xl max-h-[92dvh] sm:max-h-[88vh] bg-white dark:bg-card rounded-t-[2rem] sm:rounded-3xl shadow-2xl border border-slate-100 dark:border-border flex flex-col overflow-hidden z-10 animate-in slide-in-from-bottom-4 sm:zoom-in-95 duration-200">
        
        {/* Mobile Pull Handle */}
        <div className="sm:hidden w-12 h-1.5 rounded-full bg-slate-200 dark:bg-muted mx-auto mt-2.5 mb-1" />

        {/* Header */}
        <div className="px-4 sm:px-6 pt-3 pb-3 border-b border-slate-100 dark:border-border bg-white/95 dark:bg-card/95 backdrop-blur shrink-0">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-100 dark:border-emerald-800 flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-base sm:text-lg font-black text-slate-900 dark:text-slate-50 truncate">
                    Atur Jadwal Piket
                  </h3>
                  <span className="hidden xs:inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-emerald-100/70 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200">
                    {targetHari}
                  </span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300 font-medium truncate">
                  Pilih petugas, shift, dan lokasi untuk jadwal piket
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-slate-600 dark:text-slate-300 hover:text-slate-700 hover:bg-slate-100 dark:hover:bg-muted transition-colors"
              aria-label="Tutup modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Hari Selector Pills */}
          <div className="mt-3 flex items-center gap-1.5 overflow-x-auto pb-0.5 hide-scrollbar">
            <span className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 shrink-0 mr-1">
              Hari:
            </span>
            {HARI.map(h => {
              const isActive = targetHari === h;
              return (
                <button
                  key={h}
                  type="button"
                  onClick={() => handleHariChange(h)}
                  className={`px-3 py-1 rounded-xl text-xs font-bold transition-all shrink-0 ${
                    isActive
                      ? 'bg-emerald-600 text-white shadow-sm shadow-emerald-600/30'
                      : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 hover:bg-slate-200/80 hover:text-slate-800'
                  }`}
                >
                  {h}
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5 overscroll-contain">
          
          {/* SECTION 1: PILIH GURU */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-black flex items-center justify-center">
                  1
                </span>
                Pilih Guru / Petugas
              </label>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {filteredGurus.length} guru ditemukan
              </span>
            </div>

            {/* Selected Guru Highlight Box */}
            {selectedGuru && (
              <div className="mb-3 p-3 rounded-2xl bg-gradient-to-r from-emerald-50 to-teal-50/60 border border-emerald-200/90 dark:border-emerald-800 flex items-center justify-between gap-3 shadow-sm animate-in fade-in duration-150">
                <div className="min-w-0 flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center font-bold text-sm shrink-0 shadow-sm shadow-emerald-600/20">
                    <UserCheck className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-extrabold text-slate-900 dark:text-slate-50 text-sm truncate leading-snug">
                      {selectedGuru.nama}
                    </p>
                    <div className="flex items-center gap-2 mt-0.5">
                      <span className="text-[10px] font-bold text-emerald-800 dark:text-emerald-200 bg-emerald-100/80 dark:bg-emerald-950/40 px-2 py-0.5 rounded-md">
                        {selectedGuru.gender === 'L' ? 'Ikhwan' : 'Akhwat'}
                      </span>
                      <span className="text-[10px] font-bold text-slate-600 dark:text-slate-300">
                        Beban piket: {bebanPerGuru[selectedGuru.id] || 0}x
                      </span>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setTargetGuruId(null)}
                  className="px-2.5 py-1.5 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-white/80 border border-transparent hover:border-slate-200 transition-colors shrink-0"
                >
                  Ganti
                </button>
              </div>
            )}

            {/* Search and Filters */}
            <div className="space-y-2 mb-2.5">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-600 dark:text-slate-300" />
                <input
                  type="text"
                  placeholder="Ketik nama guru (gelar lengkap tetap dicari)…"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="w-full pl-9 pr-8 py-2 bg-slate-50 dark:bg-muted/50 hover:bg-white dark:hover:bg-muted focus:bg-white dark:focus:bg-card border border-slate-200 dark:border-border rounded-xl text-xs font-medium focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-600 dark:text-slate-300 hover:text-slate-600 rounded-lg"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                {([
                  { id: 'all' as const, label: 'Semua' },
                  { id: 'L' as const, label: 'Ikhwan' },
                  { id: 'P' as const, label: 'Akhwat' },
                ]).map(item => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setGenderFilter(item.id)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                      genderFilter === item.id
                        ? 'bg-primary text-primary-foreground shadow-sm'
                        : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 hover:bg-slate-200/70'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setHanyaKosong(!hanyaKosong)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                    hanyaKosong
                      ? 'bg-amber-600 text-white shadow-sm'
                      : 'bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-200 border border-amber-200/80 dark:border-amber-800 hover:bg-amber-100/70 dark:hover:bg-amber-900/40'
                  }`}
                >
                  Belum terjadwal ({jumlahBelumTerjadwal})
                </button>
              </div>
            </div>

            {/* Guru List */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 sm:max-h-56 overflow-y-auto pr-1">
              {filteredGurus.map(guru => {
                const isSelected = targetGuruId === guru.id;
                const beban = bebanPerGuru[guru.id] || 0;
                return (
                  <button
                    key={guru.id}
                    type="button"
                    onClick={() => setTargetGuruId(guru.id)}
                    className={`text-left p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2 touch-manipulation ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                        : 'bg-white dark:bg-card border-slate-200/90 dark:border-border text-slate-700 dark:text-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <div className="min-w-0 flex items-center gap-2">
                      <div
                        className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 text-xs font-bold ${
                          isSelected
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <User className="w-3.5 h-3.5" />
                      </div>
                      <div className="min-w-0">
                        {/* Nama lengkap resmi dengan gelar UTUH sesuai aturan sistem */}
                        <p className="text-xs font-bold truncate leading-tight">
                          {guru.nama}
                        </p>
                        <span className="text-[10px] text-slate-600 dark:text-slate-300 font-medium">
                          {guru.gender === 'L' ? 'Ikhwan' : 'Akhwat'}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded-md tabular-nums ${
                          beban === 0
                            ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                            : isSelected
                              ? 'bg-emerald-200/70 text-emerald-900 dark:text-emerald-100'
                              : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {beban === 0 ? '0x' : `${beban}x`}
                      </span>
                      {isSelected && (
                        <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                          <Check className="w-3 h-3 stroke-[3]" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}

              {filteredGurus.length === 0 && (
                <div className="col-span-full py-8 text-center text-xs text-slate-600 dark:text-slate-300 font-medium bg-slate-50/60 dark:bg-muted/50 rounded-2xl border border-dashed border-slate-200 dark:border-border">
                  <User className="w-6 h-6 mx-auto mb-1.5 opacity-40" />
                  Tidak ada guru yang sesuai dengan kata kunci atau filter.
                </div>
              )}
            </div>
          </div>

          {/* SECTION 2: PILIH SHIFT */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-black flex items-center justify-center">
                  2
                </span>
                Pilih Shift
              </label>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                {shifts.length} shift
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {shifts.map(shift => {
                const isSelected = targetShiftId === shift.id;
                const locCount = lokasis.filter(l => lokasiCocokShift(l, shift)).length;
                return (
                  <button
                    key={shift.id}
                    type="button"
                    onClick={() => setTargetShiftId(shift.id)}
                    className={`text-left p-2.5 rounded-2xl border transition-all touch-manipulation flex flex-col justify-between ${
                      isSelected
                        ? 'bg-primary text-primary-foreground border-primary shadow-md ring-2 ring-primary/10'
                        : 'bg-white dark:bg-card border-slate-200/90 dark:border-border text-slate-700 dark:text-slate-200 hover:border-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1">
                        <span className="text-xs font-black truncate">{shift.nama}</span>
                        {isSelected && (
                          <span className="w-4 h-4 rounded-full bg-emerald-500 text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5 stroke-[3]" />
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-[10px] font-mono font-medium ${
                          isSelected ? 'text-primary-foreground/80' : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {shift.jam_mulai}–{shift.jam_selesai}
                      </p>
                    </div>

                    <span
                      className={`text-[9px] font-bold mt-2 inline-block ${
                        isSelected ? 'text-primary-foreground/90' : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {locCount} lokasi
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* SECTION 3: PILIH LOKASI */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
                <span className="w-5 h-5 rounded-full bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 text-[10px] font-black flex items-center justify-center">
                  3
                </span>
                Pilih Lokasi Piket
              </label>
              <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                Shift {activeShift?.nama || ''} ({validLokasis.length} lokasi)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 sm:max-h-56 overflow-y-auto pr-1">
              {validLokasis.map(lok => {
                const isSelected = targetLokasiId === lok.id;
                const existing = getExistingAssignees(lok.id);
                const isGuruAlreadyHere = targetGuruId
                  ? existing.some(e => e.guru_id === targetGuruId)
                  : false;

                return (
                  <button
                    key={lok.id}
                    type="button"
                    onClick={() => setTargetLokasiId(lok.id)}
                    className={`text-left p-3 rounded-2xl border transition-all flex flex-col justify-between gap-2 touch-manipulation ${
                      isSelected
                        ? 'bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-500 text-emerald-950 ring-2 ring-emerald-500/20 shadow-sm'
                        : 'bg-white dark:bg-card border-slate-200/90 dark:border-border text-slate-700 dark:text-slate-200 hover:border-emerald-300 hover:bg-emerald-50/30 dark:hover:bg-emerald-950/40'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <div
                          className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 ${
                            isSelected
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <MapPin className="w-3.5 h-3.5" />
                        </div>
                        <p className="font-extrabold text-xs sm:text-sm truncate">
                          {lok.nama}
                        </p>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            existing.length === 0
                              ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                              : isSelected
                                ? 'bg-emerald-200/70 text-emerald-900 dark:text-emerald-100'
                                : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {existing.length === 0 ? 'Kosong' : `${existing.length} Petugas`}
                        </span>
                        {isSelected && (
                          <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                            <Check className="w-3 h-3 stroke-[3]" />
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Informasi Petugas yang Sudah Ditugaskan */}
                    {existing.length > 0 ? (
                      <div className="text-[11px] text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-muted/50 rounded-xl px-2.5 py-1.5 border border-slate-100 dark:border-border">
                        <span className="font-bold text-slate-600 dark:text-slate-300">Saat ini: </span>
                        <span className="truncate">
                          {existing.map(e => e.nama).join(', ')}
                        </span>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 italic">
                        Belum ada petugas di shift ini
                      </p>
                    )}

                    {isGuruAlreadyHere && (
                      <div className="flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 px-2 py-1 rounded-lg border border-amber-200/80 dark:border-amber-800">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>Guru ini sudah terdaftar di lokasi ini</span>
                      </div>
                    )}
                  </button>
                );
              })}

              {validLokasis.length === 0 && (
                <div className="col-span-full py-8 text-center text-xs text-slate-600 dark:text-slate-300 font-medium bg-slate-50/60 dark:bg-muted/50 rounded-2xl border border-dashed border-slate-200 dark:border-border">
                  <MapPin className="w-6 h-6 mx-auto mb-1.5 opacity-40" />
                  Tidak ada lokasi yang cocok untuk shift {activeShift?.nama || 'ini'}.
                </div>
              )}
            </div>
          </div>

        </div>

        {/* Sticky Action Footer */}
        <div className="sticky bottom-0 bg-white/95 dark:bg-card/95 backdrop-blur-md border-t border-slate-100 dark:border-border px-4 sm:px-6 py-3 sm:py-3.5 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 shrink-0 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
          {/* Live Summary */}
          <div className="min-w-0 flex items-center gap-2">
            {selectedGuru && selectedLokasi ? (
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                  Ringkasan Penugasan
                </p>
                <p className="text-xs font-extrabold text-slate-800 dark:text-slate-100 truncate">
                  {selectedGuru.nama} → {selectedLokasi.nama} ({targetHari}, {activeShift?.nama})
                </p>
              </div>
            ) : (
              <p className="text-xs text-slate-600 dark:text-slate-300 font-medium">
                Pilih guru dan lokasi untuk menyimpan penugasan.
              </p>
            )}
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2 shrink-0 justify-end">
            <Button
              type="button"
              variant="ghost"
              onClick={onClose}
              disabled={isSubmitting}
              className="h-10 px-4 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-muted font-bold text-xs"
            >
              Batal
            </Button>

            <Button
              type="button"
              onClick={handleSubmit}
              disabled={
                !targetGuruId ||
                !targetLokasiId ||
                !targetShiftId ||
                isAlreadyAssignedInThisSlot ||
                isSubmitting
              }
              className={`h-10 px-5 rounded-xl font-bold text-xs shadow-md transition-all flex items-center gap-1.5 ${
                isAlreadyAssignedInThisSlot
                  ? 'bg-slate-200 dark:bg-muted text-slate-600 dark:text-slate-300 cursor-not-allowed shadow-none'
                  : 'bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-600/25'
              }`}
            >
              {isSubmitting ? (
                <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Plus className="w-4 h-4" />
              )}
              <span>
                {isAlreadyAssignedInThisSlot ? 'Sudah Terdaftar' : 'Simpan Jadwal'}
              </span>
            </Button>
          </div>
        </div>

      </div>
    </div>
  );
}
