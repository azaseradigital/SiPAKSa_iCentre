import React, { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { PlusCircle } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';

interface AddCustomPelanggaranDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  onAddType: (newType: string, points: number) => Promise<boolean>; // Changed return type to boolean
  isLoading: boolean;
}

export const AddCustomPelanggaranDialog: React.FC<AddCustomPelanggaranDialogProps> = ({
  isOpen,
  onOpenChange,
  onAddType,
  isLoading,
}) => {
  const [newTypeName, setNewTypeName] = useState('');
  const [newTypePoints, setNewTypePoints] = useState(5); // Default points for new custom violation
  const { toast } = useToast();

  const handleSubmit = async () => {
    if (!newTypeName.trim() || newTypePoints < 0) {
      toast({ title: 'Data tidak lengkap', description: 'Nama jenis dan poin wajib diisi.', variant: 'destructive' });
      return;
    }
    const success = await onAddType(newTypeName, newTypePoints);
    if (success) {
      setNewTypeName('');
      setNewTypePoints(5); // Reset points after successful add
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <PlusCircle className="h-5 w-5" /> Tambah Jenis Pelanggaran
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="new-pelanggaran-type">Nama Jenis Pelanggaran</Label>
            <Input
              id="new-pelanggaran-type"
              value={newTypeName}
              onChange={(e) => setNewTypeName(e.target.value)}
              placeholder="Contoh: Tidak memakai kaos kaki"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="new-pelanggaran-points">Poin Pelanggaran (Ditambah)</Label> {/* Updated label */}
            <Input
              id="new-pelanggaran-points"
              type="number"
              value={newTypePoints}
              onChange={(e) => setNewTypePoints(parseInt(e.target.value) || 0)}
              placeholder="Contoh: 5"
              min="0"
              max="100" // Added max attribute
              required
            />
          </div>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline">Batal</Button>
          </DialogClose>
          <Button onClick={handleSubmit} disabled={isLoading || !newTypeName.trim() || newTypePoints < 0}>
            {isLoading ? 'Menambahkan...' : 'Tambah'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};