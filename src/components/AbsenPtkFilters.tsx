import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CalendarIcon, Filter, Search, X } from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';

interface AbsenPtkFiltersProps {
  onFilterChange: (filters: FilterState) => void;
  initialFilters?: Partial<FilterState>;
}

export interface FilterState {
  kategori: 'all' | 'tahsin' | 'ptk';
  status: 'all' | 'hadir' | 'izin' | 'sakit' | 'alpha';
  kegiatan: string;
  namaGuru: string;
  startDate: Date | null;
  endDate: Date | null;
  waktu: string;
}

const AbsenPtkFilters: React.FC<AbsenPtkFiltersProps> = ({
  onFilterChange,
  initialFilters = {}
}) => {
  const [filters, setFilters] = useState<FilterState>({
    kategori: 'all',
    status: 'all',
    kegiatan: '',
    namaGuru: '',
    startDate: null,
    endDate: null,
    waktu: 'all',
    ...initialFilters
  });
  
  const [showAdvanced, setShowAdvanced] = useState(false);
  
  // Waktu options
  const waktuOptions = [
    '08:00', '09:00', '10:00', '11:00', '12:00',
    '13:00', '14:00', '15:00', '16:00', '17:00'
  ];
  
  // Handle filter change
  const handleFilterChange = (key: keyof FilterState, value: any) => {
    const newFilters = { ...filters, [key]: value };
    setFilters(newFilters);
    onFilterChange(newFilters);
  };
  
  // Reset filters
  const handleReset = () => {
    const resetFilters: FilterState = {
      kategori: 'all',
      status: 'all',
      kegiatan: '',
      namaGuru: '',
      startDate: null,
      endDate: null,
      waktu: 'all'
    };
    setFilters(resetFilters);
    onFilterChange(resetFilters);
  };
  
  // Format date for display
  const formatDate = (date: Date | null) => {
    if (!date) return 'Pilih tanggal';
    return format(date, 'dd MMM yyyy', { locale: id });
  };
  
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Filter className="h-5 w-5 text-gray-600" />
              <h3 className="font-medium text-gray-900">Filter Data Absensi</h3>
            </div>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowAdvanced(!showAdvanced)}
              >
                {showAdvanced ? 'Sederhana' : 'Lanjutan'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleReset}
                className="text-red-600 hover:text-red-700 hover:bg-red-50"
              >
                <X className="h-4 w-4 mr-1" />
                Reset
              </Button>
            </div>
          </div>
          
          {/* Basic Filters */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Kategori */}
            <div className="space-y-2">
              <Label htmlFor="kategori">Kategori</Label>
              <Select
                value={filters.kategori}
                onValueChange={(value) => handleFilterChange('kategori', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua kategori" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  <SelectItem value="tahsin">Tahsin</SelectItem>
                  <SelectItem value="ptk">PTK</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Status */}
            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select
                value={filters.status}
                onValueChange={(value) => handleFilterChange('status', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  <SelectItem value="hadir">Hadir</SelectItem>
                  <SelectItem value="izin">Izin</SelectItem>
                  <SelectItem value="sakit">Sakit</SelectItem>
                  <SelectItem value="alpha">Alpha</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Waktu */}
            <div className="space-y-2">
              <Label htmlFor="waktu">Waktu</Label>
              <Select
                value={filters.waktu}
                onValueChange={(value) => handleFilterChange('waktu', value)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Semua waktu" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Semua</SelectItem>
                  {waktuOptions.map((time) => (
                    <SelectItem key={time} value={time}>
                      {time}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            
            {/* Search Button */}
            <div className="space-y-2">
              <Label className="invisible">Aksi</Label>
              <Button
                onClick={() => onFilterChange(filters)}
                className="w-full"
              >
                <Search className="h-4 w-4 mr-2" />
                Terapkan Filter
              </Button>
            </div>
          </div>
          
          {/* Advanced Filters */}
          {showAdvanced && (
            <div className="border-t pt-6">
              <h4 className="font-medium text-gray-900 mb-4">Filter Lanjutan</h4>
              
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Nama Guru */}
                <div className="space-y-2">
                  <Label htmlFor="namaGuru">Nama Guru</Label>
                  <Input
                    id="namaGuru"
                    placeholder="Cari nama guru..."
                    value={filters.namaGuru}
                    onChange={(e) => handleFilterChange('namaGuru', e.target.value)}
                  />
                </div>
                
                {/* Kegiatan */}
                <div className="space-y-2">
                  <Label htmlFor="kegiatan">Kegiatan</Label>
                  <Input
                    id="kegiatan"
                    placeholder="Cari kegiatan..."
                    value={filters.kegiatan}
                    onChange={(e) => handleFilterChange('kegiatan', e.target.value)}
                  />
                </div>
                
                {/* Start Date */}
                <div className="space-y-2">
                  <Label>Dari Tanggal</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {formatDate(filters.startDate)}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={filters.startDate || undefined}
                        onSelect={(date) => handleFilterChange('startDate', date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
                
                {/* End Date */}
                <div className="space-y-2">
                  <Label>Sampai Tanggal</Label>
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button
                        variant="outline"
                        className="w-full justify-start text-left font-normal"
                      >
                        <CalendarIcon className="mr-2 h-4 w-4" />
                        {formatDate(filters.endDate)}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0">
                      <Calendar
                        mode="single"
                        selected={filters.endDate || undefined}
                        onSelect={(date) => handleFilterChange('endDate', date)}
                        initialFocus
                      />
                    </PopoverContent>
                  </Popover>
                </div>
              </div>
              
              {/* Date Range Quick Select */}
              <div className="mt-4 flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const today = new Date();
                    const weekAgo = new Date();
                    weekAgo.setDate(today.getDate() - 7);
                    handleFilterChange('startDate', weekAgo);
                    handleFilterChange('endDate', today);
                  }}
                >
                  7 Hari Terakhir
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const today = new Date();
                    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
                    handleFilterChange('startDate', monthStart);
                    handleFilterChange('endDate', today);
                  }}
                >
                  Bulan Ini
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    const today = new Date();
                    const yearStart = new Date(today.getFullYear(), 0, 1);
                    handleFilterChange('startDate', yearStart);
                    handleFilterChange('endDate', today);
                  }}
                >
                  Tahun Ini
                </Button>
              </div>
            </div>
          )}
          
          {/* Active Filters Summary */}
          {(filters.kategori !== 'all' || 
            filters.status !== 'all' || 
            filters.waktu !== '' || 
            filters.namaGuru !== '' || 
            filters.kegiatan !== '' || 
            filters.startDate || 
            filters.endDate) && (
            <div className="border-t pt-4">
              <p className="text-sm text-gray-600 mb-2">Filter Aktif:</p>
              <div className="flex flex-wrap gap-2">
                {filters.kategori !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                    Kategori: {filters.kategori === 'tahsin' ? 'Tahsin' : 'PTK'}
                    <button
                      onClick={() => handleFilterChange('kategori', 'all')}
                      className="hover:text-blue-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.status !== 'all' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    Status: {filters.status.charAt(0).toUpperCase() + filters.status.slice(1)}
                    <button
                      onClick={() => handleFilterChange('status', 'all')}
                      className="hover:text-green-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.waktu !== '' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                    Waktu: {filters.waktu}
                    <button
                      onClick={() => handleFilterChange('waktu', '')}
                      className="hover:text-purple-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.namaGuru !== '' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                    Guru: {filters.namaGuru}
                    <button
                      onClick={() => handleFilterChange('namaGuru', '')}
                      className="hover:text-amber-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.kegiatan !== '' && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                    Kegiatan: {filters.kegiatan}
                    <button
                      onClick={() => handleFilterChange('kegiatan', '')}
                      className="hover:text-indigo-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.startDate && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-cyan-100 text-cyan-800">
                    Dari: {formatDate(filters.startDate)}
                    <button
                      onClick={() => handleFilterChange('startDate', null)}
                      className="hover:text-cyan-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
                
                {filters.endDate && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-cyan-100 text-cyan-800">
                    Sampai: {formatDate(filters.endDate)}
                    <button
                      onClick={() => handleFilterChange('endDate', null)}
                      className="hover:text-cyan-900"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AbsenPtkFilters;