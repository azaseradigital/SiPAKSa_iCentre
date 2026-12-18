import React from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogClose } from '@/components/ui/dialog';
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
import { Trash2, Pencil, PlusCircle } from 'lucide-react';
import { format } from 'date-fns';
import { StudentSearchCombobox, StudentOption } from './StudentSearchCombobox';

// Define the Violation interface (can be imported from PelanggaranPage if it's a shared type)
// For now, defining it here to resolve immediate errors.
interface Violation {
  id: string;
  tanggal: Date;
  namaSantri: string;
  kelas: string;
  tingkat: string;
  jenisPelanggaran: string;
  keterangan?: string;
  pointsAdded: number; // Changed from pointsDeducted
  kategori?: string | null;
  statusPembinaan?: string | null;
  pencatatNama?: string; // Added
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

interface EditPelanggaranDialogProps {
  isEditDialogOpen: boolean;
  setIsEditDialogOpen: (isOpen: boolean) => void;
  currentItem: Violation | null; // Use Violation interface
  setCurrentItem: (item: Violation | null) => void; // Use Violation interface
  handleUpdate: () => void;
  handleDelete: (item: Violation) => void; // Use Violation interface
  handleDialogStudentSelect: (name: string) => void;
  allStudents: string[] | StudentOption[];
  pelanggaranOptions: string[];
  onOpenAddCustomDialog: () => void;
  userRole: string | null; // New prop for user role
}

export const EditPelanggaranDialog: React.FC<EditPelanggaranDialogProps> = ({
  isEditDialogOpen,
  setIsEditDialogOpen,
  currentItem,
  setCurrentItem,
  handleUpdate,
  handleDelete,
  handleDialogStudentSelect,
  allStudents,
  pelanggaranOptions,
  onOpenAddCustomDialog,
  userRole, // Destructure new prop
}) => {
  const canDelete = userRole === 'super_admin' || userRole === 'admin' || userRole === 'kepala_sekolah';

  return (
    <Dialog open={isEditDialogOpen} onOpenChange={setIsEditDialogOpen}>
      <DialogContent className="max-h-[80vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Kelola Data Pelanggaran</DialogTitle>
        </DialogHeader>
        
        <div className="overflow-y-auto pr-2 -mr-2 max-h-[60vh]">
          {currentItem && (
            <div className="grid gap-4 py-4">
              <div className="space-y-2">
                <label>Tanggal</label>
                <Input 
                  type="date" 
                  value={format(currentItem.tanggal, 'yyyy-MM-dd')}
                  onChange={(e) => setCurrentItem({
                    ...currentItem,
                    tanggal: new Date(e.target.value)
                  })}
                />
              </div>
              
              <div className="space-y-2">
                <label>Nama Santri</label>
                <StudentSearchCombobox
                  students={allStudents}
                  value={currentItem.namaSantri}
                  onChange={handleDialogStudentSelect}
                  placeholder="Cari dan pilih nama santri"
                />
              </div>
              
              <div className="space-y-2">
                <label>Kelas</label>
                <Input value={currentItem.kelas} readOnly disabled />
              </div>
              
              <div className="space-y-2">
                <label>Lembaga</label>
                <Input value={currentItem.tingkat} readOnly disabled />
              </div>
              
              <div className="space-y-2">
                <label>Jenis Pelanggaran</label>
                <div className="flex gap-2">
                  <Select 
                    value={currentItem.jenisPelanggaran} 
                    onValueChange={(value) => setCurrentItem({...currentItem, jenisPelanggaran: value})}
                  >
                    <SelectTrigger className="flex-grow">
                      <SelectValue placeholder="Pilih jenis pelanggaran" />
                    </SelectTrigger>
                    <SelectContent>
                      {pelanggaranOptions.map(opt => (
                        <SelectItem key={opt} value={opt}>{opt}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="icon" onClick={onOpenAddCustomDialog} title="Tambah jenis pelanggaran">
                    <PlusCircle className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <div className="space-y-2">
                <label>Poin Pelanggaran (Ditambah)</label> {/* Updated label */}
                <Input
                  type="number"
                  value={currentItem.pointsAdded || 0} // Changed to pointsAdded
                  onChange={(e) => setCurrentItem({ ...currentItem, pointsAdded: parseInt(e.target.value) || 0 })} // Changed to pointsAdded
                  min="-100"
                  max="100" // Added max attribute
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <label>Kategori</label>
                  <Input value={currentItem.kategori || '—'} readOnly disabled />
                </div>
                <div className="space-y-2">
                  <label>Status Pembinaan</label>
                  <Input value={currentItem.statusPembinaan || '—'} readOnly disabled />
                </div>
              </div>
              
              <div className="space-y-2">
                <label>Keterangan</label>
                <Textarea 
                  value={currentItem.keterangan || ''}
                  onChange={(e) => setCurrentItem({...currentItem, keterangan: e.target.value})}
                  placeholder="Jelaskan detail pelanggaran"
                />
              </div>
            </div>
          )}
        </div>
        
        <DialogFooter className="flex justify-between mt-4">
          {canDelete ? (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button variant="destructive" disabled={!currentItem}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Hapus Data
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Apakah Anda yakin?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Tindakan ini tidak dapat dibatalkan. Data pelanggaran akan dihapus secara permanen dari server.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Batal</AlertDialogCancel>
                  <AlertDialogAction onClick={() => handleDelete(currentItem)}>
                    Ya, Hapus
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          ) : (
            <div />
          )}
          <div className="space-x-2">
            <DialogClose asChild>
              <Button variant="outline">Batal</Button>
            </DialogClose>
            <Button onClick={handleUpdate}>
              <Pencil className="mr-2 h-4 w-4" />
              Simpan Perubahan
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};