import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { CalendarIcon, Download, ChevronLeft, ChevronRight } from 'lucide-react';
import { format, startOfMonth, endOfMonth } from 'date-fns';
import { id } from 'date-fns/locale';
import { cn, formatInstitution, toDateOnlyLocal } from '@/lib/utils';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData } from '@/hooks/useStudentData';
import { Skeleton } from '@/components/ui/skeleton';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { generateMonthlyReportPDF } from '@/utils/monthlyReportPdfGenerator';
import { Link } from 'react-router-dom';

interface MonthlyReportRecord {
  studentName: string;
  kelas: string;
  tingkat: string;
  monthlyPoints: number;
}

interface MonthlyReportTabProps {
  studentDetailsMap: Map<string, { id: string; kelas: string; tingkat: string; guruHalaqah?: string; dormitory: string; points: number }>;
  loadingStudentData: boolean;
}

export const MonthlyReportTab: React.FC<MonthlyReportTabProps> = ({ studentDetailsMap, loadingStudentData }) => {
  const [selectedMonth, setSelectedMonth] = useState<Date>(new Date());
  const [reportData, setReportData] = useState<MonthlyReportRecord[]>([]);
  const [loadingReport, setLoadingReport] = useState(true);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const { toast } = useToast();
  const canSeeTkta = useCanSeeTkta();

  const fetchMonthlyReport = useCallback(async () => {
    if (!selectedMonth || loadingStudentData) return;

    setLoadingReport(true);
    try {
      const start = startOfMonth(selectedMonth);
      const end = endOfMonth(selectedMonth);

      // Sumber data: Cloudflare D1 lewat Worker (kolom tanggal disimpan 'YYYY-MM-dd').
      const rows = await pelanggaranApi.listAll({
        start_date: toDateOnlyLocal(start),
        end_date: toDateOnlyLocal(end),
      });
      const monthlyPointsMap = new Map<string, number>();

      rows.forEach((row: any) => {
        // Baris yang diarsipkan tidak dihitung. Worker sudah menyaring is_deleted,
        // cek ini hanya menjaga bila suatu saat filternya dilonggarkan.
        if (row.isDeleted) return;
        const studentName = row.namaSantri;
        const pointsAdded = row.pointsAdded || 0;
        monthlyPointsMap.set(studentName, (monthlyPointsMap.get(studentName) || 0) + pointsAdded);
      });

      const fetchedReport: MonthlyReportRecord[] = Array.from(monthlyPointsMap.entries())
        .map(([studentName, monthlyPoints]) => {
          const details = studentDetailsMap.get(studentName);
          return {
            studentName,
            kelas: details?.kelas || '-',
            tingkat: details?.tingkat || '-',
            monthlyPoints,
          };
        })
        .filter(r => canSeeTkta || formatInstitution(r.tingkat) !== 'TKTA')
        .sort((a, b) => b.monthlyPoints - a.monthlyPoints); // Sort by points descending

      setReportData(fetchedReport);

    } catch (error) {
      console.error("Error fetching monthly report:", error);
      toast({
        title: 'Gagal memuat laporan bulanan',
        description: 'Terjadi kesalahan saat mengambil data pelanggaran.',
        variant: 'destructive',
      });
    } finally {
      setLoadingReport(false);
    }
  }, [selectedMonth, loadingStudentData, studentDetailsMap, toast, canSeeTkta]);

  useEffect(() => {
    fetchMonthlyReport();
  }, [fetchMonthlyReport]);

  const handleDownloadPdf = () => {
    if (reportData.length === 0) {
      toast({
        title: 'Tidak ada data untuk diunduh',
        description: 'Tidak ada data pelanggaran untuk bulan yang dipilih.',
        variant: 'warning'
      });
      return;
    }
    generateMonthlyReportPDF(reportData, selectedMonth);
    toast({
      title: 'PDF sedang diunduh',
      description: 'Laporan bulanan akan segera diunduh.',
      variant: 'success'
    });
  };

  const formattedMonth = format(selectedMonth, 'MMMM yyyy', { locale: id });

  return (
    <Card>
      <CardHeader className="mb-4"> {/* Added mb-4 here */}
        <CardTitle>Laporan Poin Pelanggaran Bulanan</CardTitle>
        <CardDescription>Lihat total poin pelanggaran santri untuk bulan tertentu.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const newMonth = new Date(selectedMonth);
                newMonth.setMonth(newMonth.getMonth() - 1);
                setSelectedMonth(newMonth);
              }}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            
            <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
              <PopoverTrigger asChild>
                <Button
                  variant={"outline"}
                  className={cn(
                    "w-full md:w-auto justify-start text-left font-normal min-w-[150px]",
                    !selectedMonth && "text-muted-foreground"
                  )}
                >
                  <CalendarIcon className="mr-2 h-4 w-4" />
                  {selectedMonth ? format(selectedMonth, 'MMMM yyyy', { locale: id }) : <span>Pilih Bulan</span>}
                </Button>
              </PopoverTrigger>
              <PopoverContent
                className="w-auto p-0"
                align="start"
                side="bottom"
                sideOffset={8}
                avoidCollisions={true}
                collisionPadding={{ top: 16, bottom: 16, left: 16, right: 16 }}
              >
                <Calendar
                  mode="single"
                  selected={selectedMonth}
                  month={selectedMonth}
                  onMonthChange={setSelectedMonth}
                  onSelect={(date) => {
                    if (date) {
                      setSelectedMonth(date);
                      setIsCalendarOpen(false);
                    }
                  }}
                  initialFocus
                />
              </PopoverContent>
            </Popover>
            
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                const newMonth = new Date(selectedMonth);
                newMonth.setMonth(newMonth.getMonth() + 1);
                setSelectedMonth(newMonth);
              }}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
          <Button 
            onClick={handleDownloadPdf} 
            disabled={loadingReport || reportData.length === 0}
            className="w-full md:w-auto" // Changed to w-full md:w-auto
          >
            <Download className="mr-2 h-4 w-4" />
            Unduh PDF
          </Button>
        </div>

        {loadingReport ? (
          <div className="space-y-2">
            {Array.from({ length: 5 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : reportData.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[50px]">No</TableHead>
                  <TableHead>Nama Santri</TableHead>
                  <TableHead>Kelas</TableHead>
                  <TableHead>Lembaga</TableHead>
                  <TableHead className="text-right">Poin Bulan Ini</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {reportData.map((record, index) => (
                  <TableRow key={record.studentName}>
                    <TableCell>{index + 1}</TableCell>
                    <TableCell>
                      <Link 
                        to={`/students/${encodeURIComponent(record.studentName)}`} 
                        className="text-blue-600 hover:underline"
                      >
                        {record.studentName}
                      </Link>
                    </TableCell>
                    <TableCell>{record.kelas}</TableCell>
                    <TableCell>{formatInstitution(record.tingkat)}</TableCell>
                    <TableCell className="text-right font-bold text-red-600">{record.monthlyPoints}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-4">Tidak ada data pelanggaran untuk bulan {formattedMonth}.</p>
        )}
      </CardContent>
    </Card>
  );
};