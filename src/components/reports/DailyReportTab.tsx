import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData } from '@/hooks/useStudentData';
import { useNotifications } from '@/contexts/NotificationContext';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
// import { DateRange } from 'react-day-picker';
import { formatInstitution, toDateOnlyLocal } from '@/lib/utils';

import { DailyViolationTable } from '@/components/DailyViolationTable';
import { PelanggaranFilters } from '@/components/PelanggaranFilters';
import { EditPelanggaranDialog } from '@/components/EditPelanggaranDialog';
import { AddCustomPelanggaranDialog } from '@/components/AddCustomPelanggaranDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useViolationTypes } from '@/hooks/useViolationTypes';
import { useCanSeeTkta } from '@/lib/lembagaVisibility';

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
  pencatatId?: string;
  pencatatNama?: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

interface DailyReportTabProps {
  allStudentsList: { nama: string; kelas: string; tingkat: string; guruHalaqah?: string; dormitory: string; points: number }[];
  studentDetailsMap: Map<string, { id: string; kelas: string; tingkat: string; guruHalaqah?: string; dormitory: string; points: number }>;
  refetchStudents: () => void;
  userRole: string | null;
  violationOptions: string[];
  violationPointsMap: Map<string, number>;
  refetchViolationTypes: () => void;
  addViolationType: (name: string, points: number) => Promise<boolean>;
}

const DEFAULT_VIOLATION_POINTS = 1;
const MAX_POINTS = 100;

