import { useState, useEffect, useCallback, useMemo } from 'react';
import { useToast } from '@/components/ui/use-toast';
import { useAuth } from '@/contexts/AuthContext';
import { violationTypesApi } from '@/services/sipaksaApi';

export interface ViolationType {
  id: string;
  name: string;
  points: number; // This now represents points to be ADDED
  isPredefined?: boolean;
  // Field warisan alur formalisasi draf (dipakai PedomanPage); API tidak lagi mengirimnya.
  isDraft?: boolean;
  status?: string;
}

const DEFAULT_VIOLATION_POINTS = 1; // Default points for addition
const MAX_POINTS = 100; // Maximum points a student can have

const predefinedViolationTypesData: Omit<ViolationType, 'id'>[] = [
  { name: 'Salah seragam', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak pakai Kopiah', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak pakai kaos kaki', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak pakai sepatu', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Terlambat Masuk Sekolah', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Terlambat Masuk Masjid', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak sholat sunnah Qobla', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak sholat sunnah Ba\'da', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Main-main di masjid', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Mengobrol di masjid', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak dzikir setelah sholat', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Main-main saat belajar/Halaqah', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Main-main saat tidur siang/Istirahat', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Tidak setor hafalan', points: DEFAULT_VIOLATION_POINTS, isPredefined: true },
  { name: 'Terlambat Kembali Asrama', points: 5, isPredefined: true }
];

// Dipakai saat D1 kosong / gagal dimuat supaya dropdown petugas tetap bisa dipakai.
const predefinedFallbackTypes = (): ViolationType[] =>
  predefinedViolationTypesData.map((t, idx) => ({
    id: `predefined-${idx}`,
    name: t.name,
    points: t.points,
    isPredefined: true
  }));

