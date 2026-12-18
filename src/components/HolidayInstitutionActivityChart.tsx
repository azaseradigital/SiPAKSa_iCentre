import React from 'react';
import { Card, CardDescription, CardTitle } from '@/components/ui/card';
import type { InstitutionActivity } from '@/utils/holidayOverallMetrics';

interface HolidayInstitutionActivityChartProps {
  data: InstitutionActivity[];
}

const BarBaris: React.FC<{
  label: string;
  persen: number;
  warna: string;
  keterangan?: string;
}> = ({ label, persen, warna, keterangan }) => (
  <div className="flex items-center gap-2">
    <span className="w-[66px] shrink-0 text-[10px] md:text-[11px] text-slate-500 dark:text-slate-400">{label}</span>
    <div className="flex-1 h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
      <div
        className={`h-full rounded-full ${warna}`}
        style={{ width: `${Math.min(100, Math.max(0, persen))}%` }}
      />
    </div>
    <div className="w-[56px] md:w-[84px] shrink-0 text-right">
      <span className="text-[11px] md:text-xs font-bold tabular-nums text-slate-700 dark:text-slate-200">{persen}%</span>
      {keterangan && (
        <span className="hidden md:inline ml-1 text-[10px] tabular-nums text-slate-400">{keterangan}</span>
      )}
    </div>
  </div>
);

export const HolidayInstitutionActivityChart: React.FC<HolidayInstitutionActivityChartProps> = ({ data }) => {
  const urut = [...data].sort((a, b) => {
    const aKosong = a.filled === 0;
    const bKosong = b.filled === 0;
    if (aKosong !== bKosong) return aKosong ? 1 : -1;
    if (a.filledPercent !== b.filledPercent) return a.filledPercent - b.filledPercent;
    return 0;
  });

  return (
    <Card className="rounded-2xl border-none shadow-sm bg-white dark:bg-slate-900/60 px-4 py-3 print:hidden">
      <CardTitle className="text-sm font-bold text-slate-700 dark:text-slate-200">Per Lembaga</CardTitle>
      <CardDescription className="text-[11px] text-slate-400">
        Diurutkan dari partisipasi terendah · Partisipasi = santri binaan halaqah yang sudah mengisi · Keaktifan = rerata skor isian
      </CardDescription>

      <div className="mt-2">
        {urut.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-400">
            Belum ada data santri untuk ditampilkan pada filter terpilih.
          </div>
        ) : (
          urut.map((item, index) => (
            <div
              key={item.lembaga}
              className={`flex items-start gap-3 py-2.5 ${index === 0 ? '' : 'border-t border-slate-100 dark:border-slate-800/60'}`}
            >
              <b className="w-16 shrink-0 text-xs md:text-sm font-bold text-slate-700 dark:text-slate-200">{item.lembaga}</b>
              {item.filled === 0 ? (
                <span className="text-[11px] md:text-xs text-slate-400">
                  Belum ada yang mengisi · 0 dari {item.total} santri
                </span>
              ) : (
                <div className="flex-1 min-w-0 flex flex-col gap-1.5">
                  <BarBaris
                    label="Partisipasi"
                    persen={item.filledPercent}
                    warna="bg-sky-600 dark:bg-sky-400"
                    keterangan={`${item.filled}/${item.total}`}
                  />
                  <BarBaris
                    label="Keaktifan"
                    persen={item.keaktifan}
                    warna="bg-emerald-600 dark:bg-emerald-400"
                  />
                </div>
              )}
            </div>
          ))
        )}
      </div>
    </Card>
  );
};
