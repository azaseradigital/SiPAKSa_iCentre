import React from 'react';
import { cn, formatInstitution } from '@/lib/utils';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { LayoutGrid, GraduationCap, Building } from 'lucide-react';

interface InstitutionFilterButtonsProps {
  selectedInstitution: string;
  onSelectInstitution?: (institution: string) => void;
  onSelect?: (institution: string) => void;
  institutions?: string[];
  includeAllOption?: boolean;
  theme?: 'light' | 'dark' | 'auto';
  isKepsek?: boolean;
}

export const InstitutionFilterButtons: React.FC<InstitutionFilterButtonsProps> = ({
  selectedInstitution,
  onSelectInstitution,
  onSelect,
  institutions = ['MTA', 'SDITA', 'SMPITA', 'SMAITA'],
  includeAllOption = true,
  theme = 'light',
  isKepsek = false,
}) => {
  const canSeeTkta = useCanSeeTkta();

  const handleSelect = (inst: string) => {
    if (onSelectInstitution) onSelectInstitution(inst);
    if (onSelect) onSelect(inst);
  };

  const baseInstitutions = Array.isArray(institutions) && institutions.length > 0
    ? institutions
    : ['MTA', 'SDITA', 'SMPITA', 'SMAITA'];

  // TKTA disembunyikan dari lembaga lain; hanya ditampilkan untuk staf TKTA/admin.
  const safeInstitutions = canSeeTkta
    ? (baseInstitutions.some(i => formatInstitution(i) === 'TKTA')
        ? baseInstitutions
        : ['TKTA', ...baseInstitutions])
    : baseInstitutions.filter(i => formatInstitution(i) !== 'TKTA');

  const customSortOrder = ['TKTA', 'MTA', 'SDITA', 'SMPITA', 'SMAITA'];
  const sortedInstitutions = [...safeInstitutions].sort((a, b) => {
    const indexA = customSortOrder.indexOf(a);
    const indexB = customSortOrder.indexOf(b);
    if (indexA === -1 && indexB === -1) return a.localeCompare(b);
    if (indexA === -1) return 1;
    if (indexB === -1) return -1;
    return indexA - indexB;
  });

  const getIcon = (inst: string) => {
    if (inst === 'MTA') return <GraduationCap className="mr-1.5 h-3.5 w-3.5" />;
    return <Building className="mr-1.5 h-3.5 w-3.5" />;
  };

  const getActiveClasses = (isActive: boolean) => {
    if (theme === 'auto') {
      return isActive
        ? "bg-emerald-600 text-white font-bold border-emerald-600 dark:bg-emerald-500 dark:text-slate-950 dark:border-emerald-400 shadow-sm"
        : "bg-background text-foreground border-border hover:bg-muted";
    }
    if (theme === 'dark') {
      return isActive 
        ? "bg-emerald-500 text-slate-950 font-bold border-emerald-400 shadow-sm shadow-emerald-500/20"
        : "bg-slate-950/50 text-slate-300 border-slate-800/80 hover:bg-slate-800 hover:text-white";
    }
    return isActive
      ? "bg-emerald-700 text-white font-bold border-emerald-800 shadow-sm"
      : "bg-white text-slate-700 border-slate-300 hover:bg-slate-50";
  };

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
      {includeAllOption && !isKepsek && (
        <button
          type="button"
          onClick={() => handleSelect('all')}
          className={cn(
            "h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border shrink-0 flex items-center gap-1.5",
            getActiveClasses(selectedInstitution === 'all')
          )}
        >
          <LayoutGrid className="h-3.5 w-3.5" />
          <span>Semua Lembaga</span>
        </button>
      )}
      {sortedInstitutions.map((inst) => (
        <button
          key={inst}
          type="button"
          onClick={() => handleSelect(inst)}
          className={cn(
            "h-8 px-3 rounded-lg text-xs font-semibold whitespace-nowrap transition-all border shrink-0 flex items-center gap-1.5",
            getActiveClasses(selectedInstitution === inst)
          )}
        >
          {getIcon(inst)}
          <span>{inst}</span>
        </button>
      ))}
    </div>
  );
};