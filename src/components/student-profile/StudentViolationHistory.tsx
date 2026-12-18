import React from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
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

interface ViolationRecord {
  id: string;
  tanggal: Date;
  jenisPelanggaran: string;
  pointsAdded: number;
  keterangan?: string;
  namaSantri: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

interface StudentViolationHistoryProps {
  history: ViolationRecord[];
  loading: boolean;
  onDeleteViolation: (violation: ViolationRecord) => void;
  selectedViolationIds: Set<string>;
  onSelectViolation: (id: string) => void;
  onSelectAllViolations: (checked: boolean) => void;
  onBulkDelete: () => void;
  isDeleting: boolean;
}

export const StudentViolationHistory: React.FC<StudentViolationHistoryProps> = ({
  history,
  loading,
  onDeleteViolation,
  selectedViolationIds,
  onSelectViolation,
  onSelectAllViolations,
  onBulkDelete,
  isDeleting,
}) => {
  const { role } = useAuth();
  const isAdmin = role === 'admin' || role === 'super_admin' || role === 'superadmin';

  return (
    <Card>
      <CardHeader>
        <CardTitle>Riwayat Pelanggaran</CardTitle>
      </CardHeader>
      <CardContent>
        {isAdmin && selectedViolationIds.size > 0 && (
          <div className="mb-4 flex items-center gap-4">
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={isDeleting}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Hapus {selectedViolationIds.size} Data Terpilih
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Hapus Pelanggaran Terpilih?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Anda akan menghapus {selectedViolationIds.size} catatan pelanggaran yang dipilih. Tindakan ini tidak dapat dibatalkan dan akan menyesuaikan total poin santri.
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
            <span className="text-sm text-muted-foreground">{selectedViolationIds.size} item terpilih</span>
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
                        checked={history.length > 0 && selectedViolationIds.size === history.length}
                        onCheckedChange={(checked) => onSelectAllViolations(!!checked)}
                        aria-label="Select all"
                      />
                    </TableHead>
                  )}
                  <TableHead>Tanggal</TableHead>
                  <TableHead>Jenis Pelanggaran</TableHead>
                  <TableHead>Jumlah Poin</TableHead>
                  <TableHead>Keterangan</TableHead>
                  {isAdmin && <TableHead className="text-right">Aksi</TableHead>}
                </TableRow>
              </TableHeader>
              <TableBody>
                {history.map((violation) => (
                  <TableRow key={violation.id}>
                    {isAdmin && (
                      <TableCell className="w-[50px] text-center">
                        <Checkbox
                          checked={selectedViolationIds.has(violation.id)}
                          onCheckedChange={() => onSelectViolation(violation.id)}
                          onClick={(e) => e.stopPropagation()}
                        />
                      </TableCell>
                    )}
                    <TableCell>{format(violation.tanggal, 'dd/MM/yyyy')}</TableCell>
                    <TableCell>{violation.jenisPelanggaran}</TableCell>
                    <TableCell className="font-medium text-green-600">{violation.pointsAdded || 0}</TableCell>
                    <TableCell>{violation.keterangan || '-'}</TableCell>
                    {isAdmin && (
                      <TableCell className="text-right">
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="icon">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Hapus Pelanggaran?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Anda akan menghapus pelanggaran "{violation.jenisPelanggaran}" untuk santri "{violation.namaSantri}" pada tanggal {format(violation.tanggal, 'dd/MM/yyyy')}. Tindakan ini tidak dapat dibatalkan.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction onClick={() => onDeleteViolation(violation)}>
                                Ya, Hapus
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    )}
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        ) : (
          <p className="text-center text-muted-foreground py-4">Tidak ada riwayat pelanggaran untuk santri ini.</p>
        )}
      </CardContent>
    </Card>
  );
};