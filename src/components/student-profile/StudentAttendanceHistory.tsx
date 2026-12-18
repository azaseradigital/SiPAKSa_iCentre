import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { format } from 'date-fns';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { useAuth } from '@/contexts/AuthContext';

interface AttendanceRecord {
  id: string;
  tanggal: Date;
  aktivitas: string;
  status: string;
  jamMasuk?: string | null;
}

interface StudentAttendanceHistoryProps {
  history: AttendanceRecord[];
  loading: boolean;
  selectedAttendanceIds: Set<string>;
  onSelectAttendance: (id: string) => void;
  onSelectAllAttendance: (checked: boolean) => void;
  onBulkDelete: () => void;
  isDeleting: boolean;
}

export const StudentAttendanceHistory: React.FC<StudentAttendanceHistoryProps> = ({
  history,
  loading,
  selectedAttendanceIds,
  onSelectAttendance,
  onSelectAllAttendance,
  onBulkDelete,
  isDeleting,
}) => {
  const { role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin' || role === 'superadmin';

  const getStatusVariant = (status: string): "default" | "secondary" | "destructive" | "outline" => {
    switch (status) {
      case 'Hadir': return 'default';
      case 'Sakit': return 'secondary';
      case 'Izin': return 'outline';
      case 'Alpa': return 'destructive';
      default: return 'secondary';
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat Absensi</CardTitle>
      </CardHeader>
      <CardContent>
        {isAdmin && selectedAttendanceIds.size > 0 && (
          <div className="mb-4 flex items-center gap-4">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDeleting}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Hapus {selectedAttendanceIds.size} Data Terpilih
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Hapus Absensi Terpilih?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Anda akan menghapus {selectedAttendanceIds.size} catatan absensi yang dipilih. Tindakan ini tidak dapat dibatalkan.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <AlertDialogAction onClick={onBulkDelete}>
                    Ya, Hapus
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
            <span className="text-sm text-muted-foreground">{selectedAttendanceIds.size} item terpilih</span>
          </div>
        )}
        {loading ? (
          <div className="space-y-2">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : history.length > 0 ? (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  {isAdmin && (
                    <TableHead className="w-[50px] text-center">
                      <Checkbox
                        checked={history.length > 0 && selectedAttendanceIds.size === history.length}
                        onCheckedChange={(checked) => onSelectAllAttendance(!!checked)}
                        aria-label="Select all"
                      />
                    </TableHead>
                  )}
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Aktivitas</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Jam Masuk</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((attendance) => (
                  <TableRow key={attendance.id}>
                    {isAdmin && (
                      <TableCell className="w-[50px] text-center">
                        <Checkbox
                          checked={selectedAttendanceIds.has(attendance.id)}
                          onCheckedChange={() => onSelectAttendance(attendance.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                    )}
                    <TableCell>{format(attendance.tanggal, 'dd/MM/yyyy')}</TableCell>
                    <TableCell>{attendance.aktivitas}</TableCell>
                    <TableCell>
                      <Badge variant={getStatusVariant(attendance.status)}>{attendance.status}</Badge>
                    </TableCell>
                    <TableCell>{attendance.jamMasuk || '-'}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-4">Tidak ada riwayat absensi untuk santri ini.</p>
        )}
      </CardContent>
    </Card>
  );
};