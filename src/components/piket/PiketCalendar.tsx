import React, { useState, useMemo, useEffect } from 'react';
import {
  usePiketScheduler, HARI, lokasiCocokShift, namaHariIni,
} from '@/hooks/usePiketScheduler';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragOverlay,
  useDroppable,
} from '@dnd-kit/core';
import {
  SortableContext,
  verticalListSortingStrategy,
  useSortable,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  MapPin, X, Search, Undo2, Redo2, Plus, Check,
  Clock, UserCheck, User, CalendarClock, MoreHorizontal, Copy, Eraser, Moon, Sun, AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useToast } from '@/hooks/use-toast';
import KonfirmasiModal from '@/components/piket/KonfirmasiModal';
import PiketAddModal from '@/components/piket/PiketAddModal';

const HARI_SHORT: Record<string, string> = {
  Senin: 'Sen', Selasa: 'Sel', Rabu: 'Rab', Kamis: 'Kam',
  Jumat: 'Jum', Sabtu: 'Sab', Ahad: 'Ahd',
};

function shortName(nama?: string) {
  if (!nama) return 'Tanpa nama';
  const parts = nama.trim().split(/\s+/);
  if (parts.length <= 2) return nama;
  return `${parts[0]} ${parts[1]}…`;
}

function DraggableGuruCard({
  id, nama, beban, isSelected, onSelect, compact,
}: {
  id: string; nama: string; beban: number; isSelected?: boolean; onSelect?: () => void; compact?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = { transform: CSS.Transform.toString(transform), transition };

  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      {...listeners}
      onClick={() => { if (!isDragging && onSelect) onSelect(); }}
      className={`rounded-xl text-sm font-bold border transition-all flex items-center justify-between gap-2 cursor-pointer active:cursor-grabbing touch-manipulation ${
        compact ? 'px-2.5 py-2' : 'px-3 py-2.5'
      } ${
        isDragging
          ? 'opacity-40 border-emerald-400 scale-[1.02]'
          : isSelected
            ? 'bg-emerald-600 text-white border-emerald-600 shadow-md shadow-emerald-600/20'
            : 'bg-white dark:bg-card border-slate-200/80 dark:border-border text-slate-700 dark:text-slate-200 hover:border-emerald-300 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40'
      }`}
    >
      <span className="truncate">{nama}</span>
      <span className={`shrink-0 text-[10px] font-black rounded-full px-1.5 py-0.5 tabular-nums ${
        isSelected ? 'bg-white/20 text-white'
          : beban === 0 ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
          : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
      }`}>
        {beban === 0 ? 'belum' : `${beban}x`}
      </span>
      {isSelected && (
        <span className="shrink-0 w-5 h-5 rounded-full bg-white/20 text-white flex items-center justify-center">
          <Check className="w-3 h-3 stroke-[3]" />
        </span>
      )}
    </div>
  );
}

function DroppableRow({
  id, children, onClick, highlight,
}: {
  id: string; children: React.ReactNode; onClick?: () => void; highlight?: boolean;
}) {
  const { isOver, setNodeRef } = useDroppable({ id });
  return (
    <div
      ref={setNodeRef}
      onClick={onClick}
      className={`rounded-xl transition-all ${
        isOver
          ? 'ring-2 ring-emerald-500 bg-emerald-50 dark:bg-emerald-950/30'
          : highlight
            ? 'bg-emerald-50/50 dark:bg-emerald-950/30 ring-1 ring-emerald-200'
            : ''
      }`}
    >
      {children}
    </div>
  );
}

