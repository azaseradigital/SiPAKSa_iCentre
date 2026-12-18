const fs = require('fs');
const path = require('path');

const componentCode = `import React, { useState } from 'react';
import { Clock, Check, LayoutGrid, Table2 } from 'lucide-react';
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
  return date.toLocaleDateString('id-ID', { weekday: 'long' });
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
  if (task.juz) parts.push(\`Juz \${task.juz}\`);
  if (task.surat) parts.push(\`Surat \${task.surat}\`);
  if (task.awalAyat || task.akhirAyat) {
    const awal = task.awalAyat || '1';
    const akhir = task.akhirAyat || '...';
    parts.push(\`ayat \${awal} - \${akhir}\`);
  }
  return parts.length > 0 ? parts.join(' · ') : null;
};

// Colors for date badges to make them look distinct
const dateColors = [
  'bg-emerald-700', 'bg-blue-700', 'bg-indigo-700', 'bg-violet-700', 'bg-purple-700',
  'bg-fuchsia-700', 'bg-rose-700', 'bg-red-700', 'bg-orange-700', 'bg-amber-600',
  'bg-yellow-600', 'bg-lime-700', 'bg-green-700', 'bg-teal-700', 'bg-cyan-700',
  'bg-sky-700', 'bg-slate-700', 'bg-zinc-700', 'bg-neutral-700', 'bg-stone-700'
];

export default function HolidayTaskHistory({ recentTasks, isAkhwatStudent, selectedYearMonth }: TaskHistoryProps) {
  const [viewMode, setViewMode] = useState<'card' | 'table'>('card');
  const navigate = useNavigate();

  const handleEdit = () => {
    navigate('/tugas-liburan');
  };

  if (!recentTasks || recentTasks.length === 0) return null;

  const currentMonthName = getFormattedMonthYear(selectedYearMonth).split(' ')[0];

  return (
    <div className="mt-6 mb-4 font-sans">
      {/* Top Bar */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-[15px] font-medium text-slate-800 dark:text-slate-200 flex items-center gap-2">
          <Clock size={18} className="text-slate-500" />
          Riwayat lengkap bulan ini
        </h3>
        <div className="flex border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
          <button
            onClick={() => setViewMode('card')}
            className={\`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors \${
              viewMode === 'card' 
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium' 
                : 'bg-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }\`}
          >
            <LayoutGrid size={14} /> Kartu
          </button>
          <button
            onClick={() => setViewMode('table')}
            className={\`px-3 py-1.5 text-xs flex items-center gap-1.5 transition-colors \${
              viewMode === 'table' 
                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-medium' 
                : 'bg-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'
            }\`}
          >
            <Table2 size={14} /> Tabel
          </button>
        </div>
      </div>

      {/* Card View */}
      {viewMode === 'card' && (
        <div className="space-y-3">
          {recentTasks.map((dayData, index) => {
            const day = dayData.day;
            const dayName = getDayNameOnly(selectedYearMonth, day);
            const colorClass = dateColors[index % dateColors.length];
            
            const sholatList = [
              { label: 'Sb', active: dayData.sholat?.subuh },
              { label: 'Zh', active: dayData.sholat?.dhuhr },
              { label: 'As', active: dayData.sholat?.asr },
              { label: 'Mg', active: dayData.sholat?.maghrib },
              { label: 'Is', active: dayData.sholat?.isya }
            ];

            const hasTilawah = !!(dayData.tilawah?.juz || dayData.tilawah?.surat);
            const hasMurojaah = !!(dayData.murojaah?.juz || dayData.murojaah?.surat);
            const hasZiyadah = !!(dayData.ziyadah?.juz || dayData.ziyadah?.surat);

            return (
              <div 
                key={day} 
                onClick={handleEdit}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 cursor-pointer hover:border-emerald-300 dark:hover:border-emerald-700 transition-colors shadow-sm"
              >
                {/* Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-start">
                    <div className={\`w-10 h-10 rounded-lg flex items-center justify-center text-white text-base font-medium shrink-0 \${colorClass}\`}>
                      {day}
                    </div>
                    <div className="ml-3 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{dayName}, {day} {currentMonthName}</div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">Hari ke-{day} dari {recentTasks.length} hari</div>
                    </div>
                  </div>
                  
                  <div className="flex gap-1.5 flex-wrap justify-end pl-2">
                    {dayData.validasiWali && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-[#EAF3DE] dark:bg-emerald-900/40 text-[#27500A] dark:text-emerald-300 border border-[#97C459] dark:border-emerald-700 flex items-center gap-1">
                        <Check size={10} /> Wali
                      </span>
                    )}
                    {dayData.membantOrangTua && (
                      <span className="text-[11px] px-2.5 py-0.5 rounded-full font-medium bg-[#FAEEDA] dark:bg-amber-900/40 text-[#633806] dark:text-amber-300 border border-[#EF9F27] dark:border-amber-700">
                        Bantu ortu
                      </span>
                    )}
                  </div>
                </div>

                {/* Sholat */}
                <div className="mb-2.5">
                  <div className="text-[10px] font-medium text-slate-400 dark:text-slate-500 tracking-wider uppercase mb-1.5">
                    Status kegiatan sholat: {isAkhwatStudent ? "Fardhu" : "Berjamaah"}
                  </div>
                  <div className="flex gap-1">
                    {sholatList.map(s => (
                      <div 
                        key={s.label}
                        className={\`flex-1 text-center py-1 rounded-md text-xs font-medium border \${
                          s.active 
                            ? 'bg-emerald-700 border-emerald-700 text-emerald-50 dark:bg-emerald-600 dark:border-emerald-500' 
                            : 'bg-slate-50 border-slate-200 text-slate-400 dark:bg-slate-800/50 dark:border-slate-700 dark:text-slate-500'
                        }\`}
                      >
                        {s.label}
                      </div>
                    ))}
                  </div>
                </div>

                {(hasTilawah || hasMurojaah || hasZiyadah || dayData.catatan) && (
                  <div className="h-[1px] bg-slate-100 dark:bg-slate-800 my-3"></div>
                )}

                {/* Kegiatan */}
                <div className="flex flex-col gap-2">
                  {hasTilawah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] border border-[#85B7EB] dark:bg-blue-900/30 dark:text-blue-300 dark:border-blue-800 shrink-0 mt-0.5">
                        Tilawah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.tilawah)}</div>
                        {dayData.tilawah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.tilawah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {hasMurojaah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] border border-[#AFA9EC] dark:bg-indigo-900/30 dark:text-indigo-300 dark:border-indigo-800 shrink-0 mt-0.5">
                        Muroja'ah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.murojaah)}</div>
                        {dayData.murojaah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.murojaah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {hasZiyadah && (
                    <div className="flex items-start gap-2">
                      <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-[#EAF3DE] text-[#27500A] border border-[#97C459] dark:bg-emerald-900/30 dark:text-emerald-300 dark:border-emerald-800 shrink-0 mt-0.5">
                        Ziyadah
                      </span>
                      <div>
                        <div className="text-xs text-slate-800 dark:text-slate-200 leading-snug">{formatQuranTask(dayData.ziyadah)}</div>
                        {dayData.ziyadah?.keterangan && (
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">{dayData.ziyadah.keterangan}</div>
                        )}
                      </div>
                    </div>
                  )}
                  {dayData.catatan && (
                    <div className="text-[11px] bg-slate-50 dark:bg-slate-800/50 p-2 rounded-lg border border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 italic mt-1">
                      📝 {dayData.catatan}
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Table View */}
      {viewMode === 'table' && (
        <div className="overflow-x-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/50">
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 whitespace-nowrap min-w-[60px]">Tgl</th>
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 min-w-[100px]">Sholat</th>
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 min-w-[120px]">Tilawah</th>
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 min-w-[120px]">Muroja'ah</th>
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 min-w-[120px]">Ziyadah</th>
                <th className="p-3 border-b border-slate-200 dark:border-slate-700 text-[11px] font-medium text-slate-500 dark:text-slate-400 min-w-[80px]">Status</th>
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
                  <tr key={day} onClick={handleEdit} className="border-b border-slate-100 dark:border-slate-800/60 hover:bg-slate-50 dark:hover:bg-slate-800/40 cursor-pointer">
                    <td className="p-3 align-top">
                      <div className="text-[12px] font-medium text-slate-900 dark:text-slate-100">{day} {currentMonthName.substring(0,3)}</div>
                      <div className="text-[10px] text-slate-400">{dayNameShort}</div>
                    </td>
                    <td className="p-3 align-top">
                      <div className="flex gap-1 flex-wrap w-[80px]">
                        {sholatList.map(s => (
                          <div 
                            key={s.label}
                            title={s.label}
                            className={\`w-4 h-4 rounded-full flex items-center justify-center text-[8px] font-bold \${
                              s.active 
                                ? 'bg-emerald-700 text-emerald-50 dark:bg-emerald-600' 
                                : 'bg-slate-100 text-slate-400 border border-slate-200 dark:bg-slate-800 dark:border-slate-700'
                            }\`}
                          >
                            {s.label.substring(0,1)}
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="p-3 align-top">
                      {dayData.tilawah?.juz || dayData.tilawah?.surat ? (
                        <>
                          <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#E6F1FB] text-[#0C447C] dark:bg-blue-900/30 dark:text-blue-300 mb-1 leading-tight">
                            {formatQuranTask(dayData.tilawah)?.replace('Juz ', 'J').replace('Surat ', '')}
                          </div>
                          {dayData.tilawah?.keterangan && <div className="text-[9px] text-slate-500 line-clamp-1">{dayData.tilawah.keterangan}</div>}
                        </>
                      ) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                    </td>
                    <td className="p-3 align-top">
                      {dayData.murojaah?.juz || dayData.murojaah?.surat ? (
                        <>
                          <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#EEEDFE] text-[#3C3489] dark:bg-indigo-900/30 dark:text-indigo-300 mb-1 leading-tight">
                            {formatQuranTask(dayData.murojaah)?.replace('Juz ', 'J').replace('Surat ', '')}
                          </div>
                          {dayData.murojaah?.keterangan && <div className="text-[9px] text-slate-500 line-clamp-1">{dayData.murojaah.keterangan}</div>}
                        </>
                      ) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                    </td>
                    <td className="p-3 align-top">
                      {dayData.ziyadah?.juz || dayData.ziyadah?.surat ? (
                        <>
                          <div className="inline-block text-[10px] px-1.5 py-0.5 rounded bg-[#EAF3DE] text-[#27500A] dark:bg-emerald-900/30 dark:text-emerald-300 mb-1 leading-tight">
                            {formatQuranTask(dayData.ziyadah)?.replace('Juz ', 'J').replace('Surat ', '')}
                          </div>
                          {dayData.ziyadah?.keterangan && <div className="text-[9px] text-slate-500 line-clamp-1">{dayData.ziyadah.keterangan}</div>}
                        </>
                      ) : <span className="text-slate-300 dark:text-slate-600">-</span>}
                    </td>
                    <td className="p-3 align-top">
                      <div className="flex flex-col gap-1 items-start">
                        {dayData.validasiWali ? (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium bg-[#EAF3DE] text-[#27500A] border border-[#97C459] flex items-center gap-0.5">
                            <Check size={8} /> Wali
                          </span>
                        ) : null}
                        {dayData.membantOrangTua ? (
                          <span className="text-[9px] px-1.5 py-0.5 rounded-full font-medium bg-[#FAEEDA] text-[#633806] border border-[#EF9F27]">
                            Bantu ortu
                          </span>
                        ) : null}
                        {!dayData.validasiWali && !dayData.membantOrangTua && <span className="text-slate-300">-</span>}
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
  );
}
`;

const targetFile = path.join('D:/DATA/PROJEK/icentre attauhid/src/components/HolidayTaskHistory.tsx');
fs.writeFileSync(targetFile, componentCode);
console.log('Created HolidayTaskHistory.tsx');
