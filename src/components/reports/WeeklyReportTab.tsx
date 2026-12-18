import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { DateRange } from 'react-day-picker';
import { CalendarIcon, Download, ChevronDown, ArrowDownWideNarrow } from 'lucide-react';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { format, startOfWeek, endOfWeek, subDays } from 'date-fns';
import { id } from 'date-fns/locale';
import { cn, formatInstitution, toDateOnlyLocal } from '@/lib/utils';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData } from '@/hooks/useStudentData';
import { Skeleton } from '@/components/ui/skeleton';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';
import { generateWeeklyReportPDF } from '@/utils/weeklyReportPdfGenerator';
import { Link } from 'react-router-dom';

interface WeeklyReportRecord { // Renamed interface for clarity
  studentName: string;
  kelas: string;
  tingkat: string;
  weeklyPoints: number; // Renamed from totalPoints to match PDF generator
}

interface WeeklyReportTabProps {
  studentDetailsMap: Map<string, { id: string; kelas: string; tingkat: string; guruHalaqah?: string; dormitory: string; points: number }>;
  loadingStudentData: boolean;
}

export const WeeklyReportTab: React.FC<WeeklyReportTabProps> = ({ studentDetailsMap, loadingStudentData }) => {
  const [dateRange, setDateRange] = useState<DateRange | undefined>({
    from: subDays(new Date(), 6), // Default to 1 week ago
    to: new Date()
  });
  const [reportData, setReportData] = useState<WeeklyReportRecord[]>([]); // Use WeeklyReportRecord[]
  const [loadingReport, setLoadingReport] = useState(true);
  const [selectedPreset, setSelectedPreset] = useState<string>('Custom');
  const [sortByPointsDesc, setSortByPointsDesc] = useState(false);
  const { toast } = useToast();
  const canSeeTkta = useCanSeeTkta();

  const fetchWeeklyReport = useCallback(async () => {
    if (!dateRange?.from || !dateRange?.to || loadingStudentData) return;

    setLoadingReport(true);
    try {
      const start = dateRange.from;
      const end = dateRange.to;

      // Sumber data: Cloudflare D1 lewat Worker (kolom tanggal disimpan 'YYYY-MM-dd').
      const rows = await pelanggaranApi.listAll({
        start_date: toDateOnlyLocal(start),
        end_date: toDateOnlyLocal(end),
      });
      const pointsMap = new Map<string, number>();

      rows.forEach((row: any) => {
        // Baris yang diarsipkan tidak dihitung. Worker sudah menyaring is_deleted,
        // cek ini hanya menjaga bila suatu saat filternya dilonggarkan.
        if (row.isDeleted) return;
        const studentName = row.namaSantri;
        const pointsAdded = row.pointsAdded || 0;
        pointsMap.set(studentName, (pointsMap.get(studentName) || 0) + pointsAdded);
      });

      const fetchedReport: WeeklyReportRecord[] = Array.from(pointsMap.entries())
        .map(([studentName, weeklyPoints]) => { // Use weeklyPoints here
          const details = studentDetailsMap.get(studentName);
          return {
            studentName,
            kelas: details?.kelas || '-',
            tingkat: details?.tingkat || '-',
            weeklyPoints, // Use weeklyPoints here
          };
        })
        .filter(r => canSeeTkta || formatInstitution(r.tingkat) !== 'TKTA');

      // Apply sorting based on user preference
      if (sortByPointsDesc) {
        fetchedReport.sort((a, b) => b.weeklyPoints - a.weeklyPoints);
      } else {
        // Default: sort by student name alphabetically
        fetchedReport.sort((a, b) => a.studentName.localeCompare(b.studentName));
      }

      setReportData(fetchedReport);

    } catch (error) {
      console.error("Error fetching weekly report:", error);
      toast({
        title: 'Gagal memuat laporan mingguan',
        description: 'Terjadi kesalahan saat mengambil data pelanggaran.',
        variant: 'destructive',
      });
    } finally {
      setLoadingReport(false);
    }
  }, [dateRange, loadingStudentData, studentDetailsMap, toast, sortByPointsDesc, canSeeTkta]);

  useEffect(() => {
    fetchWeeklyReport();
  }, [fetchWeeklyReport]);

  const setPresetRange = (days: number, presetName: string) => {
    const end = new Date();
    const start = subDays(end, days - 1);
    setDateRange({ from: start, to: end });
    setSelectedPreset(presetName);
  };

  // Reset preset when date range changes manually
  const handleDateRangeChange = (range: DateRange | undefined) => {
    setDateRange(range);
    setSelectedPreset('Custom');
  };

  const handleDownloadPdf = () => {
    if (reportData.length === 0) {
      toast({
        title: 'Tidak ada data untuk diunduh',
        description: 'Tidak ada data pelanggaran untuk rentang tanggal yang dipilih.',
        variant: 'warning'
      });
      return;
    }
    if (!dateRange?.from || !dateRange?.to) return;
    generateWeeklyReportPDF(reportData, dateRange.from, dateRange.to);
    toast({
      title: 'PDF sedang diunduh',
      description: 'Laporan rentang tanggal akan segera diunduh.',
      variant: 'success'
    });
  };

  const formattedDateRange = dateRange?.from && dateRange?.to 
    ? `${format(dateRange.from, 'dd MMMM', { locale: id })} - ${format(dateRange.to, 'dd MMMM yyyy', { locale: id })}`
    : 'Pilih rentang tanggal';

  return (
    <Card>
      <CardHeader className="mb-4">
        <CardTitle>Laporan Poin Pelanggaran Berdasarkan Rentang</CardTitle>
        <CardDescription>Lihat total poin pelanggaran santri untuk rentang tanggal yang dipilih (1 pekan, 2 pekan, dst).</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="flex flex-wrap items-center gap-4">
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant={"outline"}
                className={cn(
                  "w-full md:w-auto justify-start text-left font-normal",
                  !dateRange?.from && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {dateRange?.from ? (
                  dateRange.to ? (
                    `${format(dateRange.from, "d MMM y", { locale: id })} - ${format(dateRange.to, "d MMM y", { locale: id })}`
                  ) : (
                    format(dateRange.from, "d MMM y", { locale: id })
                  )
                ) : (
                  <span>Pilih rentang tanggal</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent
              className="w-auto p-0 max-h-[min(420px,80vh)] overflow-y-auto"
              align="start"
              side="bottom"
              sideOffset={8}
              avoidCollisions={true}
              collisionPadding={{ top: 72, bottom: 16, left: 16, right: 16 }}
            >
              <Calendar
                initialFocus
                mode="range"
                selected={dateRange}
                onSelect={handleDateRangeChange}
                numberOfMonths={1}
                fromYear={2020}
                toYear={new Date().getFullYear() + 1}
              />
            </PopoverContent>
          </Popover>
          
          {/* Preset dropdown */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" className="w-full md:w-auto">
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedPreset}
                <ChevronDown className="ml-2 h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              <DropdownMenuItem onClick={() => setPresetRange(7, '1 Pekan')}>
                1 Pekan (7 hari)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPresetRange(14, '2 Pekan')}>
                2 Pekan (14 hari)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPresetRange(21, '3 Pekan')}>
                3 Pekan (21 hari)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPresetRange(28, '4 Pekan')}>
                4 Pekan (28 hari)
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => setPresetRange(30, '1 Bulan')}>
                1 Bulan (30 hari)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setSortByPointsDesc(!sortByPointsDesc)}
            className={cn(sortByPointsDesc && "bg-primary text-primary-foreground")}
          >
            <ArrowDownWideNarrow className="mr-2 h-4 w-4" />
            {sortByPointsDesc ? 'Urutan Poin (Aktif)' : 'Urutkan Poin (Terbesar)'}
          </Button>
          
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
                  <TableHead className="text-right">Mutasi Poin Periode</TableHead>
                  <TableHead className="text-right">Saldo Poin Aktif</TableHead>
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
                    <TableCell className={cn(
                      "text-right font-bold",
                      record.weeklyPoints < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                    )}>
                      {record.weeklyPoints > 0 ? `+${record.weeklyPoints}` : record.weeklyPoints}
                      {record.weeklyPoints < 0 && (
                        <span className="text-[10px] block font-normal text-emerald-600 dark:text-emerald-400">
                          (Reward/Remisi)
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      {(() => {
                        const currentPts = studentDetailsMap.get(record.studentName)?.points ?? 0;
                        return (
                          <span className={cn(
                            "px-2 py-0.5 rounded-lg text-xs font-bold inline-block",
                            currentPts === 0 
                              ? "bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-400 border border-emerald-200/60"
                              : currentPts >= 25 
                                ? "bg-rose-50 dark:bg-rose-950/30 text-rose-700 dark:text-rose-400 border border-rose-200/60"
                                : "bg-amber-50 dark:bg-amber-950/30 text-amber-700 dark:text-amber-400 border border-amber-200/60"
                          )}>
                            {currentPts} Poin
                          </span>
                        );
                      })()}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-4">Tidak ada data pelanggaran untuk periode {formattedDateRange}.</p>
        )}
      </CardContent>
    </Card>
  );
};