function GuruFilter({
  gender, setGender, hanyaKosong, setHanyaKosong, jumlahKosong, query, setQuery,
}: {
  gender: string; setGender: (v: string) => void;
  hanyaKosong: boolean; setHanyaKosong: (v: boolean) => void; jumlahKosong: number;
  query: string; setQuery: (v: string) => void;
}) {
  const chip = (aktif: boolean) => `px-2.5 py-1.5 rounded-lg text-[11px] font-bold touch-manipulation transition-colors ${
    aktif ? 'bg-primary text-primary-foreground' : 'bg-white dark:bg-card border border-slate-200 dark:border-border text-slate-600 dark:text-slate-300'
  }`;
  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-600 dark:text-slate-300" />
        <input
          type="search"
          placeholder="Cari nama guru…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="w-full pl-8 pr-2.5 py-2 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-xl text-xs focus:outline-none focus:border-emerald-500"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        <button type="button" className={chip(gender === 'all')} onClick={() => setGender('all')}>Semua</button>
        <button type="button" className={chip(gender === 'L')} onClick={() => setGender('L')}>Ikhwan</button>
        <button type="button" className={chip(gender === 'P')} onClick={() => setGender('P')}>Akhwat</button>
        <button
          type="button"
          className={chip(hanyaKosong)}
          onClick={() => setHanyaKosong(!hanyaKosong)}
          title="Hanya guru yang belum mendapat jadwal pada periode ini"
        >
          Belum terjadwal ({jumlahKosong})
        </button>
      </div>
    </div>
  );
}

