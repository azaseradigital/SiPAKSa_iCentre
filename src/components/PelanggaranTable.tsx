import React, { useState } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { cn, formatInstitution } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { Checkbox } from '@/components/ui/checkbox';
import { CriticalActionDialog } from '@/components/ui/critical-action-dialog';

interface Violation {
  id: string;
  tanggal: Date;
  namaSantri: string;
  kelas: string;
  lembaga?: string;
  tingkat: string;
  jenisPelanggaran: string;
  keterangan?: string;
  pointsAdded: number; // Poin yang ditambahkan oleh pelanggaran ini
  studentTotalPoints?: number; // NEW: Total poin kumulatif santri
  pencatatNama?: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

interface PelanggaranTableProps {
  fetching: boolean;
  filteredLaporan: Violation[];
  handleRowClick: (item: Violation) => void;
  onDelete: (item: Violation) => void;
  selectedViolationIds: Set<string>;
  onSelectViolation: (id: string) => void;
  onSelectAllViolations: (checked: boolean) => void;
}

export const PelanggaranTable: React.FC<PelanggaranTableProps> = ({
  fetching,
  filteredLaporan,
  handleRowClick,
  onDelete,
  selectedViolationIds,
  onSelectViolation,
  onSelectAllViolations,
}) => {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [itemToDelete, setItemToDelete] = useState<Violation | null>(null);

  const handleDeleteClick = (item: Violation) => {
    setItemToDelete(item);
    setDeleteDialogOpen(true);
  };

  const handleConfirmDelete = () => {
    if (itemToDelete) {
      onDelete(itemToDelete);
      setDeleteDialogOpen(false);
      setItemToDelete(null);
    }
  };
  return (
    <>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead className="w-[50px] text-center">
              <Checkbox
                checked={filteredLaporan.length > 0 && selectedViolationIds.size === filteredLaporan.length}
                onCheckedChange={(checked) => onSelectAllViolations(!!checked)}
                aria-label="Select all"
              />
            </TableHead>
            <TableHead>Waktu</TableHead> {/* Combined Tanggal and Jam Dicatat */}
            <TableHead>Nama Santri</TableHead>
            <TableHead>Kelas</TableHead>
            <TableHead>Lembaga</TableHead>
            <TableHead>Jenis Pelanggaran</TableHead>
            <TableHead>Poin Pelanggaran</TableHead>
            <TableHead>Pencatat</TableHead>
            <TableHead>Keterangan</TableHead>
            <TableHead className="text-right">Aksi</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fetching ? (
            Array.from({ length: 5 }).map((_, i) => (
              <TableRow key={i}>
                <TableCell colSpan={11}> {/* Adjusted colSpan */}
                  <Skeleton className="h-8 w-full" />
                </TableCell>
              </TableRow>
            ))
          ) : filteredLaporan.length > 0 ? (
            filteredLaporan.map((item: Violation) => (
              <TableRow 
                key={item.id} 
                className="cursor-pointer hover:bg-gray-50"
                onClick={() => handleRowClick(item)}
              >
                <TableCell className="w-[50px] text-center">
                  <Checkbox
                    checked={selectedViolationIds.has(item.id)}
                    onCheckedChange={() => onSelectViolation(item.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                </TableCell>
                <TableCell>
                  {format(item.tanggal, 'dd/MM/yyyy')} <br /> {format(item.tanggal, 'HH:mm')}
                </TableCell> {/* Combined date and time */}
                <TableCell>
                  <Link 
                    to={`/students/${encodeURIComponent(item.namaSantri)}`} 
                    className="text-blue-600 hover:underline"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {item.namaSantri}
                  </Link>
                </TableCell>
                <TableCell>{item.kelas}</TableCell>
                <TableCell>{formatInstitution(item.lembaga || item.tingkat)}</TableCell>
                <TableCell>{item.jenisPelanggaran}</TableCell>
                <TableCell className={cn(
                  "font-bold",
                  (item.pointsAdded || 0) < 0 ? "text-emerald-600 dark:text-emerald-400" : "text-red-600 dark:text-red-400"
                )}>
                  {(item.pointsAdded || 0) > 0 ? `+${item.pointsAdded}` : (item.pointsAdded || 0)}
                </TableCell>
                <TableCell>{item.pencatatNama || '-'}</TableCell>
                <TableCell>{item.keterangan || '-'}</TableCell>
                <TableCell className="text-right">
                  <Button 
                    variant="destructive" 
                    size="icon" 
                    onClick={(e) => {
                      e.stopPropagation();
                      handleDeleteClick(item);
                    }}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </TableCell>
              </TableRow>
            ))
          ) : (
            <TableRow>
              <TableCell colSpan={11} className="text-center"> {/* Adjusted colSpan */}
                Tidak ada data yang cocok dengan filter yang diterapkan.
              </TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
      
      {/* Critical Action Dialog */}
      <CriticalActionDialog
        open={deleteDialogOpen}
        onOpenChange={setDeleteDialogOpen}
        title="Hapus Data Pelanggaran"
        description={`Anda akan menghapus data pelanggaran santri "${itemToDelete?.namaSantri}" pada tanggal ${itemToDelete ? format(itemToDelete.tanggal, 'dd/MM/yyyy') : ''}. Tindakan ini akan mengurangi poin santri dan mengubah statistik laporan.`}
        actionType="delete"
        itemCount={1}
        itemNames={itemToDelete ? [`${itemToDelete.namaSantri} - ${itemToDelete.jenisPelanggaran} (+${itemToDelete.pointsAdded} poin)`] : []}
        confirmationText="HAPUS"
        onConfirm={handleConfirmDelete}
        requireBackup={false}
      />
    </>
  );
};