export const useViolationTypes = () => {
  const [violationTypes, setViolationTypes] = useState<ViolationType[]>([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();
  const { loading: loadingAuth, role } = useAuth();

  const fetchViolationTypes = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await violationTypesApi.list();

      const types: ViolationType[] = rows
        .map(row => ({
          id: row.id,
          name: (row.name as string) || '',
          points: (row.points as number) ?? DEFAULT_VIOLATION_POINTS,
          isPredefined: !!row.isPredefined,
        }))
        .filter(t => t.name.trim() !== ''); // buang entri dengan name kosong

      if (types.length === 0) {
        setViolationTypes(predefinedFallbackTypes());
        console.log("D1 kosong, memakai jenis pelanggaran bawaan lokal.");
      } else {
        setViolationTypes(types);
        console.log(`Fetched ${types.length} violation types from D1.`);
      }
    } catch (error) {
      console.error("Error fetching violation types:", error);
      toast({ title: 'Gagal memuat jenis pelanggaran', variant: 'destructive' });
      // Fallback on error as well to ensure dropdown is usable
      setViolationTypes(predefinedFallbackTypes());
    } finally {
      setLoading(false);
    }
  }, [toast]);

  useEffect(() => {
    fetchViolationTypes();
  }, [fetchViolationTypes]);

  const addViolationType = useCallback(async (name: string, points: number) => {
    if (role === 'ortu' || role === 'viewer') {
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menambahkan jenis pelanggaran.', variant: 'destructive' });
      return false;
    }
    const normalizedName = name.trim();
    if (!normalizedName || points < 0) {
      toast({ title: 'Data tidak lengkap', description: 'Nama jenis dan poin wajib diisi.', variant: 'destructive' });
      return false;
    }
    const lowercasedName = normalizedName.toLowerCase();
    const isDuplicate = violationTypes.some(type => type.name.toLowerCase() === lowercasedName);
    if (isDuplicate) {
      toast({ title: 'Jenis pelanggaran sudah ada', description: `"${normalizedName}" sudah ada dalam daftar.`, variant: 'destructive' });
      return false;
    }

    const clampedPoints = Math.min(MAX_POINTS, Math.max(0, points)); // Clamp points

    try {
      await violationTypesApi.simpan({ name: normalizedName, points: clampedPoints });
      toast({ title: 'Jenis pelanggaran berhasil ditambahkan', duration: 2000, variant: 'success' });
      fetchViolationTypes();
      return true;
    } catch (error) {
      console.error("Error adding violation type:", error);
      toast({ title: 'Gagal menambahkan jenis pelanggaran', variant: 'destructive' });
      return false;
    }
  }, [violationTypes, toast, fetchViolationTypes, role]);

  const updateViolationType = useCallback(async (id: string, name: string, points: number) => {
    if (role === 'ortu' || role === 'viewer') {
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk memperbarui jenis pelanggaran.', variant: 'destructive' });
      return false;
    }
    const normalizedName = name.trim();
    if (!normalizedName || points < 0) {
      toast({ title: 'Data tidak lengkap', description: 'Nama jenis dan poin wajib diisi.', variant: 'destructive' });
      return false;
    }
    const lowercasedName = normalizedName.toLowerCase();
    const isDuplicate = violationTypes.some(type => type.id !== id && type.name.toLowerCase() === lowercasedName);
    if (isDuplicate) {
      toast({ title: 'Jenis pelanggaran sudah ada', description: `"${normalizedName}" sudah ada dalam daftar.`, variant: 'destructive' });
      return false;
    }

    const clampedPoints = Math.min(MAX_POINTS, Math.max(0, points)); // Clamp points

    try {
      if (String(id).startsWith('predefined-')) {
        // Entri fallback lokal belum ada di D1 — simpan sebagai jenis baru.
        await violationTypesApi.simpan({ name: normalizedName, points: clampedPoints });
      } else {
        await violationTypesApi.ubah(id, { name: normalizedName, points: clampedPoints });
      }
      toast({ title: 'Jenis pelanggaran diperbarui', duration: 2000, variant: 'success' });
      fetchViolationTypes();
      return true;
    } catch (error) {
      console.error("Error updating violation type:", error);
      toast({ title: 'Gagal memperbarui jenis pelanggaran', variant: 'destructive' });
      return false;
    }
  }, [violationTypes, toast, fetchViolationTypes, role]);

  const deleteViolationType = useCallback(async (id: string) => {
    if (role === 'ortu' || role === 'viewer') {
      toast({ title: 'Akses Ditolak', description: 'Anda tidak memiliki izin untuk menghapus jenis pelanggaran.', variant: 'destructive' });
      return false;
    }
    if (String(id).startsWith('predefined-')) {
      toast({ title: 'Tidak dapat dihapus', description: 'Jenis bawaan hanya bisa dihapus setelah data tersimpan di server.', variant: 'destructive' });
      return false;
    }
    try {
      await violationTypesApi.hapus(id);
      toast({ title: 'Jenis pelanggaran dihapus', duration: 2000, variant: 'success' });
      fetchViolationTypes();
      return true;
    } catch (error) {
      console.error("Error deleting violation type:", error);
      toast({ title: 'Gagal menghapus jenis pelanggaran', variant: 'destructive' });
      return false;
    }
  }, [toast, fetchViolationTypes, role]);

  const violationOptions = useMemo(() => {
    return violationTypes
      .map(type => type.name)
      .filter(name => !!name && name.trim() !== '')
      .sort((a, b) => a.localeCompare(b));
  }, [violationTypes]);

  const violationPointsMap = useMemo(() => {
    const map = new Map<string, number>();
    violationTypes.forEach(type => map.set(type.name, type.points));
    return map;
  }, [violationTypes]);

  return {
    violationTypes,
    loadingViolationTypes: loading || loadingAuth,
    addViolationType,
    updateViolationType,
    deleteViolationType,
    violationOptions,
    violationPointsMap,
    refetchViolationTypes: fetchViolationTypes,
  };
};
