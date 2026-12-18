import React, { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { 
  Download,
  FileText,
  FileSpreadsheet,
  Printer,
  CalendarIcon,
  CheckCircle,
  Loader2
} from 'lucide-react';
import { format } from 'date-fns';
import { id } from 'date-fns/locale';
import { useToast } from '@/components/ui/use-toast';
import { exportAbsensiToCSV, getAbsensiByDateRange, AbsensiData } from '@/services/absenPtkService';
import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

interface AbsenPtkExportProps {
  initialFilters?: ExportFilters;
  onExportComplete?: () => void;
}

export interface ExportFilters {
  kategori: 'all' | 'tahsin' | 'ptk';
  format: 'csv' | 'pdf' | 'excel';
  startDate: Date | null;
  endDate: Date | null;
}

const AbsenPtkExport: React.FC<AbsenPtkExportProps> = ({
  initialFilters = {},
  onExportComplete
}) => {
  const { toast } = useToast();
  const [filters, setFilters] = useState<ExportFilters>({
    kategori: 'all',
    format: 'csv',
    startDate: new Date(),
    endDate: new Date(),
    ...initialFilters
  });
  
  const [isExporting, setIsExporting] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  
  // Handle filter change
  const handleFilterChange = (key: keyof ExportFilters, value: any) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };
  
  // Format date for display
  const formatDate = (date: Date | null) => {
    if (!date) return 'Pilih tanggal';
    return format(date, 'dd MMM yyyy', { locale: id });
  };
  
  // Generate PDF
  const generatePDF = async (data: AbsensiData[]) => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(16);
    doc.text('Laporan Absensi Kegiatan PTK', 14, 22);
    
    // Date range
    doc.setFontSize(10);
    doc.text(
      `Periode: ${formatDate(filters.startDate)} - ${formatDate(filters.endDate)}`,
      14,
      32
    );
    
    // Table data
    const tableData = data.map((item, index) => [
      index + 1,
      format(item.tanggal.toDate(), 'dd/MM/yyyy'),
      item.namaGuru,
      item.jabatan,
      item.kegiatanNama,
      item.kategori.toUpperCase(),
      item.waktu,
      item.status.charAt(0).toUpperCase() + item.status.slice(1),
      item.keterangan || '-'
    ]);
    
    // AutoTable
    autoTable(doc, {
      head: [
        ['No', 'Tanggal', 'Nama Guru', 'Jabatan', 'Kegiatan', 'Kategori', 'Waktu', 'Status', 'Keterangan']
      ],
      body: tableData,
      startY: 40,
      theme: 'grid',
      headStyles: { fillColor: [59, 130, 246] },
      margin: { top: 40 }
    });
    
    // Footer
    const pageCount = doc.getNumberOfPages();
    for (let i = 1; i <= pageCount; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.text(
        `Halaman ${i} dari ${pageCount} • Dicetak pada ${format(new Date(), 'dd/MM/yyyy HH:mm')}`,
        doc.internal.pageSize.width / 2,
        doc.internal.pageSize.height - 10,
        { align: 'center' }
      );
    }
    
    return doc;
  };
  
  // Generate Excel (CSV)
  const generateExcel = async (data: AbsensiData[]) => {
    const csvContent = await exportAbsensiToCSV(
      filters.startDate || new Date(),
      filters.endDate || new Date(),
      filters.kategori === 'all' ? undefined : filters.kategori
    );
    
    return csvContent;
  };
  
  // Handle export
  const handleExport = async () => {
    if (!filters.startDate || !filters.endDate) {
      toast({
        title: 'Error',
        description: 'Harap pilih rentang tanggal',
        variant: 'destructive'
      });
      return;
    }
    
    try {
      setIsExporting(true);
      setExportProgress(10);
      
      // Get data
      const data = await getAbsensiByDateRange(
        filters.startDate,
        filters.endDate,
        filters.kategori === 'all' ? undefined : filters.kategori
      );
      
      setExportProgress(50);
      
      if (data.length === 0) {
        toast({
          title: 'Info',
          description: 'Tidak ada data untuk diexport',
          variant: 'default'
        });
        return;
      }
      
      // Generate file based on format
      let fileName = '';
      let fileContent: any;
      
      switch (filters.format) {
        case 'csv':
          fileContent = await generateExcel(data);
          fileName = `absensi-${filters.kategori}-${format(new Date(), 'yyyy-MM-dd')}.csv`;
          
          // Create download link for CSV
          const blob = new Blob([fileContent], { type: 'text/csv;charset=utf-8;' });
          const url = URL.createObjectURL(blob);
          const link = document.createElement('a');
          link.href = url;
          link.download = fileName;
          link.click();
          URL.revokeObjectURL(url);
          break;
          
        case 'pdf':
          const pdfDoc = await generatePDF(data);
          fileName = `absensi-${filters.kategori}-${format(new Date(), 'yyyy-MM-dd')}.pdf`;
          pdfDoc.save(fileName);
          break;
          
        case 'excel':
          // For Excel, we'll use CSV as it's simpler
          fileContent = await generateExcel(data);
          fileName = `absensi-${filters.kategori}-${format(new Date(), 'yyyy-MM-dd')}.xlsx`;
          
          // Create download link for Excel (CSV)
          const excelBlob = new Blob([fileContent], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet;charset=utf-8;' });
          const excelUrl = URL.createObjectURL(excelBlob);
          const excelLink = document.createElement('a');
          excelLink.href = excelUrl;
          excelLink.download = fileName;
          excelLink.click();
          URL.revokeObjectURL(excelUrl);
          break;
      }
      
      setExportProgress(100);
      
      toast({
        title: 'Berhasil',
        description: `Data berhasil diexport ke ${filters.format.toUpperCase()}`,
        variant: 'default'
      });
      
      if (onExportComplete) {
        onExportComplete();
      }
      
    } catch (error) {
      console.error('Error exporting data:', error);
      toast({
        title: 'Error',
        description: 'Gagal mengexport data',
        variant: 'destructive'
      });
    } finally {
      setIsExporting(false);
      setExportProgress(0);
    }
  };
  
  // Quick export options
  const quickExportOptions = [
    { label: 'Hari Ini', days: 0 },
    { label: '7 Hari Terakhir', days: 7 },
    { label: 'Bulan Ini', days: 30 }
  ];
  
  const handleQuickExport = (days: number) => {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - days);
    
    setFilters(prev => ({
      ...prev,
      startDate,
      endDate
    }));
    
    // Auto-export after setting filters
    setTimeout(() => handleExport(), 100);
  };
  
  return (
    <Card>
      <CardContent className="pt-6">
        <div className="space-y-6">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Download className="h-5 w-5 text-gray-600" />
              <h3 className="font-medium text-gray-900">Export Data Absensi</h3>
            </div>
            
            {isExporting && (
              <div className="flex items-center gap-2 text-sm text-blue-600">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Mengexport... {exportProgress}%</span>
              </div>
            )}
          </div>
          
          {/* Export Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Format */}
            <div className="space-y-2">
              <Label htmlFor="format">Format File</Label>
              <Select
                value={filters.format}
                onValueChange={(value) => handleFilterChange('format', value as any)}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Pilih format" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="csv">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4" />
                      CSV
                    </div>
                  </SelectItem>
                  <SelectItem value="excel">
                    <div className="flex items-center gap-2">
                      <FileSpreadsheet className="h-4 w-4" />
                      Excel
                    </div>
                  </SelectItem>
                  <SelectItem value="pdf">
                    <div className="flex items-center gap-2">
                      <FileText className="h-4 w-4" />
                      PDF
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* Kategori */}
            <div className="space-y-2">
              <Label htmlFor="kategori">Kategori</Label>
              <Select
                value={filters.kategori}
                onValueChange={(value) => handleFilterChange('kategori', value as any)}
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
            
            {/* Start Date */}
            <div className="space-y-2">
              <Label>Dari Tanggal</Label>
              <Popover>
                <PopoverTrigger asChild>
                  <Button
                    variant="outline"
                    className="w-full justify-start text-left font-normal"
                    disabled={isExporting}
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
                    disabled={isExporting}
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
          
          {/* Quick Export Buttons */}
          <div>
            <Label className="mb-2 block">Export Cepat:</Label>
            <div className="flex flex-wrap gap-2">
              {quickExportOptions.map((option) => (
                <Button
                  key={option.label}
                  variant="outline"
                  size="sm"
                  onClick={() => handleQuickExport(option.days)}
                  disabled={isExporting}
                  className="flex items-center gap-2"
                >
                  <Download className="h-3 w-3" />
                  {option.label}
                </Button>
              ))}
            </div>
          </div>
          
          {/* Export Button */}
          <div className="flex items-center justify-between pt-4 border-t">
            <div className="text-sm text-gray-600">
              <p>Data akan diexport dalam format {filters.format.toUpperCase()}</p>
              <p className="mt-1">
                Rentang waktu: {formatDate(filters.startDate)} - {formatDate(filters.endDate)}
              </p>
            </div>
            
            <Button
              onClick={handleExport}
              disabled={isExporting || !filters.startDate || !filters.endDate}
              className="flex items-center gap-2"
              size="lg"
            >
              {isExporting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Mengexport...
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Export Data
                </>
              )}
            </Button>
          </div>
          
          {/* Export Tips */}
          <div className="bg-blue-50 p-4 rounded-lg">
            <h4 className="font-medium text-blue-800 mb-2 flex items-center gap-2">
              <CheckCircle className="h-4 w-4" />
              Tips Export Data:
            </h4>
            <ul className="text-sm text-blue-700 space-y-1">
              <li>• Format CSV cocok untuk analisis data di Excel atau Google Sheets</li>
              <li>• Format PDF cocok untuk laporan resmi dan dokumentasi</li>
              <li>• Pilih rentang waktu yang sesuai untuk mengurangi ukuran file</li>
              <li>• Data akan diexport sesuai dengan filter yang diterapkan</li>
            </ul>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};

export default AbsenPtkExport;