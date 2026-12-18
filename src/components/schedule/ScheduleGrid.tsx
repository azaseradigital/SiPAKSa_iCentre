import React, { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Lock, Unlock, Trash2, Move, AlertCircle } from 'lucide-react';
import type {
  SlotJadwal, JadwalGuru, JadwalMapel, JadwalKelas,
  PengaturanJadwal, HariAktif, ScheduleConflict
} from '@/lib/scheduler/types';
import { KATEGORI_COLORS, HARI_LIST, getSlotWaktuForHari } from '@/lib/scheduler/types';

interface ScheduleGridProps {
  slots: SlotJadwal[];
  guru: JadwalGuru[];
  mapel: JadwalMapel[];
  kelas: JadwalKelas[];
  pengaturan: PengaturanJadwal;
  conflicts: ScheduleConflict[];
  filterHari?: HariAktif | 'semua';
  filterKelas?: string;
  canEdit?: boolean;
  onLockToggle?: (slotId: string, locked: boolean) => void;
  onDelete?: (slotId: string) => void;
  onCellClick?: (hari: HariAktif, jpKe: number, kelasId: string) => void;
}

const ScheduleGrid: React.FC<ScheduleGridProps> = ({
  slots, guru, mapel, kelas, pengaturan, conflicts,
  filterHari = 'semua', filterKelas,
  canEdit = false, onLockToggle, onDelete, onCellClick,
}) => {
  const [hoveredSlot, setHoveredSlot] = useState<string | null>(null);

  // ── Computed: active hari & kelas ──────────────────────────────────
  const activeHari = useMemo(() => {
    const hariAktif = pengaturan.hariAktif;
    if (filterHari && filterHari !== 'semua') return [filterHari];
    return HARI_LIST.filter(h => hariAktif.includes(h));
  }, [pengaturan.hariAktif, filterHari]);

  const activeKelas = useMemo(() => {
    if (filterKelas) return kelas.filter(k => k.id === filterKelas);
    return kelas;
  }, [kelas, filterKelas]);

  // ── Lookup helpers ─────────────────────────────────────────────────
  const guruMap = useMemo(() => new Map(guru.map(g => [g.id, g])), [guru]);
  const mapelMap = useMemo(() => new Map(mapel.map(m => [m.id, m])), [mapel]);
  const kelasMap = useMemo(() => new Map(kelas.map(k => [k.id, k])), [kelas]);

  // ── Conflict slot IDs ──────────────────────────────────────────────
  const conflictSlotIds = useMemo(() => {
    const ids = new Set<string>();
    conflicts.forEach(c => c.slotIds?.forEach(id => ids.add(id)));
    return ids;
  }, [conflicts]);

  // ── Slot lookup: (hari, jpKe, kelasId) → SlotJadwal ───────────────
  const slotIndex = useMemo(() => {
    const map = new Map<string, SlotJadwal>();
    slots.forEach(s => {
      map.set(`${s.hari}|${s.jpKe}|${s.kelasId}`, s);
    });
    return map;
  }, [slots]);

  // ── JP list (belajar + non-belajar) ───────────────────────────────
  const slotWaktuList = useMemo(() =>
    [...pengaturan.slotWaktu].sort((a, b) => a.jpKe - b.jpKe),
    [pengaturan.slotWaktu]
  );

  if (activeKelas.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
        <AlertCircle className="w-12 h-12 mb-3 opacity-40" />
        <p className="text-lg font-medium">Belum ada data kelas</p>
        <p className="text-sm">Tambah kelas di tab Master Data</p>
      </div>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <div className="w-full overflow-x-auto rounded-xl border border-border/50">
        <table className="w-full border-collapse min-w-[600px]" style={{ tableLayout: 'fixed' }}>
          {/* ── HEADER ─────────────────────────────────────────────── */}
          <thead>
            <tr>
              {/* JP/Waktu column */}
              <th
                className="sticky left-0 z-20 bg-slate-800 dark:bg-slate-900 text-white text-xs font-semibold p-2 border border-slate-700 w-24 min-w-[96px]"
                rowSpan={2}
              >
                <div className="text-center">
                  <span className="block">JP</span>
                  <span className="block text-slate-400 font-normal">Waktu</span>
                </div>
              </th>
              {activeHari.map(hari => (
                <th
                  key={hari}
                  colSpan={activeKelas.length}
                  className="bg-slate-800 dark:bg-slate-900 text-white text-xs font-bold p-2 border border-slate-700 text-center"
                >
                  {hari}
                </th>
              ))}
            </tr>
            <tr>
              {activeHari.map(hari =>
                activeKelas.map(k => (
                  <th
                    key={`${hari}-${k.id}`}
                    className="bg-slate-700 dark:bg-slate-800 text-slate-200 text-xs font-medium p-1.5 border border-slate-600 text-center min-w-[120px] max-w-[160px]"
                    title={k.namaKelas}
                  >
                    <span className="truncate block">{k.kodeKelas || k.namaKelas}</span>
                  </th>
                ))
              )}
            </tr>
          </thead>

          {/* ── BODY ───────────────────────────────────────────────── */}
          <tbody>
            {slotWaktuList.map(slotWaktu => {
              const isBreak = slotWaktu.tipe !== 'belajar';

              if (isBreak) {
                return (
                  <tr key={slotWaktu.jpKe} className="h-8">
                    {/* JP label */}
                    <td className="sticky left-0 z-10 bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 p-1 text-center">
                      <span className="text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                        {slotWaktu.label}
                      </span>
                      <span className="block text-[9px] text-amber-500">
                        {slotWaktu.mulai}–{slotWaktu.selesai}
                      </span>
                    </td>
                    {/* Break spans all cells */}
                    <td
                      colSpan={activeHari.length * activeKelas.length}
                      className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-center"
                    >
                      <span className="text-xs text-amber-600 dark:text-amber-400 font-medium">
                        ——— {slotWaktu.label} ———
                      </span>
                    </td>
                  </tr>
                );
              }

              return (
                <tr key={slotWaktu.jpKe} className="h-16 group/row">
                  {/* JP/Time label */}
                  <td className="sticky left-0 z-10 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 p-1.5 text-center">
                    <span className="block text-xs font-bold text-slate-700 dark:text-slate-300">
                      JP {slotWaktu.jpKe}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                      {slotWaktu.mulai}
                    </span>
                    <span className="block text-[10px] text-slate-400 dark:text-slate-500">
                      {slotWaktu.selesai}
                    </span>
                  </td>

                  {/* Cells for each hari × kelas */}
                  {activeHari.map(hari => {
                    const daySlots = getSlotWaktuForHari(pengaturan, hari);
                    const isDaySlotActive = daySlots.some(ds => ds.jpKe === slotWaktu.jpKe);

                    return activeKelas.map(k => {
                      if (!isDaySlotActive) {
                        return (
                          <td
                            key={`${hari}-${slotWaktu.jpKe}-${k.id}`}
                            className="border border-slate-200 dark:border-slate-800 bg-slate-100/60 dark:bg-slate-900/50 p-1 text-center select-none"
                          >
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-slate-600 italic">
                              — Selesai —
                            </span>
                          </td>
                        );
                      }

                      const slot = slotIndex.get(`${hari}|${slotWaktu.jpKe}|${k.id}`);
                      return (
                        <GridCell
                          key={`${hari}-${slotWaktu.jpKe}-${k.id}`}
                          slot={slot}
                          guruMap={guruMap}
                          mapelMap={mapelMap}
                          isConflict={!!slot && conflictSlotIds.has(slot.id)}
                          canEdit={canEdit}
                          isHovered={slot ? hoveredSlot === slot.id : false}
                          onHover={(id) => setHoveredSlot(id)}
                          onLockToggle={onLockToggle}
                          onDelete={onDelete}
                          onClick={() => onCellClick?.(hari, slotWaktu.jpKe, k.id)}
                        />
                      );
                    });
                  })}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* ── LEGEND ─────────────────────────────────────────────────────── */}
      <div className="flex flex-wrap gap-2 mt-3 px-1">
        {[
          { label: 'Tahfizh', color: KATEGORI_COLORS['Tahfizh'] },
          { label: 'Umum', color: KATEGORI_COLORS['Umum'] },
          { label: 'Diniyyah', color: KATEGORI_COLORS['Diniyyah'] },
          { label: 'Bahasa', color: KATEGORI_COLORS['Bahasa'] },
          { label: 'Praktik', color: KATEGORI_COLORS['Praktik'] },
          { label: 'Olahraga', color: KATEGORI_COLORS['Olahraga'] },
          { label: 'Konflik', color: '#ef4444' },
        ].map(item => (
          <div key={item.label} className="flex items-center gap-1.5">
            <div className="w-3 h-3 rounded-sm" style={{ backgroundColor: item.color }} />
            <span className="text-xs text-muted-foreground">{item.label}</span>
          </div>
        ))}
      </div>
    </TooltipProvider>
  );
};

// ── GridCell Component ─────────────────────────────────────────────────
interface GridCellProps {
  slot?: SlotJadwal;
  guruMap: Map<string, JadwalGuru>;
  mapelMap: Map<string, JadwalMapel>;
  isConflict: boolean;
  canEdit: boolean;
  isHovered: boolean;
  onHover: (id: string | null) => void;
  onLockToggle?: (id: string, locked: boolean) => void;
  onDelete?: (id: string) => void;
  onClick?: () => void;
}

const GridCell: React.FC<GridCellProps> = ({
  slot, guruMap, mapelMap, isConflict, canEdit,
  isHovered, onHover, onLockToggle, onDelete, onClick
}) => {
  if (!slot) {
    return (
      <td
        className="border border-slate-200 dark:border-slate-700/50 bg-white dark:bg-slate-900 cursor-pointer hover:bg-blue-50 dark:hover:bg-blue-950/20 transition-colors"
        onClick={onClick}
      >
        <div className="w-full h-full min-h-[64px] flex items-center justify-center">
          <span className="text-[10px] text-slate-300 dark:text-slate-700 select-none">–</span>
        </div>
      </td>
    );
  }

  const mapelData = mapelMap.get(slot.mapelId);
  const guruData = guruMap.get(slot.guruId);
  const baseColor = isConflict
    ? '#ef4444'
    : (mapelData ? KATEGORI_COLORS[mapelData.kategori] : '#6b7280');
  const bgOpacity = isConflict ? '15%' : '12%';

  return (
    <td
      className="border border-slate-200 dark:border-slate-700/50 p-0.5 cursor-pointer relative group transition-all"
      style={{ backgroundColor: `color-mix(in srgb, ${baseColor} ${bgOpacity}, transparent)` }}
      onMouseEnter={() => onHover(slot.id)}
      onMouseLeave={() => onHover(null)}
      onClick={onClick}
    >
      <Tooltip>
        <TooltipTrigger asChild>
          <div
            className="rounded-md p-1.5 h-full min-h-[60px] flex flex-col justify-between transition-all"
            style={{
              borderLeft: `3px solid ${baseColor}`,
              backgroundColor: isConflict
                ? 'rgba(239,68,68,0.08)'
                : 'rgba(255,255,255,0.7)',
            }}
          >
            {/* Mapel name */}
            <div>
              <p className="text-[10px] font-bold leading-tight truncate" style={{ color: baseColor }}>
                {mapelData?.kode || mapelData?.namaMapel?.substring(0, 6) || '?'}
              </p>
              <p className="text-[9px] text-slate-600 dark:text-slate-400 leading-tight truncate">
                {guruData?.nama?.split(' ').slice(0, 2).join(' ') || '–'}
              </p>
            </div>

            {/* Badges */}
            <div className="flex items-center gap-0.5 flex-wrap">
              {slot.isLocked && (
                <Lock className="w-2.5 h-2.5 text-slate-500 flex-shrink-0" />
              )}
              {isConflict && (
                <AlertCircle className="w-2.5 h-2.5 text-red-500 flex-shrink-0" />
              )}
            </div>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="text-xs max-w-[200px]">
          <div className="space-y-0.5">
            <p className="font-semibold">{mapelData?.namaMapel || 'Mata Pelajaran'}</p>
            <p className="text-muted-foreground">Guru: {guruData?.nama || '–'}</p>
            {mapelData && (
              <Badge variant="outline" className="text-[10px] py-0" style={{ borderColor: baseColor, color: baseColor }}>
                {mapelData.kategori}
              </Badge>
            )}
            {slot.isLocked && <p className="text-amber-600 text-[10px]">🔒 Slot terkunci</p>}
            {isConflict && <p className="text-red-600 text-[10px]">⚠️ Ada konflik!</p>}
          </div>
        </TooltipContent>
      </Tooltip>

      {/* Hover actions */}
      {canEdit && isHovered && (
        <div className="absolute top-0 right-0 flex gap-0.5 p-0.5 bg-white dark:bg-slate-800 rounded-bl-md shadow-md z-10 border border-border">
          <button
            className="p-0.5 hover:bg-slate-100 dark:hover:bg-slate-700 rounded"
            onClick={(e) => { e.stopPropagation(); onLockToggle?.(slot.id, !slot.isLocked); }}
            title={slot.isLocked ? 'Unlock' : 'Lock'}
          >
            {slot.isLocked
              ? <Unlock className="w-3 h-3 text-slate-500" />
              : <Lock className="w-3 h-3 text-slate-500" />
            }
          </button>
          <button
            className="p-0.5 hover:bg-red-50 dark:hover:bg-red-950 rounded"
            onClick={(e) => { e.stopPropagation(); onDelete?.(slot.id); }}
            title="Hapus"
          >
            <Trash2 className="w-3 h-3 text-red-500" />
          </button>
        </div>
      )}
    </td>
  );
};

export default ScheduleGrid;