export default function PiketCalendar() {
  const {
    gurus, lokasis, shifts, jadwals, kesiapanHari, bebanPerGuru,
    addJadwal, deleteJadwal, undo, redo, canUndo, canRedo,
    salinHari, kosongkanHari, tandaiLiburHari,
    selectedHari, setSelectedHari, activeShiftId, setActiveShiftId,
  } = usePiketScheduler();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [gender, setGender] = useState('all');
  const [hanyaKosong, setHanyaKosong] = useState(false);
  const [selectedGuruId, setSelectedGuruId] = useState<string | null>(null);
  const [selectedLokasiId, setSelectedLokasiId] = useState('');
  const [addSheetOpen, setAddSheetOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [konfirmasi, setKonfirmasi] = useState<'kosong' | 'libur' | 'aktif' | null>(null);
  const { toast } = useToast();

  const hariIni = namaHariIni();

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor)
  );

  useEffect(() => {
    if (shifts.length > 0 && !activeShiftId) setActiveShiftId(shifts[0].id);
  }, [shifts, activeShiftId]);

  useEffect(() => {
    if (lokasis.length > 0 && !selectedLokasiId) setSelectedLokasiId(lokasis[0].id);
  }, [lokasis, selectedLokasiId]);

  const assignGuruToSlot = async (guru_id: string, hari: string, shift_id: string, lokasi_id: string) => {
    const alreadyAssignedHere = jadwals.find(
      j => j.hari === hari && j.shift_id === shift_id && j.lokasi_id === lokasi_id && j.guru_id === guru_id
    );
    if (alreadyAssignedHere) {
      const guruName = gurus.find(g => g.id === guru_id)?.nama || 'Guru';
      toast({ title: `${guruName} sudah ditugaskan pada lokasi ini` });
      return false;
    }

    const id = await addJadwal({ hari, shift_id, lokasi_id, guru_id, status: 'aktif' });
    if (!id) return false;

    const guruName = gurus.find(g => g.id === guru_id)?.nama || 'Guru';
    const lokasiName = lokasis.find(l => l.id === lokasi_id)?.nama || 'Lokasi';
    toast({ title: 'Jadwal ditambahkan', description: `${guruName} → ${hari}, ${lokasiName}. Bisa dibatalkan dengan Undo.` });
    setAddSheetOpen(false);
    return true;
  };

  const handleDragEnd = async (event: any) => {
    const { active, over } = event;
    setActiveId(null);
    if (!over) return;
    const parts = String(over.id).split('|');
    if (parts.length === 3) {
      const [hari, shift_id, lokasi_id] = parts;
      await assignGuruToSlot(active.id, hari, shift_id, lokasi_id);
    }
  };

  const activeGuruName = useMemo(
    () => (activeId ? gurus.find(g => g.id === activeId)?.nama || 'Guru' : null),
    [activeId, gurus]
  );
  const selectedGuru = useMemo(
    () => (selectedGuruId ? gurus.find(g => g.id === selectedGuruId) || null : null),
    [selectedGuruId, gurus]
  );

  const guruAktif = useMemo(() => gurus.filter(g => g.aktif), [gurus]);
  const jumlahBelumTerjadwal = useMemo(
    () => guruAktif.filter(g => (bebanPerGuru[g.id] || 0) === 0).length,
    [guruAktif, bebanPerGuru]
  );

  const filteredGurus = useMemo(() => {
    const q = searchQuery.toLowerCase();
    return guruAktif.filter(g => {
      if (g.nama.toLowerCase().indexOf(q) === -1) return false;
      if (gender !== 'all' && g.gender !== gender) return false;
      if (hanyaKosong && (bebanPerGuru[g.id] || 0) > 0) return false;
      return true;
    });
  }, [guruAktif, searchQuery, gender, hanyaKosong, bebanPerGuru]);

  const lokasisForShift = (shiftId: string) => {
    const shift = shifts.find(s => s.id === shiftId);
    return lokasis.filter(lok => lokasiCocokShift(lok, shift));
  };

  const activeShift = shifts.find(s => s.id === activeShiftId) || shifts[0];
  const locsForActive = activeShift ? lokasisForShift(activeShift.id) : [];

  const countByShiftToday = useMemo(() => {
    const m: Record<string, number> = {};
    for (const s of shifts) m[s.id] = 0;
    for (const j of jadwals) {
      if (j.hari === selectedHari && m[j.shift_id] !== undefined) m[j.shift_id] += 1;
    }
    return m;
  }, [jadwals, shifts, selectedHari]);

  const hariSiapLibur = useMemo(
    () => jadwals.some(j => j.hari === selectedHari && j.status === 'libur'),
    [jadwals, selectedHari]
  );

  const dayTotal = jadwals.filter(j => j.hari === selectedHari).length;
  const persiapan = kesiapanHari[selectedHari] || { total: 0, terisi: 0, libur: false };
  const lubang = persiapan.libur ? 0 : Math.max(0, persiapan.total - persiapan.terisi);


  const jalankanKonfirmasi = async () => {
    const jenis = konfirmasi;
    setKonfirmasi(null);
    if (jenis === 'kosong') await kosongkanHari(selectedHari);
    if (jenis === 'libur') await tandaiLiburHari(selectedHari, true);
    if (jenis === 'aktif') await tandaiLiburHari(selectedHari, false);
  };

  const renderAssignees = (items: any[], lok: { id: string; nama: string }) => {
    const isGuruSelectedAlreadyAssigned = selectedGuruId
      ? items.some(item => item.guru_id === selectedGuruId)
      : false;

    return (
      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
        {items.map(item => {
          const guru = gurus.find(g => g.id === item.guru_id);
          const isThis = item.guru_id === selectedGuruId;
          const libur = item.status === 'libur';
          return (
            <span
              key={item.id}
              className={`inline-flex items-center gap-1 pl-2.5 pr-1 py-1 rounded-full text-[11px] font-bold border transition-all ${
                libur
                  ? 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300 border-slate-200 dark:border-border line-through'
                  : isThis
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm ring-2 ring-emerald-300'
                    : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border shadow-sm'
              }`}
            >
              <span className="max-w-[9rem] truncate">{shortName(guru?.nama) || '—'}</span>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); deleteJadwal(item.id); }}
                className={`p-1 rounded-full touch-manipulation transition-colors ${
                  isThis ? 'hover:bg-emerald-700' : 'text-slate-600 dark:text-slate-300 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40'
                }`}
                title={`Hapus ${guru?.nama || 'petugas'} dari ${lok.nama}`}
                aria-label={`Hapus ${guru?.nama || 'petugas'}`}
              >
                <X className="w-3 h-3" />
              </button>
            </span>
          );
        })}

        {/* Tombol Tambah Petugas */}
        {selectedGuru && !isGuruSelectedAlreadyAssigned ? (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              assignGuruToSlot(selectedGuru.id, selectedHari, activeShift.id, lok.id);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 hover:border-emerald-400 transition-colors shadow-sm"
            title={`Tambahkan ${selectedGuru.nama} ke lokasi ini`}
          >
            <Plus className="w-3 h-3 shrink-0" />
            <span>+ Tugaskan {shortName(selectedGuru.nama)}</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setSelectedLokasiId(lok.id);
              setAddSheetOpen(true);
            }}
            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-muted/50 border border-dashed border-slate-300 dark:border-border hover:border-emerald-400 hover:text-emerald-700 hover:bg-emerald-50/70 dark:hover:bg-emerald-950/40 transition-colors"
            title="Tambah petugas ke lokasi ini"
          >
            <Plus className="w-3 h-3 shrink-0" />
            <span>+ Tambah Petugas</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3">
      {/* 7 hari selalu terlihat + indikator titik yang belum terisi */}
      <div className="bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border p-1.5 shadow-sm">
        <div className="grid grid-cols-7 gap-1">
          {HARI.map(hari => {
            const k = kesiapanHari[hari] || { total: 0, terisi: 0, libur: false };
            const kurang = k.total - k.terisi > 0 && !k.libur;
            const active = selectedHari === hari;
            return (
              <button
                key={hari}
                type="button"
                onClick={() => { setSelectedHari(hari); setMenuOpen(false); }}
                className={`relative rounded-xl py-2 sm:py-2.5 text-center touch-manipulation transition-all ${
                  active
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/25'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-muted/50'
                } ${hari === hariIni && !active ? 'ring-1 ring-emerald-300' : ''}`}
              >
                <span className="block text-[10px] sm:text-[11px] font-black tracking-wide">
                  {HARI_SHORT[hari]}
                </span>
                <span className={`block text-[11px] sm:text-xs font-bold mt-0.5 tabular-nums ${
                  active ? 'text-emerald-100' : k.libur ? 'text-slate-600 dark:text-slate-300 italic' : 'text-slate-600 dark:text-slate-300'
                }`}>
                  {k.libur ? 'libur' : `${k.terisi}/${k.total || '—'}`}
                </span>
                {kurang && (
                  <span className={`absolute top-1 right-1 w-1.5 h-1.5 rounded-full ${
                    active ? 'bg-amber-300' : 'bg-amber-400'
                  }`} />
                )}
                {hari === hariIni && (
                  <span className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 text-[7px] font-black uppercase ${
                    active ? 'text-emerald-100' : 'text-emerald-700 dark:text-emerald-400'
                  }`}>ini</span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Header hari + aksi */}
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-black uppercase tracking-[0.14em] text-emerald-700 dark:text-emerald-400">Agenda Harian</p>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-slate-50 leading-none mt-0.5">{selectedHari}</h2>
          <p className="text-xs text-slate-600 dark:text-slate-300 font-medium mt-1">
            {dayTotal} penugasan
            {lubang > 0
              ? ` · ${lubang} titik masih kosong`
              : persiapan.libur
                ? ' · ditandai libur'
                : persiapan.total > 0 ? ' · semua titik terisi' : ''}
          </p>
          {selectedHari !== hariIni && (
            <button
              type="button"
              onClick={() => setSelectedHari(hariIni)}
              className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-100 dark:border-emerald-800 rounded-lg px-2 py-1"
            >
              <CalendarClock className="w-3 h-3" /> Ke hari ini ({hariIni})
            </button>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <Button variant="outline" size="sm" onClick={undo} disabled={!canUndo} className="h-9 w-9 p-0 rounded-xl bg-white dark:bg-card">
            <Undo2 size={14} />
          </Button>
          <Button variant="outline" size="sm" onClick={redo} disabled={!canRedo} className="h-9 w-9 p-0 rounded-xl bg-white dark:bg-card">
            <Redo2 size={14} />
          </Button>
          <div className="relative">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setMenuOpen(v => !v)}
              aria-label={`Aksi untuk ${selectedHari}`}
              className="h-9 w-9 p-0 rounded-xl bg-white dark:bg-card"
            >
              <MoreHorizontal size={16} />
            </Button>
            {menuOpen && (
              <>
                <button
                  type="button"
                  aria-label="Tutup aksi"
                  className="fixed inset-0 z-30 cursor-default"
                  onClick={() => setMenuOpen(false)}
                />
                <div className="absolute right-0 top-10 z-40 w-60 bg-white dark:bg-card border border-slate-200 dark:border-border rounded-2xl shadow-lg p-2 space-y-2">
                  <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 px-1">Aksi {selectedHari}</p>
                  <div>
                    <p className="text-[11px] font-bold text-slate-600 dark:text-slate-300 px-1 mb-1.5 flex items-center gap-1">
                      <Copy className="w-3 h-3" /> Salin penugasan ke
                    </p>
                    <div className="grid grid-cols-3 gap-1">
                      {HARI.filter(h => h !== selectedHari).map(h => (
                        <button
                          key={h}
                          type="button"
                          onClick={async () => {
                            setMenuOpen(false);
                            await salinHari(selectedHari, h);
                          }}
                          className="py-1.5 rounded-lg bg-slate-50 dark:bg-muted/50 border border-slate-200 dark:border-border text-[11px] font-bold text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 hover:border-emerald-200"
                        >
                          {HARI_SHORT[h]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setKonfirmasi(hariSiapLibur ? 'aktif' : 'libur'); setMenuOpen(false); }}
                    className="w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-muted/50"
                  >
                    {hariSiapLibur ? <Sun className="w-4 h-4 text-amber-500 dark:text-amber-400" /> : <Moon className="w-4 h-4 text-slate-600 dark:text-slate-300" />}
                    {hariSiapLibur ? 'Batalkan tanda libur' : 'Tandai hari ini libur'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setKonfirmasi('kosong'); setMenuOpen(false); }}
                    className="w-full flex items-center gap-2 px-2 py-2 rounded-xl text-xs font-bold text-rose-700 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <Eraser className="w-4 h-4" /> Kosongkan {selectedHari}
                  </button>
                  <p className="text-[10px] text-slate-600 dark:text-slate-300 font-medium px-1">Salin menimpa hari tujuan. Semua masih bisa dibatalkan lewat Undo.</p>
                </div>
              </>
            )}
          </div>
          <Button
            size="sm"
            onClick={() => setAddSheetOpen(true)}
            className="h-9 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-3 shadow-md shadow-emerald-600/20"
          >
            <Plus className="w-4 h-4 sm:mr-1" />
            <span className="hidden sm:inline">Tambah</span>
          </Button>
        </div>
      </div>

      {/* Shift switcher */}
      <div className="flex gap-1.5 overflow-x-auto hide-scrollbar">
        {shifts.map(shift => {
          const n = countByShiftToday[shift.id] || 0;
          const active = activeShift?.id === shift.id;
          const titik = lokasisForShift(shift.id).length;
          return (
            <button
              key={shift.id}
              type="button"
              onClick={() => setActiveShiftId(shift.id)}
              className={`shrink-0 px-3.5 py-2 rounded-2xl border text-left touch-manipulation transition-all ${
                active
                  ? 'bg-primary text-primary-foreground border-primary shadow-md'
                  : 'bg-white dark:bg-card text-slate-700 dark:text-slate-200 border-slate-200 dark:border-border hover:border-slate-300'
              }`}
            >
              <span className="flex items-center gap-1.5">
                <Clock className={`w-3.5 h-3.5 ${active ? 'text-primary-foreground/90' : 'text-emerald-700 dark:text-emerald-400'}`} />
                <span className="text-xs font-black">{shift.nama}</span>
                <span className={`text-[10px] font-bold rounded-full px-1.5 py-0.5 ${
                  n === 0 && titik > 0
                    ? 'bg-amber-100 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300'
                    : active ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-slate-100 dark:bg-muted text-slate-600 dark:text-slate-300'
                }`}>{n}/{titik}</span>
              </span>
              <span className={`block text-[10px] font-mono mt-0.5 ${active ? 'text-primary-foreground/80' : 'text-slate-600 dark:text-slate-300'}`}>
                {shift.jam_mulai}–{shift.jam_selesai}
              </span>
            </button>
          );
        })}
      </div>

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={(e) => setActiveId(e.active.id as string)}
        onDragEnd={handleDragEnd}
      >
        <div className="flex flex-col lg:flex-row gap-3 items-start">
          {/* Panel guru */}
          <aside className="hidden lg:flex w-72 shrink-0 flex-col bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border shadow-sm overflow-hidden max-h-[min(70vh,640px)]">
            <div className="px-3.5 py-3 border-b border-slate-100 dark:border-border bg-slate-50/80 dark:bg-muted/50">
              <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-2">
                Pilih Guru · {filteredGurus.length} ditampilkan
              </p>
              <GuruFilter
                gender={gender} setGender={setGender}
                hanyaKosong={hanyaKosong} setHanyaKosong={setHanyaKosong}
                jumlahKosong={jumlahBelumTerjadwal}
                query={searchQuery} setQuery={setSearchQuery}
              />
            </div>
            <SortableContext items={filteredGurus.map(g => g.id)} strategy={verticalListSortingStrategy}>
              <div className="flex-1 overflow-y-auto p-2 space-y-1 overscroll-contain">
                {filteredGurus.map(guru => (
                  <DraggableGuruCard
                    key={guru.id}
                    id={guru.id}
                    nama={guru.nama}
                    compact
                    beban={bebanPerGuru[guru.id] || 0}
                    isSelected={selectedGuruId === guru.id}
                    onSelect={() => setSelectedGuruId(selectedGuruId === guru.id ? null : guru.id)}
                  />
                ))}
                {filteredGurus.length === 0 && (
                  <p className="px-2 py-6 text-center text-xs text-slate-600 dark:text-slate-300 font-semibold">
                    Tidak ada guru pada filter ini.
                  </p>
                )}
              </div>
            </SortableContext>
            {selectedGuru && (
              <div className="px-3 py-2.5 border-t border-slate-100 dark:border-border bg-emerald-50 dark:bg-emerald-950/30 text-[11px] font-semibold text-emerald-800 dark:text-emerald-200 flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <UserCheck className="w-3.5 h-3.5 shrink-0 text-emerald-700 dark:text-emerald-400" />
                  <span className="truncate">Tugaskan <strong>{shortName(selectedGuru.nama)}</strong> (bisa &gt;1 lokasi)</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedGuruId(null)}
                  className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 hover:text-emerald-900 underline shrink-0"
                >
                  Batal
                </button>
              </div>
            )}
          </aside>

          {/* Board lokasi untuk 1 shift aktif */}
          <section className="flex-1 min-w-0 w-full bg-white dark:bg-card rounded-2xl border border-slate-200/80 dark:border-border shadow-sm overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 dark:border-border flex items-center justify-between gap-2 bg-gradient-to-r from-slate-50 to-white">
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-slate-600 dark:text-slate-300">Lokasi · {selectedHari}</p>
                <p className="font-black text-slate-900 dark:text-slate-50 text-sm sm:text-base truncate">
                  {activeShift?.nama || 'Shift'}
                  <span className="ml-2 text-xs font-mono font-bold text-slate-600 dark:text-slate-300">
                    {activeShift?.jam_mulai}–{activeShift?.jam_selesai}
                  </span>
                </p>
              </div>
              <span className={`shrink-0 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wide rounded-full px-2.5 py-1 border ${
                lubang > 0 && persiapan.total > 0
                  ? 'text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border-amber-100 dark:border-amber-800'
                  : 'text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 border-emerald-100 dark:border-emerald-800'
              }`}>
                <AlertTriangle className="w-3 h-3" />
                {persiapan.total > 0
                  ? `${persiapan.terisi}/${persiapan.total} titik hari ini`
                  : 'belum ada shift/lokasi'}
              </span>
            </div>

            {!activeShift ? (
              <p className="px-4 py-12 text-center text-sm text-slate-600 dark:text-slate-300">Belum ada shift. Tambah di tab Shift.</p>
            ) : locsForActive.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-slate-600 dark:text-slate-300">Tidak ada lokasi untuk shift ini.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-border">
                {locsForActive.map(lok => {
                  const items = jadwals.filter(
                    j => j.hari === selectedHari && j.shift_id === activeShift.id && j.lokasi_id === lok.id
                  );
                  const isSelectedAssigned = selectedGuruId
                    ? items.some(j => j.guru_id === selectedGuruId)
                    : false;
                  const dropId = `${selectedHari}|${activeShift.id}|${lok.id}`;
                  return (
                    <li key={lok.id}>
                      <DroppableRow
                        id={dropId}
                        highlight={!!selectedGuruId && !isSelectedAssigned}
                        onClick={() => {
                          if (selectedGuruId && !isSelectedAssigned) {
                            assignGuruToSlot(selectedGuruId, selectedHari, activeShift.id, lok.id);
                          }
                        }}
                      >
                        <div className="px-3.5 sm:px-4 py-3 sm:py-3.5 flex items-start gap-3">
                          <div className={`mt-0.5 w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                            items.length === 0 ? 'bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400' : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300'
                          }`}>
                            <MapPin className="w-4 h-4" />
                          </div>
                          <div className="flex-1 min-w-0 space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <p className="font-bold text-slate-800 dark:text-slate-100 text-sm truncate">{lok.nama}</p>
                              <span className={`text-[10px] font-bold shrink-0 ${
                                items.length === 0 ? 'text-amber-700 dark:text-amber-400' : 'text-slate-600 dark:text-slate-300'
                              }`}>
                                {items.length === 0 ? 'kosong' : `${items.length} orang`}
                              </span>
                            </div>
                            {items.length > 0 ? (
                              renderAssignees(items, lok)
                            ) : (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (selectedGuruId) {
                                    assignGuruToSlot(selectedGuruId, selectedHari, activeShift.id, lok.id);
                                  } else {
                                    setSelectedLokasiId(lok.id);
                                    setAddSheetOpen(true);
                                  }
                                }}
                                className={`w-full text-left text-xs font-semibold py-2 px-3 rounded-xl border border-dashed flex items-center justify-between gap-2 transition-all ${
                                  selectedGuruId
                                    ? 'text-emerald-800 dark:text-emerald-200 bg-emerald-50/90 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 shadow-sm'
                                    : 'text-slate-600 dark:text-slate-300 bg-slate-50/80 dark:bg-muted/50 border-slate-200 dark:border-border hover:border-emerald-300 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/40 hover:text-emerald-700'
                                }`}
                              >
                                <span className="inline-flex items-center gap-1.5 truncate">
                                  <Plus className="w-3.5 h-3.5 shrink-0" />
                                  {selectedGuruId
                                    ? `Tugaskan ${shortName(selectedGuru?.nama)}`
                                    : 'Belum ada petugas — ketuk untuk tambah'}
                                </span>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 shrink-0">
                                  {selectedGuruId ? 'Klik untuk tugaskan' : 'Pilih Petugas'}
                                </span>
                              </button>
                            )}
                          </div>
                        </div>
                      </DroppableRow>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>

        <DragOverlay>
          {activeId ? (
            <DraggableGuruCard id={activeId} nama={activeGuruName || ''} beban={bebanPerGuru[activeId] || 0} />
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Modal Atur Jadwal Piket */}
      <PiketAddModal
        open={addSheetOpen}
        onClose={() => setAddSheetOpen(false)}
        initialHari={selectedHari}
        initialShiftId={activeShiftId}
        initialLokasiId={selectedLokasiId}
        initialGuruId={selectedGuruId}
        gurus={gurus}
        shifts={shifts}
        lokasis={lokasis}
        jadwals={jadwals}
        bebanPerGuru={bebanPerGuru}
        onAssign={assignGuruToSlot}
        onHariChange={h => setSelectedHari(h)}
      />

      <KonfirmasiModal
        open={konfirmasi === 'kosong'}
        title={`Kosongkan ${selectedHari}?`}
        tone="danger"
        confirmLabel="Ya, kosongkan"
        description={<>Semua penugasan piket {selectedHari} pada periode ini akan dihapus. Tombol Undo masih bisa mengembalikannya selama halaman belum ditutup.</>}
        onConfirm={jalankanKonfirmasi}
        onClose={() => setKonfirmasi(null)}
      />
      <KonfirmasiModal
        open={konfirmasi === 'libur'}
        title={`Tandai ${selectedHari} libur?`}
        tone="danger"
        confirmLabel="Ya, tandai libur"
        description={<>Seluruh penugasan {selectedHari} ditandai libur sehingga tidak muncul di daftar petugas hari ini. Penugasan tidak dihapus.</>}
        onConfirm={jalankanKonfirmasi}
        onClose={() => setKonfirmasi(null)}
      />
      <KonfirmasiModal
        open={konfirmasi === 'aktif'}
        title={`Aktifkan kembali ${selectedHari}?`}
        tone="primary"
        confirmLabel="Ya, aktifkan"
        description={<>Penugasan {selectedHari} kembali berstatus aktif.</>}
        onConfirm={jalankanKonfirmasi}
        onClose={() => setKonfirmasi(null)}
      />
    </div>
  );
}
