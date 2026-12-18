import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useLembaga, LembagaType, LEMBAGA_LIST } from '@/contexts/LembagaContext';
import { Building2, ChevronDown, Check } from 'lucide-react';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface LembagaSelectorProps {
  variant?: 'compact' | 'full' | 'pills';
  className?: string;
}

export const LembagaSelector: React.FC<LembagaSelectorProps> = ({ variant = 'compact', className = '' }) => {
  const navigate = useNavigate();
  const { activeLembaga, setActiveLembaga, canSwitchLembaga, activeLembagaInfo, userAssignedLembaga } = useLembaga();

  const options: { id: LembagaType; label: string; badge: string; color: string }[] = [
    { id: 'ALL', label: 'Semua Lembaga', badge: 'Terpadu', color: 'bg-emerald-500 text-white' },
    { id: 'MTA', label: "MTA (Manzhumah Takhoshush)", badge: 'Takhoshush', color: 'bg-teal-600 text-white' },
    { id: 'SDITA', label: 'SDITA At-Tauhid', badge: 'SD', color: 'bg-amber-500 text-white' },
    { id: 'SMPITA', label: 'SMPITA At-Tauhid', badge: 'SMP', color: 'bg-blue-600 text-white' },
    { id: 'SMAITA', label: 'SMAITA At-Tauhid', badge: 'SMA', color: 'bg-indigo-600 text-white' },
  ];

  // If user cannot switch and is assigned to 1 specific lembaga, show badge only
  if (!canSwitchLembaga && userAssignedLembaga) {
    const info = LEMBAGA_LIST[userAssignedLembaga];
    return (
      <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold border shadow-sm ${info.badgeBg} ${className}`}>
        <Building2 size={13} className={info.textColor} />
        <span>Lembaga: {info.shortName}</span>
      </div>
    );
  }

  // Pills variant for tabs
  if (variant === 'pills') {
    return (
      <div className={`flex flex-wrap items-center gap-1.5 p-1 bg-slate-100 dark:bg-slate-800/80 rounded-xl border border-slate-200 dark:border-slate-700 ${className}`}>
        {options.map(opt => {
          const isActive = activeLembaga === opt.id;
          return (
            <button
              key={opt.id}
              onClick={() => setActiveLembaga(opt.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 ${
                isActive
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-sm border border-slate-200/80 dark:border-slate-700'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/50'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${opt.id === 'ALL' ? 'bg-emerald-500' : opt.id === 'MTA' ? 'bg-teal-500' : opt.id === 'SDITA' ? 'bg-amber-500' : opt.id === 'SMPITA' ? 'bg-blue-500' : 'bg-indigo-500'}`} />
              <span>{opt.id === 'ALL' ? 'Semua' : opt.id}</span>
            </button>
          );
        })}
      </div>
    );
  }

  // Compact / Dropdown variant for Navbar & Headers
  return (
    <div className={`relative inline-block text-left ${className}`}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            className="group flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all duration-200 border shadow-sm hover:shadow bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-800 dark:text-slate-100 hover:border-emerald-400 focus:outline-none focus:ring-2 focus:ring-emerald-400/30"
            title="Pilih Lembaga Aktif"
          >
            <div className="flex items-center gap-1.5">
              <span className={`w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-slate-800 ${
                activeLembaga === 'ALL' ? 'bg-emerald-500' :
                activeLembaga === 'MTA' ? 'bg-teal-500' :
                activeLembaga === 'SDITA' ? 'bg-amber-500' :
                activeLembaga === 'SMPITA' ? 'bg-blue-500' : 'bg-indigo-500'
              }`} />
              <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider hidden sm:inline">Unit:</span>
              <span className="font-bold text-slate-900 dark:text-white">{activeLembagaInfo.shortName}</span>
            </div>
            <ChevronDown size={14} className="text-slate-400 transition-transform duration-200 group-data-[state=open]:rotate-180" />
          </button>
        </DropdownMenuTrigger>

        <DropdownMenuContent align="end" sideOffset={8} className="w-64 rounded-2xl bg-white dark:bg-slate-900 shadow-2xl border border-slate-200 dark:border-slate-800 p-2 z-[9999]">
          <div className="px-2 py-1.5 border-b border-slate-100 dark:border-slate-800/80 mb-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">Pilih Ruang Kerja Lembaga</span>
              <span className="text-[10px] bg-slate-100 dark:bg-slate-800 text-slate-500 px-1.5 py-0.5 rounded font-bold">4 Lembaga</span>
            </div>
          </div>

          <div className="space-y-0.5">
            {options.map((opt) => {
              const isSelected = activeLembaga === opt.id;
              return (
                <DropdownMenuItem
                  key={opt.id}
                  onSelect={() => setActiveLembaga(opt.id)}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-left text-xs cursor-pointer focus:bg-slate-100 dark:focus:bg-slate-800 ${
                    isSelected
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 font-bold'
                      : 'text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60 font-medium'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={`w-2 h-2 rounded-full ${
                      opt.id === 'ALL' ? 'bg-emerald-500' :
                      opt.id === 'MTA' ? 'bg-teal-500' :
                      opt.id === 'SDITA' ? 'bg-amber-500' :
                      opt.id === 'SMPITA' ? 'bg-blue-500' : 'bg-indigo-500'
                    }`} />
                    <div>
                      <div className="font-bold">{opt.label}</div>
                      {opt.id !== 'ALL' && (
                        <div className="text-[10px] text-slate-400 font-normal">
                          {opt.id === 'MTA' && "Manzhumah Takhoshush Al-Qur'an"}
                          {opt.id === 'SDITA' && "SD Islam Tahfizh Al-Qur'an"}
                          {opt.id === 'SMPITA' && "SMP Islam Tahfizh Al-Qur'an"}
                          {opt.id === 'SMAITA' && "SMA Islam Tahfizh Al-Qur'an"}
                        </div>
                      )}
                    </div>
                  </div>

                  {isSelected && <Check size={14} className="text-emerald-600 dark:text-emerald-400 shrink-0" />}
                </DropdownMenuItem>
              );
            })}
          </div>

          <div className="mt-2 pt-2 px-2 border-t border-slate-100 dark:border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
            <span>Filter berlaku ke semua data</span>
            <DropdownMenuItem
              onSelect={() => navigate('/select-lembaga')}
              className="text-emerald-600 dark:text-emerald-400 font-bold hover:underline cursor-pointer p-0 focus:bg-transparent"
            >
              Layar Penuh
            </DropdownMenuItem>
          </div>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
};
