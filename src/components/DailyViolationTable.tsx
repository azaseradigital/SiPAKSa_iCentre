import React from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Skeleton } from '@/components/ui/skeleton';
import { format } from 'date-fns';
import { Link } from 'react-router-dom';
import { formatInstitution } from '@/lib/utils';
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

interface Violation {
  id: string;
  tanggal: Date;
  namaSantri: string;
  kelas: string;
  tingkat: string;
  jenisPelanggaran: string;
  keterangan?: string;
  pointsAdded: number;
  kategori?: string | null;
  statusPembinaan?: string | null;
  studentTotalPoints?: number;
  pencatatNama?: string;
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

const KATEGORI_BADGE: Record<string, string> = {
  Ringan: 'bg-slate-50 text-slate-700 border-slate-200 dark:bg-slate-500/10 dark:text-slate-300 dark:border-slate-500/30',
  Sedang: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30',
  Berat: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-500/10 dark:text-rose-300 dark:border-rose-500/30',
};

const STATUS_PEMBINAAN_BADGE: Record<string, string> = {
  Baru: 'bg-sky-50 text-sky-800 border-sky-200 dark:bg-sky-500/10 dark:text-sky-300 dark:border-sky-500/30',
  'Dalam Pembinaan': 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-500/10 dark:text-amber-300 dark:border-amber-500/30',
  'Proses Takzir': 'bg-orange-50 text-orange-800 border-orange-200 dark:bg-orange-500/10 dark:text-orange-300 dark:border-orange-500/30',
  'Menunggu Sidang': 'bg-violet-50 text-violet-800 border-violet-200 dark:bg-violet-500/10 dark:text-violet-300 dark:border-violet-500/30',
  Selesai: 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:border-emerald-500/30',
};

const BadgeNilai: React.FC<{ nilai: string; palet: Record<string, string> }> = ({ nilai, palet }) => (
  <span className={`inline-flex items-center whitespace-nowrap px-2 py-0.5 rounded-full text-[11px] font-semibold border ${palet[nilai] || 'bg-muted text-muted-foreground border-border'}`}>
    {nilai}
  </span>
);

interface DailyViolationTableProps {
  fetching: boolean;
  filteredLaporan: Violation[];
  handleRowClick: (item: Violation) => void;
  onDelete: (item: Violation) => void;
  onRestore: (item: Violation) => void; // Added this line
  selectedViolationIds: Set<string>;
  onSelectViolation: (id: string) => void;
  onSelectAllViolations: (checked: boolean) => void;
  canDelete?: boolean;
}


export const DailyViolationTable: React.FC<DailyViolationTableProps> = ({
  fetching,
  filteredLaporan,
  handleRowClick,
  onDelete,
  onRestore, // Destructure onRestore
  selectedViolationIds,
  onSelectViolation,
  onSelectAllViolations,
  canDelete = true,
}) => {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-[50px] text-center">
            {canDelete && (
              <Checkbox
                checked={filteredLaporan.length > 0 && selectedViolationIds.size === filteredLaporan.length}
                onCheckedChange={(checked) => onSelectAllViolations(!!checked)}
                aria-label="Select all"
              />
            )}
          </TableHead>
          <TableHead>Waktu</TableHead>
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
              <TableCell colSpan={10}>
                <Skeleton className="h-8 w-full" />
              </TableCell>
            </TableRow>
          ))
        ) : filteredLaporan.length > 0 ? (
          filteredLaporan.map((item: Violation) => (
            <TableRow
              key={item.id}
              className={`cursor-pointer hover:bg-gray-50 ${item.isDeleted ? 'bg-red-50 opacity-75' : ''}`}
              onClick={() => handleRowClick(item)}
            >
              <TableCell className="w-[50px] text-center">
                {canDelete && (
                  <Checkbox
                    checked={selectedViolationIds.has(item.id)}
                    onCheckedChange={() => onSelectViolation(item.id)}
                    onClick={(e) => e.stopPropagation()}
                  />
                )}
              </TableCell>
              <TableCell>
                {format(item.tanggal, 'dd/MM/yyyy')}<br />{format(item.tanggal, 'HH:mm')}
              </TableCell>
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
              <TableCell>{formatInstitution(item.tingkat)}</TableCell>
              <TableCell>
                <div className="space-y-1">
                  <div>{item.jenisPelanggaran}</div>
                  {(item.kategori || item.statusPembinaan) && (
                    <div className="flex flex-wrap items-center gap-1">
                      {item.kategori && <BadgeNilai nilai={item.kategori} palet={KATEGORI_BADGE} />}
                      {item.statusPembinaan && <BadgeNilai nilai={item.statusPembinaan} palet={STATUS_PEMBINAAN_BADGE} />}
                    </div>
                  )}
                </div>
              </TableCell>
              <TableCell className="font-medium text-red-600">+{item.pointsAdded || 0}</TableCell>
              <TableCell>{item.pencatatNama || '-'}</TableCell>
              <TableCell>{item.keterangan || '-'}</TableCell>
              <TableCell className="text-right">
                {canDelete ? (
                  item.isDeleted ? (
                    onRestore && (
                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button
                            variant="default"
                            size="icon"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                            </svg>
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>Kembalikan Data?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Data pelanggaran untuk "{item.namaSantri}" pada tanggal {format(item.tanggal, 'dd/MM/yyyy')} akan dikembalikan dan poin santri akan ditambahkan kembali.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Batal</AlertDialogCancel>
                            <AlertDialogAction onClick={() => onRestore(item)}>
                              Ya, Kembalikan
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    )
                  ) : (
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="destructive"
                          size="icon"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Apakah Anda yakin?</AlertDialogTitle>
                          <AlertDialogDescription>
                            Data pelanggaran untuk "{item.namaSantri}" pada tanggal {format(item.tanggal, 'dd/MM/yyyy')} akan dihapus dan poin santri akan dikurangi.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Batal</AlertDialogCancel>
                          <AlertDialogAction onClick={() => onDelete(item)}>
                            Ya, Hapus
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>
                  )
                ) : (
                  <span className="text-xs text-slate-400 font-medium">—</span>
                )}
              </TableCell>
            </TableRow>
          ))
        ) : (
          <TableRow>
            <TableCell colSpan={10} className="text-center">
              Tidak ada data yang cocok dengan filter yang diterapkan.
            </TableCell>
          </TableRow>
        )}
      </TableBody>
    </Table>
  );
};