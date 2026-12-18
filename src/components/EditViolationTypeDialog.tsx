import React, { useState, useEffect } from 'react';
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
import { Pencil } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { ViolationType } from '@/hooks/useViolationTypes'; // Import ViolationType from the new hook

interface EditViolationTypeDialogProps {
  isOpen: boolean;
  onOpenChange: (isOpen: boolean) => void;
  violationType: ViolationType | null;
  onSave: (updatedType: ViolationType) => Promise<boolean>; // Changed return type to boolean
  isLoading: boolean;
}

export const EditViolationTypeDialog: React.FC<EditViolationTypeDialogProps> = ({
  isOpen,
  onOpenChange,
  violationType,
  onSave,
  isLoading,
}) => {
  const [formData, setFormData] = useState<ViolationType>({ id: '', name: '', points: 0 });
  const { toast } = useToast();

  useEffect(() => {
    if (violationType) {
      setFormData(violationType);
    }
  }, [violationType]);

  const handleSubmit = async () => {
    if (!formData.name.trim() || formData.points < 0) {
      toast({ title: 'Data tidak lengkap', description: 'Nama jenis dan poin wajib diisi.', variant: 'destructive' });
      return;
    }
    const success = await onSave(formData);
    if (success) {
      onOpenChange(false);
    }
  };

  if (!violationType) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[425px]">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Pencil className="h-5 w-5" /> Edit Jenis Pelanggaran
          </DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="edit-violation-name">Nama Jenis Pelanggaran</Label>
            <Input
              id="edit-violation-name"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              placeholder="Contoh: Tidak memakai kaos kaki"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="edit-violation-points">Poin Pelanggaran (Ditambah)</Label> {/* Updated label */}
            <Input
              id="edit-violation-points"
              type="number"
              value={formData.points}
              onChange={(e) => setFormData({ ...formData, points: parseInt(e.target.value) || 0 })}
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
          <Button onClick={handleSubmit} disabled={isLoading || !formData.name.trim() || formData.points < 0}>
            {isLoading ? 'Menyimpan...' : 'Simpan Perubahan'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};