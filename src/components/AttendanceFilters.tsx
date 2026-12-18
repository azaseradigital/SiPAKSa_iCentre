import React from 'react';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Download, Search, User, RotateCcw, Building, Check, Filter } from 'lucide-react';
import { format } from 'date-fns';
import { id as localeId } from 'date-fns/locale';
import { cn } from '@/lib/utils';
import { Input } from '@/components/ui/input';
import { InstitutionFilterButtons } from '@/components/InstitutionFilterButtons';

interface AttendanceFiltersProps {
  selectedDate: Date | undefined;
  setSelectedDate: (date: Date | undefined) => void;
  selectedInstitution: string;
  setSelectedInstitution: (value: string) => void;
  selectedClass: string;
  setSelectedClass: (value: string) => void;
  selectedDormitory: string;
  setSelectedDormitory: (value: string) => void;
  selectedStatus: string;
  setSelectedStatus: (value: string) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  institutions: string[];
  classes: string[];
  dormitoryOptions: string[];
  resetFilters: () => void;
  onDownloadPdf: () => void;
  canDownload: boolean;
  isReturnDormitoryActivity?: boolean;
}

export const AttendanceFilters: React.FC<AttendanceFiltersProps> = ({
  selectedDate,
  setSelectedDate,
  selectedInstitution,
  setSelectedInstitution,
  selectedClass,
  setSelectedClass,
  selectedDormitory,
  setSelectedDormitory,
  selectedStatus,
  setSelectedStatus,
  searchQuery,
  setSearchQuery,
  institutions,
  classes,
  dormitoryOptions,
  resetFilters,
  onDownloadPdf,
  canDownload,
  isReturnDormitoryActivity = false,
}) => {
  return (
    <div className="p-3 md:p-4 border-b border-border bg-muted/30 space-y-2.5">
      {/* Row 1: Date, Institutions Chips & PDF Export */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {/* Date Picker Button */}
          <Popover>
            <PopoverTrigger asChild>
              <button
                type="button"
                className={cn(
                  "h-8 px-3 flex items-center gap-1.5 font-semibold text-xs rounded-lg bg-background border border-border hover:bg-muted text-foreground transition-all",
                  !selectedDate && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>{selectedDate ? format(selectedDate, "EEE, d MMM yyyy", { locale: localeId }) : "Pilih Tanggal"}</span>
              </button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0" align="start">
              <Calendar mode="single" selected={selectedDate} onSelect={setSelectedDate} initialFocus />
            </PopoverContent>
          </Popover>

          {/* Institution Chips */}
          <InstitutionFilterButtons
            selectedInstitution={selectedInstitution}
            onSelectInstitution={setSelectedInstitution}
            institutions={institutions}
            theme="auto"
          />
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            type="button"
            onClick={resetFilters}
            className="h-8 px-2.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
            title="Reset Filter"
          >
            <RotateCcw className="h-3 w-3" />
            <span className="hidden sm:inline">Reset</span>
          </button>

          <button
            type="button"
            onClick={onDownloadPdf}
            disabled={!canDownload}
            className="h-8 px-3 rounded-lg bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400 dark:hover:text-emerald-300 border border-emerald-500/30 text-xs font-bold transition-all disabled:opacity-40 flex items-center gap-1.5"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Unduh PDF</span>
          </button>
        </div>
      </div>

      {/* Row 2: Search, Class/Dorm/Guru, and Status Dropdowns */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2">
        {/* Search */}
        <div className="relative sm:col-span-2 lg:col-span-5">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            placeholder="Cari nama santri..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-9 pr-3 h-8.5 w-full bg-background border border-border text-foreground placeholder:text-muted-foreground rounded-lg focus:outline-none focus:border-emerald-500 text-xs"
          />
        </div>

        {/* Dynamic Activity Filters */}
        {isReturnDormitoryActivity ? (
          <div className="lg:col-span-4">
            <Select value={selectedDormitory} onValueChange={setSelectedDormitory}>
              <SelectTrigger className="h-8.5 bg-background border-border text-foreground rounded-lg text-xs">
                <Building className="mr-1.5 h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <SelectValue placeholder="Semua Asrama" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Asrama</SelectItem>
                {dormitoryOptions.map(dorm => <SelectItem key={dorm} value={dorm}>{dorm}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        ) : (
          <div className="lg:col-span-4">
            <Select value={selectedClass} onValueChange={setSelectedClass} disabled={selectedInstitution === 'all'}>
              <SelectTrigger className="h-8.5 bg-background border-border text-foreground rounded-lg text-xs">
                <User className="mr-1.5 h-3.5 w-3.5 text-muted-foreground shrink-0" />
                <SelectValue placeholder="Semua Kelas" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua Kelas</SelectItem>
                {classes.map(cls => <SelectItem key={cls} value={cls}>{cls}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}

        {/* Status Filter */}
        <div className="lg:col-span-3">
          <Select value={selectedStatus} onValueChange={setSelectedStatus}>
            <SelectTrigger className="h-8.5 bg-background border-border text-foreground rounded-lg text-xs">
              <Check className="mr-1.5 h-3.5 w-3.5 text-muted-foreground shrink-0" />
              <SelectValue placeholder="Semua Status" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua Status</SelectItem>
              <SelectItem value="Hadir">✅ Hadir</SelectItem>
              <SelectItem value="Belum Absen">🔘 Belum Absen</SelectItem>
              <SelectItem value="Sakit">🤒 Sakit</SelectItem>
              <SelectItem value="Izin">📄 Izin</SelectItem>
              <SelectItem value="Alpa">❌ Alpa</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>
    </div>
  );
};