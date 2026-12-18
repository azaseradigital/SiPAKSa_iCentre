import React, { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
// Penulisan NIS/NISN siswa sudah lewat Worker D1 (updateStudentD1),
// jadi sisa impor Firestore yang tidak dipakai dibersihkan.
import { updateStudentD1 } from '@/services/studentSyncService';
import { formatInstitution } from '@/lib/utils';
import { useStudentData } from '@/hooks/useStudentData';

interface AddNisDialogProps {
  isOpen: boolean;
  onClose: () => void;
  studentName: string;
  studentId: string;
  tingkat: string;
  onSuccess: () => void;
}

export const AddNisDialog: React.FC<AddNisDialogProps> = ({
  isOpen,
  onClose,
  studentName,
  studentId,
  tingkat,
  onSuccess,
}) => {
  const [nis, setNis] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();
  const { students: allStudents } = useStudentData({ includeInactive: true });

  useEffect(() => {
    if (isOpen) setNis('');
  }, [isOpen, studentId]);

  const isMta = formatInstitution(tingkat || '') === 'MTA';
  const codeLabel = isMta ? 'NIS' : 'NISN';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    let cleanCode = nis.trim();
    if (!cleanCode) {
      toast({
        title: `${codeLabel} diperlukan`,
        description: `Silakan masukkan ${codeLabel} untuk santri ini.`,
        variant: 'destructive',
      });
      return;
    }

    // Auto fix NISN 9 digits to 10 digits
    if (!isMta && /^\d{9}$/.test(cleanCode)) {
      cleanCode = '0' + cleanCode;
    }

    // Check duplicate
    const conflictStudent = allStudents.find(s => {
      if (s.id === studentId) return false;
      if (isMta) {
        return s.nis && String(s.nis).trim() === cleanCode;
      } else {
        return s.nisn && (String(s.nisn).trim() === cleanCode || String(s.nisn).trim().replace(/^0+/, '') === cleanCode.replace(/^0+/, ''));
      }
    });

    if (conflictStudent) {
      toast({
        title: `Bentrok ${codeLabel}`,
        description: `${codeLabel} "${cleanCode}" sudah digunakan oleh santri "${conflictStudent.nama}" (${conflictStudent.tingkat || ''} ${conflictStudent.kelas || ''}).`,
        variant: 'destructive',
      });
      return;
    }

    setIsLoading(true);
    try {
      const updateData = isMta ? { nis: cleanCode } : { nisn: cleanCode };

      // Simpan di Cloudflare D1 (satu-satunya datastore santri)
      await updateStudentD1(studentId, {
        ...updateData,
        updatedAt: new Date().toISOString()
      });

      toast({
        title: `${codeLabel} berhasil ditambahkan`,
        description: `${codeLabel} ${cleanCode} telah ditambahkan untuk ${studentName}.`,
      });

      setNis('');
      onSuccess();
      onClose();
    } catch (error) {
      console.error(`Error adding ${codeLabel}:`, error);
      toast({
        title: `Gagal menambahkan ${codeLabel}`,
        description: `Terjadi kesalahan saat menambahkan ${codeLabel}.`,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Tambah {codeLabel} untuk {studentName}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="nis">{codeLabel === 'NIS' ? 'Nomor Induk Santri (NIS)' : 'Nomor Induk Siswa Nasional (NISN)'}</Label>
            <Input
              id="nis"
              value={nis}
              onChange={(e) => setNis(e.target.value)}
              placeholder={`Masukkan ${codeLabel}`}
              disabled={isLoading}
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={isLoading}>
              Batal
            </Button>
            <Button type="submit" disabled={isLoading}>
              {isLoading ? 'Menyimpan...' : `Simpan ${codeLabel}`}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
};
