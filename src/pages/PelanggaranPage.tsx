import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { pelanggaranApi } from '@/services/sipaksaApi';
import { useToast } from '@/components/ui/use-toast';
import { useStudentData } from '@/hooks/useStudentData';
import { useNotifications } from '@/contexts/NotificationContext';
import { Card, CardHeader, CardTitle, CardContent, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';
import { DateRange } from 'react-day-picker';
import { cn, formatInstitution, toDateOnlyLocal } from '@/lib/utils';
import { Tabs, TabsContent } from '@/components/ui/tabs';
import { Pencil, Users, ShieldAlert, Calendar, Archive } from 'lucide-react';

import { PelanggaranForm } from '@/components/PelanggaranForm';
import { EditPelanggaranDialog } from '@/components/EditPelanggaranDialog';
import { AddCustomPelanggaranDialog } from '@/components/AddCustomPelanggaranDialog';
import { useAuth } from '@/contexts/AuthContext';
import { useLembaga } from '@/contexts/LembagaContext';
import { canAccessArsipSanksi } from '@/config/rolesConfig';
import { useViolationTypes } from '@/hooks/useViolationTypes';
import { PedomanService, VioTypeParsed, defaultPedomanData } from '@/services/pedomanService';
import { BulkViolationForm } from '@/components/BulkViolationForm';
import { SanctionListTab } from '@/components/reports/SanctionListTab';
import { ArsipSanksiTab } from '@/components/reports/ArsipSanksiTab';

// Import new report tab components
import { DailyReportTab } from '@/components/reports/DailyReportTab';
import { WeeklyReportTab } from '@/components/reports/WeeklyReportTab';
import { MonthlyReportTab } from '@/components/reports/MonthlyReportTab';

interface Violation {
  id: string;
  tanggal: Date;
  namaSantri: string;
  kelas: string;
  tingkat: string;
  jenisPelanggaran: string;
  keterangan?: string;
  pointsAdded: number;
  studentTotalPoints?: number;
  pencatatId?: string;
  pencatatNama?: string;
  // Soft delete fields
  isDeleted?: boolean;
  deletedAt?: Date;
  deletedBy?: string;
}

const DEFAULT_VIOLATION_POINTS = 1;
const MAX_POINTS = 100;

const PelanggaranPage = () => {
  const { toast } = useToast();
  const { addNotification, notifyAdmins, notifyParentsOfStudent } = useNotifications();
  const { studentDetailsMap, allStudentsList, refetchStudents, loading: loadingStudentData } = useStudentData();
  const { currentUser, role, roles, positions } = useAuth();
  const {
    violationTypes,
    loadingViolationTypes,
    addViolationType,
    violationOptions,
    violationPointsMap,
    refetchViolationTypes,
  } = useViolationTypes();

  const canViewArsip = useMemo(() => {
    return canAccessArsipSanksi(role, roles, positions);
  }, [role, roles, positions]);

  const { filterByActiveLembaga, activeLembaga } = useLembaga();
  const [activeTab, setActiveTab] = useState('catat'); // 'catat', 'massal', 'sanksi', 'arsip', 'harian', 'mingguan', 'bulanan'
  const currentTab = !canViewArsip && activeTab === 'arsip' ? 'catat' : activeTab;

  const [pedomanData, setPedomanData] = useState<any>(null);

  const filteredStudentList = useMemo(() => {
    return filterByActiveLembaga(allStudentsList || []);
  }, [allStudentsList, filterByActiveLembaga]);

  const memoizedStudentOptions = useMemo(() => {
    return filteredStudentList.map(s => ({ id: s.id, nama: s.nama, kelas: s.kelas, tingkat: s.tingkat }));
  }, [filteredStudentList]);

  const memoizedStudentNames = useMemo(() => {
    return filteredStudentList.map(s => s.nama);
  }, [filteredStudentList]);

  const [tanggal, setTanggal] = useState<Date | undefined>(new Date());
  const [namaSantri, setNamaSantri] = useState('');
  const [kelas, setKelas] = useState('');
  const [tingkat, setTingkat] = useState('');
  const [jenisPelanggaran, setJenisPelanggaran] = useState('');
  const [keterangan, setKeterangan] = useState('');
  const [pointsAdded, setPointsAdded] = useState(DEFAULT_VIOLATION_POINTS);

  const [loading, setLoading] = useState(false); // For form submission

  // These states and handlers are for the shared EditPelanggaranDialog
  const [isEditDialogOpen, setIsEditDialogOpen] = useState(false);
  const [currentItem, setCurrentItem] = useState<Violation | null>(null);
  const [isAddCustomDialogOpen, setIsAddCustomDialogOpen] = useState(false);
  const [isAddingType, setIsAddingType] = useState(false);
  const [selectedViolationIds, setSelectedViolationIds] = useState<Set<string>>(new Set());

  // Subscribe to pedoman rules
  useEffect(() => {
    const unsub = PedomanService.subscribeToPedoman((data) => {
      setPedomanData(data);
    });
    return () => unsub();
  }, []);

  const violationsList = useMemo(() => {
    const bab5 = pedomanData?.bab?.[4] || defaultPedomanData.bab[4];
    if (!bab5) return [];
    return PedomanService.parseViolations(bab5);
  }, [pedomanData]);

  // Helper pencocokan poin dari Buku Pedoman Santri secara akurat
  const getViolationPoints = useCallback((name: string) => {
    if (!name) return DEFAULT_VIOLATION_POINTS;
    const clean = name.toLowerCase().trim();

    // 1. Exact match di daftar Buku Pedoman Santri (Bab V)
    const foundInPedoman = violationsList.find(v => v.name.toLowerCase().trim() === clean);
    if (foundInPedoman) return foundInPedoman.points;

    // 2. Match di violationPointsMap
    if (violationPointsMap.has(name)) return violationPointsMap.get(name)!;

    // 3. Partial match di daftar Buku Pedoman Santri
    const partialMatch = violationsList.find(v => {
      const vClean = v.name.toLowerCase().trim();
      return vClean.includes(clean) || clean.includes(vClean);
    });
    if (partialMatch) return partialMatch.points;

    return DEFAULT_VIOLATION_POINTS;
  }, [violationsList, violationPointsMap]);

  // Otomatis sinkronkan poin saat jenis pelanggaran dipilih
  useEffect(() => {
    if (jenisPelanggaran) {
      setPointsAdded(getViolationPoints(jenisPelanggaran));
    }
  }, [jenisPelanggaran, getViolationPoints]);

  const handleStudentSelect = (name: string) => {
    setNamaSantri(name);
    const details = studentDetailsMap.get(name);
    if (details) {
      setKelas(details.kelas);
      setTingkat(details.tingkat);
    } else {
      setKelas('');
      setTingkat('');
    }
  };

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tanggal || !namaSantri || !jenisPelanggaran) {
      toast({ title: 'Data tidak lengkap', description: 'Tanggal, nama santri, dan jenis pelanggaran wajib diisi.', variant: 'destructive' });
      return;
    }
    if (!currentUser) {
      toast({ title: 'Anda harus login untuk mencatat pelanggaran', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const studentDetails = studentDetailsMap.get(namaSantri);
      if (!studentDetails) {
        toast({ title: 'Data santri tidak ditemukan', variant: 'destructive' });
        setLoading(false);
        return;
      }

      // Allow negative values (remisi/kebaikan) but cap points min/max safely
      const isRewardType = pointsAdded < 0 || 
        jenisPelanggaran.toLowerCase().includes('kebaikan') || 
        jenisPelanggaran.toLowerCase().includes('prestasi') || 
        jenisPelanggaran.toLowerCase().includes('perbaikan sikap') || 
        jenisPelanggaran.toLowerCase().includes('remisi');
      
      const rawPoints = isRewardType && pointsAdded > 0 ? -pointsAdded : pointsAdded;
      const clampedPointsAdded = Math.max(-100, rawPoints);
      const canonicalLembaga = formatInstitution(tingkat || studentDetails.lembaga || studentDetails.tingkat || '');

      // 1. Simpan riwayat pelanggaran ke Cloudflare D1 (satu-satunya datastore)
      await pelanggaranApi.create({
        studentId: studentDetails.id,
        namaSantri,
        tanggal: toDateOnlyLocal(tanggal),
        kelas,
        lembaga: canonicalLembaga,
        tingkat: tingkat || studentDetails.tingkat || '',
        jenisPelanggaran,
        keterangan,
        pointsAdded: clampedPointsAdded,
        pencatatId: currentUser.uid,
        pencatatNama: currentUser.displayName || currentUser.email || '',
      } as any);

      // Worker sudah menambah/mengurangi poin santri secara atomik bersama
      // baris pelanggaran ini; jangan tulis poin absolut dari cache browser.
      const isReduction = clampedPointsAdded < 0;
      toast({ 
        title: isReduction ? 'Data reward/apresiasi berhasil disimpan' : 'Data pelanggaran berhasil disimpan', 
        description: isReduction
          ? `Poin ${namaSantri} berkurang ${Math.abs(clampedPointsAdded)}`
          : `Poin ${namaSantri} bertambah +${clampedPointsAdded}`,
        duration: 3000, 
        variant: 'success' 
      });

      addNotification(
        isReduction
          ? `Reward baru: ${namaSantri} - ${jenisPelanggaran} (${clampedPointsAdded} poin)`
          : `Pelanggaran baru: ${namaSantri} - ${jenisPelanggaran} (+${clampedPointsAdded} poin)`,
        isReduction ? 'info' : 'warning',
        `/students/${encodeURIComponent(namaSantri)}`
      );
      await notifyAdmins(
        isReduction
          ? `Reward baru: ${namaSantri} — ${jenisPelanggaran} (${clampedPointsAdded} poin)`
          : `Pelanggaran baru: ${namaSantri} — ${jenisPelanggaran} (+${clampedPointsAdded} poin)`,
        isReduction ? 'info' : 'warning',
        `/students/${encodeURIComponent(namaSantri)}`
      );

      setNamaSantri('');
      setKelas('');
      setTingkat('');
      setJenisPelanggaran('');
      setKeterangan('');
      setPointsAdded(DEFAULT_VIOLATION_POINTS);
      refetchStudents();
    } catch (error) {
      console.error("Error submitting violation:", error);
      toast({ title: 'Gagal menyimpan data', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const handleBulkSubmit = async (data: {
    tanggal: Date;
    selectedStudents: string[];
    jenisPelanggaran: string;
    keterangan: string;
    pointsAdded: number;
  }) => {
    if (!currentUser) {
      toast({ title: 'Anda harus login terlebih dahulu', variant: 'destructive' });
      return;
    }
    setLoading(true);
    try {
      const clampedPoints = Math.min(MAX_POINTS, Math.max(-100, data.pointsAdded));
      let savedCount = 0;

      for (const studentName of data.selectedStudents) {
        const studentDetails = studentDetailsMap.get(studentName);
        if (!studentDetails) continue;

        const canonicalLembaga = formatInstitution(studentDetails.lembaga || studentDetails.tingkat || '');

        // Riwayat masuk ke D1 satu per satu — tidak ada lagi batch Firestore.
        await pelanggaranApi.create({
          studentId: studentDetails.id,
          namaSantri: studentName,
          tanggal: toDateOnlyLocal(data.tanggal),
          kelas: studentDetails.kelas,
          lembaga: canonicalLembaga,
          tingkat: studentDetails.tingkat || '',
          jenisPelanggaran: data.jenisPelanggaran,
          keterangan: data.keterangan,
          pointsAdded: clampedPoints,
          pencatatId: currentUser.uid,
          pencatatNama: currentUser.displayName || currentUser.email || '',
        } as any);
        savedCount++;
      }

      toast({
        title: 'Data pelanggaran massal berhasil disimpan',
        description: `${savedCount} santri tercatat.`,
        variant: 'success',
      });
      await notifyAdmins(
        `Pelanggaran massal: ${data.selectedStudents.length} santri — ${data.jenisPelanggaran} (+${clampedPoints} poin)`,
        'warning',
        '/pelanggaran'
      );
      
      refetchStudents();
      setActiveTab('catat');
    } catch (error) {
      console.error("Error saving bulk violations:", error);
      toast({ title: 'Gagal menyimpan data massal', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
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

  return (
    <div className="container mx-auto p-4 md:p-8 space-y-6">
      {/* Tab Triggers Wrapper */}
      <div className="flex flex-wrap items-center bg-slate-100/80 dark:bg-slate-900/60 p-1.5 rounded-2xl gap-1 w-fit border border-black/[0.02] dark:border-white/[0.02]">
        <button
          onClick={() => setActiveTab('catat')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'catat'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <Pencil className="h-3.5 w-3.5" />
          CATAT
        </button>
        <button
          onClick={() => setActiveTab('massal')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'massal'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <Users className="h-3.5 w-3.5" />
          MASSAL
        </button>
        <button
          onClick={() => setActiveTab('sanksi')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'sanksi'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <ShieldAlert className="h-3.5 w-3.5" />
          SANKSI
        </button>
        {canViewArsip && (
          <button
            onClick={() => setActiveTab('arsip')}
            className={cn(
              "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
              currentTab === 'arsip'
                ? "bg-[#067A57] text-white shadow-sm"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
            )}
          >
            <Archive className="h-3.5 w-3.5" />
            ARSIP SANKSI
          </button>
        )}
        <button
          onClick={() => setActiveTab('harian')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'harian'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          HARIAN
        </button>
        <button
          onClick={() => setActiveTab('mingguan')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'mingguan'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          MINGGUAN
        </button>
        <button
          onClick={() => setActiveTab('bulanan')}
          className={cn(
            "rounded-xl px-4 py-2 flex items-center gap-2 text-xs font-bold transition-all duration-200",
            currentTab === 'bulanan'
              ? "bg-[#067A57] text-white shadow-sm"
              : "text-slate-500 dark:text-slate-400 hover:bg-slate-200/50 dark:hover:bg-slate-800/40"
          )}
        >
          <Calendar className="h-3.5 w-3.5" />
          BULANAN
        </button>
      </div>

      <Tabs value={currentTab} onValueChange={setActiveTab} className="w-full">
        <TabsContent value="catat" className="mt-4">
          <PelanggaranForm
            handleSubmit={handleSubmit}
            tanggal={tanggal}
            setTanggal={setTanggal}
            namaSantri={namaSantri}
            handleStudentSelect={handleStudentSelect}
            kelas={kelas}
            tingkat={tingkat}
            jenisPelanggaran={jenisPelanggaran}
            setJenisPelanggaran={setJenisPelanggaran}
            keterangan={keterangan}
            setKeterangan={setKeterangan}
            pointsAdded={pointsAdded}
            setPointsAdded={setPointsAdded}
            loading={loading}
            allStudents={memoizedStudentOptions}
            pelanggaranOptions={violationOptions}
            onOpenAddCustomDialog={() => setIsAddCustomDialogOpen(true)}
            userRole={role}
            studentTotalPoints={studentDetailsMap.get(namaSantri)?.points || 0}
            violationsList={violationsList}
          />
        </TabsContent>

        <TabsContent value="massal" className="mt-4">
          <BulkViolationForm
            allStudents={memoizedStudentNames}
            studentDetailsMap={studentDetailsMap}
            onSubmit={handleBulkSubmit}
            loading={loading}
            pedomanData={pedomanData}
          />
        </TabsContent>

        <TabsContent value="sanksi" className="mt-4">
          <SanctionListTab
            userRole={role}
            studentDetailsMap={studentDetailsMap}
          />
        </TabsContent>

        {canViewArsip && (
          <TabsContent value="arsip" className="mt-4">
            <ArsipSanksiTab
              userRole={role}
              allStudentsList={memoizedStudentOptions}
              studentDetailsMap={studentDetailsMap}
              currentUser={currentUser}
            />
          </TabsContent>
        )}

        <TabsContent value="harian" className="mt-4">
          <DailyReportTab
            allStudentsList={allStudentsList}
            studentDetailsMap={studentDetailsMap}
            refetchStudents={refetchStudents}
            userRole={role}
            violationOptions={violationOptions}
            violationPointsMap={violationPointsMap}
            refetchViolationTypes={refetchViolationTypes}
            addViolationType={addViolationType}
          />
        </TabsContent>

        <TabsContent value="mingguan" className="mt-4">
          <WeeklyReportTab
            studentDetailsMap={studentDetailsMap}
            loadingStudentData={loadingStudentData}
          />
        </TabsContent>

        <TabsContent value="bulanan" className="mt-4">
          <MonthlyReportTab
            studentDetailsMap={studentDetailsMap}
            loadingStudentData={loadingStudentData}
          />
        </TabsContent>
      </Tabs>
{/* Dialogs that are shared across tabs */}
<EditPelanggaranDialog
isEditDialogOpen={isEditDialogOpen}
setIsEditDialogOpen={setIsEditDialogOpen}
currentItem={currentItem}
setCurrentItem={setCurrentItem}
handleUpdate={() => { /* This is a placeholder, actual update logic is in DailyReportTab */ }}
handleDelete={() => { /* This is a placeholder, actual delete logic is in DailyReportTab */ }}
handleDialogStudentSelect={handleDialogStudentSelect}
allStudents={allStudentsList.map(s => ({ id: s.id, nama: s.nama, kelas: s.kelas, tingkat: s.tingkat }))}
pelanggaranOptions={violationOptions}
onOpenAddCustomDialog={() => setIsAddCustomDialogOpen(true)}
userRole={role}
/>

<AddCustomPelanggaranDialog
isOpen={isAddCustomDialogOpen}
onOpenChange={setIsAddCustomDialogOpen}
onAddType={handleAddCustomType}
isLoading={isAddingType}
/>
</div>
);
};

export default PelanggaranPage;
