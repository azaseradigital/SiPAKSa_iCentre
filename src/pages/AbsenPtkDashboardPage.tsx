import React, { useState, useEffect } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { 
  BarChart3, 
  Users, 
  CheckCircle, 
  Clock, 
  CalendarIcon, 
  Download,
  TrendingUp,
  AlertCircle,
  FileText,
  BookOpen
} from 'lucide-react';
import { format, subDays, startOfMonth, endOfMonth } from 'date-fns';
import { id } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import { 
  getDashboardStats,
  getAbsensiByDateRange,
  exportAbsensiToCSV,
  DashboardStats,
  AbsensiData
} from '@/services/absenPtkService';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell
} from 'recharts';

const AbsenPtkDashboardPage = () => {
  const { toast } = useToast();
  
  // State untuk filter
  const [dateRange, setDateRange] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [startDate, setStartDate] = useState<Date>(new Date());
  const [endDate, setEndDate] = useState<Date>(new Date());
  const [kategori, setKategori] = useState<'all' | 'tahsin' | 'ptk'>('all');
  
  // State untuk data
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [absensiData, setAbsensiData] = useState<AbsensiData[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  
  // Warna untuk chart
  const COLORS = ['#10b981', '#f59e0b', '#3b82f6', '#ef4444'];
  
  // Load data berdasarkan filter
  useEffect(() => {
    loadDashboardData();
  }, [dateRange, startDate, endDate, kategori]);
  
  const loadDashboardData = async () => {
    try {
      setIsLoading(true);
      
      // Tentukan tanggal berdasarkan range
      let calculatedStartDate = new Date();
      let calculatedEndDate = new Date();
      
      switch (dateRange) {
        case 'today':
          calculatedStartDate = new Date();
          calculatedEndDate = new Date();
          break;
        case 'week':
          calculatedStartDate = subDays(new Date(), 7);
          calculatedEndDate = new Date();
          break;
        case 'month':
          calculatedStartDate = startOfMonth(new Date());
          calculatedEndDate = endOfMonth(new Date());
          break;
        case 'custom':
          calculatedStartDate = startDate;
          calculatedEndDate = endDate;
          break;
      }
      
      // Load stats dashboard
      const dashboardStats = await getDashboardStats(calculatedStartDate, calculatedEndDate);
      setStats(dashboardStats);
      
      // Load data absensi
      const absensi = await getAbsensiByDateRange(
        calculatedStartDate, 
        calculatedEndDate,
        kategori === 'all' ? undefined : kategori
      );
      setAbsensiData(absensi);
      
    } catch (error) {
      console.error('Error loading dashboard data:', error);
      toast({
        title: 'Error',
        description: 'Gagal memuat data dashboard',
        variant: 'destructive'
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  // Handle export data
  const handleExportData = async () => {
    try {
      const csvContent = await exportAbsensiToCSV(
        startDate,
        endDate,
        kategori === 'all' ? undefined : kategori
      );
      
      // Create download link
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `dashboard-absensi-${kategori}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
      link.click();
      
      toast({
        title: 'Berhasil',
        description: 'Data dashboard berhasil diexport',
        variant: 'default'
      });
      
    } catch (error) {
      console.error('Error exporting dashboard data:', error);
      toast({
        title: 'Error',
        description: 'Gagal mengexport data dashboard',
        variant: 'destructive'
      });
    }
  };
  
  // Siapkan data untuk chart
  const prepareChartData = () => {
    if (!stats) return [];
    
    return [
      { name: 'Hadir', value: stats.totalHadir, color: COLORS[0] },
      { name: 'Izin', value: stats.totalIzin, color: COLORS[1] },
      { name: 'Sakit', value: stats.totalSakit, color: COLORS[2] },
      { name: 'Alpha', value: stats.totalAlpha, color: COLORS[3] }
    ];
  };
  
  // Siapkan data untuk bar chart (per hari)
  const prepareDailyData = () => {
    const dailyMap: Record<string, { hadir: number, izin: number, sakit: number, alpha: number }> = {};
    
    absensiData.forEach(absensi => {
      const dateKey = format(absensi.tanggal.toDate(), 'yyyy-MM-dd');
      if (!dailyMap[dateKey]) {
        dailyMap[dateKey] = { hadir: 0, izin: 0, sakit: 0, alpha: 0 };
      }
      
      switch (absensi.status) {
        case 'hadir': dailyMap[dateKey].hadir++; break;
        case 'izin': dailyMap[dateKey].izin++; break;
        case 'sakit': dailyMap[dateKey].sakit++; break;
        case 'alpha': dailyMap[dateKey].alpha++; break;
      }
    });
    
    return Object.entries(dailyMap)
      .map(([date, data]) => ({
        date: format(new Date(date), 'dd MMM'),
        ...data
      }))
      .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  };
  
  // Format date range untuk display
  const getFormattedDateRange = () => {
    switch (dateRange) {
      case 'today':
        return format(new Date(), 'EEEE, dd MMMM yyyy', { locale: id });
      case 'week':
        return `${format(subDays(new Date(), 7), 'dd MMM')} - ${format(new Date(), 'dd MMM yyyy')}`;
      case 'month':
        return format(new Date(), 'MMMM yyyy', { locale: id });
      case 'custom':
        return `${format(startDate, 'dd MMM')} - ${format(endDate, 'dd MMM yyyy')}`;
    }
  };
  
  const chartData = prepareChartData();
  const dailyData = prepareDailyData();
  
  return (
    <div className="container mx-auto px-4 py-8">
      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-3">
          <BarChart3 className="h-8 w-8" />
          Dashboard Presensi Kegiatan PTK
        </h1>
        <p className="text-gray-600 mt-2">
          Dashboard monitoring dan analisis presensi kegiatan PTK - Ponpes IC-At Tauhid Bangka Belitung
        </p>
      </div>
      
      {/* Filter Section */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
            <div className="flex flex-col md:flex-row gap-4 w-full md:w-auto">
              {/* Date Range Selector */}
              <div className="space-y-2">
                <Label htmlFor="dateRange">Rentang Waktu</Label>
                <Select value={dateRange} onValueChange={(v) => setDateRange(v as any)}>
                  <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Pilih rentang" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="today">Hari Ini</SelectItem>
                    <SelectItem value="week">7 Hari Terakhir</SelectItem>
                    <SelectItem value="month">Bulan Ini</SelectItem>
                    <SelectItem value="custom">Kustom</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              
              {/* Custom Date Range */}
              {dateRange === 'custom' && (
                <div className="flex gap-2">
                  <div className="space-y-2">
                    <Label>Dari Tanggal</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {format(startDate, 'dd/MM/yyyy')}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={startDate}
                          onSelect={(date) => date && setStartDate(date)}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Sampai Tanggal</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button
                          variant="outline"
                          className="w-full justify-start text-left font-normal"
                        >
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {format(endDate, 'dd/MM/yyyy')}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0">
                        <Calendar
                          mode="single"
                          selected={endDate}
                          onSelect={(date) => date && setEndDate(date)}
                          initialFocus
                        />
                      </PopoverContent>
                    </Popover>
                  </div>
                </div>
              )}
              
              {/* Kategori Selector */}
              <div className="space-y-2">
                <Label htmlFor="kategori">Kategori</Label>
                <Select value={kategori} onValueChange={(v) => setKategori(v as any)}>
                  <SelectTrigger className="w-full md:w-[180px]">
                    <SelectValue placeholder="Pilih kategori" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Semua</SelectItem>
                    <SelectItem value="tahsin">Tahsin</SelectItem>
                    <SelectItem value="ptk">PTK</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            
            {/* Export Button */}
            <Button
              onClick={handleExportData}
              variant="outline"
              className="flex items-center gap-2"
            >
              <Download className="h-4 w-4" />
              Export Data
            </Button>
          </div>
          
          {/* Date Range Display */}
          <div className="mt-4 text-center md:text-left">
            <p className="text-sm text-gray-600">Rentang waktu:</p>
            <p className="font-medium">{getFormattedDateRange()}</p>
          </div>
        </CardContent>
      </Card>
      
      {/* Stats Cards */}
      {isLoading ? (
        <div className="text-center py-12">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900 mx-auto"></div>
          <p className="mt-4 text-gray-600">Memuat data dashboard...</p>
        </div>
      ) : (
        <>
          {/* Main Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Total Presensi</p>
                    <p className="text-3xl font-bold">{stats?.totalAbsensi || 0}</p>
                  </div>
                  <div className="p-3 bg-blue-100 rounded-full">
                    <Users className="h-6 w-6 text-blue-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Persentase Kehadiran</p>
                    <p className="text-3xl font-bold">
                      {stats?.persentaseKehadiran ? stats.persentaseKehadiran.toFixed(1) : '0'}%
                    </p>
                  </div>
                  <div className="p-3 bg-green-100 rounded-full">
                    <TrendingUp className="h-6 w-6 text-green-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Kegiatan Terpopuler</p>
                    <p className="text-lg font-bold truncate">{stats?.kegiatanTerpopuler || '-'}</p>
                  </div>
                  <div className="p-3 bg-purple-100 rounded-full">
                    <BookOpen className="h-6 w-6 text-purple-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">Guru Teraktif</p>
                    <p className="text-lg font-bold truncate">{stats?.guruTeraktif || '-'}</p>
                  </div>
                  <div className="p-3 bg-amber-100 rounded-full">
                    <CheckCircle className="h-6 w-6 text-amber-600" />
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
          
          {/* Charts Section */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 mb-8">
            {/* Pie Chart - Status Distribution */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <PieChart className="h-5 w-5" />
                  Distribusi Status Kehadiran
                </CardTitle>
                <CardDescription>
                  Persentase status kehadiran guru dalam kegiatan
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        labelLine={false}
                        label={({ name, percent }) => `${name}: ${(percent * 100).toFixed(1)}%`}
                        outerRadius={80}
                        fill="#8884d8"
                        dataKey="value"
                      >
                        {chartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(value) => [`${value} orang`, 'Jumlah']} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                
                {/* Legend Details */}
                <div className="grid grid-cols-2 gap-4 mt-4">
                  {chartData.map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                      <div 
                        className="w-3 h-3 rounded-full" 
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="text-sm">{item.name}</span>
                      <span className="text-sm font-medium ml-auto">{item.value}</span>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
            
            {/* Bar Chart - Daily Trends */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <BarChart3 className="h-5 w-5" />
                  Tren Harian Kehadiran
                </CardTitle>
                <CardDescription>
                  Perkembangan kehadiran guru per hari
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="h-[300px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={dailyData}>
                      <CartesianGrid strokeDasharray="3 3" />
                      <XAxis dataKey="date" />
                      <YAxis />
                      <Tooltip />
                      <Legend />
                      <Bar dataKey="hadir" name="Hadir" fill="#10b981" />
                      <Bar dataKey="izin" name="Izin" fill="#f59e0b" />
                      <Bar dataKey="sakit" name="Sakit" fill="#3b82f6" />
                      <Bar dataKey="alpha" name="Alpha" fill="#ef4444" />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </div>
          
          {/* Detailed Stats */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-green-100 rounded-full mb-3">
                    <CheckCircle className="h-6 w-6 text-green-600" />
                  </div>
                  <p className="text-sm text-gray-600">Hadir</p>
                  <p className="text-2xl font-bold">{stats?.totalHadir || 0}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {stats?.totalAbsensi ? 
                      `${((stats.totalHadir / stats.totalAbsensi) * 100).toFixed(1)}% dari total` 
                      : '0%'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-yellow-100 rounded-full mb-3">
                    <FileText className="h-6 w-6 text-yellow-600" />
                  </div>
                  <p className="text-sm text-gray-600">Izin</p>
                  <p className="text-2xl font-bold">{stats?.totalIzin || 0}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {stats?.totalAbsensi ? 
                      `${((stats.totalIzin / stats.totalAbsensi) * 100).toFixed(1)}% dari total` 
                      : '0%'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-blue-100 rounded-full mb-3">
                    <FileText className="h-6 w-6 text-blue-600" />
                  </div>
                  <p className="text-sm text-gray-600">Sakit</p>
                  <p className="text-2xl font-bold">{stats?.totalSakit || 0}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {stats?.totalAbsensi ? 
                      `${((stats.totalSakit / stats.totalAbsensi) * 100).toFixed(1)}% dari total` 
                      : '0%'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
            
            <Card>
              <CardContent className="pt-6">
                <div className="text-center">
                  <div className="inline-flex items-center justify-center w-12 h-12 bg-red-100 rounded-full mb-3">
                    <AlertCircle className="h-6 w-6 text-red-600" />
                  </div>
                  <p className="text-sm text-gray-600">Alpha</p>
                  <p className="text-2xl font-bold">{stats?.totalAlpha || 0}</p>
                  <p className="text-sm text-gray-500 mt-1">
                    {stats?.totalAbsensi ? 
                      `${((stats.totalAlpha / stats.totalAbsensi) * 100).toFixed(1)}% dari total` 
                      : '0%'
                    }
                  </p>
                </div>
              </CardContent>
            </Card>
          </div>
          
          {/* Recent Activity */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Clock className="h-5 w-5" />
                Aktivitas Terbaru
              </CardTitle>
              <CardDescription>
                Daftar presensi terbaru dalam rentang waktu yang dipilih
              </CardDescription>
            </CardHeader>
            <CardContent>
              {absensiData.length === 0 ? (
                <div className="text-center py-8 text-gray-500">
                  Tidak ada data presensi dalam rentang waktu ini
                </div>
              ) : (
                <div className="space-y-3">
                  {absensiData.slice(0, 10).map((absensi) => (
                    <div
                      key={absensi.id}
                      className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50"
                    >
                      <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-full ${
                          absensi.status === 'hadir' ? 'bg-green-100 text-green-600' :
                          absensi.status === 'izin' ? 'bg-yellow-100 text-yellow-600' :
                          absensi.status === 'sakit' ? 'bg-blue-100 text-blue-600' :
                          'bg-red-100 text-red-600'
                        }`}>
                          {absensi.status === 'hadir' ? 'H' :
                           absensi.status === 'izin' ? 'I' :
                           absensi.status === 'sakit' ? 'S' : 'A'}
                        </div>
                        <div>
                          <h4 className="font-medium">{absensi.namaGuru}</h4>
                          <p className="text-sm text-gray-600">{absensi.jabatan}</p>
                          <p className="text-sm text-gray-500">
                            {absensi.kegiatanNama} • {absensi.kategori.toUpperCase()} • {absensi.waktu}
                          </p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="text-sm text-gray-600">
                          {format(absensi.tanggal.toDate(), 'dd MMM yyyy')}
                        </p>
                        <p className="text-sm text-gray-500">
                          {format(absensi.tanggal.toDate(), 'HH:mm')}
                        </p>
                        {absensi.keterangan && (
                          <p className="text-sm text-gray-500 mt-1 max-w-xs truncate">
                            {absensi.keterangan}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                  
                  {absensiData.length > 10 && (
                    <div className="text-center mt-4">
                      <p className="text-sm text-gray-600">
                        Menampilkan 10 dari {absensiData.length} data presensi
                      </p>
                    </div>
                  )}
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
};

export default AbsenPtkDashboardPage;