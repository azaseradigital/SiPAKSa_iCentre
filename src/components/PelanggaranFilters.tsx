import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { Search, Download, X, CalendarIcon, ArrowDownWideNarrow } from 'lucide-react'; // Import ArrowDownWideNarrow
// import { DateRange } from 'react-day-picker';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { generatePDF } from '@/utils/pdfGenerator';

interface PelanggaranFiltersProps {
  searchQuery: string;
  setSearchQuery: (query: string) => void;
  filterJenisPelanggaran: string;
  setFilterJenisPelanggaran: (value: string) => void;
  // filterTanggal: DateRange | undefined;
  // setFilterTanggal: (range: DateRange | undefined) => void;
  resetFilters: () => void;
  filteredLaporan: any[];
  pelanggaranOptions: string[];
  sortByPointsDesc: boolean; // New prop
  setSortByPointsDesc: (value: boolean) => void; // New prop
  selectedInstitution: string;
  onInstitutionChange: (value: string) => void;
  selectedClass: string;
  setSelectedClass: (value: string) => void;
  institutions: string[];
  classes: string[];
}

export const PelanggaranFilters: React.FC<PelanggaranFiltersProps> = ({
  searchQuery,
  setSearchQuery,
  filterJenisPelanggaran,
  setFilterJenisPelanggaran,
  // filterTanggal,
  // setFilterTanggal,
  resetFilters,
  filteredLaporan,
  pelanggaranOptions,
  sortByPointsDesc, // Destructure new prop
  setSortByPointsDesc, // Destructure new prop
  selectedInstitution,
  onInstitutionChange,
  selectedClass,
  setSelectedClass,
  institutions,
  classes,
}) => {
  return (
    <div className="flex flex-wrap items-center gap-2 pt-4">
      <div className="relative flex-grow md:flex-grow-0">
        <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
        <Input
          placeholder="Cari nama, kelas, lembaga..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8 w-full md:w-64"
        />
      </div>
      <Select value={selectedInstitution} onValueChange={onInstitutionChange}>
        <SelectTrigger className="w-full md:w-[180px]">
          <SelectValue placeholder="Filter Lembaga" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Lembaga</SelectItem>
          {institutions.filter(inst => !!inst).map(inst => <SelectItem key={inst} value={inst}>{inst}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={selectedClass} onValueChange={setSelectedClass} disabled={selectedInstitution === 'all'}>
        <SelectTrigger className="w-full md:w-[180px]">
          <SelectValue placeholder="Filter Kelas" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Kelas</SelectItem>
          {classes.filter(cls => !!cls).map(cls => <SelectItem key={cls} value={cls}>{cls}</SelectItem>)}
        </SelectContent>
      </Select>
      <Select value={filterJenisPelanggaran} onValueChange={setFilterJenisPelanggaran}>
        <SelectTrigger className="w-full md:w-[200px]">
          <SelectValue placeholder="Filter Pelanggaran" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Semua Pelanggaran</SelectItem>
          {pelanggaranOptions.filter(opt => !!opt).map(opt => <SelectItem key={opt} value={opt}>{opt}</SelectItem>)}
        </SelectContent>
      </Select>
      {/* Date range picker removed for daily report */}
      <Button variant="ghost" onClick={resetFilters}>
        <X className="mr-2 h-4 w-4" />Reset
      </Button>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setSortByPointsDesc(!sortByPointsDesc)}
        className={cn(sortByPointsDesc && "bg-primary text-primary-foreground")}
      >
        <ArrowDownWideNarrow className="mr-2 h-4 w-4" />
        {sortByPointsDesc ? 'Urutan Poin (Aktif)' : 'Urutkan Poin (Terbesar)'}
      </Button>
      <Button variant="outline" size="sm" onClick={() => generatePDF(filteredLaporan)} disabled={filteredLaporan.length === 0}>
        <Download className="mr-2 h-4 w-4" />
        Unduh PDF
      </Button>
    </div>
  );
};