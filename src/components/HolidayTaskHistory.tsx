import React, { useState } from 'react';
import { Clock, Check, LayoutGrid, Table2, Sunrise, Sun, Sunset, Moon, BookOpen, Repeat, Sprout, MessageSquare, Heart } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

interface TaskHistoryProps {
  recentTasks: any[];
  isAkhwatStudent: boolean;
  selectedYearMonth: string;
}

const getDayNameOnly = (yearMonthStr: string, dayStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const day = Number(dayStr);
  const date = new Date(year, month - 1, day);
  const dayName = date.toLocaleDateString('id-ID', { weekday: 'long' });
  return dayName === 'Minggu' ? 'Ahad' : dayName;
};

const getFormattedMonthYear = (yearMonthStr: string): string => {
  const parts = yearMonthStr.split('-');
  const year = Number(parts[0]);
  const month = Number(parts[1]);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('id-ID', { month: 'long', year: 'numeric' });
};

const formatQuranTask = (task: any) => {
  if (!task) return null;
  const parts = [];
  if (task.juz) parts.push(`Juz ${task.juz}`);
  if (task.surat) parts.push(task.surat);
  if (task.awalAyat || task.akhirAyat) {
    const awal = task.awalAyat || '1';
    const akhir = task.akhirAyat || '...';
    parts.push(`ayat ${awal} – ${akhir}`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
};

const SESI_KEYS = ['subuh', 'dhuha', 'zhuhur', 'ashar', 'maghrib', 'isya_malam'] as const;
type SesiKey = typeof SESI_KEYS[number];

const SESI_LABELS: Record<SesiKey, string> = {
  subuh: 'Subuh',
  dhuha: 'Dhuha',
  zhuhur: 'Zhuhur',
  ashar: 'Ashar',
  maghrib: 'Maghrib',
  isya_malam: 'Isya & Malam'
};

const SESI_SUB_WAKTU: Record<SesiKey, string[]> = {
  subuh: ["Qobla Shubuh", "Ba'da Shubuh"],
  dhuha: ["Waktu Dhuha"],
  zhuhur: ["Qobla Zhuhur", "Ba'da Zhuhur"],
  ashar: ["Qobla Ashar", "Ba'da Ashar"],
  maghrib: ["Qobla Maghrib", "Ba'da Maghrib"],
  isya_malam: ["Qobla Isya'", "Ba'da Isya'", "Sebelum Tidur", "Malam Hari"]
};

const getSesiList = (sesiData: any, fallback: any, type: 'tilawah' | 'murojaah'): any[] => {
  const list: any[] = [];
  
  // Check if we have the new keyed format
  const hasKeyedData = sesiData && SESI_KEYS.some(k => sesiData[k] && (sesiData[k].juz || sesiData[k].surat));

  if (hasKeyedData) {
    SESI_KEYS.forEach(key => {
      const item = sesiData[key];
      if (item && (item.juz || item.surat)) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: item.waktu || SESI_SUB_WAKTU[key][0],
          juz: item.juz || '',
          surat: item.surat || '',
          awalAyat: item.awalAyat || '',
          akhirAyat: item.akhirAyat || '',
          keterangan: item.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Check if we have the old array format (transition data)
  const isArrayData = sesiData && Array.isArray(sesiData) && sesiData.length > 0;
  const isObjectArray = sesiData && !Array.isArray(sesiData) && Object.keys(sesiData).length > 0 && !SESI_KEYS.some(k => Object.keys(sesiData).includes(k));
  
  if (isArrayData || isObjectArray) {
    const rawItems = Array.isArray(sesiData) ? sesiData : Object.values(sesiData);
    SESI_KEYS.forEach(key => {
      const item = rawItems.find((r: any) => {
        const w = String(r.waktu || '').toLowerCase();
        if (key === 'subuh' && (w.includes('subuh') || w.includes('shubuh'))) return true;
        if (key === 'dhuha' && w.includes('dhuha')) return true;
        if (key === 'zhuhur' && (w.includes('zhuhur') || w.includes('dhuhr'))) return true;
        if (key === 'ashar' && w.includes('ashar')) return true;
        if (key === 'maghrib' && w.includes('maghrib')) return true;
        if (key === 'isya_malam' && (w.includes('isya') || w.includes('tidur') || w.includes('malam'))) return true;
        return false;
      });

      if (item && (item.juz || item.surat)) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: item.waktu || SESI_SUB_WAKTU[key][0],
          juz: item.juz || '',
          surat: item.surat || '',
          awalAyat: item.awalAyat || '',
          akhirAyat: item.akhirAyat || '',
          keterangan: item.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Fallback to old single entry
  if (fallback?.juz || fallback?.surat) {
    const oldWaktu = fallback.waktu || '';
    let targetKey: SesiKey = 'subuh';
    if (oldWaktu.toLowerCase().includes('dhuha')) targetKey = 'dhuha';
    else if (oldWaktu.toLowerCase().includes('zhuhur') || oldWaktu.toLowerCase().includes('dhuhr')) targetKey = 'zhuhur';
    else if (oldWaktu.toLowerCase().includes('ashar')) targetKey = 'ashar';
    else if (oldWaktu.toLowerCase().includes('maghrib')) targetKey = 'maghrib';
    else if (oldWaktu.toLowerCase().includes('isya') || oldWaktu.toLowerCase().includes('tidur') || oldWaktu.toLowerCase().includes('malam')) targetKey = 'isya_malam';

    SESI_KEYS.forEach(key => {
      if (key === targetKey) {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: oldWaktu || SESI_SUB_WAKTU[key][0],
          juz: fallback.juz || '',
          surat: fallback.surat || '',
          awalAyat: fallback.awalAyat || '',
          akhirAyat: fallback.akhirAyat || '',
          keterangan: fallback.keterangan || '',
          isFilled: true
        });
      } else {
        list.push({
          key,
          label: SESI_LABELS[key],
          waktu: SESI_SUB_WAKTU[key][0],
          juz: '',
          surat: '',
          awalAyat: '',
          akhirAyat: '',
          keterangan: '',
          isFilled: false
        });
      }
    });
    return list;
  }

  // Default empty list of 6 sessions
  SESI_KEYS.forEach(key => {
    list.push({
      key,
      label: SESI_LABELS[key],
      waktu: SESI_SUB_WAKTU[key][0],
      juz: '',
      surat: '',
      awalAyat: '',
      akhirAyat: '',
      keterangan: '',
      isFilled: false
    });
  });
  return list;
};

const SESI_ICONS: Record<SesiKey, LucideIcon> = {
  subuh: Sunrise,
  dhuha: Sun,
  zhuhur: Sun,
  ashar: Sunset,
  maghrib: Sunset,
  isya_malam: Moon,
};

export default function HolidayTaskHistory({ recentTasks, isAkhwatStudent, selectedYearMonth }: TaskHistoryProps) {
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const navigate = useNavigate();

  const handleEdit = () => {
    navigate('/tugas-liburan');
  };

  if (!recentTasks || recentTasks.length === 0) return null;

  const currentMonthName = getFormattedMonthYear(selectedYearMonth).split(' ')[0];

  return (
    <div className="mt-4 mb-4 font-sans">
      <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
        {/* Top Bar */}
        <div className="p-4 sm:p-5 border-b border-border flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-info/10 text-info border border-info/15 flex items-center justify-center shrink-0">
              <Clock size={16} />
            </div>
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-foreground">Riwayat lengkap bulan ini</h3>
              <p className="text-[11px] text-muted-foreground">Catatan kegiatan liburan ananda</p>
            </div>
          </div>
          <div className="flex items-center gap-1 rounded-xl border border-border bg-muted/50 p-1">
            <button
              onClick={() => setViewMode('card')}
              className={`h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border ${
                viewMode === 'card'
                  ? 'bg-card text-foreground border-border shadow-sm'
                  : 'text-muted-foreground hover:text-foreground border-transparent'
              }`}
            >
              <LayoutGrid size={14} /> Kartu
            </button>
            <button
              onClick={() => setViewMode('table')}
              className={`h-8 px-3 rounded-lg text-xs font-medium flex items-center gap-1.5 transition-colors border ${
                viewMode === 'table'
                  ? 'bg-card text-foreground border-border shadow-sm'
                  : 'text-muted-foreground hover:text-foreground border-transparent'
              }`}
            >
              <Table2 size={14} /> Tabel
            </button>
          </div>
        </div>

        <div className="p-4 sm:p-5">
          {/* Card View */}
          {viewMode === 'card' && (
            <div className="space-y-3">
              {recentTasks.map((dayData) => {
                const day = dayData.day;
                const dayName = getDayNameOnly(selectedYearMonth, day);

                const sholatList = [
                  { label: 'Sb', active: dayData.sholat?.subuh },
                  { label: 'Zh', active: dayData.sholat?.dhuhr },
                  { label: 'As', active: dayData.sholat?.asr },
                  { label: 'Mg', active: dayData.sholat?.maghrib },
                  { label: 'Is', active: dayData.sholat?.isya }
                ];

                return (
                  <div
                    key={day}
                    onClick={handleEdit}
                    className="bg-muted/30 border border-border rounded-xl p-4 cursor-pointer hover:border-primary/30 transition-colors"
                  >
                    {/* Header */}
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                      <div className="flex items-start gap-3">
                        <div className="w-10 h-10 rounded-xl bg-card border border-border flex items-center justify-center text-foreground text-sm font-semibold shrink-0 tabular-nums">
                          {day}
                        </div>
                        <div className="flex-1">
                          <div className="text-sm font-medium text-foreground">{dayName}, {day} {currentMonthName}</div>
                          <div className="text-[11px] text-muted-foreground mt-0.5">Hari ke-{day} dari {recentTasks.length} hari</div>
                        </div>
                      </div>

                      <div className="flex gap-1.5 flex-wrap justify-end">
                        {dayData.validasiWali && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 flex items-center gap-1">
                            <Check size={11} /> Ayah/Bunda
                          </span>
                        )}
                        {dayData.membantOrangTua && (
                          <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-warning/10 text-amber-800 dark:text-warning border border-warning/25 flex items-center gap-1">
                            <Heart size={11} /> Bantu Ortu
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Sholat */}
                    <div className="mb-3">
                      <div className="text-[11px] font-medium text-muted-foreground mb-1.5">
                        Status kegiatan sholat: {isAkhwatStudent ? "Fardhu" : "Berjamaah"}
                      </div>
                      <div className="flex gap-1">
                        {sholatList.map(s => (
                          <div
                            key={s.label}
                            className={`flex-1 text-center py-1 rounded-lg text-[11px] font-medium border ${
                              s.active
                                ? 'bg-primary border-primary text-primary-foreground'
                                : 'bg-card border-border text-muted-foreground'
                            }`}
                          >
                            {s.label}
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Kegiatan - Per Sesi */}
                    {(() => {
                      const tilawahList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah');
                      const murojaahList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah');
                      const hasAnyFilledTilawah = tilawahList.some((s: any) => s.isFilled);
                      const hasAnyFilledMurojaah = murojaahList.some((s: any) => s.isFilled);
                      const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);
                      const hasAny = hasAnyFilledTilawah || hasAnyFilledMurojaah || hasZiyadah || dayData.catatan;
                      if (!hasAny) return null;
                      return (
                        <>
                          <div className="h-px bg-border my-3"></div>
                          <div className="flex flex-col gap-2.5">
                            {SESI_KEYS.map((key) => {
                              const tSesi = tilawahList.find((s: any) => s.key === key);
                              const mSesi = murojaahList.find((s: any) => s.key === key);
                              const label = SESI_LABELS[key];
                              const isFilled = Boolean(tSesi?.isFilled || mSesi?.isFilled);
                              const SesiIcon = SESI_ICONS[key];

                              return (
                                <div key={key} className="rounded-xl border border-border overflow-hidden bg-card">
                                  {/* Sesi Header */}
                                  <div className={`flex items-center gap-2 px-3 py-2 border-b border-border ${
                                    isFilled ? 'bg-primary/5' : 'bg-muted/40'
                                  }`}>
                                    <SesiIcon size={13} className={isFilled ? 'text-primary' : 'text-muted-foreground'} />
                                    <span className={`text-[11px] font-medium ${
                                      isFilled ? 'text-foreground' : 'text-muted-foreground'
                                    }`}>Sesi {label}</span>
                                    {isFilled && (
                                      <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800 dark:text-primary bg-primary/10 border border-primary/20 px-2 py-0.5 rounded-full">
                                        <Check size={10} /> Terisi
                                      </span>
                                    )}
                                  </div>
                                  {/* Sesi Content */}
                                  <div className="px-3 py-2.5 space-y-1.5">
                                    {/* Tilawah */}
                                    {tSesi?.isFilled ? (
                                      <div className="flex items-start gap-2">
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-info/10 text-info border border-info/20 shrink-0">
                                          <BookOpen size={11} /> Tilawah
                                        </span>
                                        <span className="text-xs text-foreground leading-relaxed">
                                          {formatQuranTask(tSesi)}
                                          {tSesi.waktu && <span className="ml-1 text-[11px] text-muted-foreground">({tSesi.waktu})</span>}
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                                        <BookOpen size={11} /> <span>Tidak Tilawah</span>
                                      </div>
                                    )}

                                    {/* Murojaah */}
                                    {mSesi?.isFilled ? (
                                      <div className="flex items-start gap-2">
                                        <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-warning/10 text-amber-800 dark:text-warning border border-warning/20 shrink-0">
                                          <Repeat size={11} /> Muroja'ah
                                        </span>
                                        <span className="text-xs text-foreground leading-relaxed">
                                          {formatQuranTask(mSesi)}
                                          {mSesi.keterangan && <span className="ml-1 text-[11px] text-muted-foreground">({mSesi.keterangan})</span>}
                                        </span>
                                      </div>
                                    ) : (
                                      <div className="text-[11px] text-muted-foreground flex items-center gap-1.5">
                                        <Repeat size={11} /> <span>Tidak Muroja'ah</span>
                                      </div>
                                    )}
                                  </div>
                                </div>
                              );
                            })}

                            {/* Ziyadah */}
                            {hasZiyadah && (
                              <div className="flex items-start gap-2 pt-0.5">
                                <span className="inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded-md bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 shrink-0">
                                  <Sprout size={11} /> Ziyadah
                                </span>
                                <div>
                                  <div className="text-xs text-foreground leading-snug font-medium">{formatQuranTask(dayData.ziyadah)}</div>
                                  {dayData.ziyadah?.keterangan && <div className="text-[11px] text-muted-foreground mt-0.5">{dayData.ziyadah.keterangan}</div>}
                                </div>
                              </div>
                            )}
                            {dayData.catatan && (
                              <div className="text-xs bg-card p-3 rounded-xl border border-border text-muted-foreground flex items-start gap-2">
                                <MessageSquare size={13} className="mt-0.5 shrink-0" />
                                <span>{dayData.catatan}</span>
                              </div>
                            )}
                          </div>
                        </>
                      );
                    })()}
                  </div>
                );
              })}
            </div>
          )}

          {/* Table View */}
          {viewMode === 'table' && (
            <div className="overflow-x-auto border border-border rounded-xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50">
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground whitespace-nowrap min-w-[64px]">Tgl</th>
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground min-w-[100px]">Sholat</th>
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground min-w-[120px]">Tilawah</th>
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground min-w-[120px]">Muroja'ah</th>
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground min-w-[120px]">Ziyadah</th>
                    <th className="p-3 border-b border-border text-[11px] font-medium text-muted-foreground min-w-[90px]">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTasks.map((dayData) => {
                    const day = dayData.day;
                    const dayNameShort = getDayNameOnly(selectedYearMonth, day).substring(0, 3);

                    const sholatList = [
                      { label: 'Sb', active: dayData.sholat?.subuh },
                      { label: 'Zh', active: dayData.sholat?.dhuhr },
                      { label: 'As', active: dayData.sholat?.asr },
                      { label: 'Mg', active: dayData.sholat?.maghrib },
                      { label: 'Is', active: dayData.sholat?.isya }
                    ];

                    return (
                      <tr key={day} onClick={handleEdit} className="border-b border-border last:border-b-0 hover:bg-muted/40 cursor-pointer transition-colors">
                        <td className="p-3 align-top">
                          <div className="text-xs font-medium text-foreground whitespace-nowrap">{day} {currentMonthName.substring(0, 3)}</div>
                          <div className="text-[11px] text-muted-foreground">{dayNameShort}</div>
                        </td>
                        <td className="p-3 align-top">
                          <div className="flex gap-1 flex-wrap w-[80px]">
                            {sholatList.map(s => (
                              <div
                                key={s.label}
                                title={s.label}
                                className={`w-5 h-5 rounded-md flex items-center justify-center text-[11px] font-medium border ${
                                  s.active
                                    ? 'bg-primary border-primary text-primary-foreground'
                                    : 'bg-muted border-border text-muted-foreground'
                                }`}
                              >
                                {s.label.substring(0, 1)}
                              </div>
                            ))}
                          </div>
                        </td>
                        <td className="p-3 align-top">
                          {(() => {
                            const tList = getSesiList(dayData.tilawahSesi, dayData.tilawah, 'tilawah').filter((s: any) => s.isFilled);
                            if (tList.length === 0) return <span className="text-muted-foreground text-xs">-</span>;
                            return <>{tList.map((s: any, i: number) => (
                              <div key={i} className="mb-1">
                                <div className="inline-block text-[11px] px-1.5 py-0.5 rounded-md bg-info/10 text-info border border-info/20 leading-snug">
                                  <span className="font-medium">{s.waktu || s.label}: </span>{formatQuranTask(s)?.replace('Juz ', 'J')}
                                </div>
                              </div>
                            ))}</>;
                          })()}
                        </td>
                        <td className="p-3 align-top">
                          {(() => {
                            const mList = getSesiList(dayData.murojaahSesi, dayData.murojaah, 'murojaah').filter((s: any) => s.isFilled);
                            if (mList.length === 0) return <span className="text-muted-foreground text-xs">-</span>;
                            return <>{mList.map((s: any, i: number) => (
                              <div key={i} className="mb-1">
                                <div className="inline-block text-[11px] px-1.5 py-0.5 rounded-md bg-warning/10 text-amber-800 dark:text-warning border border-warning/20 leading-snug">
                                  <span className="font-medium">{s.waktu || s.label}: </span>{formatQuranTask(s)?.replace('Juz ', 'J')}
                                </div>
                                {s.keterangan && <div className="text-[11px] text-muted-foreground mt-0.5">({s.keterangan})</div>}
                              </div>
                            ))}</>;
                          })()}
                        </td>
                        <td className="p-3 align-top">
                          {dayData.ziyadah?.juz || dayData.ziyadah?.surat ? (
                            <>
                              <div className="inline-block text-[11px] px-1.5 py-0.5 rounded-md bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 mb-1 leading-snug">
                                {formatQuranTask(dayData.ziyadah)?.replace('Juz ', 'J').replace('Surat ', '')}
                              </div>
                              {dayData.ziyadah?.keterangan && <div className="text-[11px] text-muted-foreground line-clamp-1">{dayData.ziyadah.keterangan}</div>}
                            </>
                          ) : <span className="text-muted-foreground text-xs">-</span>}
                        </td>
                        <td className="p-3 align-top">
                          <div className="flex flex-col gap-1 items-start">
                            {dayData.validasiWali ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-primary/10 text-emerald-800 dark:text-primary border border-primary/20 flex items-center gap-1">
                                <Check size={10} /> Wali
                              </span>
                            ) : null}
                            {dayData.membantOrangTua ? (
                              <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-warning/10 text-amber-800 dark:text-warning border border-warning/25">
                                Bantu ortu
                              </span>
                            ) : null}
                            {!dayData.validasiWali && !dayData.membantOrangTua && <span className="text-muted-foreground text-xs">-</span>}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
