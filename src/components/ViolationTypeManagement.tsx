import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardHeader, CardTitle, CardContent, CardDescription, CardFooter } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { AlertCircle, PlusCircle, RefreshCcw, Pencil, Trash2, Upload } from 'lucide-react';
import { violationTypesApi, studentsApi } from '@/services/sipaksaApi';
import { getStudents, invalidateStudentCache } from '@/services/globalStudentCache';
import { useToast } from '@/components/ui/use-toast';
import { useNotifications } from '@/contexts/NotificationContext';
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
import { Skeleton } from '@/components/ui/skeleton';
import { EditViolationTypeDialog } from './EditViolationTypeDialog';
import { useViolationTypes, ViolationType } from '@/hooks/useViolationTypes'; // Import the new hook and interface
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'; // Import Tabs components
import { useAuth } from '@/contexts/AuthContext'; // Import useAuth

const DEFAULT_VIOLATION_POINTS = 1; // Poin default untuk semua pelanggaran (akan ditambahkan)
const MAX_POINTS = 100; // Maximum points a student can have

interface ViolationTypeManagementProps {
  refetchStudents: () => void; // Function to refetch student data (for point updates)
}

export const ViolationTypeManagement: React.FC<ViolationTypeManagementProps> = ({ refetchStudents }) => {
  const { toast } = useToast();
  const { addNotification } = useNotifications();
  const { role, roles, position, positions } = useAuth(); // Dapatkan data auth dari useAuth
  const isAdmin = useMemo(() => {
    const userRoles = roles || [];
    const userPositions = positions || [];
    return role === 'admin' ||
      role === 'super_admin' ||
      role === 'superadmin' ||
      userRoles.includes('admin') ||
      userRoles.includes('super_admin') ||
      userRoles.includes('superadmin') ||
      position === 'TU' ||
      position === 'Tata Usaha' ||
      position === 'Kepala Sekolah' ||
      position === 'Admin' ||
      position === 'Super Admin' ||
      userPositions.includes('TU') ||
      userPositions.includes('Tata Usaha') ||
      userPositions.includes('Kepala Sekolah') ||
      userPositions.includes('Admin') ||
      userPositions.includes('Super Admin');
  }, [role, roles, position, positions]);
  const {
    violationTypes,
    loadingViolationTypes,
    addViolationType,
    updateViolationType,
    deleteViolationType,
    refetchViolationTypes,
  } = useViolationTypes(); // Use the new hook

  const [defaultPoints, setDefaultPoints] = useState(0); // Default to 0
  const [isUpdatingPoints, setIsUpdatingPoints] = useState(false);

  const [newTypeName, setNewTypeName] = useState('');
  const [newTypePoints, setNewTypePoints] = useState(DEFAULT_VIOLATION_POINTS);
  const [isAddingType, setIsAddingType] = useState(false);

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [editingType, setEditingType] = useState<ViolationType | null>(null);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  const [importMode, setImportMode] = useState<'manual' | 'bulk' | 'point-reset'>('manual'); // New state for tabs
  const [file, setFile] = useState<File | null>(null);
  const [isBulkImporting, setIsBulkImporting] = useState(false);

  const handleBulkUpdatePoints = async () => {
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk mengatur ulang poin.', variant: 'destructive' });
      return;
    }
    setIsUpdatingPoints(true);
    try {
      const allStudents = await getStudents({ includeInactive: true });
      const targetIds = allStudents
        .filter(s => s.id && (s.points || 0) !== defaultPoints)
        .map(s => s.id);

      if (targetIds.length > 0) {
        await studentsApi.bulkPatch(targetIds, { points: defaultPoints });
        invalidateStudentCache();
      }
      const updatedCount = targetIds.length;
      toast({
        title: 'Pembaruan Poin Selesai',
        description: `${updatedCount} santri berhasil diatur ulang poinnya menjadi ${defaultPoints}.`,
        duration: 5000,
        variant: 'success'
      });
      addNotification(
        `Poin semua santri diatur ulang menjadi ${defaultPoints}.`,
        'info'
      );
      refetchStudents();
    } catch (error) {
      console.error("Error during bulk point update:", error);
      toast({ title: 'Pembaruan Poin Gagal', description: 'Terjadi kesalahan saat memperbarui poin santri.', variant: 'destructive' });
    } finally {
      setIsUpdatingPoints(false);
    }
  };

  const handleAddViolationType = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menambahkan jenis pelanggaran.', variant: 'destructive' });
      return;
    }
    setIsAddingType(true);
    const clampedNewTypePoints = Math.min(MAX_POINTS, Math.max(0, newTypePoints)); // Clamp points
    const success = await addViolationType(newTypeName, clampedNewTypePoints);
    setIsAddingType(false);
    if (success) {
      setNewTypeName('');
      setNewTypePoints(DEFAULT_VIOLATION_POINTS);
    }
  };

  const handleEditViolationType = (type: ViolationType) => {
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk mengedit jenis pelanggaran.', variant: 'destructive' });
      return;
    }
    setEditingType(type);
    setIsEditDialogOpen(true);
  };

  const handleSaveEditedType = async (updatedType: ViolationType) => {
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menyimpan perubahan jenis pelanggaran.', variant: 'destructive' });
      return false;
    }
    setIsSavingEdit(true);
    const clampedUpdatedTypePoints = Math.min(MAX_POINTS, Math.max(0, updatedType.points)); // Clamp points
    const success = await updateViolationType(updatedType.id, updatedType.name, clampedUpdatedTypePoints);
    setIsSavingEdit(false);
    return success;
  };

  const handleDeleteViolationType = async (id: string, name: string) => {
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menghapus jenis pelanggaran.', variant: 'destructive' });
      return;
    }
    const success = await deleteViolationType(id);
    if (success) {
      addNotification(
        `Jenis pelanggaran dihapus: "${name}"`,
        'error'
      );
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0]);
    } else {
      setFile(null);
    }
  };

  const handleBulkImportViolationTypes = async () => {
    if (!isAdmin) { // Tambahkan cek role
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk mengimpor jenis pelanggaran.', variant: 'destructive' });
      return;
    }
    if (!file) {
      toast({ title: 'Pilih file terlebih dahulu', variant: 'destructive' });
      return;
    }

    setIsBulkImporting(true);
    const reader = new FileReader();
    reader.onload = async (e) => {
      const text = e.target?.result as string;
      const lines = text.split('\n').filter(line => line.trim() !== '');
      let addedCount = 0;
      let updatedCount = 0;
      let errorCount = 0;
      const errorMessages: string[] = [];

      try {
        for (const line of lines) {
          const parts = line.split('|').map(part => part.trim());
          if (parts.length === 2) {
            const name = parts[0];
            const points = parseInt(parts[1]);

            if (!name || isNaN(points) || points < 0) {
              errorCount++;
              errorMessages.push(`Baris dilewati (format tidak valid): ${line}`);
              continue;
            }
            const clampedPoints = Math.min(MAX_POINTS, Math.max(0, points)); // Clamp points

            const existingType = violationTypes.find(t => t.name.toLowerCase() === name.toLowerCase());

            if (existingType && existingType.name === name && existingType.points === clampedPoints) {
              continue; // sudah sama, tidak perlu menulis
            }

            // POST ke worker: cocokkan berdasar nama, perbarui kalau ada, kalau tidak tambahkan.
            const saved = await violationTypesApi.simpan({ name, points: clampedPoints });
            if (saved.created) addedCount++;
            else updatedCount++;
          } else {
            errorCount++;
            errorMessages.push(`Baris dilewati (format tidak sesuai 'Jenis Pelanggaran|Poin'): ${line}`);
          }
        }
        toast({
          title: 'Impor Jenis Pelanggaran Selesai',
          description: `${addedCount} jenis ditambahkan, ${updatedCount} diperbarui, ${errorCount} gagal/dilewati.`,
          duration: 5000,
          variant: 'success'
        });
        setFile(null);
        refetchViolationTypes(); // Re-fetch all types after bulk import
      } catch (error) {
        console.error("Error during bulk import of violation types:", error);
        toast({ title: 'Impor Gagal', description: 'Terjadi kesalahan saat memproses file.', variant: 'destructive' });
      } finally {
        setIsBulkImporting(false);
      }
    };
    reader.readAsText(file);
  };


  return (
    <div className="space-y-6">
      <Tabs value={importMode} onValueChange={(value) => setImportMode(value as 'manual' | 'bulk' | 'point-reset')} className="w-full">
        <TabsList className="w-full h-auto">
          <TabsTrigger 
            value="manual" 
            className="flex-1 min-w-[150px]"
          >
            Tambah Manual
          </TabsTrigger>
          <TabsTrigger 
            value="bulk" 
            className="flex-1 min-w-[150px]"
          >
            Impor Massal
          </TabsTrigger>
          <TabsTrigger 
            value="point-reset" 
            className="flex-1 min-w-[150px]"
          >
            Atur Ulang Poin
          </TabsTrigger>
        </TabsList>

        <TabsContent value="manual" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Tambah Jenis Pelanggaran Baru</CardTitle>
              <CardDescription>Tambahkan jenis pelanggaran kustom yang akan tersedia di formulir pelanggaran.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddViolationType} className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="new-violation-name">Nama Jenis Pelanggaran</Label>
                  <Input
                    id="new-violation-name"
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    placeholder="Contoh: Tidak memakai kaos kaki"
                    required
                    disabled={!isAdmin} /* Disable if not admin */
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new-violation-points">Jumlah Poin</Label> {/* Updated label */}
                  <Input
                    id="new-violation-points"
                    type="number"
                    value={newTypePoints}
                    onChange={(e) => setNewTypePoints(parseInt(e.target.value) || 0)}
                    placeholder="Contoh: 5"
                    min="0"
                    max="100" // Added max attribute
                    required
                    disabled={!isAdmin} /* Disable if not admin */
                  />
                </div>
                <div className="md:col-span-2 flex justify-end">
                  <Button type="submit" disabled={isAddingType || !newTypeName.trim() || newTypePoints < 0 || !isAdmin}>
                    <PlusCircle className="mr-2 h-4 w-4" />
                    {isAddingType ? 'Menambahkan...' : 'Tambah Jenis'}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="bulk" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Impor Massal Jenis Pelanggaran</CardTitle>
              <CardDescription>Unggah file teks untuk menambahkan atau memperbarui banyak jenis pelanggaran sekaligus.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="violation-type-file-upload">Pilih File (.txt)</Label>
                  <Input id="violation-type-file-upload" type="file" accept=".txt" onChange={handleFileChange} disabled={!isAdmin} /> {/* Disable if not admin */}
                </div>
                <Button onClick={handleBulkImportViolationTypes} disabled={isBulkImporting || !file || !isAdmin}>
                  <Upload className="mr-2 h-4 w-4" />
                  {isBulkImporting ? 'Mengimpor...' : 'Impor Jenis Pelanggaran'}
                </Button>
              </div>
            </CardContent>
            <CardFooter>
              <Alert>
                <AlertCircle className="h-4 w-4" />
                <AlertTitle>Petunjuk Format File Impor Massal</AlertTitle>
                <AlertDescription>
                  Untuk file <code className="font-mono bg-muted p-1 rounded">.txt</code>: satu jenis pelanggaran per baris dengan format:<br />
                  <code className="font-mono bg-muted p-1 rounded">Jenis Pelanggaran|Poin</code><br />
                  Contoh: <code className="font-mono bg-muted p-1 rounded">Tidak memakai kaos kaki|5</code><br />
                  Pastikan setiap baris memiliki nama jenis pelanggaran dan poin yang dipisahkan oleh karakter pipa (<code className="font-mono">|</code>).
                  Jika jenis pelanggaran sudah ada, poinnya akan diperbarui.
                </AlertDescription>
              </Alert>
            </CardFooter>
          </Card>
        </TabsContent>

        <TabsContent value="point-reset" className="mt-4 space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Atur Ulang Poin Santri Massal</CardTitle>
              <CardDescription>
                Gunakan fitur ini untuk mengatur ulang poin kredit semua santri yang sudah ada ke nilai default.
                Ini berguna jika ada inkonsistensi data poin atau jika Anda ingin memulai ulang sistem poin.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="default-points">Poin Default (0 untuk memulai)</Label>
                  <Input
                    id="default-points"
                    type="number"
                    value={defaultPoints}
                    onChange={(e) => setDefaultPoints(parseInt(e.target.value) || 0)}
                    placeholder="Contoh: 0"
                    min="0"
                    max="100" // Added max attribute
                    required
                    disabled={!isAdmin} /* Disable if not admin */
                  />
                </div>
                <AlertDialog>
                  <AlertDialogTrigger asChild>
                    <Button disabled={isUpdatingPoints || !isAdmin}> {/* Disable if not admin */}
                      <RefreshCcw className="mr-2 h-4 w-4" />
                      {isUpdatingPoints ? 'Memperbarui...' : 'Atur Ulang Poin Semua Santri'}
                    </Button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Konfirmasi Pengaturan Ulang Poin</AlertDialogTitle>
                      <AlertDialogDescription>
                        Anda akan mengatur ulang poin kredit <span className="font-bold">SEMUA SANTRI</span> menjadi <span className="font-bold">{defaultPoints}</span>.
                        Tindakan ini tidak dapat dibatalkan. Apakah Anda yakin ingin melanjutkan?
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                      <AlertDialogCancel>Batal</AlertDialogCancel>
                      <AlertDialogAction onClick={handleBulkUpdatePoints}>
                        Ya, Atur Ulang Poin
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Bagian Daftar Jenis Pelanggaran (tetap di luar TabsContent agar selalu terlihat) */}
      <Card>
        <CardHeader>
          <CardTitle>Daftar Jenis Pelanggaran</CardTitle>
          <CardDescription>Kelola semua jenis pelanggaran yang tersedia.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Jenis Pelanggaran</TableHead>
                  <TableHead>Jumlah Poin</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingViolationTypes ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <TableRow key={i}>
                      <TableCell colSpan={3}><Skeleton className="h-8 w-full" /></TableCell>
                    </TableRow>
                  ))
                ) : violationTypes.length > 0 ? (
                  violationTypes.map((type) => (
                    <TableRow key={type.id}>
                      <TableCell>{type.name}</TableCell>
                      <TableCell>{type.points}</TableCell>
                      <TableCell className="text-right space-x-2">
                        <Button variant="outline" size="icon" onClick={() => handleEditViolationType(type)} disabled={!isAdmin}>
                          <Pencil className="h-4 w-4" />
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button variant="destructive" size="icon" disabled={!isAdmin}>
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Hapus Jenis Pelanggaran?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Tindakan ini akan menghapus jenis pelanggaran "<span className="font-bold">{type.name}</span>" secara permanen. Apakah Anda yakin?
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Batal</AlertDialogCancel>
                              <AlertDialogAction onClick={() => handleDeleteViolationType(type.id, type.name)}>
                                Ya, Hapus
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </TableCell>
                    </TableRow>
                  ))
                ) : (
                  <TableRow>
                    <TableCell colSpan={3} className="text-center text-muted-foreground py-4">
                      Tidak ada jenis pelanggaran.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </CardContent>
      </Card>

      <EditViolationTypeDialog
        isOpen={isEditDialogOpen}
        onOpenChange={setIsEditDialogOpen}
        violationType={editingType}
        onSave={handleSaveEditedType}
        isLoading={isSavingEdit}
      />
    </div>
  );
};