export const DailyReportTab: React.FC<DailyReportTabProps> = ({
  allStudentsList,
  studentDetailsMap,
  refetchStudents,
  userRole,
  violationOptions,
  violationPointsMap,
  refetchViolationTypes,
  addViolationType,
}) => {
  const { toast } = useToast();
  const canSeeTkta = useCanSeeTkta();
  const isAdmin = userRole !== 'ortu' && userRole !== 'viewer';
  const canDelete = userRole === 'super_admin' || userRole === 'admin' || userRole === 'kepala_sekolah';
  const { addNotification } = useNotifications();

  const [laporan, setLaporan] = useState<Violation[]>([]);
  const [fetching, setFetching] = useState(true);
  const [loading, setLoading] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterJenisPelanggaran, setFilterJenisPelanggaran] = useState('all');
  // const [filterTanggal, setFilterTanggal] = useState<DateRange | undefined>(undefined);
  const [sortByPointsDesc, setSortByPointsDesc] = useState(false);
  const [selectedInstitution, setSelectedInstitution] = useState('all');
  const [selectedClass, setSelectedClass] = useState('all');

  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<Violation | null>(null);

  const [isAddCustomDialogOpen, setIsAddCustomDialogOpen] = useState(false);
  const [isAddingType, setIsAddingType] = useState(false);

  const [selectedViolationIds, setSelectedViolationIds] = useState<Set<string>>(new Set());
  const [showDeleted, setShowDeleted] = useState(false);

  const institutions = useMemo(() => {
    const instSet = new Set<string>();
    allStudentsList.forEach(s => {
      const inst = formatInstitution(s.tingkat);
      if (!canSeeTkta && inst === 'TKTA') return;
      instSet.add(inst);
    });
    return Array.from(instSet).sort();
  }, [allStudentsList, canSeeTkta]);

  const classesForInstitution = useMemo(() => {
    if (selectedInstitution === 'all') return [];
    const classSet = new Set<string>();
    allStudentsList.forEach(student => {
      if (formatInstitution(student.tingkat) === selectedInstitution) {
        if (student.kelas && student.kelas.trim() !== '') {
          classSet.add(student.kelas.trim());
        }
      }
    });
    return Array.from(classSet).sort();
  }, [selectedInstitution, allStudentsList]);

  const handleInstitutionChange = (institution: string) => {
    setSelectedInstitution(institution);
    setSelectedClass('all'); // Reset class filter when institution changes
  };

  const fetchLaporan = useCallback(async () => {
    setFetching(true);
    try {
      const raw: any[] = await pelanggaranApi.listAll({
        include_deleted: showDeleted,
      });
      const data: Violation[] = raw
        .filter(v => showDeleted || !v.isDeleted)
        .map(v => {
          const studentDetails = studentDetailsMap.get(v.namaSantri);
          return {
            id: v.id,
            ...v,
            // Tabel D1 tidak punya kolom tingkat; ambil dari data santri agar
            // penyaring lembaga di tab ini tetap bekerja.
            tingkat: v.tingkat || studentDetails?.tingkat || v.lembaga || '',
            tanggal: new Date(v.tanggal),
            pointsAdded: v.pointsAdded !== undefined ? v.pointsAdded : DEFAULT_VIOLATION_POINTS,
            studentTotalPoints: studentDetails?.points ?? 0,
            deletedAt: v.deletedAt ? new Date(v.deletedAt) : undefined,
          } as Violation;
        })
        .filter(v => canSeeTkta || formatInstitution(v.tingkat) !== 'TKTA');
      setLaporan(data);
    } catch (error) {
      console.error("Error fetching laporan:", error);
      toast({ title: 'Gagal memuat laporan', variant: 'destructive' });
    } finally {
      setFetching(false);
    }
  }, [toast, studentDetailsMap, showDeleted, canSeeTkta]);

  useEffect(() => {
    fetchLaporan();
  }, [fetchLaporan]);

  const handleDialogStudentSelect = (name: string) => {
    if (currentItem) {
      const details = studentDetailsMap.get(name);
      setCurrentItem({
        ...currentItem,
        namaSantri: name,
        kelas: details?.kelas || '',
        tingkat: details?.tingkat || '',
      });
    }
  };

  const handleUpdate = async () => {
    if (!currentItem) return;
    setLoading(true);
    try {
      const clampedCurrentItemPointsAdded = Math.max(-100, currentItem.pointsAdded);

      // Riwayat diperbarui di Cloudflare D1 (Worker PATCH /api/pelanggaran/:id).
      // Worker menggeser poin santri secara atomik sesuai selisih nominal.
      await pelanggaranApi.update(currentItem.id, {
        tanggal: toDateOnlyLocal(currentItem.tanggal),
        namaSantri: currentItem.namaSantri,
        kelas: currentItem.kelas,
        tingkat: currentItem.tingkat,
        jenisPelanggaran: currentItem.jenisPelanggaran,
        keterangan: currentItem.keterangan,
        pointsAdded: clampedCurrentItemPointsAdded,
      } as any);

      toast({ title: 'Data berhasil diperbarui', duration: 2000, variant: 'success' });
      setIsEditDialogOpen(false);
      fetchLaporan();
      refetchStudents();
    } catch (error) {
      console.error("Error updating violation:", error);
      toast({ title: 'Gagal memperbarui data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (item: Violation) => {
    if (!canDelete) {
      toast({ title: 'Akses Ditolak', description: 'Hanya Kepala Sekolah dan Super Admin yang memiliki izin untuk menghapus data.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      // Soft delete di Cloudflare D1: Worker menandai baris is_deleted=1 dan
      // mengurangi poin santri dari nilai tersimpan (atomik, jadi poin tidak
      // dihitung ulang dari cache browser yang bisa basi).
      await pelanggaranApi.delete(item.id);

      toast({ title: 'Data berhasil dihapus', duration: 2000, variant: 'success' });
      setIsEditDialogOpen(false);
      fetchLaporan();
      refetchStudents();
    } catch (error) {
      console.error("Error deleting violation:", error);
      toast({ title: 'Gagal menghapus data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (!canDelete) {
      toast({ title: 'Akses Ditolak', description: 'Hanya Kepala Sekolah dan Super Admin yang memiliki izin untuk menghapus data.', variant: 'destructive' });
      return;
    }
    if (selectedViolationIds.size === 0) {
      toast({ title: 'Tidak ada data yang dipilih', description: 'Pilih setidaknya satu data untuk dihapus.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const ids = Array.from(selectedViolationIds);
      const results = await Promise.allSettled(ids.map(id => pelanggaranApi.delete(id)));
      const deleted = results.filter(r => r.status === 'fulfilled').length;

      if (deleted === 0) throw new Error('Tidak ada data yang berhasil dihapus');

      toast({ title: `${deleted} data berhasil dihapus`, duration: 2000, variant: deleted === ids.length ? 'success' : 'warning' });
      setSelectedViolationIds(new Set());
      fetchLaporan();
      refetchStudents();
    } catch (error) {
      console.error("Error bulk deleting violations:", error);
      toast({ title: 'Gagal menghapus data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectViolation = (id: string) => {
    setSelectedViolationIds(prev => {
      const newSet = new Set(prev);
      if (newSet.has(id)) {
        newSet.delete(id);
      } else {
        newSet.add(id);
      }
      return newSet;
    });
  };

  const handleRestore = async (item: Violation) => {
    if (!canDelete) {
      toast({ title: 'Akses Ditolak', description: 'Hanya Kepala Sekolah dan Super Admin yang memiliki izin untuk mengembalikan data.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      // Kembalikan barisnya di D1 (is_deleted=0). Worker yang menambahkan lagi
      // poin yang sempat ditarik, karena ia tahu persis poin baris ini dan hanya
      // bertindak saat statusnya benar-benar pindah dari arsip ke aktif.
      await pelanggaranApi.update(item.id, { isDeleted: false } as any);

      toast({ title: 'Data berhasil dikembalikan', duration: 2000, variant: 'success' });
      fetchLaporan();
      refetchStudents();
    } catch (error) {
      console.error("Error restoring violation:", error);
      toast({ title: 'Gagal mengembalikan data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkRestore = async () => {
    if (!canDelete) {
      toast({ title: 'Akses Ditolak', description: 'Hanya Kepala Sekolah dan Super Admin yang memiliki izin untuk mengembalikan data.', variant: 'destructive' });
      return;
    }
    if (selectedViolationIds.size === 0) {
      toast({ title: 'Tidak ada data yang dipilih', description: 'Pilih setidaknya satu data untuk dikembalikan.', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const ids = Array.from(selectedViolationIds);
      const results = await Promise.allSettled(ids.map(id => pelanggaranApi.update(id, { isDeleted: false } as any)));
      const restored = results.filter(r => r.status === 'fulfilled').length;

      if (restored === 0) throw new Error('Tidak ada data yang berhasil dikembalikan');

      toast({ title: `${restored} data berhasil dikembalikan`, duration: 2000, variant: restored === ids.length ? 'success' : 'warning' });
      setSelectedViolationIds(new Set());
      fetchLaporan();
      refetchStudents();
    } catch (error) {
      console.error("Error bulk restoring violations:", error);
      toast({ title: 'Gagal mengembalikan data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleSelectAllViolations = (checked: boolean) => {
    if (checked) {
      setSelectedViolationIds(new Set(filteredLaporan.map(v => v.id)));
    } else {
      setSelectedViolationIds(new Set());
    }
  };

  const filteredLaporan = useMemo(() => {
    let filtered = laporan.filter(item => {
      const searchMatch = searchQuery ?
        (item.namaSantri || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.kelas || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
        (item.tingkat || '').toLowerCase().includes(searchQuery.toLowerCase()) : true;
      const jenisMatch = filterJenisPelanggaran === 'all' || item.jenisPelanggaran === filterJenisPelanggaran;
      const tanggalMatch = true; // Always show all dates for daily report
      const institutionMatch = selectedInstitution === 'all' || formatInstitution(item.tingkat) === selectedInstitution;
      const classMatch = selectedClass === 'all' || item.kelas === selectedClass;
      return searchMatch && jenisMatch && tanggalMatch && institutionMatch && classMatch;
    });

    if (sortByPointsDesc) {
      filtered.sort((a, b) => (b.pointsAdded || 0) - (a.pointsAdded || 0));
    } else {
      filtered.sort((a, b) => b.tanggal.getTime() - a.tanggal.getTime());
    }

    return filtered;
  }, [laporan, searchQuery, filterJenisPelanggaran, sortByPointsDesc, selectedInstitution, selectedClass]);

  const resetFilters = () => {
    setSearchQuery('');
    setFilterJenisPelanggaran('all');
    // setFilterTanggal(undefined);
    setSortByPointsDesc(false);
    setSelectedInstitution('all');
    setSelectedClass('all');
  };

  const handleAddCustomType = async (newType: string, points: number) => {
    setIsAddingType(true);
    const success = await addViolationType(newType, points);
    setIsAddingType(false);
    if (success) {
      refetchViolationTypes();
    }
    return success;
  };

  const handleRowClick = (item: Violation) => {
    setCurrentItem({
      ...item,
      pointsAdded: item.pointsAdded ?? DEFAULT_VIOLATION_POINTS,
    });
    setIsEditDialogOpen(true);
  };

  return (
    <>
      <Card>
        <CardHeader>
          <CardTitle>Laporan Pelanggaran</CardTitle>
          <CardDescription>Daftar semua pelanggaran yang telah dicatat. Klik baris untuk mengedit.</CardDescription>
        </CardHeader>
        <CardContent>
          <PelanggaranFilters
            searchQuery={searchQuery}
            setSearchQuery={setSearchQuery}
            filterJenisPelanggaran={filterJenisPelanggaran}
            setFilterJenisPelanggaran={setFilterJenisPelanggaran}
            // filterTanggal={filterTanggal}
            // setFilterTanggal={setFilterTanggal}
            resetFilters={resetFilters}
            filteredLaporan={filteredLaporan}
            pelanggaranOptions={violationOptions}
            sortByPointsDesc={sortByPointsDesc}
            setSortByPointsDesc={setSortByPointsDesc}
            selectedInstitution={selectedInstitution}
            onInstitutionChange={handleInstitutionChange}
            selectedClass={selectedClass}
            setSelectedClass={setSelectedClass}
            institutions={institutions}
            classes={classesForInstitution}
          />
          {canDelete && (
            <div className="my-2 flex items-center gap-2">
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="showDeleted"
                  checked={showDeleted}
                  onChange={(e) => setShowDeleted(e.target.checked)}
                  className="rounded border-gray-300"
                />
                <label htmlFor="showDeleted" className="text-sm text-gray-600">
                  Tampilkan Data Terhapus
                </label>
              </div>
            </div>
          )}
          {selectedViolationIds.size > 0 && canDelete && (
            <div className="my-2 flex gap-2">
              {showDeleted ? (
                <Button variant="default" onClick={handleBulkRestore} disabled={loading}>
                  <svg className="mr-2 h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                  </svg>
                  Kembalikan {selectedViolationIds.size} Data Terpilih
                </Button>
              ) : (
                <Button variant="destructive" onClick={handleBulkDelete} disabled={loading}>
                  <Trash2 className="mr-2 h-4 w-4" />
                  Hapus {selectedViolationIds.size} Data Terpilih
                </Button>
              )}
            </div>
          )}
          <div className="overflow-x-auto mt-4">
            <DailyViolationTable
              fetching={fetching}
              filteredLaporan={filteredLaporan}
              handleRowClick={handleRowClick}
              onDelete={handleDelete}
              onRestore={handleRestore}
              selectedViolationIds={selectedViolationIds}
              onSelectViolation={handleSelectViolation}
              onSelectAllViolations={handleSelectAllViolations}
              canDelete={canDelete}
            />
          </div>
        </CardContent>
      </Card>

      <EditPelanggaranDialog
        isEditDialogOpen={isEditDialogOpen}
        setIsEditDialogOpen={setIsEditDialogOpen}
        currentItem={currentItem}
        setCurrentItem={setCurrentItem}
        handleUpdate={handleUpdate}
        handleDelete={handleDelete}
        handleDialogStudentSelect={handleDialogStudentSelect}
        allStudents={allStudentsList.map(s => s.nama)}
        pelanggaranOptions={violationOptions}
        onOpenAddCustomDialog={() => setIsAddCustomDialogOpen(true)}
        userRole={userRole}
      />

      <AddCustomPelanggaranDialog
        isOpen={isAddCustomDialogOpen}
        onOpenChange={setIsAddCustomDialogOpen}
        onAddType={handleAddCustomType}
        isLoading={isAddingType}
      />
    </>
  );
};